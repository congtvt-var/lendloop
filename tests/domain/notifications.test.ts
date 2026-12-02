import { describe, expect, it } from "vitest";
import { buildLoanNotification, type LoanNotificationContext } from "@convex/domain/notifications";

describe("buildLoanNotification", () => {
  const baseContext: Omit<LoanNotificationContext, "status"> = {
    loanId: "loan_1",
    toolName: "Cordless Drill",
    startDate: "2026-12-10",
    endDate: "2026-12-12",
    lenderDisplayName: "Alice",
    borrowerDisplayName: "Bob",
  };

  it("addresses the lender on loan.requested", () => {
    const payload = buildLoanNotification("loan.requested", {
      ...baseContext,
      status: "pending",
    });
    expect(payload.recipientRole).toBe("lender");
    expect(payload.recipientDisplayName).toBe("Alice");
    expect(payload.counterpartDisplayName).toBe("Bob");
    expect(payload.message).toContain("Bob requested");
  });

  it("addresses the borrower on approval, decline, return, and cancellation", () => {
    const approved = buildLoanNotification("loan.approved", { ...baseContext, status: "approved" });
    expect(approved.recipientRole).toBe("borrower");
    expect(approved.recipientDisplayName).toBe("Bob");
    expect(approved.message).toContain("Alice approved");

    const declined = buildLoanNotification("loan.declined", { ...baseContext, status: "declined" });
    expect(declined.recipientRole).toBe("borrower");
    expect(declined.message).toContain("declined");

    const returned = buildLoanNotification("loan.returned", { ...baseContext, status: "returned" });
    expect(returned.recipientRole).toBe("borrower");
    expect(returned.message).toContain("marked as returned");

    const cancelled = buildLoanNotification("loan.cancelled", {
      ...baseContext,
      status: "cancelled",
    });
    expect(cancelled.recipientRole).toBe("borrower");
    expect(cancelled.message).toContain("was cancelled");
    expect(cancelled.message).toContain("2026-12-10 to 2026-12-12");

    const withdrawn = buildLoanNotification("loan.withdrawn", {
      ...baseContext,
      status: "cancelled",
    });
    expect(withdrawn.recipientRole).toBe("lender");
    expect(withdrawn.recipientDisplayName).toBe("Alice");
    expect(withdrawn.counterpartDisplayName).toBe("Bob");
    expect(withdrawn.message).toContain("Bob cancelled");
  });

  it("keys idempotency on event, loan, and status so each state change is unique", () => {
    const pending = buildLoanNotification("loan.requested", { ...baseContext, status: "pending" });
    expect(pending.idempotencyKey).toBe("loan.requested:loan_1:pending");
  });
});
