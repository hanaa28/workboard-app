import type { WorkLog, WorkLogInput } from "@/lib/worklogs/schema";

/** Read access to a work log (used on its own for workbooks shared with the user as view-only). */
export interface WorkLogReader {
  list(): Promise<WorkLog[]>;
}

/**
 * Storage for the signed-in user's own work log. The UI and Server Actions only depend on
 * this interface; the Excel location (OneDrive via Graph, or a local file) is an
 * implementation detail.
 */
export interface WorkLogRepository extends WorkLogReader {
  create(input: WorkLogInput): Promise<WorkLog>;
  /** Throws `NotFoundError` if no row has this ID. */
  update(id: number, input: WorkLogInput): Promise<WorkLog>;
  /** Throws `NotFoundError` if no row has this ID. */
  remove(id: number): Promise<void>;
}
