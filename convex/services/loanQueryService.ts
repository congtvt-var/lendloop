import type { ActorIdentity, LoanEntity } from "../domain/types";
import { assertAdmin } from "../lib/rbac";
import type {
  AutomationEventReader,
  LoanReader,
  UserReader,
} from "./repositories";

export interface EnrichedLoanView {
  _id: string;
  toolId: string;
  toolName: string;
  startDate: string;
  endDate: string;
  note?: string;
  status: LoanEntity["status"];
  lenderDisplayName: string;
  isLenderTrusted: boolean;
  borrowerDisplayName: string;
  lastNotificationSentAt?: number;
  lastReminderSentAt?: number;
  lastAutomationMessage?: string;
  automationEvents: Array<{
    _id: string;
    eventType: string;
    summary: string;
    createdAt: number;
  }>;
  createdAt: number;
}

/**
 * Read-only query projections for loans and notification payloads.
 * Note on scale: `listAllLoansAdmin` collects the `loans` table and joins recent
 * automation events per loan; if scaling beyond single neighborhoods, replace
 * with Convex cursor pagination (`paginationOptsValidator`) and denormalized
 * latest-event fields.
 */
export class LoanQueryService {
  constructor(
    private readonly loans: LoanReader,
    private readonly users: UserReader,
    private readonly automationEvents: AutomationEventReader,
  ) {}

  async listMyRequests(actor: ActorIdentity): Promise<EnrichedLoanView[]> {
    const items = await this.loans.listByBorrower(actor.userId);
    return await this.enrichLoans(items);
  }

  async listIncomingRequests(
    actor: ActorIdentity,
  ): Promise<EnrichedLoanView[]> {
    const items = await this.loans.listByLender(actor.userId);
    return await this.enrichLoans(items);
  }

  async listAllLoansAdmin(actor: ActorIdentity): Promise<EnrichedLoanView[]> {
    assertAdmin(actor);
    const items = await this.loans.listAll();
    return await this.enrichLoans(items);
  }

  async getNotificationContext(loanId: string) {
    const loan = await this.loans.findById(loanId);
    if (!loan) {
      return null;
    }
    const users = await this.users.findByIds([loan.lenderId, loan.borrowerId]);
    const userMap = new Map(users.map((u) => [u._id, u]));
    return {
      loanId: loan._id,
      toolName: loan.toolNameSnapshot,
      status: loan.status,
      startDate: loan.startDate,
      endDate: loan.endDate,
      lenderDisplayName: userMap.get(loan.lenderId)?.displayName ?? "Neighbor",
      borrowerDisplayName:
        userMap.get(loan.borrowerId)?.displayName ?? "Neighbor",
    };
  }

  private async enrichLoans(loans: LoanEntity[]): Promise<EnrichedLoanView[]> {
    const userIds = Array.from(
      new Set(loans.flatMap((loan) => [loan.lenderId, loan.borrowerId])),
    );
    const users = await this.users.findByIds(userIds);
    const userMap = new Map(users.map((u) => [u._id, u]));

    const eventsByLoan = await Promise.all(
      loans.map((loan) => this.automationEvents.listRecentByLoan(loan._id, 3)),
    );

    return loans.map((loan, index) => {
      const lender = userMap.get(loan.lenderId);
      const borrower = userMap.get(loan.borrowerId);
      return {
        _id: loan._id,
        toolId: loan.toolId,
        toolName: loan.toolNameSnapshot,
        startDate: loan.startDate,
        endDate: loan.endDate,
        note: loan.note,
        status: loan.status,
        lenderDisplayName: lender?.displayName ?? "Neighbor",
        isLenderTrusted: lender?.isTrustedLender ?? false,
        borrowerDisplayName: borrower?.displayName ?? "Neighbor",
        lastNotificationSentAt: loan.lastNotificationSentAt,
        lastReminderSentAt: loan.lastReminderSentAt,
        lastAutomationMessage: loan.lastAutomationMessage,
        automationEvents: eventsByLoan[index].map((ev) => ({
          _id: ev._id,
          eventType: ev.eventType,
          summary: ev.summary,
          createdAt: ev.createdAt,
        })),
        createdAt: loan.createdAt,
      };
    });
  }
}
