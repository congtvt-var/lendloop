import { describe, expect, it } from "vitest";
import { ConflictError, ForbiddenError, ValidationError } from "@convex/domain/errors";
import { isReminderAutomationEvent } from "@convex/domain/types";
import {
  categoryValidator,
  conditionValidator,
  loanStatusValidator,
  userRoleValidator,
} from "@convex/domain/validators";
import {
  buildOverdueReminderIdempotencyKey,
  dateRangesOverlap,
  findOverlappingRange,
  getInclusiveDaysBetween,
  getLocalTodayIsoDate,
  getTodayIsoDate,
  isValidIsoDate,
  validateBorrowDateRange,
} from "@convex/lib/dates";
import {
  assertAdmin,
  assertCanDecideLoan,
  assertCanDeleteTool,
  assertCanMarkReturned,
  assertCanUpdateTool,
  assertLoanTransition,
} from "@convex/lib/rbac";
import { assertNonEmptyText, derivePublicDisplayName } from "@convex/lib/text";

describe("RBAC authorization guards & state transitions", () => {
  const owner = { userId: "user_1", role: "user" as const };
  const neighbor = { userId: "user_2", role: "user" as const };
  const admin = { userId: "admin_1", role: "admin" as const };

  it("restricts tool updates and loan decisions to listing owner", () => {
    expect(() => assertCanUpdateTool(owner, "user_1")).not.toThrow();
    expect(() => assertCanUpdateTool(neighbor, "user_1")).toThrow(ForbiddenError);
    expect(() => assertCanUpdateTool(admin, "user_1")).toThrow(ForbiddenError);

    expect(() => assertCanDecideLoan(owner, "user_1")).not.toThrow();
    expect(() => assertCanDecideLoan(neighbor, "user_1")).toThrow(ForbiddenError);
    expect(() => assertCanDecideLoan(admin, "user_1")).toThrow(ForbiddenError);
  });

  it("allows listing owner or admin to delete tools and mark returns", () => {
    expect(() => assertCanDeleteTool(owner, "user_1")).not.toThrow();
    expect(() => assertCanDeleteTool(admin, "user_1")).not.toThrow();
    expect(() => assertCanDeleteTool(neighbor, "user_1")).toThrow(ForbiddenError);

    expect(() => assertCanMarkReturned(owner, "user_1")).not.toThrow();
    expect(() => assertCanMarkReturned(admin, "user_1")).not.toThrow();
    expect(() => assertCanMarkReturned(neighbor, "user_1")).toThrow(ForbiddenError);
  });

  it("enforces admin role and allowed loan transitions", () => {
    expect(() => assertAdmin(admin)).not.toThrow();
    expect(() => assertAdmin(owner)).toThrow(ForbiddenError);

    expect(() => assertLoanTransition("pending", "approved")).not.toThrow();
    expect(() => assertLoanTransition("approved", "returned")).not.toThrow();
    expect(() => assertLoanTransition("declined", "approved")).toThrow(
      ConflictError,
    );
  });
});

describe("date helpers, overlap predicates, and text privacy", () => {
  const nowMs = Date.parse("2026-12-01T14:00:00.000Z");

  it("validates ISO dates, local dates, and inclusive day spans", () => {
    expect(isValidIsoDate(getTodayIsoDate())).toBe(true);
    expect(getLocalTodayIsoDate(new Date(2026, 11, 2, 0, 30))).toBe(
      "2026-12-02",
    );
    expect(getLocalTodayIsoDate()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(isValidIsoDate("2026-12-01")).toBe(true);
    expect(isValidIsoDate("2026-02-30")).toBe(false);
    expect(isValidIsoDate("12/01/2026")).toBe(false);

    expect(getInclusiveDaysBetween("2026-12-01", "2026-12-01")).toBe(1);
    expect(getInclusiveDaysBetween("2026-12-01", "2026-12-03")).toBe(3);
    expect(getInclusiveDaysBetween("2026-12-05", "2026-12-01")).toBeNull();
    expect(getInclusiveDaysBetween("bad", "2026-12-01")).toBeNull();
  });

  it("validates borrow date ranges across timezones and duration limits", () => {
    const today = getTodayIsoDate();
    expect(() => validateBorrowDateRange(today, today)).not.toThrow();

    expect(() =>
      validateBorrowDateRange("2026-12-01", "2026-12-05", nowMs),
    ).not.toThrow();

    expect(() =>
      validateBorrowDateRange("2026-11-30", "2026-12-02", nowMs),
    ).toThrow(ValidationError);

    expect(() =>
      validateBorrowDateRange("2026-12-10", "2026-12-05", nowMs),
    ).toThrow(ValidationError);

    expect(() =>
      validateBorrowDateRange("2026-12-01", "2027-03-01", nowMs),
    ).toThrow(ValidationError);

    expect(() =>
      validateBorrowDateRange("bad-date", "2026-12-05", nowMs),
    ).toThrow(ValidationError);
  });

  it("computes date range overlaps and shared exclusion filters", () => {
    expect(
      dateRangesOverlap("2026-12-01", "2026-12-05", "2026-12-05", "2026-12-08"),
    ).toBe(true);
    expect(
      dateRangesOverlap("2026-12-01", "2026-12-05", "2026-12-06", "2026-12-08"),
    ).toBe(false);

    const existing = [
      { _id: "l1", startDate: "2026-12-10", endDate: "2026-12-12" },
      { _id: "l2", startDate: "2026-12-20", endDate: "2026-12-22" },
    ];
    expect(findOverlappingRange(existing, "2026-12-10", "2026-12-12", "l1")).toEqual(
      [],
    );
    expect(findOverlappingRange(existing, "2026-12-11", "2026-12-15")).toEqual([
      existing[0],
    ]);
    // Overdue unreturned floorEndDate keeps loan overlapping through today
    expect(
      findOverlappingRange(existing, "2026-12-14", "2026-12-15", undefined, "2026-12-14"),
    ).toEqual([existing[0]]);
  });

  it("validates text bounds, derives non-email display names, and identifies automation keys", () => {
    expect(assertNonEmptyText("  Drill  ", "Name", 2, 20)).toBe("Drill");
    expect(() => assertNonEmptyText(" ", "Name", 2, 20)).toThrow(
      ValidationError,
    );
    expect(() => assertNonEmptyText("Tool", "Name", 2, 3)).toThrow(
      ValidationError,
    );

    expect(derivePublicDisplayName({ name: "  Alice Smith " })).toBe(
      "Alice Smith",
    );
    expect(derivePublicDisplayName({ givenName: "Bob" })).toBe("Bob");
    expect(derivePublicDisplayName({ nickname: "Coach" })).toBe("Coach");
    expect(derivePublicDisplayName({})).toBe("Neighbor");

    expect(buildOverdueReminderIdempotencyKey("loan_abc", "2026-12-01")).toBe(
      "overdue-reminder:loan_abc:2026-12-01",
    );
    expect(isReminderAutomationEvent("overdue.reminder.sent")).toBe(true);
    expect(isReminderAutomationEvent("loan.approved.notified")).toBe(false);

    expect(categoryValidator).toBeDefined();
    expect(conditionValidator).toBeDefined();
    expect(loanStatusValidator).toBeDefined();
    expect(userRoleValidator).toBeDefined();
  });
});
