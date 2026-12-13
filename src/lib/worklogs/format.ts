import { format, parseISO } from "date-fns";

/** `90` → `1h 30m`, `60` → `1h`, `45` → `45m`. */
export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/** `90` → `1.5`, used for "total hours" figures. */
export function formatHours(minutes: number): string {
  const hours = minutes / 60;
  return Number.isInteger(hours) ? String(hours) : hours.toFixed(1);
}

/** `2026-12-13` → `Sun, Dec 13, 2026`. */
export function formatDateLong(iso: string): string {
  return format(parseISO(iso), "EEE, MMM d, yyyy");
}

/** `2026-12-13` → `Dec 13, 2026`. */
export function formatDateShort(iso: string): string {
  return format(parseISO(iso), "MMM d, yyyy");
}

/** Local `Date` → `yyyy-mm-dd`. */
export function toIsoDate(date: Date): string {
  return format(date, "yyyy-MM-dd");
}
