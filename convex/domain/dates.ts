import { ValidationError } from "./errors";

/** Calendar dates are plain `YYYY-MM-DD` strings; lexical order equals chronological order. */
export type IsoDate = string;

export const MAX_LOAN_DAYS = 60;

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;
/**
 * UTC-12 is the furthest-behind inhabited offset. Any "today" in the world is
 * no earlier than the UTC date at (now - 12h), so this is the safe lower bound.
 */
const MAX_BEHIND_UTC_MS = 12 * 60 * 60 * 1000;
/** UTC+14 (Line Islands) is the furthest-ahead timezone on Earth. */
const MAX_AHEAD_UTC_MS = 14 * 60 * 60 * 1000;

export function getTodayIsoDate(nowMs: number = Date.now()): IsoDate {
  return new Date(nowMs).toISOString().slice(0, 10);
}

/** Lower bound for "today" across all inhabited timezones (`UTC-12`). */
export function getMinLocalTodayIsoDate(nowMs: number = Date.now()): IsoDate {
  return getTodayIsoDate(nowMs - MAX_BEHIND_UTC_MS);
}

/** Upper bound for "today" across all inhabited timezones (`UTC+14`). */
export function getMaxLocalTodayIsoDate(nowMs: number = Date.now()): IsoDate {
  return getTodayIsoDate(nowMs + MAX_AHEAD_UTC_MS);
}

/** Calendar date in the caller's local timezone, for browser date pickers. */
export function getLocalTodayIsoDate(now: Date = new Date()): IsoDate {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_PATTERN.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

/** Whole days from `startDate` to `endDate` (0 for the same day). Inputs must already be valid ISO dates. */
function daysBetween(startDate: IsoDate, endDate: IsoDate): number {
  const startMs = Date.parse(`${startDate}T00:00:00.000Z`);
  const endMs = Date.parse(`${endDate}T00:00:00.000Z`);
  return Math.round((endMs - startMs) / MS_PER_DAY);
}

/** Inclusive day count (a same-day loan is 1 day), or null for invalid or inverted ranges. */
export function getInclusiveDaysBetween(
  startDate: string,
  endDate: string,
): number | null {
  if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) {
    return null;
  }
  if (endDate < startDate) {
    return null;
  }
  return daysBetween(startDate, endDate) + 1;
}

export function validateBorrowDateRange(
  startDate: string,
  endDate: string,
  nowMs: number = Date.now(),
): void {
  if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) {
    throw new ValidationError("Dates must use valid YYYY-MM-DD format.");
  }
  const earliestAllowedDate = getTodayIsoDate(nowMs - MAX_BEHIND_UTC_MS);
  if (startDate < earliestAllowedDate) {
    throw new ValidationError("Start date cannot be in the past.");
  }
  if (endDate < startDate) {
    throw new ValidationError("End date must be on or after the start date.");
  }
  if (daysBetween(startDate, endDate) > MAX_LOAN_DAYS) {
    throw new ValidationError(
      `Borrow requests cannot exceed ${MAX_LOAN_DAYS} days.`,
    );
  }
}

/** Inclusive interval intersection. */
export function dateRangesOverlap(
  aStart: IsoDate,
  aEnd: IsoDate,
  bStart: IsoDate,
  bEnd: IsoDate,
): boolean {
  return aStart <= bEnd && bStart <= aEnd;
}
