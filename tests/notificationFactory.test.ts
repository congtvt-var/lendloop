import { describe, expect, it } from "vitest";
import { ValidationError } from "@convex/domain/errors";
import {
  NotificationFactory,
  type LoanEventType,
} from "@convex/domain/notificationFactory";

describe("NotificationFactory strategies", () => {
  const baseContext = {
    loanId: "loan_1",
    toolName: "Cordless Drill",
    startDate: "2026-12-10",
    endDate: "2026-12-12",
    lenderDisplayName: "Alice",
    borrowerDisplayName: "Bob",
  };

  it("targets the lender on loan.requested", () => {
    const payload = NotificationFactory.create("loan.requested", {
      ...baseContext,
      status: "pending",
    });
    expect(payload.recipientRole).toBe("lender");
    expect(payload.recipientDisplayName).toBe("Alice");
    expect(payload.message).toContain("Bob requested");
  });

  it("targets the borrower on loan.approved, loan.declined, and loan.returned", () => {
    const approved = NotificationFactory.create("loan.approved", {
      ...baseContext,
      status: "approved",
    });
    expect(approved.recipientRole).toBe("borrower");
    expect(approved.recipientDisplayName).toBe("Bob");
    expect(approved.message).toContain("Alice approved");

    const declined = NotificationFactory.create("loan.declined", {
      ...baseContext,
      status: "declined",
    });
    expect(declined.recipientRole).toBe("borrower");
    expect(declined.message).toContain("declined");

    const returned = NotificationFactory.create("loan.returned", {
      ...baseContext,
      status: "returned",
    });
    expect(returned.recipientRole).toBe("borrower");
    expect(returned.message).toContain("marked as returned");
  });

  it("rejects unsupported event types", () => {
    expect(() =>
      NotificationFactory.create("loan.unknown" as LoanEventType, {
        ...baseContext,
        status: "pending",
      }),
    ).toThrow(ValidationError);
  });
});
