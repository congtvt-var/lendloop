import { describe, expect, it } from "vitest";
import { ValidationError } from "@convex/domain/errors";
import {
  dateRangesOverlap,
  getInclusiveDaysBetween,
  getLocalTodayIsoDate,
  getMaxLocalTodayIsoDate,
  getMinLocalTodayIsoDate,
  getTodayIsoDate,
  isValidIsoDate,
  validateBorrowDateRange,
} from "@convex/domain/dates";

describe("ISO date helpers", () => {
  const nowMs = Date.parse("2026-12-01T14:00:00.000Z");

  it("validates ISO calendar dates strictly", () => {
    expect(isValidIsoDate(getTodayIsoDate())).toBe(true);
    expect(isValidIsoDate(getMinLocalTodayIsoDate())).toBe(true);
    expect(getMinLocalTodayIsoDate(Date.parse("2026-12-02T04:00:00.000Z"))).toBe("2026-12-01");
    expect(isValidIsoDate(getMaxLocalTodayIsoDate())).toBe(true);
    expect(getMaxLocalTodayIsoDate(nowMs)).toBe("2026-12-02");
    expect(isValidIsoDate("2026-12-01")).toBe(true);
    expect(isValidIsoDate("2026-02-30")).toBe(false);
    expect(isValidIsoDate("12/01/2026")).toBe(false);
  });

  it("formats the caller's local calendar date", () => {
    expect(getLocalTodayIsoDate(new Date(2026, 11, 2, 0, 30))).toBe("2026-12-02");
    expect(getLocalTodayIsoDate()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("counts inclusive days and rejects invalid or inverted ranges", () => {
    expect(getInclusiveDaysBetween("2026-12-01", "2026-12-01")).toBe(1);
    expect(getInclusiveDaysBetween("2026-12-01", "2026-12-03")).toBe(3);
    expect(getInclusiveDaysBetween("2026-12-05", "2026-12-01")).toBeNull();
    expect(getInclusiveDaysBetween("bad", "2026-12-01")).toBeNull();
  });

  it("validates borrow windows against the UTC-12 lower bound and 60-day limit", () => {
    const today = getTodayIsoDate();
    expect(() => validateBorrowDateRange(today, today)).not.toThrow();
    expect(() => validateBorrowDateRange("2026-12-01", "2026-12-05", nowMs)).not.toThrow();
    // Exactly 60 days after the start is allowed; 61 is not.
    expect(() => validateBorrowDateRange("2026-12-01", "2027-01-30", nowMs)).not.toThrow();
    expect(() => validateBorrowDateRange("2026-12-01", "2027-01-31", nowMs)).toThrow(
      ValidationError,
    );
  });

  it("rejects past starts, inverted ranges, and malformed dates", () => {
    expect(() => validateBorrowDateRange("2026-11-30", "2026-12-02", nowMs)).toThrow(
      ValidationError,
    );
    expect(() => validateBorrowDateRange("2026-12-10", "2026-12-05", nowMs)).toThrow(
      ValidationError,
    );
    expect(() => validateBorrowDateRange("bad-date", "2026-12-05", nowMs)).toThrow(
      ValidationError,
    );
  });

  it("detects inclusive interval overlap", () => {
    expect(dateRangesOverlap("2026-12-01", "2026-12-05", "2026-12-05", "2026-12-08")).toBe(
      true,
    );
    expect(dateRangesOverlap("2026-12-01", "2026-12-05", "2026-12-06", "2026-12-08")).toBe(
      false,
    );
  });
});
