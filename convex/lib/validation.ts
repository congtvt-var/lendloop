/**
 * Shared domain types, input validation, date math, and RBAC guard helpers
 * enforced inside Convex functions and covered by unit tests.
 */

export const TOOL_CATEGORIES = [
  "power_tools",
  "garden",
  "kitchen",
  "camping",
  "electronics",
  "automotive",
  "other",
] as const;

export type ToolCategory = (typeof TOOL_CATEGORIES)[number];

export const TOOL_CATEGORY_LABELS: Record<ToolCategory, string> = {
  power_tools: "Power Tools",
  garden: "Garden",
  kitchen: "Kitchen",
  camping: "Camping",
  electronics: "Electronics",
  automotive: "Automotive",
  other: "Other",
};

export const TOOL_CONDITIONS = ["new", "like_new", "good", "fair"] as const;
export type ToolCondition = (typeof TOOL_CONDITIONS)[number];

export const TOOL_CONDITION_LABELS: Record<ToolCondition, string> = {
  new: "New",
  like_new: "Like New",
  good: "Good",
  fair: "Fair",
};

export const LOAN_STATUSES = [
  "pending",
  "approved",
  "declined",
  "returned",
] as const;
export type LoanStatus = (typeof LOAN_STATUSES)[number];

export type UserRole = "user" | "admin";

export interface ActorIdentity {
  userId: string;
  role: UserRole;
}

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MAX_LOAN_DAYS = 60;

export function getTodayIsoDate(nowMs: number = Date.now()): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_PATTERN.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function validateBorrowDateRange(
  startDate: string,
  endDate: string,
  todayIso: string = getTodayIsoDate(),
): void {
  if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) {
    throw new Error("Dates must use valid YYYY-MM-DD format.");
  }
  if (startDate < todayIso) {
    throw new Error("Start date cannot be in the past.");
  }
  if (endDate < startDate) {
    throw new Error("End date must be on or after the start date.");
  }
  const startMs = Date.parse(`${startDate}T00:00:00.000Z`);
  const endMs = Date.parse(`${endDate}T00:00:00.000Z`);
  const diffDays = Math.round((endMs - startMs) / (1000 * 60 * 60 * 24));
  if (diffDays > MAX_LOAN_DAYS) {
    throw new Error(`Borrow requests cannot exceed ${MAX_LOAN_DAYS} days.`);
  }
}

/**
 * Inclusive ISO date range overlap check.
 */
export function dateRangesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string,
): boolean {
  return aStart <= bEnd && bStart <= aEnd;
}

export function assertAdmin(actor: ActorIdentity): void {
  if (actor.role !== "admin") {
    throw new Error("Forbidden: Admin role required.");
  }
}

export function assertCanUpdateTool(actor: ActorIdentity, toolOwnerId: string): void {
  if (toolOwnerId !== actor.userId) {
    throw new Error("Forbidden: Only the listing owner can edit this tool.");
  }
}

export function assertCanDeleteTool(actor: ActorIdentity, toolOwnerId: string): void {
  if (actor.role !== "admin" && toolOwnerId !== actor.userId) {
    throw new Error("Forbidden: Only the listing owner or an admin can delete this tool.");
  }
}

export function assertCanDecideLoan(actor: ActorIdentity, toolOwnerId: string): void {
  if (toolOwnerId !== actor.userId) {
    throw new Error("Forbidden: Only the tool owner can approve or decline requests.");
  }
}

export function assertCanMarkReturned(actor: ActorIdentity, toolOwnerId: string): void {
  if (actor.role !== "admin" && toolOwnerId !== actor.userId) {
    throw new Error("Forbidden: Only the tool owner or an admin can mark a loan returned.");
  }
}

export function assertNonEmptyText(
  value: string,
  fieldName: string,
  minLength: number,
  maxLength: number,
): string {
  const trimmed = value.trim();
  if (trimmed.length < minLength || trimmed.length > maxLength) {
    throw new Error(
      `${fieldName} must be between ${minLength} and ${maxLength} characters.`,
    );
  }
  return trimmed;
}

export function buildOverdueReminderIdempotencyKey(
  loanId: string,
  todayIso: string,
): string {
  return `overdue-reminder:${loanId}:${todayIso}`;
}

export function formatRelativeActivityTime(
  timestampMs: number,
  nowMs: number = Date.now(),
): string {
  const deltaSeconds = Math.max(0, Math.floor((nowMs - timestampMs) / 1000));
  if (deltaSeconds < 60) {
    return "just now";
  }
  const minutes = Math.floor(deltaSeconds / 60);
  if (minutes < 60) {
    return `${minutes} ${minutes === 1 ? "minute" : "minutes"} ago`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  }
  const days = Math.floor(hours / 24);
  return `${days} ${days === 1 ? "day" : "days"} ago`;
}
