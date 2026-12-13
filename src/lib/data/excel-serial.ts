/**
 * Conversions between Excel cell values and the app's domain values.
 *
 * Excel stores dates as a serial number of days since 1899-12-30 and times
 * (durations) as a fraction of a day. All maths here is done in UTC so the
 * server's time zone never shifts a date by one day.
 */

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const MINUTES_PER_DAY = 24 * 60;
const EXCEL_EPOCH_MS = Date.UTC(1899, 11, 30);
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})/;
const DMY_DATE = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/;
const TIME_TEXT = /^(\d{1,3}):(\d{1,2})(?::(\d{1,2}))?$/;

export function serialToIsoDate(serial: number): string {
  const ms = EXCEL_EPOCH_MS + Math.floor(serial) * MS_PER_DAY;
  return new Date(ms).toISOString().slice(0, 10);
}

export function isoDateToSerial(iso: string): number {
  const match = ISO_DATE.exec(iso);
  if (!match) throw new Error(`Invalid ISO date: ${iso}`);
  const [, y, m, d] = match;
  return Math.round((Date.UTC(+y, +m - 1, +d) - EXCEL_EPOCH_MS) / MS_PER_DAY);
}

export function dayFractionToMinutes(fraction: number): number {
  return Math.round(fraction * MINUTES_PER_DAY);
}

export function minutesToDayFraction(minutes: number): number {
  return minutes / MINUTES_PER_DAY;
}

/** Reads a Date cell. Accepts serial numbers, JS Dates (exceljs) and common text formats. */
export function parseDateCell(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number" && Number.isFinite(value)) {
    return serialToIsoDate(value);
  }
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  if (typeof value === "string") {
    const text = value.trim();
    const iso = ISO_DATE.exec(text);
    if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
    const dmy = DMY_DATE.exec(text);
    if (dmy) {
      const [, d, m, y] = dmy;
      return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
    }
    const numeric = Number(text);
    if (text !== "" && Number.isFinite(numeric)) return serialToIsoDate(numeric);
  }
  return null;
}

/** Reads a Duration cell (Excel time). Returns whole minutes. */
export function parseDurationCell(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number" && Number.isFinite(value)) {
    return dayFractionToMinutes(value);
  }
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    // exceljs returns time-formatted cells as a Date relative to the Excel epoch.
    return Math.round((value.getTime() - EXCEL_EPOCH_MS) / 60000);
  }
  if (typeof value === "string") {
    const text = value.trim();
    const time = TIME_TEXT.exec(text);
    if (time) return Number(time[1]) * 60 + Number(time[2]) + Math.round(Number(time[3] ?? 0) / 60);
    const numeric = Number(text);
    if (text !== "" && Number.isFinite(numeric)) return dayFractionToMinutes(numeric);
  }
  return null;
}

/** Reads an ID cell. Returns a positive integer or null. */
export function parseIdCell(value: unknown): number | null {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value.trim()) : NaN;
  return Number.isInteger(n) && n > 0 ? n : null;
}

export function isBlankCell(value: unknown): boolean {
  return value === null || value === undefined || (typeof value === "string" && value.trim() === "");
}
