import { describe, expect, it } from "vitest";
import { ConflictError } from "@convex/domain/errors";
import {
  assertLoanTransition,
  findConflictingLoans,
  isLoanInHand,
} from "@convex/domain/loanRules";
import { testId } from "../helpers/inMemoryRepos";

describe("loan state machine", () => {
  it("allows only the documented transitions", () => {
    expect(() => assertLoanTransition("pending", "approved")).not.toThrow();
    expect(() => assertLoanTransition("pending", "declined")).not.toThrow();
    expect(() => assertLoanTransition("pending", "cancelled")).not.toThrow();
    expect(() => assertLoanTransition("approved", "returned")).not.toThrow();
    expect(() => assertLoanTransition("approved", "cancelled")).not.toThrow();
  });

  it("treats declined, returned, and cancelled as terminal", () => {
    expect(() => assertLoanTransition("declined", "approved")).toThrow(ConflictError);
    expect(() => assertLoanTransition("returned", "approved")).toThrow(ConflictError);
    expect(() => assertLoanTransition("cancelled", "returned")).toThrow(ConflictError);
  });
});

describe("isLoanInHand", () => {
  it("is true only for approved loans that have started", () => {
    expect(isLoanInHand({ status: "approved", startDate: "2026-12-01" }, "2026-12-01")).toBe(
      true,
    );
    expect(isLoanInHand({ status: "approved", startDate: "2026-12-02" }, "2026-12-01")).toBe(
      false,
    );
    expect(isLoanInHand({ status: "pending", startDate: "2026-11-01" }, "2026-12-01")).toBe(
      false,
    );
  });
});

describe("findConflictingLoans", () => {
  const existing = [
    { _id: testId("loans", "l1"), startDate: "2026-12-10", endDate: "2026-12-12" },
    { _id: testId("loans", "l2"), startDate: "2026-12-20", endDate: "2026-12-22" },
  ];

  it("returns loans whose dates intersect the range", () => {
    expect(
      findConflictingLoans(existing, { startDate: "2026-12-11", endDate: "2026-12-15" }),
    ).toEqual([existing[0]]);
  });

  it("ignores the excluded loan", () => {
    expect(
      findConflictingLoans(
        existing,
        { startDate: "2026-12-10", endDate: "2026-12-12" },
        { excludeLoanId: testId("loans", "l1") },
      ),
    ).toEqual([]);
  });

  it("keeps an overdue, unreturned loan blocking through today", () => {
    const overdue = [
      { _id: testId("loans", "o1"), startDate: "2026-11-28", endDate: "2026-11-30" },
    ];
    // Without the floor, a request starting Dec 1 would not overlap a loan ending Nov 30.
    expect(
      findConflictingLoans(overdue, { startDate: "2026-12-01", endDate: "2026-12-02" }),
    ).toEqual([]);
    expect(
      findConflictingLoans(
        overdue,
        { startDate: "2026-12-01", endDate: "2026-12-02" },
        { todayIso: "2026-12-01" },
      ),
    ).toEqual(overdue);
  });

  it("does not floor loans that have not passed their end date", () => {
    // The loan ends Dec 12 and today is Dec 11, so it is not overdue and must not be floored.
    expect(
      findConflictingLoans(
        existing,
        { startDate: "2026-12-13", endDate: "2026-12-14" },
        { todayIso: "2026-12-11" },
      ),
    ).toEqual([]);
  });
});
