import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import ExcelJS from "exceljs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { NotFoundError } from "../errors";
import { LocalWorkLogRepository } from "./local-worklog-repository";

let dir: string;
let file: string;

/** A sheet like the user's: Description, Date, Duration and no ID column. */
async function writeSheet(rows: [string, number, number][]) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Log");
  sheet.addRow(["Description", "Date", "Duration"]);
  for (const row of rows) sheet.addRow(row);
  await workbook.xlsx.writeFile(file);
}

async function readSheet() {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(file);
  const sheet = workbook.worksheets[0];
  const values: unknown[][] = [];
  sheet.eachRow((row) => values.push((row.values as unknown[]).slice(1)));
  return { sheet, values };
}

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "workboard-"));
  file = path.join(dir, "worklog.xlsx");
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("LocalWorkLogRepository", () => {
  it("adds an ID column and backfills existing rows on first read", async () => {
    await writeSheet([
      ["First", 46368, 0.0625],
      ["Second", 46369, 0.5 / 24],
    ]);
    const repo = new LocalWorkLogRepository(file);

    expect(await repo.list()).toEqual([
      { id: 1, description: "First", date: "2026-12-12", durationMinutes: 90 },
      { id: 2, description: "Second", date: "2026-12-13", durationMinutes: 30 },
    ]);

    const { values } = await readSheet();
    expect(values[0]).toEqual(["ID", "Description", "Date", "Duration"]);
    expect(values.slice(1).map((row) => row[0])).toEqual([1, 2]);
  });

  it("creates, updates and deletes rows by ID", async () => {
    await writeSheet([["First", 46368, 0.0625]]);
    const repo = new LocalWorkLogRepository(file);

    const created = await repo.create({ description: "New", date: "2026-12-13", durationMinutes: 45 });
    expect(created.id).toBe(2);

    await repo.update(2, { description: "Renamed", date: "2026-12-14", durationMinutes: 60 });
    await repo.remove(1);

    expect(await repo.list()).toEqual([
      { id: 2, description: "Renamed", date: "2026-12-14", durationMinutes: 60 },
    ]);

    // IDs are not reused after a delete.
    const another = await repo.create({ description: "Another", date: "2026-12-14", durationMinutes: 15 });
    expect(another.id).toBe(3);

    const { sheet } = await readSheet();
    expect(sheet.getCell("C2").numFmt).toBe("yyyy-mm-dd");
    expect(sheet.getCell("D2").numFmt).toBe("[h]:mm");
  });

  it("throws NotFoundError for unknown IDs", async () => {
    await writeSheet([["First", 46368, 0.0625]]);
    const repo = new LocalWorkLogRepository(file);
    await expect(repo.update(99, { description: "x", date: "2026-12-13", durationMinutes: 5 })).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await expect(repo.remove(99)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("serializes concurrent writes so IDs stay unique", async () => {
    await writeSheet([]);
    const repo = new LocalWorkLogRepository(file);
    const input = { description: "Parallel", date: "2026-12-13", durationMinutes: 10 };
    const created = await Promise.all([repo.create(input), repo.create(input), repo.create(input)]);
    expect(created.map((log) => log.id).sort()).toEqual([1, 2, 3]);
    expect(await repo.list()).toHaveLength(3);
  });
});
