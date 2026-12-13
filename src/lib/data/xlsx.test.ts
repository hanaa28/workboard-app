import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { createTemplateWorkbook, parseWorkLogWorkbook } from "./xlsx";

async function toArrayBuffer(workbook: ExcelJS.Workbook): Promise<ArrayBuffer> {
  const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
}

describe("createTemplateWorkbook", () => {
  it("creates an empty work log with the ID, Description, Date and Duration headers", async () => {
    const workbook = new ExcelJS.Workbook();
    const template = await createTemplateWorkbook();
    await workbook.xlsx.load(new Uint8Array(template).buffer);
    const sheet = workbook.worksheets[0];
    expect(sheet.name).toBe("WorkLog");
    expect((sheet.getRow(1).values as unknown[]).slice(1)).toEqual(["ID", "Description", "Date", "Duration"]);
    expect(sheet.rowCount).toBe(1);
    expect(await parseWorkLogWorkbook(await toArrayBuffer(workbook))).toEqual([]);
  });
});

describe("parseWorkLogWorkbook (read-only)", () => {
  it("finds the work log sheet and reads entries without an ID column", async () => {
    const workbook = new ExcelJS.Workbook();
    workbook.addWorksheet("Notes").addRow(["Something else"]);
    const sheet = workbook.addWorksheet("My log");
    sheet.addRow(["Description", "Date", "Duration"]);
    sheet.addRow(["Review", 46369, 0.0625]);
    sheet.addRow([]);
    sheet.addRow(["Deploy", "2026-12-12", "0:30"]);

    expect(await parseWorkLogWorkbook(await toArrayBuffer(workbook))).toEqual([
      { id: 1, description: "Review", date: "2026-12-13", durationMinutes: 90 },
      { id: 2, description: "Deploy", date: "2026-12-12", durationMinutes: 30 },
    ]);
  });

  it("keeps existing IDs and fills gaps without clashing", async () => {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("WorkLog");
    sheet.addRow(["ID", "Description", "Date", "Duration"]);
    sheet.addRow([7, "A", 46369, 0.25]);
    sheet.addRow([null, "B", 46369, 0.25]);

    const logs = await parseWorkLogWorkbook(await toArrayBuffer(workbook));
    expect(logs.map((l) => l.id)).toEqual([7, 8]);
  });

  it("explains when no work log sheet exists", async () => {
    const workbook = new ExcelJS.Workbook();
    workbook.addWorksheet("Budget").addRow(["Item", "Cost"]);
    await expect(parseWorkLogWorkbook(await toArrayBuffer(workbook))).rejects.toThrow(/Description, Date and Duration/);
  });

  it("rejects files that aren't workbooks", async () => {
    await expect(parseWorkLogWorkbook(new TextEncoder().encode("hello").buffer as ArrayBuffer)).rejects.toThrow(/\.xlsx/);
  });
});
