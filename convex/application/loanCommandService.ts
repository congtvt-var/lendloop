import {
  getMaxLocalTodayIsoDate,
  getMinLocalTodayIsoDate,
  getTodayIsoDate,
  validateBorrowDateRange,
} from "../domain/dates";
import { ConflictError, NotFoundError, ValidationError } from "../domain/errors";
import {
  assertCanCancelLoan,
  assertCanDecideLoan,
  assertCanMarkReturned,
} from "../domain/policies";
import {
  assertLoanTransition,
  findConflictingLoans,
  isLoanInHand,
} from "../domain/loanRules";
import type { LoanId, ToolId } from "../domain/ids";
import type { ActorIdentity, LoanEntity } from "../domain/types";
import { normalizeBorrowNote } from "../domain/validation";
import type {
  Clock,
  LoanEventScheduler,
  LoanRepository,
  ToolReader,
} from "./ports";

export interface BorrowRequestInput {
  toolId: ToolId;
  startDate: string;
  endDate: string;
  note?: string;
}

/**
 * Loan state changes: request, decide, cancel/withdraw, return. Each check runs
 * inside the same Convex mutation, which is serializable, so overlap checks cannot race.
 */
export class LoanCommandService {
  constructor(
    private readonly loans: LoanRepository,
    private readonly tools: ToolReader,
    private readonly scheduler: LoanEventScheduler,
    private readonly clock: Clock = () => Date.now(),
  ) {}

  async requestBorrow(actor: ActorIdentity, input: BorrowRequestInput): Promise<LoanId> {
    const tool = await this.tools.findById(input.toolId);
    if (!tool) {
      throw new NotFoundError("Tool not found.");
    }
    if (tool.ownerId === actor.userId) {
      throw new ValidationError("You cannot request to borrow your own tool.");
    }

    const now = this.clock();
    validateBorrowDateRange(input.startDate, input.endDate, now);
    const note = normalizeBorrowNote(input.note);

    const approved = await this.loans.listByToolAndStatus(input.toolId, "approved");
    const conflicts = findConflictingLoans(
      approved,
      { startDate: input.startDate, endDate: input.endDate },
      { todayIso: getTodayIsoDate(now) },
    );
    if (conflicts.length > 0) {
      throw new ConflictError(
        "This tool is already reserved or borrowed during those dates.",
      );
    }

    const pending = await this.loans.listByToolAndStatus(input.toolId, "pending");
    if (pending.some((loan) => loan.borrowerId === actor.userId)) {
      throw new ConflictError("You already have a pending request for this tool.");
    }

    const loanId = await this.loans.insert({
      toolId: tool._id,
      toolNameSnapshot: tool.name,
      lenderId: tool.ownerId,
      borrowerId: actor.userId,
      startDate: input.startDate,
      endDate: input.endDate,
      note,
      status: "pending",
      createdAt: now,
      updatedAt: now,
    });

    await this.scheduler.scheduleLoanEvent(loanId, "loan.requested");
    return loanId;
  }

  async decideRequest(
    actor: ActorIdentity,
    loanId: LoanId,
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
    if (decision === "declined") {
      await this.loans.patch(loan._id, { status: "declined", updatedAt: now });
      await this.scheduler.scheduleLoanEvent(loan._id, "loan.declined");
      return;
    }

    await this.approve(loan, now);
  }

  /**
   * Cancels a pending request or an upcoming unstarted approved reservation.
   * Once the loan's start date has arrived and the borrower may hold the item,
   * it must be closed via `markReturned` instead.
   */
  async cancelLoan(actor: ActorIdentity, loanId: LoanId): Promise<void> {
    const loan = await this.loans.findById(loanId);
    if (!loan) {
      throw new NotFoundError("Loan request not found.");
    }
    assertCanCancelLoan(actor, loan);
    assertLoanTransition(loan.status, "cancelled");

    const now = this.clock();
    if (isLoanInHand(loan, getMinLocalTodayIsoDate(now))) {
      throw new ConflictError(
        "This loan has already started; mark it returned once the tool comes back.",
      );
    }

    await this.loans.patch(loan._id, { status: "cancelled", updatedAt: now });
    const eventType =
      actor.userId === loan.borrowerId ? "loan.withdrawn" : "loan.cancelled";
    await this.scheduler.scheduleLoanEvent(loan._id, eventType);
  }

  async markReturned(actor: ActorIdentity, loanId: LoanId): Promise<void> {
    const loan = await this.loans.findById(loanId);
    if (!loan) {
      throw new NotFoundError("Loan not found.");
    }
    assertCanMarkReturned(actor, loan.lenderId);
    assertLoanTransition(loan.status, "returned");

    const now = this.clock();
    if (loan.startDate > getMaxLocalTodayIsoDate(now)) {
      throw new ConflictError(
        "Cannot mark a future loan returned before it starts; cancel the booking instead.",
      );
    }

    await this.loans.patch(loan._id, { status: "returned", updatedAt: now });
    await this.scheduler.scheduleLoanEvent(loan._id, "loan.returned");
  }

  /**
   * Approves a pending loan, then declines every other pending request that overlaps
   * its dates. Declined borrowers are notified.
   */
  private async approve(loan: LoanEntity, now: number): Promise<void> {
    const todayIso = getTodayIsoDate(now);
    const approved = await this.loans.listByToolAndStatus(loan.toolId, "approved");
    const conflicts = findConflictingLoans(
      approved,
      { startDate: loan.startDate, endDate: loan.endDate },
      { excludeLoanId: loan._id, todayIso },
    );
    if (conflicts.length > 0) {
      throw new ConflictError("Another approved loan overlaps these dates.");
    }

    await this.loans.patch(loan._id, { status: "approved", updatedAt: now });

    const pending = await this.loans.listByToolAndStatus(loan.toolId, "pending");
    const competing = findConflictingLoans(pending, loan, { excludeLoanId: loan._id });
    await Promise.all(
      competing.map(async (other) => {
        await this.loans.patch(other._id, { status: "declined", updatedAt: now });
        await this.scheduler.scheduleLoanEvent(other._id, "loan.declined");
      }),
    );

    await this.scheduler.scheduleLoanEvent(loan._id, "loan.approved");
  }
}
