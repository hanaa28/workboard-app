import { DataSourceError } from "../errors";
import { createTemplateWorkbook, XLSX_CONTENT_TYPE } from "../xlsx";
import { GraphError, type GraphClient } from "./graph-client";

export type WorkbookLocation = { driveId: string; itemId: string };

export type DriveItemInfo = WorkbookLocation & {
  name: string;
  /** Display name of the person who created the file (the owner, for personal OneDrive files). */
  owner?: string;
};

type DriveItem = {
  id: string;
  name: string;
  file?: unknown;
  parentReference: { driveId: string };
  createdBy?: { user?: { displayName?: string } };
};

const ITEM_FIELDS = "$select=id,name,file,parentReference,createdBy";

/** Encodes each segment of a OneDrive path (`WorkBoard/Work Log.xlsx` → `WorkBoard/Work%20Log.xlsx`). */
export function encodeDrivePath(path: string): string {
  return path
    .split("/")
    .filter(Boolean)
    .map(encodeURIComponent)
    .join("/");
}

/** Encodes a sharing URL as a Graph share id: `u!` + unpadded base64url. */
export function encodeShareUrl(url: string): string {
  return "u!" + Buffer.from(url, "utf8").toString("base64url");
}

function toInfo(item: DriveItem): DriveItemInfo {
  return {
    driveId: item.parentReference.driveId,
    itemId: item.id,
    name: item.name,
    owner: item.createdBy?.user?.displayName,
  };
}

/**
 * Finds the signed-in user's workbook at a fixed path in their own OneDrive and creates it
 * (with the header row) if it doesn't exist. Needs only `Files.ReadWrite`.
 */
export async function locateOwnWorkbook(client: GraphClient, path: string): Promise<DriveItemInfo> {
  const itemPath = `/me/drive/root:/${encodeDrivePath(path)}`;
  try {
    return toInfo(await client.get<DriveItem>(`${itemPath}?${ITEM_FIELDS}`));
  } catch (error) {
    if (!(error instanceof GraphError) || error.status !== 404) throw error;
  }

  try {
    // Missing folders on the path are created automatically. `fail` never overwrites a file
    // created at the same moment by another tab.
    const created = await client.put<DriveItem>(
      `${itemPath}:/content?@microsoft.graph.conflictBehavior=fail`,
      new Uint8Array(await createTemplateWorkbook()),
      XLSX_CONTENT_TYPE,
    );
    return toInfo(created);
  } catch (error) {
    if (error instanceof GraphError && error.status === 409) {
      return toInfo(await client.get<DriveItem>(`${itemPath}?${ITEM_FIELDS}`));
    }
    throw error;
  }
}

/** Resolves a OneDrive/SharePoint share link to the shared workbook. Needs `Files.Read.All`. */
export async function resolveShareLink(client: GraphClient, shareUrl: string): Promise<DriveItemInfo> {
  const item = await client.get<DriveItem>(`/shares/${encodeShareUrl(shareUrl)}/driveItem?${ITEM_FIELDS}`);
  if (!item.file || !item.name.toLowerCase().endsWith(".xlsx")) {
    throw new DataSourceError("This link doesn't point to an Excel workbook (.xlsx).");
  }
  return toInfo(item);
}
