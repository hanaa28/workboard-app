import type { WorkLog, WorkLogInput } from "@/lib/worklogs/schema";
import type { WorkLogRepository } from "../repository";
import { DataSourceError, NotFoundError } from "../errors";
import { assignMissingIds, findRowById, nextId } from "../ids";
import { parseIdCell } from "../excel-serial";
import {
  COLUMN_NAMES,
  DEFAULT_DATE_FORMAT,
  DEFAULT_DURATION_FORMAT,
  findIdColumn,
  isBlankRow,
  mapColumns,
  rowToWorkLog,
  workLogToRow,
  type ColumnMap,
} from "../columns";
import { GraphError, toDataSourceError, type GraphClient } from "./graph-client";
import type { WorkbookLocation } from "./workbook-locator";

export type GraphWorkbookConfig = {
  /** Finds (or creates) the workbook to edit. */
  locate: () => Promise<WorkbookLocation>;
  /** Worksheet holding the data. Defaults to the first worksheet. */
  worksheetName?: string;
  /** Excel Table name. Created (or an existing table on the sheet adopted) if missing. */
  tableName: string;
};

type Cell = string | number | boolean | null;

type TableState = {
  /** Graph path of the table, e.g. `/drives/{d}/items/{i}/workbook/tables/WorkLog`. */
  path: string;
  cols: ColumnMap;
  /** Header text of the ID column as written in the workbook. */
  idHeader: string;
  rows: Cell[][];
  /** ID per data row; `null` for blank rows. */
  ids: (number | null)[];
  formats: { date: string; duration: string };
};

/** Table name resolved per workbook ("driveId:itemId"), shared across requests. */
const resolvedTables = new Map<string, string>();

const enc = encodeURIComponent;

/**
 * Work log storage in an Excel Table of a OneDrive/SharePoint workbook,
 * via the Microsoft Graph Excel REST API. Rows are always addressed by their ID:
 * the row's current position is looked up right before each write.
 */
export class GraphWorkLogRepository implements WorkLogRepository {
  constructor(
    private readonly client: GraphClient,
    private readonly config: GraphWorkbookConfig,
  ) {}

  list(): Promise<WorkLog[]> {
    return this.guard(async () => {
      const table = await this.readTable();
      return table.rows.flatMap((row) => {
        const log = rowToWorkLog(row, table.cols);
        return log ? [log] : [];
      });
    });
  }

  create(input: WorkLogInput): Promise<WorkLog> {
    return this.guard(async () => {
      const table = await this.readTable();
      const id = nextId(table.ids);
      const values = workLogToRow(input, table.cols, id);

      // Reuse a blank row (a brand-new table starts with one) so entries never leave gaps.
      let index = table.rows.findIndex((row) => isBlankRow(row, table.cols));
      if (index >= 0) {
        await this.client.patch(`${table.path}/rows/itemAt(index=${index})/range`, { values: [values] });
      } else {
        const added = await this.client.post<{ index: number }>(`${table.path}/rows`, {
          values: [values.map((v) => v ?? "")],
        });
        index = added.index;
      }
      await this.applyFormats(table, index);
      const finalId = await this.resolveIdCollision(table, index, id);
      return { id: finalId, ...input };
    });
  }

  update(id: number, input: WorkLogInput): Promise<WorkLog> {
    return this.guard(async () => {
      const table = await this.readTable();
      const position = findRowById(table.ids, id);
      if (position < 0) throw new NotFoundError();
      // Columns the app doesn't own are `null`, which Excel leaves unchanged.
      await this.client.patch(`${table.path}/rows/itemAt(index=${position})/range`, {
        values: [workLogToRow(input, table.cols, id)],
      });
      return { id, ...input };
    });
  }

  remove(id: number): Promise<void> {
    return this.guard(async () => {
      const table = await this.readTable();
      const position = findRowById(table.ids, id);
      if (position < 0) throw new NotFoundError();
      const row = `${table.path}/rows/itemAt(index=${position})`;
      try {
        await this.client.delete(row);
      } catch (error) {
        if (!(error instanceof GraphError) || ![400, 405, 501].includes(error.status)) throw error;
        // Fallback: delete the row's cells, shifting the rows below up (removes the table row).
        await this.client.post(`${row}/range/delete`, { shift: "Up" });
      }
    });
  }

  // ---------------------------------------------------------------------------

  private async guard<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (error) {
      throw toDataSourceError(error);
    }
  }

  /** Reads the whole table, making sure the table and its ID column exist and every row has an ID. */
  private async readTable(): Promise<TableState> {
    const { driveId, itemId } = await this.config.locate();
    const workbook = `/drives/${enc(driveId)}/items/${enc(itemId)}/workbook`;
    const tableName = await this.ensureTable(workbook, `${driveId}:${itemId}`);
    const path = `${workbook}/tables/${enc(tableName)}`;

    let range = await this.client.get<{ values: Cell[][]; numberFormat: string[][] }>(
      `${path}/range?$select=values,numberFormat`,
    );

    if (findIdColumn(range.values[0]) < 0) {
      // Add the ID column as the first column; IDs are filled in just below.
      await this.client.post(`${path}/columns/add`, {
        index: 0,
        values: range.values.map((_, r) => [r === 0 ? COLUMN_NAMES.id : ""]),
      });
      range = await this.client.get(`${path}/range?$select=values,numberFormat`);
    }

    const [header, ...rows] = range.values;
    const cols = mapColumns(header);
    const idHeader = String(header[cols.id]);

    const blank = rows.map((row) => isBlankRow(row, cols));
    const repaired = assignMissingIds(
      rows.map((row) => parseIdCell(row[cols.id])),
      blank,
    );
    if (repaired.changed.length > 0) {
      await this.client.patch(`${path}/columns/${enc(idHeader)}/dataBodyRange`, {
        values: repaired.ids.map((id) => [id ?? ""]),
      });
      for (const position of repaired.changed) rows[position][cols.id] = repaired.ids[position];
    }

    return {
      path,
      cols,
      idHeader,
      rows,
      ids: repaired.ids.map((id, i) => (blank[i] ? null : id)),
      formats: detectFormats(range.numberFormat.slice(1), blank, cols),
    };
  }

  /**
   * Returns the name of the table to use: the configured one if it exists, otherwise the
   * only table already on the worksheet, otherwise a new table over the sheet's used range.
   */
  private async ensureTable(workbook: string, cacheKey: string): Promise<string> {
    const cached = resolvedTables.get(cacheKey);
    if (cached) return cached;

    const { tableName } = this.config;
    try {
      await this.client.get(`${workbook}/tables/${enc(tableName)}?$select=name`);
      resolvedTables.set(cacheKey, tableName);
      return tableName;
    } catch (error) {
      if (!(error instanceof GraphError) || error.status !== 404) throw error;
    }

    const sheet = this.config.worksheetName ?? (await this.firstWorksheet(workbook));
    const sheetPath = `${workbook}/worksheets/${enc(sheet)}`;

    const existing = await this.client.get<{ value: { name: string }[] }>(
      `${sheetPath}/tables?$select=name`,
    );
    if (existing.value.length === 1) {
      resolvedTables.set(cacheKey, existing.value[0].name);
      return existing.value[0].name;
    }
    if (existing.value.length > 1) {
      throw new DataSourceError(
        `Worksheet "${sheet}" has several tables. Set TABLE_NAME to the one holding the work log.`,
      );
    }

    const used = await this.client.get<{ address: string }>(
      `${sheetPath}/usedRange(valuesOnly=true)?$select=address`,
    );
    const created = await this.client.post<{ id: string }>(`${workbook}/tables/add`, {
      address: used.address,
      hasHeaders: true,
    });
    await this.client.patch(`${workbook}/tables/${enc(created.id)}`, { name: tableName });
    resolvedTables.set(cacheKey, tableName);
    return tableName;
  }

  private async firstWorksheet(workbook: string): Promise<string> {
    const sheets = await this.client.get<{ value: { name: string }[] }>(
      `${workbook}/worksheets?$select=name`,
    );
    if (sheets.value.length === 0) throw new DataSourceError("The workbook has no worksheets.");
    return sheets.value[0].name;
  }

  /** Gives the new row the same Date/Duration formats as the rest of the column. */
  private async applyFormats(table: TableState, index: number) {
    const numberFormat = Array.from({ length: table.cols.width }, (_, c) =>
      c === table.cols.date ? table.formats.date : c === table.cols.duration ? table.formats.duration : null,
    );
    try {
      await this.client.patch(`${table.path}/rows/itemAt(index=${index})/range`, {
        numberFormat: [numberFormat],
      });
    } catch (error) {
      // Formatting is cosmetic; the entry itself was saved.
      console.warn("Could not apply number formats to the new row", error);
    }
  }

  /**
   * If another user added a row with the same ID at the same moment, move our row
   * to the next free ID so IDs stay unique.
   */
  private async resolveIdCollision(table: TableState, index: number, id: number): Promise<number> {
    const column = await this.client.get<{ values: Cell[][] }>(
      `${table.path}/columns/${enc(table.idHeader)}/dataBodyRange?$select=values`,
    );
    const ids = column.values.map((row) => parseIdCell(row[0]));
    if (ids.filter((value) => value === id).length <= 1) return id;
    // Only touch the row if it is still where Graph put it.
    if (ids[index] !== id) return id;

    const freshId = nextId(ids);
    const row: (number | null)[] = new Array(table.cols.width).fill(null);
    row[table.cols.id] = freshId;
    await this.client.patch(`${table.path}/rows/itemAt(index=${index})/range`, { values: [row] });
    return freshId;
  }
}

/** Reads the number formats used by existing (non-blank) rows, falling back to sensible defaults. */
function detectFormats(
  formats: string[][],
  blank: boolean[],
  cols: ColumnMap,
): { date: string; duration: string } {
  const pick = (column: number, fallback: string) => {
    for (let i = 0; i < formats.length; i++) {
      const format = formats[i]?.[column];
      if (!blank[i] && format && format !== "General") return format;
    }
    return fallback;
  };
  return {
    date: pick(cols.date, DEFAULT_DATE_FORMAT),
    duration: pick(cols.duration, DEFAULT_DURATION_FORMAT),
  };
}
