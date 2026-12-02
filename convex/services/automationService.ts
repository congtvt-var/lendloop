import { isReminderAutomationEvent } from "../domain/types";
import {
  buildOverdueReminderIdempotencyKey,
  getTodayIsoDate,
} from "../lib/dates";
import type {
  AutomationEventReader,
  AutomationEventRepository,
  LoanReader,
  LoanRepository,
  UserReader,
} from "./repositories";

export class AutomationQueryService {
  constructor(
    private readonly loans: LoanReader,
    private readonly users: UserReader,
    private readonly automationEvents: AutomationEventReader,
    private readonly clock: () => number = () => Date.now(),
  ) {}

  async getOverdueLoans(todayIsoInput?: string) {
    const todayIso = todayIsoInput ?? getTodayIsoDate(this.clock());
    const approvedLoans = await this.loans.listByStatus("approved");
    const overdue = approvedLoans.filter((loan) => loan.endDate < todayIso);

    const borrowerIds = Array.from(new Set(overdue.map((l) => l.borrowerId)));
    const borrowers = await this.users.findByIds(borrowerIds);
    const borrowerMap = new Map(borrowers.map((u) => [u._id, u]));

    const items = await Promise.all(
      overdue.map(async (loan) => {
        const idempotencyKey = buildOverdueReminderIdempotencyKey(
          loan._id,
          todayIso,
        );
        const alreadyRecorded =
          await this.automationEvents.findByIdempotencyKey(idempotencyKey);
        if (alreadyRecorded) {
          return null;
        }
        return {
          loanId: loan._id,
          toolName: loan.toolNameSnapshot,
          dueDate: loan.endDate,
          borrowerDisplayName:
            borrowerMap.get(loan.borrowerId)?.displayName ?? "Neighbor",
          idempotencyKey,
        };
      }),
    );

    return {
      todayIso,
      loans: items.filter(
        (item): item is NonNullable<typeof item> => item !== null,
      ),
    };
  }
}

export class AutomationCommandService {
  constructor(
    private readonly loans: LoanRepository,
    private readonly automationEvents: AutomationEventRepository,
    private readonly clock: () => number = () => Date.now(),
  ) {}

  async recordAutomationActivity(input: {
    idempotencyKey: string;
    loanId: string;
    eventType: string;
    summary: string;
  }): Promise<
    | { ok: true; deduplicated: boolean }
    | { ok: false; deduplicated: false; reason: string }
  > {
    const existing = await this.automationEvents.findByIdempotencyKey(
      input.idempotencyKey,
    );
    if (existing) {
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
