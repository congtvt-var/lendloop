import { getInclusiveDaysBetween } from "@convex/domain/dates";

const MINUTE_SECONDS = 60;
const HOUR_MINUTES = 60;
const DAY_HOURS = 24;

function pluralize(count: number, unit: string): string {
  return `${count} ${unit}${count === 1 ? "" : "s"} ago`;
}

/** "Same-day loan" or "N-day loan" for a valid range, otherwise null. */
export function formatLoanDurationLabel(startDate: string, endDate: string): string | null {
  const days = getInclusiveDaysBetween(startDate, endDate);
  if (days === null) {
    return null;
  }
  return days === 1 ? "Same-day loan" : `${days}-day loan`;
}

/** Coarse relative time for activity timestamps, such as "5 minutes ago". */
export function formatRelativeActivityTime(timestampMs: number, nowMs: number = Date.now()): string {
  const elapsedSeconds = Math.max(0, Math.floor((nowMs - timestampMs) / 1000));
  if (elapsedSeconds < MINUTE_SECONDS) {
    return "just now";
  }
  const minutes = Math.floor(elapsedSeconds / MINUTE_SECONDS);
  if (minutes < HOUR_MINUTES) {
    return pluralize(minutes, "minute");
  }
  const hours = Math.floor(minutes / HOUR_MINUTES);
  if (hours < DAY_HOURS) {
    return pluralize(hours, "hour");
  }
  return pluralize(Math.floor(hours / DAY_HOURS), "day");
}
