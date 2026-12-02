import { getTodayIsoDate } from "../domain/dates";
import { buildOverdueReminderIdempotencyKey } from "../domain/automation";
import type { LoanId, UserId } from "../domain/ids";
import type { Clock, AutomationEventReader, LoanReader, UserReader } from "./ports";

export interface OverdueLoanItem {
  loanId: LoanId;
  toolName: string;
  dueDate: string;
  borrowerDisplayName: string;
  idempotencyKey: string;
}

export interface OverdueLoansPayload {
  todayIso: string;
  loans: OverdueLoanItem[];
}

export class AutomationQueryService {
  constructor(
    private readonly loans: LoanReader,
    private readonly users: UserReader,
    private readonly automationEvents: AutomationEventReader,
    private readonly clock: Clock = () => Date.now(),
  ) {}

  /**
   * Approved loans past their end date that have no reminder recorded for `todayIso`.
   * Reminders are idempotent per day, so repeated polling is harmless.
   */
  async getOverdueLoans(todayIsoInput?: string): Promise<OverdueLoansPayload> {
    const todayIso = todayIsoInput ?? getTodayIsoDate(this.clock());
    const approved = await this.loans.listByStatus("approved");
    const overdue = approved.filter((loan) => loan.endDate < todayIso);

    const borrowerIds: UserId[] = Array.from(new Set(overdue.map((loan) => loan.borrowerId)));
    const borrowers = await this.users.findByIds(borrowerIds);
    const nameById = new Map(borrowers.map((user) => [user._id, user.displayName]));

    const candidates = await Promise.all(
      overdue.map(async (loan): Promise<OverdueLoanItem | null> => {
        const idempotencyKey = buildOverdueReminderIdempotencyKey(loan._id, todayIso);
        if (await this.automationEvents.findByIdempotencyKey(idempotencyKey)) {
          return null;
        }
        return {
          loanId: loan._id,
          toolName: loan.toolNameSnapshot,
          dueDate: loan.endDate,
          borrowerDisplayName: nameById.get(loan.borrowerId) ?? "Neighbor",
          idempotencyKey,
        };
      }),
    );

    return {
      todayIso,
      loans: candidates.filter((item): item is OverdueLoanItem => item !== null),
    };
  }
}
