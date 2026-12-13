import { describe, expect, it } from "vitest";
import { filterWorkLogs, paginate } from "./filter";
import { formatDuration, formatHours } from "./format";
import { formValuesToInput, workLogFormSchema, workLogInputSchema, type WorkLog } from "./schema";
import { computeStats, recentLogs, todayIso } from "./stats";

const logs: WorkLog[] = [
  { id: 1, description: "Planning", date: "2026-12-07", durationMinutes: 60 }, // Monday
  { id: 2, description: "Code review", date: "2026-12-10", durationMinutes: 90 },
  { id: 3, description: "Deploy", date: "2026-12-13", durationMinutes: 30 }, // Sunday
  { id: 4, description: "Bug fixing", date: "2026-12-13", durationMinutes: 45 },
  { id: 5, description: "Old task", date: "2026-11-30", durationMinutes: 120 },
];

describe("computeStats", () => {
  it("sums total, current week (Mon–Sun) and today", () => {
    expect(computeStats(logs, "2026-12-13")).toEqual({
      totalMinutes: 345,
      weekMinutes: 225,
      todayMinutes: 75,
    });
  });

  it("handles an empty log", () => {
    expect(computeStats([], "2026-12-13")).toEqual({ totalMinutes: 0, weekMinutes: 0, todayMinutes: 0 });
  });
});

describe("recentLogs", () => {
  it("returns the newest entries, later IDs first within a day", () => {
    expect(recentLogs(logs, 3).map((l) => l.id)).toEqual([4, 3, 2]);
  });
});

describe("todayIso", () => {
  it("uses the given time zone", () => {
    const instant = new Date("2026-12-13T23:30:00Z");
    expect(todayIso("UTC", instant)).toBe("2026-12-13");
    expect(todayIso("Africa/Cairo", instant)).toBe("2026-12-14");
  });
});

describe("filterWorkLogs", () => {
  it("searches descriptions case-insensitively", () => {
    expect(filterWorkLogs(logs, { search: "CODE", sort: "desc" }).map((l) => l.id)).toEqual([2]);
  });

  it("filters by an inclusive date range", () => {
    const result = filterWorkLogs(logs, { search: "", from: "2026-12-07", to: "2026-12-10", sort: "asc" });
    expect(result.map((l) => l.id)).toEqual([1, 2]);
  });

  it("sorts by date in both directions", () => {
    expect(filterWorkLogs(logs, { search: "", sort: "asc" }).map((l) => l.id)).toEqual([5, 1, 2, 3, 4]);
    expect(filterWorkLogs(logs, { search: "", sort: "desc" }).map((l) => l.id)).toEqual([4, 3, 2, 1, 5]);
  });
});

describe("paginate", () => {
  it("clamps the page and reports the visible range", () => {
    const items = Array.from({ length: 23 }, (_, i) => i);
    expect(paginate(items, 3, 10)).toMatchObject({ page: 3, pageCount: 3, start: 21, end: 23 });
    expect(paginate(items, 9, 10).page).toBe(3);
    expect(paginate([], 1, 10)).toMatchObject({ page: 1, pageCount: 1, start: 0, end: 0 });
  });
});

describe("validation", () => {
  it("requires every field", () => {
    const result = workLogInputSchema.safeParse({ description: "  ", date: "", durationMinutes: 0 });
    expect(result.success).toBe(false);
    const paths = result.error!.issues.map((i) => i.path[0]);
    expect(paths).toEqual(expect.arrayContaining(["description", "date", "durationMinutes"]));
  });

  it("rejects impossible dates and durations over 24h", () => {
    expect(workLogInputSchema.safeParse({ description: "x", date: "2026-02-30", durationMinutes: 30 }).success).toBe(false);
    expect(workLogInputSchema.safeParse({ description: "x", date: "2026-02-28", durationMinutes: 1441 }).success).toBe(false);
  });

  it("converts form hours/minutes to minutes", () => {
    const values = { description: " Review ", date: "2026-12-13", hours: 1, minutes: 30 };
    expect(workLogFormSchema.safeParse(values).success).toBe(true);
    expect(formValuesToInput(values)).toEqual({ description: "Review", date: "2026-12-13", durationMinutes: 90 });
  });

  it("rejects a zero duration in the form", () => {
    const result = workLogFormSchema.safeParse({ description: "x", date: "2026-12-13", hours: 0, minutes: 0 });
    expect(result.success).toBe(false);
  });
});

describe("format", () => {
  it("formats durations and hours", () => {
    expect(formatDuration(90)).toBe("1h 30m");
    expect(formatDuration(60)).toBe("1h");
    expect(formatDuration(45)).toBe("45m");
    expect(formatHours(90)).toBe("1.5");
    expect(formatHours(120)).toBe("2");
  });
});
