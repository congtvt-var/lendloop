import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import {
  categoryValidator,
  conditionValidator,
  loanStatusValidator,
  userRoleValidator,
} from "./domain/validators";

export default defineSchema({
  users: defineTable({
    clerkId: v.string(),
    displayName: v.string(),
    // Retained server-side only; never projected into public or neighbor queries.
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
    .index("by_tool", ["toolId"])
    .index("by_lender", ["lenderId"])
    .index("by_borrower", ["borrowerId"])
    .index("by_status", ["status"])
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
