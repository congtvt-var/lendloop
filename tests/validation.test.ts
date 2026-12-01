import { describe, expect, it } from "vitest";
import {
  assertAdmin,
  assertCanDecideLoan,
  assertCanDeleteTool,
  assertCanMarkReturned,
  assertCanUpdateTool,
  buildOverdueReminderIdempotencyKey,
  dateRangesOverlap,
  formatRelativeActivityTime,
  isValidIsoDate,
  validateBorrowDateRange,
} from "@convex/lib/validation";

describe("RBAC authorization guards", () => {
  const owner = { userId: "user_1", role: "user" as const };
  const neighbor = { userId: "user_2", role: "user" as const };
  const admin = { userId: "admin_1", role: "admin" as const };

  it("restricts tool updates strictly to the listing owner", () => {
    expect(() => assertCanUpdateTool(owner, "user_1")).not.toThrow();
    expect(() => assertCanUpdateTool(neighbor, "user_1")).toThrow(/Forbidden/);
    expect(() => assertCanUpdateTool(admin, "user_1")).toThrow(/Forbidden/);
  });

  it("allows either listing owner or admin to delete a listing", () => {
    expect(() => assertCanDeleteTool(owner, "user_1")).not.toThrow();
    expect(() => assertCanDeleteTool(admin, "user_1")).not.toThrow();
    expect(() => assertCanDeleteTool(neighbor, "user_1")).toThrow(/Forbidden/);
  });

  it("allows only the tool owner to approve or decline borrow requests", () => {
    expect(() => assertCanDecideLoan(owner, "user_1")).not.toThrow();
    expect(() => assertCanDecideLoan(neighbor, "user_1")).toThrow(/Forbidden/);
    expect(() => assertCanDecideLoan(admin, "user_1")).toThrow(/Forbidden/);
  });

  it("allows tool owner or admin to mark a loan returned", () => {
    expect(() => assertCanMarkReturned(owner, "user_1")).not.toThrow();
    expect(() => assertCanMarkReturned(admin, "user_1")).not.toThrow();
    expect(() => assertCanMarkReturned(neighbor, "user_1")).toThrow(/Forbidden/);
  });

  it("enforces admin role on privileged operations", () => {
    expect(() => assertAdmin(admin)).not.toThrow();
    expect(() => assertAdmin(owner)).toThrow(/Forbidden/);
  });
});

describe("date range and overlap validation", () => {
  const today = "2026-12-01";

  it("validates ISO calendar dates accurately", () => {
    expect(isValidIsoDate("2026-12-01")).toBe(true);
    expect(isValidIsoDate("2026-02-30")).toBe(false);
    expect(isValidIsoDate("12/01/2026")).toBe(false);
  });

  it("accepts valid borrow date ranges and rejects past/inverted/excessive ranges", () => {
    expect(() =>
      validateBorrowDateRange("2026-12-01", "2026-12-05", today),
    ).not.toThrow();

    expect(() =>
      validateBorrowDateRange("2026-11-30", "2026-12-02", today),
    ).toThrow(/past/);

    expect(() =>
      validateBorrowDateRange("2026-12-10", "2026-12-05", today),
    ).toThrow(/on or after/);

    expect(() =>
      validateBorrowDateRange("2026-12-01", "2027-03-01", today),
    ).toThrow(/60 days/);
  });

  it("detects inclusive date overlaps accurately", () => {
    expect(
      dateRangesOverlap("2026-12-01", "2026-12-05", "2026-12-05", "2026-12-08"),
    ).toBe(true);
    expect(
      dateRangesOverlap("2026-12-01", "2026-12-05", "2026-12-06", "2026-12-08"),
    ).toBe(false);
  });
});

describe("automation helpers", () => {
  it("builds deterministic daily idempotency keys for overdue reminders", () => {
    expect(buildOverdueReminderIdempotencyKey("loan_abc", "2026-12-01")).toBe(
      "overdue-reminder:loan_abc:2026-12-01",
    );
  });

  it("formats relative automation activity cleanly", () => {
    const now = 1_796_000_000_000;
    expect(formatRelativeActivityTime(now - 20_000, now)).toBe("just now");
    expect(formatRelativeActivityTime(now - 5 * 60_000, now)).toBe(
      "5 minutes ago",
    );
    expect(formatRelativeActivityTime(now - 2 * 86_400_000, now)).toBe(
      "2 days ago",
    );
  });
});
