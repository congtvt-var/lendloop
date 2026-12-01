import { describe, expect, it } from "vitest";
import { ConflictError, ForbiddenError, ValidationError } from "@convex/domain/errors";
import {
  assertAdmin,
  assertCanDecideLoan,
  assertCanDeleteTool,
  assertCanMarkReturned,
  assertCanUpdateTool,
  assertLoanTransition,
  assertNonEmptyText,
  buildOverdueReminderIdempotencyKey,
  dateRangesOverlap,
  formatRelativeActivityTime,
  getTodayIsoDate,
  isValidIsoDate,
  validateBorrowDateRange,
} from "@convex/lib/validation";

describe("RBAC authorization guards & state transitions", () => {
  const owner = { userId: "user_1", role: "user" as const };
  const neighbor = { userId: "user_2", role: "user" as const };
  const admin = { userId: "admin_1", role: "admin" as const };

  it("restricts tool updates strictly to the listing owner", () => {
    expect(() => assertCanUpdateTool(owner, "user_1")).not.toThrow();
    expect(() => assertCanUpdateTool(neighbor, "user_1")).toThrow(ForbiddenError);
    expect(() => assertCanUpdateTool(admin, "user_1")).toThrow(ForbiddenError);
  });

  it("allows either listing owner or admin to delete a listing", () => {
    expect(() => assertCanDeleteTool(owner, "user_1")).not.toThrow();
    expect(() => assertCanDeleteTool(admin, "user_1")).not.toThrow();
    expect(() => assertCanDeleteTool(neighbor, "user_1")).toThrow(ForbiddenError);
  });

  it("allows only the tool owner to approve or decline borrow requests", () => {
    expect(() => assertCanDecideLoan(owner, "user_1")).not.toThrow();
    expect(() => assertCanDecideLoan(neighbor, "user_1")).toThrow(ForbiddenError);
    expect(() => assertCanDecideLoan(admin, "user_1")).toThrow(ForbiddenError);
  });

  it("allows tool owner or admin to mark a loan returned", () => {
    expect(() => assertCanMarkReturned(owner, "user_1")).not.toThrow();
    expect(() => assertCanMarkReturned(admin, "user_1")).not.toThrow();
    expect(() => assertCanMarkReturned(neighbor, "user_1")).toThrow(ForbiddenError);
  });

  it("enforces admin role on privileged operations", () => {
    expect(() => assertAdmin(admin)).not.toThrow();
    expect(() => assertAdmin(owner)).toThrow(ForbiddenError);
  });

  it("enforces allowed loan transitions", () => {
    expect(() => assertLoanTransition("pending", "approved")).not.toThrow();
    expect(() => assertLoanTransition("approved", "returned")).not.toThrow();
    expect(() => assertLoanTransition("declined", "approved")).toThrow(
      ConflictError,
    );
  });
});

describe("date range, text, and overlap validation", () => {
  const today = "2026-12-01";

  it("validates ISO calendar dates and today helper", () => {
    expect(isValidIsoDate(getTodayIsoDate())).toBe(true);
    expect(isValidIsoDate("2026-12-01")).toBe(true);
    expect(isValidIsoDate("2026-02-30")).toBe(false);
    expect(isValidIsoDate("12/01/2026")).toBe(false);
  });

  it("accepts valid borrow date ranges and rejects invalid ones", () => {
    const defaultStart = getTodayIsoDate();
    expect(() => validateBorrowDateRange(defaultStart, defaultStart)).not.toThrow();

    expect(() =>
      validateBorrowDateRange("2026-12-01", "2026-12-05", today),
    ).not.toThrow();

    expect(() =>
      validateBorrowDateRange("2026-11-30", "2026-12-02", today),
    ).toThrow(ValidationError);

    expect(() =>
      validateBorrowDateRange("2026-12-10", "2026-12-05", today),
    ).toThrow(ValidationError);

    expect(() =>
      validateBorrowDateRange("2026-12-01", "2027-03-01", today),
    ).toThrow(ValidationError);

    expect(() =>
      validateBorrowDateRange("bad-date", "2026-12-05", today),
    ).toThrow(ValidationError);
  });

  it("validates trimmed non-empty text bounds", () => {
    expect(assertNonEmptyText("  Drill  ", "Name", 2, 20)).toBe("Drill");
    expect(() => assertNonEmptyText(" ", "Name", 2, 20)).toThrow(
      ValidationError,
    );
    expect(() => assertNonEmptyText("Tool", "Name", 2, 3)).toThrow(
      ValidationError,
    );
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

  it("formats singular and plural relative automation timestamps", () => {
    const now = 1_796_000_000_000;
    expect(formatRelativeActivityTime(now - 20_000, now)).toBe("just now");
    expect(formatRelativeActivityTime(now - 60_000, now)).toBe("1 minute ago");
    expect(formatRelativeActivityTime(now - 5 * 60_000, now)).toBe(
      "5 minutes ago",
    );
    expect(formatRelativeActivityTime(now - 3_600_000, now)).toBe("1 hour ago");
    expect(formatRelativeActivityTime(now - 3 * 3_600_000, now)).toBe(
      "3 hours ago",
    );
    expect(formatRelativeActivityTime(now - 86_400_000, now)).toBe("1 day ago");
    expect(formatRelativeActivityTime(now - 2 * 86_400_000, now)).toBe(
      "2 days ago",
    );
    expect(typeof formatRelativeActivityTime(Date.now())).toBe("string");
  });
});
