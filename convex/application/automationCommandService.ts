import { isReminderAutomationEvent } from "../domain/automation";
import type { LoanId } from "../domain/ids";
import type {
  AutomationEventRepository,
  Clock,
  LoanRepository,
} from "./ports";

export interface AutomationActivityInput {
  idempotencyKey: string;
  loanId: LoanId;
  eventType: string;
  summary: string;
}

export type AutomationActivityResult =
  | { ok: true; deduplicated: boolean }
  | { ok: false; deduplicated: false; reason: string };

/** Records n8n delivery write-backs. Duplicate keys are acknowledged, not re-applied. */
export class AutomationCommandService {
  constructor(
    private readonly loans: LoanRepository,
    private readonly automationEvents: AutomationEventRepository,
    private readonly clock: Clock = () => Date.now(),
  ) {}

  async recordAutomationActivity(
    input: AutomationActivityInput,
  ): Promise<AutomationActivityResult> {
    if (await this.automationEvents.findByIdempotencyKey(input.idempotencyKey)) {
      return { ok: true, deduplicated: true };
    }

    const loan = await this.loans.findById(input.loanId);
    if (!loan) {
      return { ok: false, deduplicated: false, reason: "Loan not found" };
    }

    const now = this.clock();
    await this.automationEvents.insert({
      idempotencyKey: input.idempotencyKey,
      loanId: loan._id,
      eventType: input.eventType,
      summary: input.summary,
      createdAt: now,
    });

    const isReminder = isReminderAutomationEvent(input.eventType);
    await this.loans.patch(loan._id, {
      ...(isReminder
        ? { lastReminderSentAt: now }
        : { lastNotificationSentAt: now }),
      lastAutomationMessage: input.summary,
      updatedAt: now,
    });

    return { ok: true, deduplicated: false };
  }
}
