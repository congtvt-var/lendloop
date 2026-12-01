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

export interface UserEntity {
  _id: string;
  clerkId: string;
  displayName: string;
  email?: string;
  role: UserRole;
  isTrustedLender: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface ToolEntity {
  _id: string;
  name: string;
  category: ToolCategory;
  condition: ToolCondition;
  description: string;
  ownerId: string;
  status: "available" | "borrowed";
  createdAt: number;
  updatedAt: number;
}

export interface LoanEntity {
  _id: string;
  toolId: string;
  toolNameSnapshot: string;
  lenderId: string;
  borrowerId: string;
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
  _id: string;
  idempotencyKey: string;
  loanId: string;
  eventType: string;
  summary: string;
  createdAt: number;
}

/**
 * Explicit loan state transition table supporting Open/Closed validation.
 */
export const ALLOWED_LOAN_TRANSITIONS: Record<LoanStatus, readonly LoanStatus[]> = {
  pending: ["approved", "declined"],
  approved: ["returned"],
  declined: [],
  returned: [],
};
