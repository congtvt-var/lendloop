import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalAction } from "./_generated/server";
import { dispatchLoanNotification } from "./integrations/loanDispatch";
import { loanEventTypeValidator } from "./validators";

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

/** Thin Convex wiring. Delivery policy lives in `integrations/loanDispatch.ts`. */
export const dispatchLoanEvent = internalAction({
  args: {
    loanId: v.id("loans"),
    eventType: loanEventTypeValidator,
  },
  handler: async (ctx, args) => {
    await dispatchLoanNotification(args.loanId, args.eventType, {
      loadContext: (loanId) =>
        ctx.runQuery(internal.loans.getNotificationPayloadInternal, { loanId }),
      recordOutcome: async ({ loanId, idempotencyKey, eventType, summary }) => {
        await ctx.runMutation(internal.loans.recordAutomationActivityInternal, {
          idempotencyKey,
          loanId,
          eventType: `${eventType}.failed`,
          summary,
        });
      },
      env: {
        webhookUrl: process.env.N8N_REQUEST_NOTIFICATION_WEBHOOK_URL,
        webhookSecret: process.env.LENDLOOP_WEBHOOK_SECRET,
      },
      fetch,
      sleep,
      logError: console.error,
    });
  },
});
