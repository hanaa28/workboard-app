import type { WorkLog } from "@/lib/worklogs/schema";
import type { WorkLogReader } from "../repository";
import { parseWorkLogWorkbook } from "../xlsx";
import { toDataSourceError, type GraphClient } from "./graph-client";
import type { WorkbookLocation } from "./workbook-locator";

/**
 * Read-only access to a teammate's workbook. The file is downloaded and parsed instead of
 * opened through the Excel API, so it works with view-only sharing and `Files.Read.All`,
 * and the workbook is never modified.
 */
export class SharedWorkbookReader implements WorkLogReader {
  constructor(
    private readonly client: GraphClient,
    private readonly location: WorkbookLocation,
  ) {}

  async list(): Promise<WorkLog[]> {
    try {
      const { driveId, itemId } = this.location;
      const data = await this.client.download(
        `/drives/${encodeURIComponent(driveId)}/items/${encodeURIComponent(itemId)}/content`,
      );
      return await parseWorkLogWorkbook(data);
    } catch (error) {
      throw toDataSourceError(error);
    }
  }
}
