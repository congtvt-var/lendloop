import { v } from "convex/values";
import {
  internalMutation,
  internalQuery,
  mutation,
  query,
} from "./_generated/server";
import { requireSignedInUser } from "./lib/auth";
import {
  createAutomationCommandService,
  createAutomationQueryService,
  createLoanCommandService,
  createLoanQueryService,
} from "./repositories/convexRepositories";

export const requestBorrow = mutation({
  args: {
    toolId: v.id("tools"),
    startDate: v.string(),
    endDate: v.string(),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { actor } = await requireSignedInUser(ctx);
    return await createLoanCommandService(ctx).requestBorrow(actor, args);
  },
});

export const decideRequest = mutation({
  args: {
    loanId: v.id("loans"),
    decision: v.union(v.literal("approved"), v.literal("declined")),
  },
  handler: async (ctx, args) => {
    const { actor } = await requireSignedInUser(ctx);
    await createLoanCommandService(ctx).decideRequest(
      actor,
      args.loanId,
      args.decision,
    );
  },
});

export const markReturned = mutation({
  args: {
    loanId: v.id("loans"),
  },
  handler: async (ctx, args) => {
    const { actor } = await requireSignedInUser(ctx);
    await createLoanCommandService(ctx).markReturned(actor, args.loanId);
  },
});

export const listMyRequests = query({
  args: {},
  handler: async (ctx) => {
    const { actor } = await requireSignedInUser(ctx);
    return await createLoanQueryService(ctx).listMyRequests(actor);
  },
});

export const listIncomingRequests = query({
  args: {},
  handler: async (ctx) => {
    const { actor } = await requireSignedInUser(ctx);
    return await createLoanQueryService(ctx).listIncomingRequests(actor);
  },
});

export const listAllLoansAdmin = query({
  args: {},
  handler: async (ctx) => {
    const { actor } = await requireSignedInUser(ctx);
    return await createLoanQueryService(ctx).listAllLoansAdmin(actor);
  },
});

export const getNotificationPayloadInternal = internalQuery({
  args: {
    loanId: v.id("loans"),
  },
  handler: async (ctx, args) => {
    return await createLoanQueryService(ctx).getNotificationContext(
      args.loanId,
    );
  },
});

export const getOverdueLoansInternal = internalQuery({
  args: {
    todayIso: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    return await createAutomationQueryService(ctx).getOverdueLoans(
      args.todayIso,
    );
  },
});

export const recordAutomationActivityInternal = internalMutation({
  args: {
    idempotencyKey: v.string(),
    loanId: v.string(),
    eventType: v.string(),
    summary: v.string(),
  },
  handler: async (ctx, args) => {
    return await createAutomationCommandService(ctx).recordAutomationActivity(
      args,
    );
  },
});
