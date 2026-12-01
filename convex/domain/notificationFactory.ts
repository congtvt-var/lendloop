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

/**
 * Strategy abstraction for constructing strictly minimized notification payloads
 * containing only the fields needed to notify the relevant participant.
 */
export interface NotificationStrategy {
  build(ctx: LoanNotificationContext): MinimizedNotificationPayload;
}

class LoanRequestedStrategy implements NotificationStrategy {
  build(ctx: LoanNotificationContext): MinimizedNotificationPayload {
    return {
      idempotencyKey: `loan.requested:${ctx.loanId}:${ctx.status}`,
      eventType: "loan.requested",
      loanId: ctx.loanId,
      toolName: ctx.toolName,
      status: ctx.status,
      startDate: ctx.startDate,
      endDate: ctx.endDate,
      recipientRole: "lender",
      recipientDisplayName: ctx.lenderDisplayName,
      counterpartDisplayName: ctx.borrowerDisplayName,
      message: `${ctx.borrowerDisplayName} requested "${ctx.toolName}" (${ctx.startDate} to ${ctx.endDate}).`,
    };
  }
}

class LoanApprovedStrategy implements NotificationStrategy {
  build(ctx: LoanNotificationContext): MinimizedNotificationPayload {
    return {
      idempotencyKey: `loan.approved:${ctx.loanId}:${ctx.status}`,
      eventType: "loan.approved",
      loanId: ctx.loanId,
      toolName: ctx.toolName,
      status: ctx.status,
      startDate: ctx.startDate,
      endDate: ctx.endDate,
      recipientRole: "borrower",
      recipientDisplayName: ctx.borrowerDisplayName,
      counterpartDisplayName: ctx.lenderDisplayName,
      message: `${ctx.lenderDisplayName} approved your request for "${ctx.toolName}" (${ctx.startDate} to ${ctx.endDate}).`,
    };
  }
}

class LoanDeclinedStrategy implements NotificationStrategy {
  build(ctx: LoanNotificationContext): MinimizedNotificationPayload {
    return {
      idempotencyKey: `loan.declined:${ctx.loanId}:${ctx.status}`,
      eventType: "loan.declined",
      loanId: ctx.loanId,
      toolName: ctx.toolName,
      status: ctx.status,
      startDate: ctx.startDate,
      endDate: ctx.endDate,
      recipientRole: "borrower",
      recipientDisplayName: ctx.borrowerDisplayName,
      counterpartDisplayName: ctx.lenderDisplayName,
      message: `Your request for "${ctx.toolName}" (${ctx.startDate} to ${ctx.endDate}) was declined.`,
    };
  }
}

class LoanReturnedStrategy implements NotificationStrategy {
  build(ctx: LoanNotificationContext): MinimizedNotificationPayload {
    return {
      idempotencyKey: `loan.returned:${ctx.loanId}:${ctx.status}`,
      eventType: "loan.returned",
      loanId: ctx.loanId,
      toolName: ctx.toolName,
      status: ctx.status,
      startDate: ctx.startDate,
      endDate: ctx.endDate,
      recipientRole: "borrower",
      recipientDisplayName: ctx.borrowerDisplayName,
      counterpartDisplayName: ctx.lenderDisplayName,
      message: `"${ctx.toolName}" has been marked as returned.`,
    };
  }
}

/**
 * Factory mapping domain loan events to their corresponding notification strategy.
 */
export class NotificationFactory {
  private static readonly strategies: Record<LoanEventType, NotificationStrategy> = {
    "loan.requested": new LoanRequestedStrategy(),
    "loan.approved": new LoanApprovedStrategy(),
    "loan.declined": new LoanDeclinedStrategy(),
    "loan.returned": new LoanReturnedStrategy(),
  };

  static create(
    eventType: LoanEventType,
    context: LoanNotificationContext,
  ): MinimizedNotificationPayload {
    const strategy = NotificationFactory.strategies[eventType];
    if (!strategy) {
      throw new ValidationError(`Unsupported loan event type: ${String(eventType)}`);
    }
    return strategy.build(context);
  }
}
