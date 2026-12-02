import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import {
  categoryValidator,
  conditionValidator,
  loanStatusValidator,
  userRoleValidator,
} from "./validators";

/*
 * Availability is not stored on tools. It is derived from approved loans, so a
 * tool can never disagree with its loans.
 */
export default defineSchema({
  users: defineTable({
    clerkId: v.string(),
    displayName: v.string(),
    // Server-side only. Never projected into public or neighbor-facing queries.
    email: v.optional(v.string()),
    role: userRoleValidator,
    isTrustedLender: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_clerk_id", ["clerkId"])
    .index("by_email", ["email"]),

  tools: defineTable({
    name: v.string(),
    category: categoryValidator,
    condition: conditionValidator,
    description: v.string(),
    ownerId: v.id("users"),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_owner", ["ownerId"])
    .index("by_category", ["category"]),

  loans: defineTable({
    toolId: v.id("tools"),
    toolNameSnapshot: v.string(),
    lenderId: v.id("users"),
    borrowerId: v.id("users"),
    startDate: v.string(),
    endDate: v.string(),
    note: v.optional(v.string()),
    status: loanStatusValidator,
    lastNotificationSentAt: v.optional(v.number()),
    lastReminderSentAt: v.optional(v.number()),
    lastAutomationMessage: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_borrower", ["borrowerId"])
    .index("by_lender", ["lenderId"])
    // Serves "approved loans started by today" (availability) and "all loans in a status" (overdue).
    .index("by_status_start", ["status", "startDate"])
    .index("by_tool_status", ["toolId", "status"]),

  automationEvents: defineTable({
    idempotencyKey: v.string(),
    loanId: v.id("loans"),
    eventType: v.string(),
    summary: v.string(),
    createdAt: v.number(),
  })
    .index("by_idempotency_key", ["idempotencyKey"])
    .index("by_loan", ["loanId"]),
});
