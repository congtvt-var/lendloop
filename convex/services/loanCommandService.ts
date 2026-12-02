import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../domain/errors";
import type { ActorIdentity } from "../domain/types";
import {
  findOverlappingRange,
  getTodayIsoDate,
  validateBorrowDateRange,
} from "../lib/dates";
import {
  assertCanDecideLoan,
  assertCanMarkReturned,
  assertLoanTransition,
} from "../lib/rbac";
import { assertNonEmptyText } from "../lib/text";
import type {
  LoanEventScheduler,
  LoanRepository,
  ToolReader,
} from "./repositories";

/**
 * Handles state-mutating loan workflows while allowing non-overlapping
 * reservations across different date windows even when a tool has an existing
 * active or future approved loan.
 */
export class LoanCommandService {
  constructor(
    private readonly loans: LoanRepository,
    private readonly tools: ToolReader,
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
    validateBorrowDateRange(input.startDate, input.endDate, now);

    const trimmedNote = input.note?.trim()
      ? assertNonEmptyText(input.note, "Borrow note", 1, 280)
      : undefined;

    const approvedLoans = await this.loans.listByToolAndStatus(
      input.toolId,
      "approved",
    );
    const todayIso = getTodayIsoDate(now);
    const overlappingApproved = findOverlappingRange(
      approvedLoans,
      input.startDate,
      input.endDate,
      undefined,
      todayIso,
    );
    if (overlappingApproved.length > 0) {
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
      const existingApproved = await this.loans.listByToolAndStatus(
        loan.toolId,
        "approved",
      );
      const todayIso = getTodayIsoDate(now);
      const conflicts = findOverlappingRange(
        existingApproved,
        loan.startDate,
        loan.endDate,
        loan._id,
        todayIso,
      );
      if (conflicts.length > 0) {
        throw new ConflictError("Another approved loan overlaps these dates.");
      }

      await this.loans.patch(loan._id, {
        status: "approved",
        updatedAt: now,
      });

      const pendingLoans = await this.loans.listByToolAndStatus(
        loan.toolId,
        "pending",
      );
      const competingPending = findOverlappingRange(
        pendingLoans,
        loan.startDate,
        loan.endDate,
        loan._id,
      );
      await Promise.all(
        competingPending.map(async (other) => {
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

    await this.loans.patch(loan._id, {
      status: "returned",
      updatedAt: this.clock(),
    });

    await this.scheduler.scheduleLoanEvent(loan._id, "loan.returned");
  }
}
