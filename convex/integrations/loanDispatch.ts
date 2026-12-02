import type { LoanId } from "../domain/ids";
import { buildLoanNotification, type LoanNotificationContext } from "../domain/notifications";
import type { LoanEventType } from "../domain/types";
import { WebhookSigner } from "./hmac";
import { deliverWebhook, type DeliveryDependencies } from "./webhookDelivery";

export type DispatchOutcome =
  | { status: "missing-loan" }
  | { status: "unconfigured" }
  | { status: "delivered"; attempts: number }
  | { status: "failed"; attempts: number; reason: string };

export interface DispatchDependencies extends DeliveryDependencies {
  loadContext: (loanId: LoanId) => Promise<LoanNotificationContext | null>;
  /** Writes a delivery outcome to the loan's audit trail. */
  recordOutcome: (record: {
    loanId: LoanId;
    idempotencyKey: string;
    eventType: string;
    summary: string;
  }) => Promise<void>;
  env: { webhookUrl?: string; webhookSecret?: string };
  logError: (message: string) => void;
  nowMs?: () => number;
}

/**
 * Builds, signs and delivers one loan notification. Every outcome that is not a
 * successful delivery is recorded on the loan, so nothing fails silently.
 */
export async function dispatchLoanNotification(
  loanId: LoanId,
  eventType: LoanEventType,
  deps: DispatchDependencies,
): Promise<DispatchOutcome> {
  const context = await deps.loadContext(loanId);
  if (!context) {
    return { status: "missing-loan" };
  }

  const payload = buildLoanNotification(eventType, context);
  const { webhookUrl, webhookSecret } = deps.env;

  if (!webhookUrl || !webhookSecret) {
    deps.logError(
      `[LendLoop] Missing N8N_REQUEST_NOTIFICATION_WEBHOOK_URL or LENDLOOP_WEBHOOK_SECRET; skipped ${eventType} for loan ${loanId}.`,
    );
    await deps.recordOutcome({
      loanId,
      idempotencyKey: `dispatch-unconfigured:${payload.idempotencyKey}`,
      eventType,
      summary: "Notification skipped: webhook environment not configured",
    });
    return { status: "unconfigured" };
  }

  const nowMs = deps.nowMs?.() ?? Date.now();
  const body = JSON.stringify({
    ...payload,
    occurredAt: new Date(nowMs).toISOString(),
  });
  const { timestamp, signature } = await new WebhookSigner(webhookSecret).sign({
    canonicalPayload: body,
    nowMs,
  });

  const result = await deliverWebhook({
    url: webhookUrl,
    body,
    headers: {
      "Content-Type": "application/json",
      "X-LendLoop-Event": eventType,
      "X-LendLoop-Timestamp": timestamp,
      "X-LendLoop-Signature": signature,
    },
    deps,
  });

  if (result.delivered) {
    return { status: "delivered", attempts: result.attempts };
  }

  deps.logError(
    `[LendLoop] Failed to deliver ${eventType} for loan ${loanId} after ${result.attempts} attempt(s): ${result.reason}`,
  );
  await deps.recordOutcome({
    loanId,
    idempotencyKey: `dispatch-failed:${payload.idempotencyKey}`,
    eventType,
    summary: "Notification delivery failed",
  });
  return { status: "failed", attempts: result.attempts, reason: result.reason };
}
