import { addDays, format, parseISO, startOfWeek } from "date-fns";
import type { WorkLog } from "./schema";

export type DashboardStats = {
  totalMinutes: number;
  weekMinutes: number;
  todayMinutes: number;
};

/** Sums durations for all time, the current week (Mon–Sun) and today. `today` is `yyyy-mm-dd`. */
export function computeStats(logs: readonly WorkLog[], today: string): DashboardStats {
  const weekStart = format(startOfWeek(parseISO(today), { weekStartsOn: 1 }), "yyyy-MM-dd");
  const weekEnd = format(addDays(parseISO(weekStart), 6), "yyyy-MM-dd");

  let totalMinutes = 0;
  let weekMinutes = 0;
  let todayMinutes = 0;
  for (const log of logs) {
    totalMinutes += log.durationMinutes;
    if (log.date >= weekStart && log.date <= weekEnd) weekMinutes += log.durationMinutes;
    if (log.date === today) todayMinutes += log.durationMinutes;
  }
  return { totalMinutes, weekMinutes, todayMinutes };
}

/** Newest first: by date, then by ID (later entries first within the same day). */
export function compareNewestFirst(a: WorkLog, b: WorkLog): number {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1;
  return b.id - a.id;
}

export function recentLogs(logs: readonly WorkLog[], count: number): WorkLog[] {
  return [...logs].sort(compareNewestFirst).slice(0, count);
}

/** Today's date (`yyyy-mm-dd`) in the given IANA time zone, or the server's zone. */
export function todayIso(timeZone?: string, now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timeZone || undefined,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
