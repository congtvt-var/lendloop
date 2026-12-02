import { ValidationError } from "../domain/errors";

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MAX_LOAN_DAYS = 60;
const MS_PER_DAY = 1000 * 60 * 60 * 24;
// Furthest-behind inhabited timezone (UTC-12), ensuring legitimate local "today"
// requests from western timezones are never rejected by a UTC clock ahead of them.
const MAX_TIMEZONE_BEHIND_UTC_MS = 12 * 60 * 60 * 1000;

export function getTodayIsoDate(nowMs: number = Date.now()): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

/**
 * Formats the current calendar date in the caller's local timezone so browser
 * date pickers align with wall-clock time across all UTC offsets (e.g. UTC+7).
 */
export function getLocalTodayIsoDate(now: Date = new Date()): string {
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
  const startMs = Date.parse(`${startDate}T00:00:00.000Z`);
  const endMs = Date.parse(`${endDate}T00:00:00.000Z`);
  return Math.round((endMs - startMs) / MS_PER_DAY) + 1;
}

export function validateBorrowDateRange(
  startDate: string,
  endDate: string,
  nowMs: number = Date.now(),
): void {
  if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) {
    throw new ValidationError("Dates must use valid YYYY-MM-DD format.");
  }
  const earliestAllowedDate = getTodayIsoDate(
    nowMs - MAX_TIMEZONE_BEHIND_UTC_MS,
  );
  if (startDate < earliestAllowedDate) {
    throw new ValidationError("Start date cannot be in the past.");
  }
  if (endDate < startDate) {
    throw new ValidationError("End date must be on or after the start date.");
  }
  const inclusiveDays = getInclusiveDaysBetween(startDate, endDate);
  if (inclusiveDays !== null && inclusiveDays - 1 > MAX_LOAN_DAYS) {
    throw new ValidationError(
      `Borrow requests cannot exceed ${MAX_LOAN_DAYS} days.`,
    );
  }
}

export function dateRangesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string,
): boolean {
  return aStart <= bEnd && bStart <= aEnd;
}

export function findOverlappingRange<
  T extends { _id: string; startDate: string; endDate: string },
>(
  items: readonly T[],
  startDate: string,
  endDate: string,
  excludeId?: string,
  floorEndDate?: string,
): T[] {
  return items.filter((item) => {
    if (item._id === excludeId) {
      return false;
    }
    const effectiveEnd =
      floorEndDate && item.endDate < floorEndDate ? floorEndDate : item.endDate;
    return dateRangesOverlap(startDate, endDate, item.startDate, effectiveEnd);
  });
}

export function buildOverdueReminderIdempotencyKey(
  loanId: string,
  todayIso: string,
): string {
  return `overdue-reminder:${loanId}:${todayIso}`;
}
