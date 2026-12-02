import type { Scheduler } from "convex/server";
import { internal } from "../../_generated/api";
import type { LoanId } from "../../domain/ids";
import type { LoanEventType } from "../../domain/types";
import type { LoanEventScheduler } from "../../application/ports";

/** Delivery runs in a separate action, so a slow webhook never blocks the loan mutation. */
export class ConvexLoanEventScheduler implements LoanEventScheduler {
  constructor(private readonly scheduler: Scheduler) {}

  async scheduleLoanEvent(loanId: LoanId, eventType: LoanEventType): Promise<void> {
    await this.scheduler.runAfter(0, internal.webhooks.dispatchLoanEvent, {
      loanId,
      eventType,
    });
  }
}
