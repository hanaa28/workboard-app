import ExcelJS from "exceljs";
import type { WorkLog, WorkLogInput } from "@/lib/worklogs/schema";
import type { WorkLogRepository } from "../repository";
import { DataSourceError, NotFoundError } from "../errors";
import { assignMissingIds, findRowById, nextId } from "../ids";
import { parseIdCell } from "../excel-serial";
import { readWorksheet } from "../xlsx";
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

type Sheet = {
  workbook: ExcelJS.Workbook;
  worksheet: ExcelJS.Worksheet;
  cols: ColumnMap;
  /** Data rows (header excluded). Position `i` lives on worksheet row `i + 2`. */
  rows: unknown[][];
  ids: (number | null)[];
  dirty: boolean;
};

/**
 * Work log storage backed by a local .xlsx file (development and demo mode).
 * Uses the same column and ID rules as the Graph implementation.
 */
export class LocalWorkLogRepository implements WorkLogRepository {
  /** Serializes all access so concurrent requests never interleave file reads/writes. */
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly filePath: string,
    private readonly worksheetName?: string,
  ) {}

  list(): Promise<WorkLog[]> {
    return this.withSheet((sheet) =>
      sheet.rows.flatMap((row) => {
        const log = rowToWorkLog(row, sheet.cols);
        return log ? [log] : [];
      }),
    );
  }

  create(input: WorkLogInput): Promise<WorkLog> {
    return this.withSheet((sheet) => {
      const id = nextId(sheet.ids);
      const position = this.firstFreePosition(sheet);
      this.writeRow(sheet, position, workLogToRow(input, sheet.cols, id));
      return { id, ...input };
    });
  }

  update(id: number, input: WorkLogInput): Promise<WorkLog> {
    return this.withSheet((sheet) => {
      const position = findRowById(sheet.ids, id);
      if (position < 0) throw new NotFoundError();
      this.writeRow(sheet, position, workLogToRow(input, sheet.cols, id));
      return { id, ...input };
    });
  }

  remove(id: number): Promise<void> {
    return this.withSheet((sheet) => {
      const position = findRowById(sheet.ids, id);
      if (position < 0) throw new NotFoundError();
      sheet.worksheet.spliceRows(position + 2, 1);
      sheet.dirty = true;
    });
  }

  // ---------------------------------------------------------------------------

  private withSheet<T>(fn: (sheet: Sheet) => T): Promise<T> {
    const run = this.queue.then(async () => {
      const sheet = await this.load();
      const result = fn(sheet);
      if (sheet.dirty) await this.save(sheet.workbook);
      return result;
    });
    this.queue = run.catch(() => undefined);
    return run;
  }

  private async load(): Promise<Sheet> {
    const workbook = new ExcelJS.Workbook();
    try {
      await workbook.xlsx.readFile(this.filePath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        throw new DataSourceError(
          `Workbook not found at "${this.filePath}". Run "npm run seed" to create a sample file.`,
        );
      }
      throw new DataSourceError("Could not open the local workbook.", { cause: error });
    }

    const worksheet = this.worksheetName
      ? workbook.getWorksheet(this.worksheetName)
      : workbook.worksheets[0];
    if (!worksheet) {
      throw new DataSourceError(`Worksheet "${this.worksheetName ?? "(first)"}" was not found.`);
    }

    let dirty = this.ensureIdColumn(worksheet);
    const { header, rows } = readWorksheet(worksheet);
    const cols = mapColumns(header);

    // Give rows typed straight into Excel (or copy-pasted duplicates) their own ID.
    const blank = rows.map((row) => isBlankRow(row, cols));
    const repaired = assignMissingIds(
      rows.map((row) => parseIdCell(row[cols.id])),
      blank,
    );
    for (const position of repaired.changed) {
      worksheet.getCell(position + 2, cols.id + 1).value = repaired.ids[position];
      rows[position][cols.id] = repaired.ids[position];
      dirty = true;
    }

    // Blank rows keep a null ID so they are never matched.
    const ids = repaired.ids.map((id, i) => (blank[i] ? null : id));
    return { workbook, worksheet, cols, rows, ids, dirty };
  }

  /** Inserts an `ID` column at the start of the sheet if the workbook does not have one yet. */
  private ensureIdColumn(worksheet: ExcelJS.Worksheet): boolean {
    const { header } = readWorksheet(worksheet);
    if (findIdColumn(header) >= 0) return false;
    worksheet.spliceColumns(1, 0, [COLUMN_NAMES.id]);
    return true;
  }

  /** Reuses the first blank row (if any) so new entries never leave gaps. */
  private firstFreePosition(sheet: Sheet): number {
    const blank = sheet.rows.findIndex((row) => isBlankRow(row, sheet.cols));
    return blank >= 0 ? blank : sheet.rows.length;
  }

  private writeRow(sheet: Sheet, position: number, values: (string | number | null)[]) {
    const rowNumber = position + 2;
    values.forEach((value, c) => {
      if (value === null) return;
      sheet.worksheet.getCell(rowNumber, c + 1).value = value;
    });
    const dateCell = sheet.worksheet.getCell(rowNumber, sheet.cols.date + 1);
    const durationCell = sheet.worksheet.getCell(rowNumber, sheet.cols.duration + 1);
    dateCell.numFmt = this.columnFormat(sheet, sheet.cols.date, rowNumber) ?? DEFAULT_DATE_FORMAT;
    durationCell.numFmt =
      this.columnFormat(sheet, sheet.cols.duration, rowNumber) ?? DEFAULT_DURATION_FORMAT;
    sheet.dirty = true;
  }

  /** Number format already used by other rows of this column, so new cells look the same. */
  private columnFormat(sheet: Sheet, column: number, exceptRow: number): string | undefined {
    for (let r = 2; r <= sheet.worksheet.rowCount; r++) {
      if (r === exceptRow) continue;
      const format = sheet.worksheet.getCell(r, column + 1).numFmt;
      if (format && format !== "General") return format;
    }
    return undefined;
  }

  private async save(workbook: ExcelJS.Workbook) {
    try {
      await workbook.xlsx.writeFile(this.filePath);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code === "EBUSY" || code === "EPERM") {
        throw new DataSourceError(
          "The workbook is open in another program. Close it in Excel and try again.",
          { cause: error },
        );
      }
      throw new DataSourceError("Could not save the local workbook.", { cause: error });
    }
  }
}
