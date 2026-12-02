import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalAction } from "./_generated/server";
import { NotificationFactory } from "./domain/notificationFactory";
import { WebhookSigner } from "./lib/security";

const MAX_ATTEMPTS = 3;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export const dispatchLoanEvent = internalAction({
  args: {
    loanId: v.id("loans"),
    eventType: v.union(
      v.literal("loan.requested"),
      v.literal("loan.approved"),
      v.literal("loan.declined"),
      v.literal("loan.returned"),
    ),
  },
  handler: async (ctx, args) => {
    const context = await ctx.runQuery(
      internal.loans.getNotificationPayloadInternal,
      { loanId: args.loanId },
    );

    if (!context) {
      return;
    }

    const minimizedPayload = NotificationFactory.create(args.eventType, context);
    const webhookUrl = process.env.N8N_REQUEST_NOTIFICATION_WEBHOOK_URL;
    const webhookSecret = process.env.LENDLOOP_WEBHOOK_SECRET;

    if (!webhookUrl || !webhookSecret) {
      console.error(
        `[LendLoop] Missing N8N_REQUEST_NOTIFICATION_WEBHOOK_URL or LENDLOOP_WEBHOOK_SECRET; recording delivery failure for ${args.eventType} on loan ${args.loanId}.`,
      );
      await ctx.runMutation(internal.loans.recordAutomationActivityInternal, {
        idempotencyKey: `dispatch-unconfigured:${minimizedPayload.idempotencyKey}`,
        loanId: args.loanId,
        eventType: `${args.eventType}.failed`,
        summary: "Notification skipped: webhook environment not configured",
      });
      return;
    }

    const rawBody = JSON.stringify({
      ...minimizedPayload,
      occurredAt: new Date().toISOString(),
    });

    const signer = new WebhookSigner(webhookSecret);
    const { timestamp, signature } = await signer.sign(rawBody);

    let lastError = "";
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
      try {
        const response = await fetch(webhookUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-LendLoop-Event": args.eventType,
            "X-LendLoop-Timestamp": timestamp,
            "X-LendLoop-Signature": signature,
          },
          body: rawBody,
        });

        if (response.ok) {
          return;
        }

        lastError = `HTTP ${response.status} ${response.statusText}`;
      } catch (err) {
        lastError = err instanceof Error ? err.message : "Network error";
      }

      if (attempt < MAX_ATTEMPTS) {
        await sleep(500 * 2 ** (attempt - 1));
      }
    }

    console.error(
      `[LendLoop] Failed to deliver webhook ${args.eventType} for loan ${args.loanId}: ${lastError}`,
    );

    await ctx.runMutation(internal.loans.recordAutomationActivityInternal, {
      idempotencyKey: `dispatch-failed:${minimizedPayload.idempotencyKey}`,
      loanId: args.loanId,
      eventType: `${args.eventType}.failed`,
      summary: "Notification delivery failed",
    });
  },
});
