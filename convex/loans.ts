import { v } from "convex/values";
import {
  internalMutation,
  internalQuery,
  mutation,
  query,
} from "./_generated/server";
import { requireSignedInUser } from "./lib/auth";
import { createLoanService } from "./repositories/convexRepositories";

export const requestBorrow = mutation({
  args: {
    toolId: v.id("tools"),
    startDate: v.string(),
    endDate: v.string(),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { actor } = await requireSignedInUser(ctx);
    return await createLoanService(ctx).requestBorrow(actor, args);
  },
});

export const decideRequest = mutation({
  args: {
    loanId: v.id("loans"),
    decision: v.union(v.literal("approved"), v.literal("declined")),
  },
  handler: async (ctx, args) => {
    const { actor } = await requireSignedInUser(ctx);
    await createLoanService(ctx).decideRequest(actor, args.loanId, args.decision);
  },
});

export const markReturned = mutation({
  args: {
    loanId: v.id("loans"),
  },
  handler: async (ctx, args) => {
    const { actor } = await requireSignedInUser(ctx);
    await createLoanService(ctx).markReturned(actor, args.loanId);
  },
});

export const listMyRequests = query({
  args: {},
  handler: async (ctx) => {
    const { actor } = await requireSignedInUser(ctx);
    return await createLoanService(ctx).listMyRequests(actor);
  },
});

export const listIncomingRequests = query({
  args: {},
  handler: async (ctx) => {
    const { actor } = await requireSignedInUser(ctx);
    return await createLoanService(ctx).listIncomingRequests(actor);
  },
});

export const listAllLoansAdmin = query({
  args: {},
  handler: async (ctx) => {
    const { actor } = await requireSignedInUser(ctx);
    return await createLoanService(ctx).listAllLoansAdmin(actor);
  },
});

export const getNotificationPayloadInternal = internalQuery({
  args: {
    loanId: v.id("loans"),
  },
  handler: async (ctx, args) => {
    return await createLoanService(ctx).getNotificationContext(args.loanId);
  },
});

export const getOverdueLoansInternal = internalQuery({
  args: {
    todayIso: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    return await createLoanService(ctx).getOverdueLoans(args.todayIso);
  },
});

export const recordAutomationActivityInternal = internalMutation({
  args: {
    idempotencyKey: v.string(),
    loanId: v.id("loans"),
    eventType: v.string(),
    summary: v.string(),
  },
  handler: async (ctx, args) => {
    return await createLoanService(ctx).recordAutomationActivity(args);
  },
});
