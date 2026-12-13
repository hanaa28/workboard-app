import { describe, expect, it } from "vitest";
import { assignMissingIds, findRowById, nextId } from "./ids";

describe("nextId", () => {
  it("starts at 1 for an empty sheet", () => {
    expect(nextId([])).toBe(1);
    expect(nextId([null, null])).toBe(1);
  });

  it("is one more than the highest ID, even with gaps after deletes", () => {
    expect(nextId([1, 2, 3])).toBe(4);
    expect(nextId([1, 7, 3])).toBe(8);
    expect(nextId([5, null, 2])).toBe(6);
  });
});

describe("findRowById", () => {
  it("returns the current position of a row", () => {
    expect(findRowById([4, 2, 9], 9)).toBe(2);
    expect(findRowById([4, 2, 9], 5)).toBe(-1);
  });
});

describe("assignMissingIds", () => {
  it("backfills a sheet without any IDs as 1..n", () => {
    const result = assignMissingIds([null, null, null], [false, false, false]);
    expect(result.ids).toEqual([1, 2, 3]);
    expect(result.changed).toEqual([0, 1, 2]);
  });

  it("gives rows added in Excel a fresh ID and leaves blank rows alone", () => {
    const result = assignMissingIds([1, null, 3, null], [false, false, false, true]);
    expect(result.ids).toEqual([1, 4, 3, null]);
    expect(result.changed).toEqual([1]);
  });

  it("re-numbers duplicates (copy-pasted rows), keeping the first occurrence", () => {
    const result = assignMissingIds([1, 2, 2], [false, false, false]);
    expect(result.ids).toEqual([1, 2, 3]);
    expect(result.changed).toEqual([2]);
  });

  it("changes nothing when all rows have unique IDs", () => {
    expect(assignMissingIds([3, 1, 2], [false, false, false]).changed).toEqual([]);
  });
});
