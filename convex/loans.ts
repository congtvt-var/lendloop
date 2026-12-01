import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import {
  internalMutation,
  internalQuery,
  mutation,
  query,
  type QueryCtx,
} from "./_generated/server";
import { requireSignedInUser } from "./lib/auth";
import {
  assertAdmin,
  assertCanDecideLoan,
  assertCanMarkReturned,
  assertNonEmptyText,
  buildOverdueReminderIdempotencyKey,
  dateRangesOverlap,
  getTodayIsoDate,
  validateBorrowDateRange,
} from "./lib/validation";

async function enrichLoans(ctx: QueryCtx, loans: Doc<"loans">[]) {
  const userIds = new Set<Id<"users">>();
  for (const loan of loans) {
    userIds.add(loan.lenderId);
    userIds.add(loan.borrowerId);
  }
  const userDocs = await Promise.all(
    Array.from(userIds).map((id) => ctx.db.get(id)),
  );
  const userMap = new Map(
    userDocs.filter((u) => u !== null).map((u) => [u!._id, u!]),
  );

  const recentEventsList = await Promise.all(
    loans.map((loan) =>
      ctx.db
        .query("automationEvents")
        .withIndex("by_loan", (q) => q.eq("loanId", loan._id))
        .order("desc")
        .take(3),
    ),
  );

  return loans.map((loan, index) => {
    const lender = userMap.get(loan.lenderId);
    const borrower = userMap.get(loan.borrowerId);
    return {
      _id: loan._id,
      toolId: loan.toolId,
      toolName: loan.toolNameSnapshot,
      startDate: loan.startDate,
      endDate: loan.endDate,
      note: loan.note,
      status: loan.status,
      lenderDisplayName: lender?.displayName ?? "Neighbor",
      isLenderTrusted: lender?.isTrustedLender ?? false,
      borrowerDisplayName: borrower?.displayName ?? "Neighbor",
      lastNotificationSentAt: loan.lastNotificationSentAt,
      lastReminderSentAt: loan.lastReminderSentAt,
      lastAutomationMessage: loan.lastAutomationMessage,
      automationEvents: recentEventsList[index].map((ev) => ({
        _id: ev._id,
        eventType: ev.eventType,
        summary: ev.summary,
        createdAt: ev.createdAt,
      })),
      createdAt: loan.createdAt,
    };
  });
}

export const requestBorrow = mutation({
  args: {
    toolId: v.id("tools"),
    startDate: v.string(),
    endDate: v.string(),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { user } = await requireSignedInUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool) {
      throw new Error("Tool not found.");
    }
    if (tool.ownerId === user._id) {
      throw new Error("You cannot request to borrow your own tool.");
    }

    validateBorrowDateRange(args.startDate, args.endDate);

    const trimmedNote = args.note?.trim()
      ? assertNonEmptyText(args.note, "Borrow note", 1, 280)
      : undefined;

    const approvedLoans = await ctx.db
      .query("loans")
      .withIndex("by_tool_status", (q) =>
        q.eq("toolId", args.toolId).eq("status", "approved"),
      )
      .collect();

    const hasConflict = approvedLoans.some((existing) =>
      dateRangesOverlap(
        args.startDate,
        args.endDate,
        existing.startDate,
        existing.endDate,
      ),
    );
    if (hasConflict || tool.status === "borrowed") {
      throw new Error("This tool is already reserved or borrowed during those dates.");
    }

    const existingPending = await ctx.db
      .query("loans")
      .withIndex("by_tool_status", (q) =>
        q.eq("toolId", args.toolId).eq("status", "pending"),
      )
      .collect();

    if (existingPending.some((l) => l.borrowerId === user._id)) {
      throw new Error("You already have a pending request for this tool.");
    }

    const now = Date.now();
    const loanId = await ctx.db.insert("loans", {
      toolId: tool._id,
      toolNameSnapshot: tool.name,
      lenderId: tool.ownerId,
      borrowerId: user._id,
      startDate: args.startDate,
      endDate: args.endDate,
      note: trimmedNote,
      status: "pending",
      createdAt: now,
      updatedAt: now,
    });

    await ctx.scheduler.runAfter(0, internal.webhooks.dispatchLoanEvent, {
      loanId,
      eventType: "loan.requested",
    });

    return loanId;
  },
});

export const decideRequest = mutation({
  args: {
    loanId: v.id("loans"),
    decision: v.union(v.literal("approved"), v.literal("declined")),
  },
  handler: async (ctx, args) => {
    const { actor } = await requireSignedInUser(ctx);
    const loan = await ctx.db.get(args.loanId);
    if (!loan) {
      throw new Error("Loan request not found.");
    }

    assertCanDecideLoan(actor, loan.lenderId);

    if (loan.status !== "pending") {
      throw new Error("Only pending requests can be approved or declined.");
    }

    const tool = await ctx.db.get(loan.toolId);
    if (!tool) {
      throw new Error("Associated tool no longer exists.");
    }

    const now = Date.now();

    if (args.decision === "approved") {
      if (tool.status !== "available") {
        throw new Error("Tool is currently borrowed and cannot be approved again.");
      }

      const overlappingApproved = await ctx.db
        .query("loans")
        .withIndex("by_tool_status", (q) =>
          q.eq("toolId", loan.toolId).eq("status", "approved"),
        )
        .collect();

      if (
        overlappingApproved.some((existing) =>
          dateRangesOverlap(
            loan.startDate,
            loan.endDate,
            existing.startDate,
            existing.endDate,
          ),
        )
      ) {
        throw new Error("Another approved loan overlaps these dates.");
      }

      await ctx.db.patch(loan._id, {
        status: "approved",
        updatedAt: now,
      });

      await ctx.db.patch(tool._id, {
        status: "borrowed",
        updatedAt: now,
      });

      // Automatically decline competing pending requests with overlapping dates
      const competingPending = await ctx.db
        .query("loans")
        .withIndex("by_tool_status", (q) =>
          q.eq("toolId", loan.toolId).eq("status", "pending"),
        )
        .collect();

      await Promise.all(
        competingPending
          .filter(
            (other) =>
              other._id !== loan._id &&
              dateRangesOverlap(
                loan.startDate,
                loan.endDate,
                other.startDate,
                other.endDate,
              ),
          )
          .map(async (other) => {
            await ctx.db.patch(other._id, {
              status: "declined",
              updatedAt: now,
            });
            await ctx.scheduler.runAfter(0, internal.webhooks.dispatchLoanEvent, {
              loanId: other._id,
              eventType: "loan.declined",
            });
          }),
      );
    } else {
      await ctx.db.patch(loan._id, {
        status: "declined",
        updatedAt: now,
      });
    }

    await ctx.scheduler.runAfter(0, internal.webhooks.dispatchLoanEvent, {
      loanId: loan._id,
      eventType:
        args.decision === "approved" ? "loan.approved" : "loan.declined",
    });
  },
});

export const markReturned = mutation({
  args: {
    loanId: v.id("loans"),
  },
  handler: async (ctx, args) => {
    const { actor } = await requireSignedInUser(ctx);
    const loan = await ctx.db.get(args.loanId);
    if (!loan) {
      throw new Error("Loan not found.");
    }

    assertCanMarkReturned(actor, loan.lenderId);

    if (loan.status !== "approved") {
      throw new Error("Only approved loans can be marked as returned.");
    }

    const now = Date.now();
    await ctx.db.patch(loan._id, {
      status: "returned",
      updatedAt: now,
    });

    const tool = await ctx.db.get(loan.toolId);
    if (tool) {
      await ctx.db.patch(tool._id, {
        status: "available",
        updatedAt: now,
      });
    }

    await ctx.scheduler.runAfter(0, internal.webhooks.dispatchLoanEvent, {
      loanId: loan._id,
      eventType: "loan.returned",
    });
  },
});

export const listMyRequests = query({
  args: {},
  handler: async (ctx) => {
    const { user } = await requireSignedInUser(ctx);
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", user._id))
      .order("desc")
      .collect();

    return await enrichLoans(ctx, loans);
  },
});

export const listIncomingRequests = query({
  args: {},
  handler: async (ctx) => {
    const { user } = await requireSignedInUser(ctx);
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_lender", (q) => q.eq("lenderId", user._id))
      .order("desc")
      .collect();

    return await enrichLoans(ctx, loans);
  },
});

export const listAllLoansAdmin = query({
  args: {},
  handler: async (ctx) => {
    const { actor } = await requireSignedInUser(ctx);
    assertAdmin(actor);

    const loans = await ctx.db.query("loans").order("desc").collect();
    return await enrichLoans(ctx, loans);
  },
});

/**
 * Internal query used by outbound webhook scheduler to assemble strictly minimal
 * notification fields (no raw tokens or unrelated user attributes).
 */
export const getNotificationPayloadInternal = internalQuery({
  args: {
    loanId: v.id("loans"),
  },
  handler: async (ctx, args) => {
    const loan = await ctx.db.get(args.loanId);
    if (!loan) {
      return null;
    }
    const [lender, borrower] = await Promise.all([
      ctx.db.get(loan.lenderId),
      ctx.db.get(loan.borrowerId),
    ]);

    return {
      loanId: loan._id,
      toolName: loan.toolNameSnapshot,
      status: loan.status,
      startDate: loan.startDate,
      endDate: loan.endDate,
      lenderDisplayName: lender?.displayName ?? "Neighbor",
      borrowerDisplayName: borrower?.displayName ?? "Neighbor",
    };
  },
});

/**
 * Internal query backing GET /webhooks/n8n/overdue-loans.
 * Returns approved loans whose due date (endDate) is strictly before todayIso
 * and have not yet received a reminder today.
 */
export const getOverdueLoansInternal = internalQuery({
  args: {
    todayIso: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const todayIso = args.todayIso ?? getTodayIsoDate();
    const activeLoans = await ctx.db
      .query("loans")
      .withIndex("by_status", (q) => q.eq("status", "approved"))
      .collect();

    const overdue = activeLoans.filter((loan) => loan.endDate < todayIso);
    const results = await Promise.all(
      overdue.map(async (loan) => {
        const idempotencyKey = buildOverdueReminderIdempotencyKey(
          loan._id,
          todayIso,
        );
        const alreadySentToday = await ctx.db
          .query("automationEvents")
          .withIndex("by_idempotency_key", (q) =>
            q.eq("idempotencyKey", idempotencyKey),
          )
          .first();

        if (alreadySentToday) {
          return null;
        }

        const borrower = await ctx.db.get(loan.borrowerId);
        return {
          loanId: loan._id,
          toolName: loan.toolNameSnapshot,
          dueDate: loan.endDate,
          borrowerDisplayName: borrower?.displayName ?? "Neighbor",
          idempotencyKey,
        };
      }),
    );

    return {
      todayIso,
      loans: results.filter((item) => item !== null),
    };
  },
});

/**
 * Idempotent internal mutation called by both the outbound webhook ack and
 * n8n write-back endpoint. Duplicate idempotencyKeys are ignored safely.
 */
export const recordAutomationActivityInternal = internalMutation({
  args: {
    idempotencyKey: v.string(),
    loanId: v.id("loans"),
    eventType: v.string(),
    summary: v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("automationEvents")
      .withIndex("by_idempotency_key", (q) =>
        q.eq("idempotencyKey", args.idempotencyKey),
      )
      .first();

    if (existing) {
      return { ok: true, deduplicated: true };
    }

    const loan = await ctx.db.get(args.loanId);
    if (!loan) {
      return { ok: false, deduplicated: false, reason: "Loan not found" };
    }

    const now = Date.now();
    await ctx.db.insert("automationEvents", {
      idempotencyKey: args.idempotencyKey,
      loanId: args.loanId,
      eventType: args.eventType,
      summary: args.summary,
      createdAt: now,
    });

    const isReminder = args.eventType.includes("reminder");
    await ctx.db.patch(args.loanId, {
      ...(isReminder
        ? { lastReminderSentAt: now }
        : { lastNotificationSentAt: now }),
      lastAutomationMessage: args.summary,
      updatedAt: now,
    });

    return { ok: true, deduplicated: false };
  },
});
