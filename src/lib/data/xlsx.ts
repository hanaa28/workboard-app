import ExcelJS from "exceljs";
import type { WorkLog } from "@/lib/worklogs/schema";
import {
  COLUMN_NAMES,
  DEFAULT_DATE_FORMAT,
  DEFAULT_DURATION_FORMAT,
  hasWorkLogHeaders,
  isBlankRow,
  mapColumns,
} from "./columns";
import { DataSourceError } from "./errors";
import { parseDateCell, parseDurationCell, parseIdCell } from "./excel-serial";
import { assignMissingIds } from "./ids";

export const XLSX_CONTENT_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** Unwraps exceljs cell objects (formulas, rich text, hyperlinks) to plain values. */
export function cellValue(value: ExcelJS.CellValue): unknown {
  if (value && typeof value === "object" && !(value instanceof Date)) {
    if ("result" in value) return value.result;
    if ("richText" in value) return value.richText.map((t) => t.text).join("");
    if ("text" in value) return value.text;
  }
  return value;
}

/** Reads a worksheet as a header row plus data rows of plain values. */
export function readWorksheet(worksheet: ExcelJS.Worksheet): { header: unknown[]; rows: unknown[][] } {
  const width = worksheet.columnCount;
  const read = (rowNumber: number) =>
    Array.from({ length: width }, (_, c) => cellValue(worksheet.getCell(rowNumber, c + 1).value));

  const header = read(1);
  const rows: unknown[][] = [];
  for (let r = 2; r <= worksheet.rowCount; r++) rows.push(read(r));
  return { header, rows };
}

/** An empty work log workbook (header row only), used when a user has no workbook yet. */
export async function createTemplateWorkbook(): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "WorkBoard";
  const sheet = workbook.addWorksheet("WorkLog");
  sheet.columns = [
    { header: COLUMN_NAMES.id, key: "id", width: 8 },
    { header: COLUMN_NAMES.description, key: "description", width: 60 },
    { header: COLUMN_NAMES.date, key: "date", width: 14, style: { numFmt: DEFAULT_DATE_FORMAT } },
    { header: COLUMN_NAMES.duration, key: "duration", width: 12, style: { numFmt: DEFAULT_DURATION_FORMAT } },
  ];
  sheet.getRow(1).font = { bold: true };
  sheet.views = [{ state: "frozen", ySplit: 1 }];
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

/**
 * Parses a downloaded workbook for read-only viewing. Picks the named worksheet, or the first
 * one with Description/Date/Duration headers. Never modifies the file: rows without an ID get
 * a temporary one so the UI can list them.
 */
export async function parseWorkLogWorkbook(data: ArrayBuffer, worksheetName?: string): Promise<WorkLog[]> {
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(data);
  } catch (error) {
    throw new DataSourceError("This file could not be opened as an Excel workbook (.xlsx).", { cause: error });
  }

  const worksheet = worksheetName
    ? workbook.getWorksheet(worksheetName)
    : workbook.worksheets.find((ws) => hasWorkLogHeaders(readWorksheet(ws).header));
  if (!worksheet) {
    throw new DataSourceError(
      "No worksheet with Description, Date and Duration columns was found in this workbook.",
    );
  }

  const { header, rows } = readWorksheet(worksheet);
  const cols = mapColumns(header, { idRequired: false });
  const blank = rows.map((row) => isBlankRow(row, cols));
  const { ids } = assignMissingIds(
    rows.map((row) => (cols.id >= 0 ? parseIdCell(row[cols.id]) : null)),
    blank,
  );

  return rows.flatMap((row, i) =>
    blank[i]
      ? []
      : [
          {
            id: ids[i] as number,
            description: String(row[cols.description] ?? "").trim(),
            date: parseDateCell(row[cols.date]) ?? "",
            durationMinutes: parseDurationCell(row[cols.duration]) ?? 0,
          },
        ],
  );
}
