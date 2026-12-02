import type { LoanEventType, LoanStatus } from "./types";

export interface LoanNotificationContext {
  loanId: string;
  toolName: string;
  status: LoanStatus;
  startDate: string;
  endDate: string;
  lenderDisplayName: string;
  borrowerDisplayName: string;
}

export type NotificationRecipientRole = "lender" | "borrower";

/** Strictly minimized payload: only what the recipient needs to read the message. */
export interface LoanNotificationPayload {
  idempotencyKey: string;
  eventType: LoanEventType;
  loanId: string;
  toolName: string;
  status: LoanStatus;
  startDate: string;
  endDate: string;
  recipientRole: NotificationRecipientRole;
  recipientDisplayName: string;
  counterpartDisplayName: string;
  message: string;
}

interface NotificationTemplate {
  recipientRole: NotificationRecipientRole;
  message: (ctx: LoanNotificationContext) => string;
}

const TEMPLATES: Record<LoanEventType, NotificationTemplate> = {
  "loan.requested": {
    recipientRole: "lender",
    message: (ctx) =>
      `${ctx.borrowerDisplayName} requested "${ctx.toolName}" (${ctx.startDate} to ${ctx.endDate}).`,
  },
  "loan.approved": {
    recipientRole: "borrower",
    message: (ctx) =>
      `${ctx.lenderDisplayName} approved your request for "${ctx.toolName}" (${ctx.startDate} to ${ctx.endDate}).`,
  },
  "loan.declined": {
    recipientRole: "borrower",
    message: (ctx) =>
      `Your request for "${ctx.toolName}" (${ctx.startDate} to ${ctx.endDate}) was declined.`,
  },
  "loan.returned": {
    recipientRole: "borrower",
    message: (ctx) => `"${ctx.toolName}" has been marked as returned.`,
  },
  "loan.cancelled": {
    recipientRole: "borrower",
    message: (ctx) =>
      `Your request for "${ctx.toolName}" (${ctx.startDate} to ${ctx.endDate}) was cancelled.`,
  },
  "loan.withdrawn": {
    recipientRole: "lender",
    message: (ctx) =>
      `${ctx.borrowerDisplayName} cancelled their booking for "${ctx.toolName}" (${ctx.startDate} to ${ctx.endDate}).`,
  },
};

/**
 * Builds the outbound payload for a loan event. The recipient is derived from the
 * event template, so the caller cannot choose who receives a notification.
 */
export function buildLoanNotification(
  eventType: LoanEventType,
  ctx: LoanNotificationContext,
): LoanNotificationPayload {
  const template = TEMPLATES[eventType];
  const notifyLender = template.recipientRole === "lender";

  return {
    idempotencyKey: `${eventType}:${ctx.loanId}:${ctx.status}`,
    eventType,
    loanId: ctx.loanId,
    toolName: ctx.toolName,
    status: ctx.status,
    startDate: ctx.startDate,
    endDate: ctx.endDate,
    recipientRole: template.recipientRole,
    recipientDisplayName: notifyLender
      ? ctx.lenderDisplayName
      : ctx.borrowerDisplayName,
    counterpartDisplayName: notifyLender
      ? ctx.borrowerDisplayName
      : ctx.lenderDisplayName,
    message: template.message(ctx),
  };
}
