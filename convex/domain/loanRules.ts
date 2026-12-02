import { dateRangesOverlap, type IsoDate } from "./dates";
import { ConflictError } from "./errors";
import type { LoanId } from "./ids";
import type { LoanEntity, LoanStatus } from "./types";

/** Explicit state machine. Terminal states have no outgoing transitions. */
export const ALLOWED_LOAN_TRANSITIONS: Record<
  LoanStatus,
  readonly LoanStatus[]
> = {
  pending: ["approved", "declined", "cancelled"],
  approved: ["returned", "cancelled"],
  declined: [],
  returned: [],
  cancelled: [],
};

export function assertLoanTransition(
  currentStatus: LoanStatus,
  nextStatus: LoanStatus,
): void {
  if (!ALLOWED_LOAN_TRANSITIONS[currentStatus].includes(nextStatus)) {
    throw new ConflictError(
      `Cannot transition loan from "${currentStatus}" to "${nextStatus}".`,
    );
  }
}

/**
 * A tool is physically with a borrower from the approved loan's start date until
 * it is returned. Future approved loans are reservations, not custody.
 */
export function isLoanInHand(
  loan: Pick<LoanEntity, "status" | "startDate">,
  todayIso: IsoDate,
): boolean {
  return loan.status === "approved" && loan.startDate <= todayIso;
}

interface ConflictLookup {
  excludeLoanId?: LoanId;
  /**
   * When provided, an approved loan that is overdue but not yet returned still
   * occupies the tool through today, so its effective end is floored at `todayIso`.
   */
  todayIso?: IsoDate;
}

export function findConflictingLoans<
  T extends Pick<LoanEntity, "_id" | "startDate" | "endDate">,
>(
  loans: readonly T[],
  range: { startDate: IsoDate; endDate: IsoDate },
  lookup: ConflictLookup = {},
): T[] {
  return loans.filter((loan) => {
    if (loan._id === lookup.excludeLoanId) {
      return false;
    }
    const occupiedUntil =
      lookup.todayIso && loan.endDate < lookup.todayIso
        ? lookup.todayIso
        : loan.endDate;
    return dateRangesOverlap(
      range.startDate,
      range.endDate,
      loan.startDate,
      occupiedUntil,
    );
  });
}
