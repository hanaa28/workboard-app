import { z } from "zod";
import { DataSourceError } from "../errors";
import { GraphError, toDataSourceError, type GraphClient } from "./graph-client";
import { encodeDrivePath, resolveShareLink } from "./workbook-locator";

const sharedWorkbookSchema = z.object({
  id: z.string().min(1),
  driveId: z.string().min(1),
  itemId: z.string().min(1),
  shareUrl: z.string().url(),
  name: z.string(),
  owner: z.string().optional(),
  addedAt: z.string(),
});

export type SharedWorkbook = z.infer<typeof sharedWorkbookSchema>;

const MAX_SHARED_WORKBOOKS = 50;

/** Adds or refreshes an entry (one entry per file), newest first. */
export function upsertSharedWorkbook(list: readonly SharedWorkbook[], entry: SharedWorkbook): SharedWorkbook[] {
  return [entry, ...list.filter((item) => item.id !== entry.id)].slice(0, MAX_SHARED_WORKBOOKS);
}

export function removeSharedWorkbook(list: readonly SharedWorkbook[], id: string): SharedWorkbook[] {
  return list.filter((item) => item.id !== id);
}

/** Reads the stored list, ignoring anything that doesn't look like a valid entry. */
export function parseSharedWorkbooks(json: string): SharedWorkbook[] {
  try {
    const value: unknown = JSON.parse(json);
    if (!Array.isArray(value)) return [];
    return value.flatMap((item) => {
      const parsed = sharedWorkbookSchema.safeParse(item);
      return parsed.success ? [parsed.data] : [];
    });
  } catch {
    return [];
  }
}

/**
 * The workbooks a user has added under "Shared with me". Stored as a small JSON file next to
 * the user's own workbook in their OneDrive, so it follows them across devices and needs no
 * database. Needs `Files.ReadWrite` (own file) and `Files.Read.All` (to resolve share links).
 */
export class SharedWorkbookStore {
  constructor(
    private readonly client: GraphClient,
    /** OneDrive path of the JSON file, e.g. `WorkBoard/shared-workbooks.json`. */
    private readonly filePath: string,
  ) {}

  private get contentPath() {
    return `/me/drive/root:/${encodeDrivePath(this.filePath)}:/content`;
  }

  async list(): Promise<SharedWorkbook[]> {
    try {
      const data = await this.client.download(this.contentPath);
      return parseSharedWorkbooks(new TextDecoder().decode(data));
    } catch (error) {
      if (error instanceof GraphError && error.status === 404) return [];
      throw toDataSourceError(error);
    }
  }

  async get(id: string): Promise<SharedWorkbook | undefined> {
    return (await this.list()).find((item) => item.id === id);
  }

  /** Resolves the link (checks the user can open it and that it's a workbook), then saves it. */
  async add(shareUrl: string): Promise<SharedWorkbook> {
    let entry: SharedWorkbook;
    try {
      const item = await resolveShareLink(this.client, shareUrl);
      entry = {
        id: item.itemId,
        driveId: item.driveId,
        itemId: item.itemId,
        shareUrl,
        name: item.name,
        owner: item.owner,
        addedAt: new Date().toISOString(),
      };
    } catch (error) {
      if (error instanceof GraphError && (error.status === 400 || error.status === 404 || error.status === 403)) {
        throw new DataSourceError(
          "This link couldn't be opened. Check that it's a OneDrive/SharePoint share link and that it's shared with you.",
          { cause: error },
        );
      }
      throw toDataSourceError(error);
    }
    await this.save(upsertSharedWorkbook(await this.list(), entry));
    return entry;
  }

  async remove(id: string): Promise<void> {
    await this.save(removeSharedWorkbook(await this.list(), id));
  }

  private async save(list: SharedWorkbook[]) {
    try {
      await this.client.put(this.contentPath, JSON.stringify(list, null, 2), "application/json");
    } catch (error) {
      throw toDataSourceError(error);
    }
  }
}
