import { describe, expect, it } from "vitest";
import {
  dayFractionToMinutes,
  isoDateToSerial,
  minutesToDayFraction,
  parseDateCell,
  parseDurationCell,
  parseIdCell,
  serialToIsoDate,
} from "./excel-serial";

describe("dates", () => {
  it("converts Excel serials to ISO dates and back", () => {
    expect(serialToIsoDate(45658)).toBe("2025-01-01");
    expect(isoDateToSerial("2025-01-01")).toBe(45658);
    expect(isoDateToSerial("2026-12-13")).toBe(46369);
    expect(serialToIsoDate(isoDateToSerial("2024-02-29"))).toBe("2024-02-29");
  });

  it("ignores the time part of a serial", () => {
    expect(serialToIsoDate(45658.99)).toBe("2025-01-01");
  });

  it("handles the start of the 1900 date system (after the leap-year bug)", () => {
    expect(serialToIsoDate(61)).toBe("1900-03-01");
  });

  it("parses common cell shapes", () => {
    expect(parseDateCell(45658)).toBe("2025-01-01");
    expect(parseDateCell(new Date(Date.UTC(2025, 0, 1)))).toBe("2025-01-01");
    expect(parseDateCell("2025-01-01")).toBe("2025-01-01");
    expect(parseDateCell("2025-01-01T00:00:00Z")).toBe("2025-01-01");
    expect(parseDateCell("5/1/2025")).toBe("2025-01-05");
    expect(parseDateCell("")).toBeNull();
    expect(parseDateCell(null)).toBeNull();
    expect(parseDateCell("not a date")).toBeNull();
  });
});

describe("durations", () => {
  it("converts day fractions to minutes and back", () => {
    expect(dayFractionToMinutes(0.0625)).toBe(90);
    expect(minutesToDayFraction(90)).toBeCloseTo(0.0625);
    expect(dayFractionToMinutes(0)).toBe(0);
    expect(dayFractionToMinutes(1)).toBe(1440);
  });

  it("rounds floating point noise to whole minutes", () => {
    expect(dayFractionToMinutes(minutesToDayFraction(37))).toBe(37);
    expect(dayFractionToMinutes(0.020833333333333332)).toBe(30);
  });

  it("parses common cell shapes", () => {
    expect(parseDurationCell(0.0625)).toBe(90);
    expect(parseDurationCell("1:30")).toBe(90);
    expect(parseDurationCell("01:30:00")).toBe(90);
    expect(parseDurationCell("0:00")).toBe(0);
    expect(parseDurationCell(new Date(Date.UTC(1899, 11, 30, 2, 15)))).toBe(135);
    expect(parseDurationCell("")).toBeNull();
    expect(parseDurationCell(undefined)).toBeNull();
  });
});

describe("ids", () => {
  it("accepts positive integers only", () => {
    expect(parseIdCell(3)).toBe(3);
    expect(parseIdCell("12")).toBe(12);
    expect(parseIdCell("")).toBeNull();
    expect(parseIdCell(0)).toBeNull();
    expect(parseIdCell(1.5)).toBeNull();
    expect(parseIdCell(null)).toBeNull();
  });
});
