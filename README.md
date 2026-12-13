# WorkBoard â€“ Daily Work Log

A web app for logging daily work. Each team member keeps their work log in **their own Excel workbook in their
OneDrive**. Everything they add, edit or delete in the app is written straight back to that workbook. Teammates can
share their workbook with each other as view-only and see it in the app under **Shared with me**.

- **Dashboard**: total hours, hours this week, hours today, and the most recent entries
- **Work Logs**: a table with search, a date-range filter with presets, sorting by date, pagination, and edit/delete
- **Add Work Log**: a validated form with Description, Date and Duration
- **Shared with me**: teammates' workbooks, added by share link, with the same stats and table, read-only

Stack: Next.js 16 (App Router, Server Actions), TypeScript, Tailwind CSS v4, shadcn/ui, Auth.js (Microsoft Entra ID),
the Microsoft Graph Excel API, and exceljs.

---

## Quick start (local workbook, no Microsoft account needed)

```bash
npm install
echo DATA_SOURCE=local > .env.local
npm run seed          # creates data/worklog.xlsx with sample rows
npm run dev           # http://localhost:3000
```

Open `data/worklog.xlsx` in Excel to see your changes. Close it in Excel before saving from the app, because Windows locks
open files. "Shared with me" is only available with Microsoft 365.

## Connecting to Microsoft 365

### How workbooks work

- **Your own workbook** lives in your OneDrive at `WorkBoard/WorkLog.xlsx` (set with `WORKBOOK_PATH`).
  On first sign-in, if it doesn't exist, the app creates it with the headers **ID, Description, Date, Duration**.
  - To use a workbook you already have, move or rename it to that path. It needs a header row with Description, Date and
    Duration (in any order). On first use the app turns the data into an Excel Table and adds an **ID** column numbered 1..n.
  - Every entry is identified by its ID, never by its row position, so sorting or inserting rows in Excel is safe.
    Rows typed straight into Excel get an ID automatically. Please don't edit or delete the ID column.
  - **Duration** is an Excel time value (for example `1:30`), written with the `[h]:mm` format.

### Permissions: least privilege

| Delegated permission | Why it's needed |
|---|---|
| `openid`, `profile`, `email`, `offline_access` | Sign-in, and staying signed in (refresh token) |
| `User.Read` | Your name and photo |
| `Files.ReadWrite` | Read, create and edit files in **your own OneDrive only** |
| `Files.Read.All` | **Read-only** access to workbooks others have shared with you |

The app never asks for `Files.ReadWrite.All`, so it can't write anywhere except the signed-in user's own OneDrive.
On top of that, Microsoft 365 enforces each user's actual access: a teammate with a view-only link can't edit your
workbook, whatever the app does. One trade-off: `Files.Read.All` lets the app *read* any file the user can access.
There is no narrower delegated permission for "files shared with me". If viewing teammates' workbooks isn't needed,
drop `Files.Read.All` from `GRAPH_SCOPES` in `src/auth.ts` and from the app registration.

### 1. Register the app in Microsoft Entra ID (usually done by IT)

1. Go to the [Entra admin center](https://entra.microsoft.com), then **App registrations** > **New registration**.
   - Name: `WorkBoard`
   - Supported account types: *Accounts in this organizational directory only*
   - Redirect URI: **Web** > `http://localhost:3000/api/auth/callback/microsoft-entra-id`
     (add the production URL later, for example `https://workboard.example.com/api/auth/callback/microsoft-entra-id`)
2. **Certificates & secrets** > **New client secret**. Copy the secret *Value*.
3. **API permissions** > **Add a permission** > **Microsoft Graph** > **Delegated permissions**. Add the permissions
   in the table above, then click **Grant admin consent**.
4. Add the developer as an **Owner** of the registration, so they can manage redirect URIs and secrets.
5. From the **Overview** page, copy the *Application (client) ID* and the *Directory (tenant) ID*.

### 2. Configure

Copy `.env.example` to `.env.local` and fill in:

```ini
DATA_SOURCE=graph
AUTH_SECRET=                      # npx auth secret
AUTH_MICROSOFT_ENTRA_ID_ID=       # Application (client) ID
AUTH_MICROSOFT_ENTRA_ID_SECRET=   # client secret value
AUTH_MICROSOFT_ENTRA_ID_ISSUER=https://login.microsoftonline.com/<tenant-id>/v2.0
```

Optional settings: `WORKBOOK_PATH` (default `WorkBoard/WorkLog.xlsx`), `WORKSHEET_NAME`, `TABLE_NAME` (default `WorkLog`),
and `APP_TIME_ZONE` (used for "Today" and "This week", for example `Africa/Cairo`).

### 3. Run

```bash
npm run dev      # or: npm run build && npm start
```

`DATA_SOURCE` is also used at build time (for example, the navigation is prerendered), so set it before `npm run build`.
## Scripts

| Command             | What it does                                   |
| ------------------- | ---------------------------------------------- |
| `npm run dev`       | Development server                             |
| `npm run build`     | Production build                               |
| `npm test`          | Unit tests (Vitest)                            |
| `npm run lint`      | ESLint                                         |
| `npm run typecheck` | TypeScript check                               |
| `npm run seed`      | Create a sample `data/worklog.xlsx` (`-- --force` to overwrite) |

## Project structure

```
src/
  auth.ts                     Auth.js + Microsoft Entra ID (token refresh)
  proxy.ts                    Route protection (Next 16 "proxy", formerly middleware)
  app/(app)/                  Dashboard, Work Logs, Add Work Log, Shared with me pages + shell layout
  app/signin/                 Sign-in page
  components/layout/          Sidebar, mobile nav, user menu, page header
  components/dashboard/       Stat cards, recent entries
  components/worklogs/        Table, toolbar, form, dialogs, inputs
  components/shared/          Add/remove shared workbooks
  lib/worklogs/               Schema (zod), Server Actions, queries, stats, filtering, formatting
  lib/data/                   Data access layer
    repository.ts             WorkLogRepository interface
    columns.ts, ids.ts        Column mapping and ID rules shared by both data sources
    excel-serial.ts           Excel date/time <-> app values
    xlsx.ts                   Template workbook + read-only parsing of downloaded workbooks
    graph/                    Graph client, workbook locator, own-workbook repository, shared workbook reader/store
    local/                    exceljs repository for a local .xlsx
```

How data flows: pages are Server Components that read through `getWorkLogs()`. Changes go through Server Actions
(`lib/worklogs/actions.ts`), which validate the input with the same zod schema as the form, re-check the session, write
through the repository, and refresh the pages. The UI never talks to Graph directly. Pick the data source with `DATA_SOURCE`.

## Notes and limitations

- Writes look up the row's position by ID right before changing it. Another user editing the *same* workbook in the same
  split second could still race. That's acceptable for a personal or team work log, but this is not a database.
- Graph rate limits (HTTP 429) and temporary errors are retried automatically, using `Retry-After`.
- Access tokens stay in the encrypted session cookie and are never sent to the browser.
