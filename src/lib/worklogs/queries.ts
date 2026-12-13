import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import {
  getRepository,
  getSharedWorkbook,
  getSharedWorkbookStore,
  AuthRequiredError,
  DataSourceError,
  NotFoundError,
  type SharedWorkbook,
} from "@/lib/data";
import { compareNewestFirst } from "./stats";
import type { WorkLog } from "./schema";

export type QueryResult<T> = ({ ok: true } & T) | { ok: false; error: string };

/**
 * Runs a read at request time (workbooks can change at any moment, also outside this app).
 * Known data-source problems (no access, workbook missing or locked…) come back as a message to show.
 */
async function run<T>(read: () => Promise<T>): Promise<QueryResult<T>> {
  await connection();
  try {
    return { ok: true, ...(await read()) };
  } catch (error) {
    if (error instanceof AuthRequiredError) redirect("/signin?expired=1");
    if (error instanceof DataSourceError || error instanceof NotFoundError) {
      return { ok: false, error: error.message };
    }
    throw error;
  }
}

/** The signed-in user's own work logs, newest first. Deduplicated per request. */
export const getWorkLogs = cache(() =>
  run(async () => {
    const logs = await (await getRepository()).list();
    return { logs: logs.sort(compareNewestFirst) };
  }),
);

/** Workbooks teammates shared with the user (as added under "Shared with me"). */
export const getSharedWorkbooks = cache(() =>
  run(async () => ({ workbooks: await (await getSharedWorkbookStore()).list() })),
);

/** A teammate's workbook and its entries, read-only. */
export const getSharedWorkLogs = cache((id: string) =>
  run(async (): Promise<{ workbook: SharedWorkbook; logs: WorkLog[] }> => {
    const { workbook, reader } = await getSharedWorkbook(id);
    const logs = await reader.list();
    return { workbook, logs: logs.sort(compareNewestFirst) };
  }),
);
