import "server-only";

const workbookPath = (process.env.WORKBOOK_PATH || "WorkBoard/WorkLog.xlsx").replace(/^\/+/, "");
const workbookFolder = workbookPath.includes("/") ? workbookPath.slice(0, workbookPath.lastIndexOf("/")) : "";

/** Server configuration read from environment variables (see `.env.example`). */
export const config = {
  /** `graph` (each user's OneDrive, default) or `local` (an .xlsx file on disk, no sign-in). */
  dataSource: process.env.DATA_SOURCE === "local" ? "local" : "graph",
  localWorkbookPath: process.env.LOCAL_WORKBOOK_PATH ?? "data/worklog.xlsx",
  workbook: {
    /** Path of each user's own workbook in their OneDrive. Created if missing. */
    path: workbookPath,
    /** Where the list of workbooks shared with the user is kept (next to their workbook). */
    sharedListPath: `${workbookFolder ? `${workbookFolder}/` : ""}shared-workbooks.json`,
    worksheetName: process.env.WORKSHEET_NAME || undefined,
    tableName: process.env.TABLE_NAME || "WorkLog",
  },
  /** IANA time zone used for "today" and "this week" on the dashboard. Defaults to the server's. */
  timeZone: process.env.APP_TIME_ZONE || undefined,
} as const;

export const isAuthEnabled = config.dataSource === "graph";
/** Viewing teammates' workbooks needs Microsoft Graph (not available with a local file). */
export const isSharingEnabled = isAuthEnabled;
