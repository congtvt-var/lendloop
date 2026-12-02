import type { AutomationEventId, LoanId, ToolId, UserId } from "../domain/ids";
import type { LoanNotificationContext } from "../domain/notifications";
import { assertAdmin } from "../domain/policies";
import type { ActorIdentity, LoanEntity, LoanStatus } from "../domain/types";
import type {
  AutomationEventReader,
  LoanReader,
  UserReader,
} from "./ports";

export interface AutomationEventView {
  _id: AutomationEventId;
  eventType: string;
  summary: string;
  createdAt: number;
}

export interface EnrichedLoanView {
  _id: LoanId;
  toolId: ToolId;
  toolName: string;
  startDate: string;
  endDate: string;
  note?: string;
  status: LoanStatus;
  lenderDisplayName: string;
  isLenderTrusted: boolean;
  borrowerDisplayName: string;
  lastNotificationSentAt?: number;
  lastReminderSentAt?: number;
  lastAutomationMessage?: string;
  automationEvents: AutomationEventView[];
  createdAt: number;
}

const RECENT_EVENTS_PER_LOAN = 3;
const UNKNOWN_NEIGHBOR = "Neighbor";

/**
 * Read-only projections for loans. Each query batches user lookups into one read.
 * Per-loan event lookups use an index and are capped at a small `take`.
 */
export class LoanQueryService {
  constructor(
    private readonly loans: LoanReader,
    private readonly users: UserReader,
    private readonly automationEvents: AutomationEventReader,
  ) {}

  async listMyRequests(actor: ActorIdentity): Promise<EnrichedLoanView[]> {
    return await this.enrich(await this.loans.listByBorrower(actor.userId));
  }

  async listIncomingRequests(actor: ActorIdentity): Promise<EnrichedLoanView[]> {
    return await this.enrich(await this.loans.listByLender(actor.userId));
  }

  async listAllLoansAdmin(actor: ActorIdentity): Promise<EnrichedLoanView[]> {
    assertAdmin(actor);
    return await this.enrich(await this.loans.listAll());
  }

  async getNotificationContext(loanId: LoanId): Promise<LoanNotificationContext | null> {
    const loan = await this.loans.findById(loanId);
    if (!loan) {
      return null;
    }
    const people = await this.users.findByIds([loan.lenderId, loan.borrowerId]);
    const nameOf = (id: UserId) =>
      people.find((user) => user._id === id)?.displayName ?? UNKNOWN_NEIGHBOR;

    return {
      loanId: loan._id,
      toolName: loan.toolNameSnapshot,
      status: loan.status,
      startDate: loan.startDate,
      endDate: loan.endDate,
      lenderDisplayName: nameOf(loan.lenderId),
      borrowerDisplayName: nameOf(loan.borrowerId),
    };
  }

  private async enrich(loans: LoanEntity[]): Promise<EnrichedLoanView[]> {
    const userIds: UserId[] = Array.from(
      new Set(loans.flatMap((loan) => [loan.lenderId, loan.borrowerId])),
    );
    const people = await this.users.findByIds(userIds);
    const userById = new Map(people.map((user) => [user._id, user]));

    const eventsByLoan = await Promise.all(
      loans.map((loan) =>
        this.automationEvents.listRecentByLoan(loan._id, RECENT_EVENTS_PER_LOAN),
      ),
    );

    return loans.map((loan, index) => {
      const lender = userById.get(loan.lenderId);
      const borrower = userById.get(loan.borrowerId);
      return {
        _id: loan._id,
        toolId: loan.toolId,
        toolName: loan.toolNameSnapshot,
        startDate: loan.startDate,
        endDate: loan.endDate,
        note: loan.note,
        status: loan.status,
        lenderDisplayName: lender?.displayName ?? UNKNOWN_NEIGHBOR,
        isLenderTrusted: lender?.isTrustedLender ?? false,
        borrowerDisplayName: borrower?.displayName ?? UNKNOWN_NEIGHBOR,
        lastNotificationSentAt: loan.lastNotificationSentAt,
        lastReminderSentAt: loan.lastReminderSentAt,
        lastAutomationMessage: loan.lastAutomationMessage,
        automationEvents: eventsByLoan[index].map((event) => ({
          _id: event._id,
          eventType: event.eventType,
          summary: event.summary,
          createdAt: event.createdAt,
        })),
        createdAt: loan.createdAt,
      };
    });
  }
}
