import { describe, expect, it } from "vitest";
import {
  parseSharedWorkbooks,
  removeSharedWorkbook,
  upsertSharedWorkbook,
  type SharedWorkbook,
} from "./shared-workbook-store";
import { encodeDrivePath, encodeShareUrl } from "./workbook-locator";

const entry = (id: string, name = id): SharedWorkbook => ({
  id,
  driveId: "d",
  itemId: id,
  shareUrl: `https://contoso-my.sharepoint.com/:x:/g/personal/${id}`,
  name,
  addedAt: "2026-12-13T10:00:00.000Z",
});

describe("workbook locator helpers", () => {
  it("encodes share links as Graph share ids", () => {
    expect(encodeShareUrl("https://onedrive.live.com/redir?resid=1231244193912!12&authKey=1201919!12921!1")).toBe(
      "u!aHR0cHM6Ly9vbmVkcml2ZS5saXZlLmNvbS9yZWRpcj9yZXNpZD0xMjMxMjQ0MTkzOTEyITEyJmF1dGhLZXk9MTIwMTkxOSExMjkyMSEx",
    );
  });

  it("encodes each OneDrive path segment", () => {
    expect(encodeDrivePath("WorkBoard/Work Log #1.xlsx")).toBe("WorkBoard/Work%20Log%20%231.xlsx");
    expect(encodeDrivePath("/WorkBoard//WorkLog.xlsx")).toBe("WorkBoard/WorkLog.xlsx");
  });
});

describe("shared workbook list", () => {
  it("adds newest first and replaces an existing entry for the same file", () => {
    const list = upsertSharedWorkbook([entry("a"), entry("b")], entry("b", "renamed"));
    expect(list.map((w) => [w.id, w.name])).toEqual([
      ["b", "renamed"],
      ["a", "a"],
    ]);
  });

  it("removes by id", () => {
    expect(removeSharedWorkbook([entry("a"), entry("b")], "a").map((w) => w.id)).toEqual(["b"]);
  });

  it("ignores corrupt or invalid stored data", () => {
    expect(parseSharedWorkbooks("not json")).toEqual([]);
    expect(parseSharedWorkbooks('{"a":1}')).toEqual([]);
    expect(parseSharedWorkbooks(JSON.stringify([entry("a"), { id: "x" }]))).toEqual([entry("a")]);
  });
});
