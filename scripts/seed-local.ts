/**
 * Creates data/worklog.xlsx with sample entries for local development.
 * Like a typical existing sheet, it has only Description, Date and Duration:
 * the app adds and fills the ID column on first use.
 *
 *   npm run seed            # create if missing
 *   npm run seed -- --force # overwrite
 */
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import ExcelJS from "exceljs";

const file = path.resolve(process.env.LOCAL_WORKBOOK_PATH ?? "data/worklog.xlsx");
const force = process.argv.includes("--force");

const tasks: [string, number][] = [
  ["Sprint planning and backlog grooming", 90],
  ["Implemented login page validation", 150],
  ["Code review for payments module", 60],
  ["Fixed date parsing bug in reports", 105],
  ["Team stand-up and follow-ups", 30],
  ["Wrote unit tests for invoice service", 120],
  ["Customer support escalation call", 45],
  ["Updated API documentation", 75],
  ["Database index tuning", 135],
  ["Design review: dashboard redesign", 60],
  ["Refactored notification service", 180],
  ["Prepared release notes", 40],
];

async function main() {
  if (existsSync(file) && !force) {
    console.log(`Workbook already exists: ${file} (use --force to overwrite)`);
    return;
  }
  mkdirSync(path.dirname(file), { recursive: true });

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("WorkLog");
  sheet.columns = [
    { header: "Description", key: "description", width: 48 },
    { header: "Date", key: "date", width: 14, style: { numFmt: "yyyy-mm-dd" } },
    { header: "Duration", key: "duration", width: 12, style: { numFmt: "[h]:mm" } },
  ];
  sheet.getRow(1).font = { bold: true };

  const today = new Date();
  tasks.forEach(([description, minutes], i) => {
    const day = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate() - Math.floor(i / 2)));
    const row = sheet.addRow({ description, date: day, duration: minutes / (24 * 60) });
    row.getCell("date").numFmt = "yyyy-mm-dd";
    row.getCell("duration").numFmt = "[h]:mm";
  });

  await workbook.xlsx.writeFile(file);
  console.log(`Created ${file} with ${tasks.length} sample entries.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
