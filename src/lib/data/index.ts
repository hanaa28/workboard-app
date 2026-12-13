import "server-only";
import path from "node:path";
import { headers } from "next/headers";
import { getToken } from "next-auth/jwt";
import { config } from "@/lib/config";
import type { WorkLogReader, WorkLogRepository } from "./repository";
import { AuthRequiredError, DataSourceError, NotFoundError } from "./errors";
import { GraphClient } from "./graph/graph-client";
import { GraphWorkLogRepository } from "./graph/graph-worklog-repository";
import { SharedWorkbookReader } from "./graph/shared-workbook-reader";
import { SharedWorkbookStore, type SharedWorkbook } from "./graph/shared-workbook-store";
import { locateOwnWorkbook } from "./graph/workbook-locator";
import { LocalWorkLogRepository } from "./local/local-worklog-repository";

let localRepository: LocalWorkLogRepository | undefined;

/** The signed-in user's own work log (read and write). */
export async function getRepository(): Promise<WorkLogRepository> {
  if (config.dataSource === "local") {
    localRepository ??= new LocalWorkLogRepository(
      path.resolve(/* turbopackIgnore: true */ process.cwd(), config.localWorkbookPath),
      config.workbook.worksheetName,
    );
    return localRepository;
  }
  const client = await getGraphClient();
  return new GraphWorkLogRepository(client, {
    locate: () => locateOwnWorkbook(client, config.workbook.path),
    worksheetName: config.workbook.worksheetName,
    tableName: config.workbook.tableName,
  });
}

/** The list of workbooks teammates shared with the signed-in user. */
export async function getSharedWorkbookStore(): Promise<SharedWorkbookStore> {
  if (config.dataSource !== "graph") {
    throw new DataSourceError("Shared workbooks are only available when connected to Microsoft 365.");
  }
  return new SharedWorkbookStore(await getGraphClient(), config.workbook.sharedListPath);
}

/** A teammate's workbook, read-only. Throws `NotFoundError` if it isn't in the user's list. */
export async function getSharedWorkbook(id: string): Promise<{ workbook: SharedWorkbook; reader: WorkLogReader }> {
  const client = await getGraphClient();
  const workbook = await new SharedWorkbookStore(client, config.workbook.sharedListPath).get(id);
  if (!workbook) throw new NotFoundError("This shared workbook isn't in your list.");
  return { workbook, reader: new SharedWorkbookReader(client, workbook) };
}

async function getGraphClient(): Promise<GraphClient> {
  return new GraphClient(await getAccessToken());
}

/**
 * Reads the Microsoft Graph access token from the encrypted session cookie.
 * The token is refreshed by the proxy (see `src/proxy.ts`) before it expires.
 */
async function getAccessToken(): Promise<string> {
  const req = { headers: await headers() };
  const secret = process.env.AUTH_SECRET;
  const token =
    (await getToken({ req, secret, secureCookie: true })) ??
    (await getToken({ req, secret, secureCookie: false }));

  const expired = token?.expiresAt !== undefined && token.expiresAt * 1000 <= Date.now();
  if (!token?.accessToken || token.error || expired) throw new AuthRequiredError();
  return token.accessToken;
}

export type { SharedWorkbook } from "./graph/shared-workbook-store";
export { AuthRequiredError, DataSourceError, NotFoundError } from "./errors";
