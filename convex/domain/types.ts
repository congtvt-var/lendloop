import type {
  AutomationEventId,
  LoanId,
  ToolId,
  UserId,
} from "./ids";

/*
 * Pure domain vocabulary. This module has no runtime dependency on Convex, so
 * the same constants drive the server, the service layer and the React UI.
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

/** Derived per day from loans. It is never stored on the tool document. */
export const TOOL_AVAILABILITY = ["available", "borrowed"] as const;
export type ToolAvailability = (typeof TOOL_AVAILABILITY)[number];

export const LOAN_STATUSES = [
  "pending",
  "approved",
  "declined",
  "returned",
  "cancelled",
] as const;
export type LoanStatus = (typeof LOAN_STATUSES)[number];

export const USER_ROLES = ["user", "admin"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const LOAN_EVENT_TYPES = [
  "loan.requested",
  "loan.approved",
  "loan.declined",
  "loan.returned",
  "loan.cancelled",
  "loan.withdrawn",
] as const;
export type LoanEventType = (typeof LOAN_EVENT_TYPES)[number];

/** Single source for field limits, shared by server validation and UI inputs. */
export const TOOL_NAME_LIMITS = { min: 2, max: 80 } as const;
export const TOOL_DESCRIPTION_LIMITS = { min: 5, max: 400 } as const;
export const BORROW_NOTE_LIMITS = { min: 1, max: 280 } as const;

export interface ActorIdentity {
  userId: UserId;
  role: UserRole;
}

export interface UserEntity {
  _id: UserId;
  clerkId: string;
  displayName: string;
  email?: string;
  role: UserRole;
  isTrustedLender: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface ToolEntity {
  _id: ToolId;
  name: string;
  category: ToolCategory;
  condition: ToolCondition;
  description: string;
  ownerId: UserId;
  createdAt: number;
  updatedAt: number;
}

export interface LoanEntity {
  _id: LoanId;
  toolId: ToolId;
  toolNameSnapshot: string;
  lenderId: UserId;
  borrowerId: UserId;
  startDate: string;
  endDate: string;
  note?: string;
  status: LoanStatus;
  lastNotificationSentAt?: number;
  lastReminderSentAt?: number;
  lastAutomationMessage?: string;
  createdAt: number;
  updatedAt: number;
}

export interface AutomationEventEntity {
  _id: AutomationEventId;
  idempotencyKey: string;
  loanId: LoanId;
  eventType: string;
  summary: string;
  createdAt: number;
}
