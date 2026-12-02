import type { LoanId } from "./ids";

/** Event kinds written by automation (n8n) back into the audit trail. */
export const AUTOMATION_EVENT_KINDS = {
  OVERDUE_REMINDER_SENT: "overdue.reminder.sent",
} as const;

export function isReminderAutomationEvent(eventType: string): boolean {
  return eventType === AUTOMATION_EVENT_KINDS.OVERDUE_REMINDER_SENT;
}

/** One reminder per loan per calendar day, so retries never duplicate it. */
export function buildOverdueReminderIdempotencyKey(
  loanId: LoanId,
  todayIso: string,
): string {
  return `overdue-reminder:${loanId}:${todayIso}`;
}
