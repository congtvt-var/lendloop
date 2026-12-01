import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../domain/errors";
import type { ActorIdentity, LoanEntity } from "../domain/types";
import {
  assertAdmin,
  assertCanDecideLoan,
  assertCanMarkReturned,
  assertLoanTransition,
  assertNonEmptyText,
  buildOverdueReminderIdempotencyKey,
  dateRangesOverlap,
  getTodayIsoDate,
  validateBorrowDateRange,
} from "../lib/validation";
import type {
  AutomationEventRepository,
  LoanEventScheduler,
  LoanRepository,
  ToolRepository,
  UserRepository,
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

export class LoanService {
  constructor(
    private readonly loans: LoanRepository,
    private readonly tools: ToolRepository,
    private readonly users: UserRepository,
    private readonly automationEvents: AutomationEventRepository,
    private readonly scheduler: LoanEventScheduler,
    private readonly clock: () => number = () => Date.now(),
  ) {}

  async requestBorrow(
    actor: ActorIdentity,
    input: {
      toolId: string;
      startDate: string;
      endDate: string;
      note?: string;
    },
  ): Promise<string> {
    const tool = await this.tools.findById(input.toolId);
    if (!tool) {
      throw new NotFoundError("Tool not found.");
    }
    if (tool.ownerId === actor.userId) {
      throw new ValidationError("You cannot request to borrow your own tool.");
    }

    const now = this.clock();
    validateBorrowDateRange(input.startDate, input.endDate, getTodayIsoDate(now));

    const trimmedNote = input.note?.trim()
      ? assertNonEmptyText(input.note, "Borrow note", 1, 280)
      : undefined;

    const approvedLoans = await this.loans.listByToolAndStatus(
      input.toolId,
      "approved",
    );
    const hasConflict = approvedLoans.some((existing) =>
      dateRangesOverlap(
        input.startDate,
        input.endDate,
        existing.startDate,
        existing.endDate,
      ),
    );
    if (hasConflict || tool.status === "borrowed") {
      throw new ConflictError(
        "This tool is already reserved or borrowed during those dates.",
      );
    }

    const pendingLoans = await this.loans.listByToolAndStatus(
      input.toolId,
      "pending",
    );
    if (pendingLoans.some((l) => l.borrowerId === actor.userId)) {
      throw new ConflictError(
        "You already have a pending request for this tool.",
      );
    }

    const loanId = await this.loans.insert({
      toolId: tool._id,
      toolNameSnapshot: tool.name,
      lenderId: tool.ownerId,
      borrowerId: actor.userId,
      startDate: input.startDate,
      endDate: input.endDate,
      note: trimmedNote,
      status: "pending",
      createdAt: now,
      updatedAt: now,
    });

    await this.scheduler.scheduleLoanEvent(loanId, "loan.requested");
    return loanId;
  }

  async decideRequest(
    actor: ActorIdentity,
    loanId: string,
    decision: "approved" | "declined",
  ): Promise<void> {
    const loan = await this.loans.findById(loanId);
    if (!loan) {
      throw new NotFoundError("Loan request not found.");
    }

    assertCanDecideLoan(actor, loan.lenderId);
    assertLoanTransition(loan.status, decision);

    const tool = await this.tools.findById(loan.toolId);
    if (!tool) {
      throw new NotFoundError("Associated tool no longer exists.");
    }

    const now = this.clock();

    if (decision === "approved") {
      if (tool.status !== "available") {
        throw new ConflictError(
          "Tool is currently borrowed and cannot be approved again.",
        );
      }

      const existingApproved = await this.loans.listByToolAndStatus(
        loan.toolId,
        "approved",
      );
      if (
        existingApproved.some((other) =>
          dateRangesOverlap(
            loan.startDate,
            loan.endDate,
            other.startDate,
            other.endDate,
          ),
        )
      ) {
        throw new ConflictError("Another approved loan overlaps these dates.");
      }

      await this.loans.patch(loan._id, {
        status: "approved",
        updatedAt: now,
      });
      await this.tools.patch(tool._id, {
        status: "borrowed",
        updatedAt: now,
      });

      const competingPending = await this.loans.listByToolAndStatus(
        loan.toolId,
        "pending",
      );
      await Promise.all(
        competingPending
          .filter(
            (other) =>
              other._id !== loan._id &&
              dateRangesOverlap(
                loan.startDate,
                loan.endDate,
                other.startDate,
                other.endDate,
              ),
          )
          .map(async (other) => {
            await this.loans.patch(other._id, {
              status: "declined",
              updatedAt: now,
            });
            await this.scheduler.scheduleLoanEvent(other._id, "loan.declined");
          }),
      );
    } else {
      await this.loans.patch(loan._id, {
        status: "declined",
        updatedAt: now,
      });
    }

    await this.scheduler.scheduleLoanEvent(
      loan._id,
      decision === "approved" ? "loan.approved" : "loan.declined",
    );
  }

  async markReturned(actor: ActorIdentity, loanId: string): Promise<void> {
    const loan = await this.loans.findById(loanId);
    if (!loan) {
      throw new NotFoundError("Loan not found.");
    }

    assertCanMarkReturned(actor, loan.lenderId);
    assertLoanTransition(loan.status, "returned");

    const now = this.clock();
    await this.loans.patch(loan._id, {
      status: "returned",
      updatedAt: now,
    });

    const tool = await this.tools.findById(loan.toolId);
    if (tool) {
      await this.tools.patch(tool._id, {
        status: "available",
        updatedAt: now,
      });
    }

    await this.scheduler.scheduleLoanEvent(loan._id, "loan.returned");
  }

  async listMyRequests(actor: ActorIdentity): Promise<EnrichedLoanView[]> {
    const items = await this.loans.listByBorrower(actor.userId);
    return await this.enrichLoans(items);
  }

  async listIncomingRequests(actor: ActorIdentity): Promise<EnrichedLoanView[]> {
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

  async getOverdueLoans(todayIsoInput?: string) {
    const todayIso = todayIsoInput ?? getTodayIsoDate(this.clock());
    const approvedLoans = await this.loans.listByStatus("approved");
    const overdue = approvedLoans.filter((loan) => loan.endDate < todayIso);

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
        const borrower = await this.users.findById(loan.borrowerId);
        return {
          loanId: loan._id,
          toolName: loan.toolNameSnapshot,
          dueDate: loan.endDate,
          borrowerDisplayName: borrower?.displayName ?? "Neighbor",
          idempotencyKey,
        };
      }),
    );

    return {
      todayIso,
      loans: items.filter((item): item is NonNullable<typeof item> => item !== null),
    };
  }

  async recordAutomationActivity(input: {
    idempotencyKey: string;
    loanId: string;
    eventType: string;
    summary: string;
  }): Promise<
    { ok: true; deduplicated: boolean } | { ok: false; deduplicated: false; reason: string }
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
      loanId: input.loanId,
      eventType: input.eventType,
      summary: input.summary,
      createdAt: now,
    });

    const isReminder = input.eventType.includes("reminder");
    await this.loans.patch(loan._id, {
      ...(isReminder
        ? { lastReminderSentAt: now }
        : { lastNotificationSentAt: now }),
      lastAutomationMessage: input.summary,
      updatedAt: now,
    });

    return { ok: true, deduplicated: false };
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
