import { ValidationError } from "./errors";
import type { LoanStatus } from "./types";

export type LoanEventType =
  | "loan.requested"
  | "loan.approved"
  | "loan.declined"
  | "loan.returned";

export interface LoanNotificationContext {
  loanId: string;
  toolName: string;
  status: LoanStatus;
  startDate: string;
  endDate: string;
  lenderDisplayName: string;
  borrowerDisplayName: string;
}

export interface MinimizedNotificationPayload {
  idempotencyKey: string;
  eventType: LoanEventType;
  loanId: string;
  toolName: string;
  status: LoanStatus;
  startDate: string;
  endDate: string;
  recipientRole: "lender" | "borrower";
  recipientDisplayName: string;
  counterpartDisplayName: string;
  message: string;
}

interface NotificationTemplate {
  recipientRole: "lender" | "borrower";
  buildMessage: (ctx: LoanNotificationContext) => string;
}

const NOTIFICATION_TEMPLATES: Record<LoanEventType, NotificationTemplate> = {
  "loan.requested": {
    recipientRole: "lender",
    buildMessage: (ctx) =>
      `${ctx.borrowerDisplayName} requested "${ctx.toolName}" (${ctx.startDate} to ${ctx.endDate}).`,
  },
  "loan.approved": {
    recipientRole: "borrower",
    buildMessage: (ctx) =>
      `${ctx.lenderDisplayName} approved your request for "${ctx.toolName}" (${ctx.startDate} to ${ctx.endDate}).`,
  },
  "loan.declined": {
    recipientRole: "borrower",
    buildMessage: (ctx) =>
      `Your request for "${ctx.toolName}" (${ctx.startDate} to ${ctx.endDate}) was declined.`,
  },
  "loan.returned": {
    recipientRole: "borrower",
    buildMessage: (ctx) => `"${ctx.toolName}" has been marked as returned.`,
  },
};

/**
 * Factory mapping domain loan events to strictly minimized notification
 * payloads without repeating framing across event types.
 */
export class NotificationFactory {
  static create(
    eventType: LoanEventType,
    context: LoanNotificationContext,
  ): MinimizedNotificationPayload {
    if (!Object.hasOwn(NOTIFICATION_TEMPLATES, eventType)) {
      throw new ValidationError(
        `Unsupported loan event type: ${String(eventType)}`,
      );
    }
    const template = NOTIFICATION_TEMPLATES[eventType];
    const isLenderRecipient = template.recipientRole === "lender";

    return {
      idempotencyKey: `${eventType}:${context.loanId}:${context.status}`,
      eventType,
      loanId: context.loanId,
      toolName: context.toolName,
      status: context.status,
      startDate: context.startDate,
      endDate: context.endDate,
      recipientRole: template.recipientRole,
      recipientDisplayName: isLenderRecipient
        ? context.lenderDisplayName
        : context.borrowerDisplayName,
      counterpartDisplayName: isLenderRecipient
        ? context.borrowerDisplayName
        : context.lenderDisplayName,
      message: template.buildMessage(context),
    };
  }
}
