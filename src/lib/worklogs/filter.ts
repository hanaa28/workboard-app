import type { WorkLog } from "./schema";

export type SortDirection = "desc" | "asc";

export type WorkLogFilters = {
  search: string;
  /** Inclusive ISO dates; either end may be open. */
  from?: string;
  to?: string;
  sort: SortDirection;
};

/** Applies text search, date range and date sorting (ties broken by ID). */
export function filterWorkLogs(logs: readonly WorkLog[], filters: WorkLogFilters): WorkLog[] {
  const query = filters.search.trim().toLowerCase();
  const direction = filters.sort === "asc" ? 1 : -1;

  return logs
    .filter((log) => {
      if (query && !log.description.toLowerCase().includes(query)) return false;
      if (filters.from && log.date < filters.from) return false;
      if (filters.to && log.date > filters.to) return false;
      return true;
    })
    .sort((a, b) => {
      if (a.date !== b.date) return (a.date < b.date ? -1 : 1) * direction;
      return (a.id - b.id) * direction;
    });
}

export function paginate<T>(items: readonly T[], page: number, pageSize: number) {
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const current = Math.min(Math.max(1, page), pageCount);
  const start = (current - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    page: current,
    pageCount,
    start: items.length === 0 ? 0 : start + 1,
    end: Math.min(start + pageSize, items.length),
  };
}
