import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalAction } from "./_generated/server";
import { signWebhookPayload } from "./lib/security";

const MAX_ATTEMPTS = 3;

const EVENT_SUMMARIES: Record<string, string> = {
  "loan.requested": "Borrow request notification sent",
  "loan.approved": "Approval notification sent",
  "loan.declined": "Decline notification sent",
  "loan.returned": "Return confirmation notification sent",
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Outbound webhook dispatcher from Convex -> n8n.
 * Sends strictly minimal fields signed with HMAC-SHA256 (`sha256=<hex>`) and
 * retries transient delivery errors before recording a visible failure event.
 */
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
    const payload = await ctx.runQuery(
      internal.loans.getNotificationPayloadInternal,
      { loanId: args.loanId },
    );

    if (!payload) {
      return;
    }

    const webhookUrl = process.env.N8N_REQUEST_NOTIFICATION_WEBHOOK_URL;
    const webhookSecret = process.env.LENDLOOP_WEBHOOK_SECRET;

    if (!webhookUrl || !webhookSecret) {
      console.warn(
        `[LendLoop] Skipping outbound webhook (${args.eventType}): N8N_REQUEST_NOTIFICATION_WEBHOOK_URL or LENDLOOP_WEBHOOK_SECRET is not configured.`,
      );
      return;
    }

    const occurredAt = new Date().toISOString();
    const idempotencyKey = `${args.eventType}:${args.loanId}:${payload.status}`;

    // Strict data minimization: transmit only fields required for the alert.
    const bodyObject = {
      idempotencyKey,
      eventType: args.eventType,
      occurredAt,
      loanId: payload.loanId,
      toolName: payload.toolName,
      status: payload.status,
      startDate: payload.startDate,
      endDate: payload.endDate,
      lenderDisplayName: payload.lenderDisplayName,
      borrowerDisplayName: payload.borrowerDisplayName,
    };
    const rawBody = JSON.stringify(bodyObject);
    const timestampSeconds = Math.floor(Date.now() / 1000).toString();
    const signature = await signWebhookPayload(
      webhookSecret,
      timestampSeconds,
      rawBody,
    );

    let lastError = "";
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
      try {
        const response = await fetch(webhookUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-LendLoop-Event": args.eventType,
            "X-LendLoop-Timestamp": timestampSeconds,
            "X-LendLoop-Signature": signature,
          },
          body: rawBody,
        });

        if (response.ok) {
          await ctx.runMutation(
            internal.loans.recordAutomationActivityInternal,
            {
              idempotencyKey: `dispatch-ack:${idempotencyKey}`,
              loanId: args.loanId,
              eventType: `${args.eventType}.dispatched`,
              summary:
                EVENT_SUMMARIES[args.eventType] ?? "Notification delivered",
            },
          );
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
      idempotencyKey: `dispatch-failed:${idempotencyKey}`,
      loanId: args.loanId,
      eventType: `${args.eventType}.failed`,
      summary: "Notification delivery failed (queued for retry review)",
    });
  },
});
