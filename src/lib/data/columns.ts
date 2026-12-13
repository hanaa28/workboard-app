import type { WorkLog, WorkLogInput } from "@/lib/worklogs/schema";
import {
  isBlankCell,
  isoDateToSerial,
  minutesToDayFraction,
  parseDateCell,
  parseDurationCell,
  parseIdCell,
} from "./excel-serial";
import { DataSourceError } from "./errors";

/** Header names in the workbook (matched case-insensitively, ignoring surrounding spaces). */
export const COLUMN_NAMES = {
  id: "ID",
  description: "Description",
  date: "Date",
  duration: "Duration",
} as const;

export const DEFAULT_DATE_FORMAT = "yyyy-mm-dd";
export const DEFAULT_DURATION_FORMAT = "[h]:mm";

export type ColumnMap = {
  id: number;
  description: number;
  date: number;
  duration: number;
  /** Total number of columns in the table. */
  width: number;
};

const normalize = (value: unknown) => String(value ?? "").trim().toLowerCase();

/** Index of the ID column in a header row, or -1. */
export function findIdColumn(header: readonly unknown[]): number {
  return header.findIndex((h) => normalize(h) === normalize(COLUMN_NAMES.id));
}

/**
 * Maps header names to column positions. Throws a readable error if a required column is missing.
 * With `idRequired: false` (read-only views) a missing ID column is reported as `id: -1`.
 */
export function mapColumns(header: readonly unknown[], { idRequired = true } = {}): ColumnMap {
  const find = (name: string) => header.findIndex((h) => normalize(h) === normalize(name));
  const map = {
    id: find(COLUMN_NAMES.id),
    description: find(COLUMN_NAMES.description),
    date: find(COLUMN_NAMES.date),
    duration: find(COLUMN_NAMES.duration),
    width: header.length,
  };
  const required = idRequired
    ? (["id", "description", "date", "duration"] as const)
    : (["description", "date", "duration"] as const);
  const missing = required.filter((key) => map[key] < 0).map((key) => COLUMN_NAMES[key]);
  if (missing.length > 0) {
    throw new DataSourceError(
      `The worksheet is missing the column(s): ${missing.join(", ")}. Expected headers: Description, Date, Duration.`,
    );
  }
  return map;
}

/** True when the header row has the Description, Date and Duration columns. */
export function hasWorkLogHeaders(header: readonly unknown[]): boolean {
  const names = header.map(normalize);
  return [COLUMN_NAMES.description, COLUMN_NAMES.date, COLUMN_NAMES.duration].every((name) =>
    names.includes(normalize(name)),
  );
}

/** A row counts as blank when all of its work-log cells are empty (the ID alone does not count). */
export function isBlankRow(row: readonly unknown[], cols: ColumnMap): boolean {
  return isBlankCell(row[cols.description]) && isBlankCell(row[cols.date]) && isBlankCell(row[cols.duration]);
}

/** Converts a raw row to a WorkLog. Rows without an ID are skipped by the caller. */
export function rowToWorkLog(row: readonly unknown[], cols: ColumnMap): WorkLog | null {
  const id = parseIdCell(row[cols.id]);
  if (id === null) return null;
  return {
    id,
    description: String(row[cols.description] ?? "").trim(),
    date: parseDateCell(row[cols.date]) ?? "",
    durationMinutes: parseDurationCell(row[cols.duration]) ?? 0,
  };
}

/**
 * Builds the cell values for a row. Columns the app does not own are set to `null`,
 * which Excel/Graph treat as "leave unchanged" on update.
 */
export function workLogToRow(
  input: WorkLogInput,
  cols: ColumnMap,
  id: number | null,
): (string | number | null)[] {
  const row: (string | number | null)[] = new Array(cols.width).fill(null);
  row[cols.id] = id;
  row[cols.description] = input.description;
  row[cols.date] = isoDateToSerial(input.date);
  row[cols.duration] = minutesToDayFraction(input.durationMinutes);
  return row;
}
