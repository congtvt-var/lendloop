import { describe, expect, it } from "vitest";
import { ValidationError } from "@convex/domain/errors";
import { derivePublicDisplayName } from "@convex/domain/identity";
import {
  assertNonEmptyText,
  normalizeBorrowNote,
  normalizeToolFields,
} from "@convex/domain/validation";
import {
  buildOverdueReminderIdempotencyKey,
  isReminderAutomationEvent,
} from "@convex/domain/automation";
import {
  categoryValidator,
  conditionValidator,
  loanEventTypeValidator,
  loanStatusValidator,
  userRoleValidator,
} from "@convex/validators";
import { testId } from "../helpers/inMemoryRepos";

describe("text validation", () => {
  it("trims input and enforces the length bounds", () => {
    expect(assertNonEmptyText("  Drill  ", "Name", { min: 2, max: 20 })).toBe("Drill");
    expect(() => assertNonEmptyText(" ", "Name", { min: 2, max: 20 })).toThrow(
      ValidationError,
    );
    expect(() => assertNonEmptyText("Tool", "Name", { min: 2, max: 3 })).toThrow(
      ValidationError,
    );
  });

  it("normalizes tool fields with the shared limits", () => {
    expect(
      normalizeToolFields({ name: "  Ladder ", description: "  Sturdy 6ft ladder  " }),
    ).toEqual({ name: "Ladder", description: "Sturdy 6ft ladder" });
    expect(() => normalizeToolFields({ name: "X", description: "Valid text" })).toThrow(
      ValidationError,
    );
    expect(() =>
      normalizeToolFields({ name: "Ladder", description: "x".repeat(401) }),
    ).toThrow(ValidationError);
  });

  it("treats a blank borrow note as no note", () => {
    expect(normalizeBorrowNote(undefined)).toBeUndefined();
    expect(normalizeBorrowNote("   ")).toBeUndefined();
    expect(normalizeBorrowNote(" Saturday ")).toBe("Saturday");
    expect(() => normalizeBorrowNote("x".repeat(281))).toThrow(ValidationError);
  });
});

describe("display names and automation keys", () => {
  it("derives non-email display names with a neighbor fallback", () => {
    expect(derivePublicDisplayName({ name: "  Alice Smith " })).toBe("Alice Smith");
    expect(derivePublicDisplayName({ givenName: "Bob" })).toBe("Bob");
    expect(derivePublicDisplayName({ nickname: "Coach" })).toBe("Coach");
    expect(derivePublicDisplayName({})).toBe("Neighbor");
  });

  it("builds one reminder key per loan per day and recognizes reminder events", () => {
    expect(
      buildOverdueReminderIdempotencyKey(testId("loans", "abc"), "2026-12-01"),
    ).toBe("overdue-reminder:loans_abc:2026-12-01");
    expect(isReminderAutomationEvent("overdue.reminder.sent")).toBe(true);
    expect(isReminderAutomationEvent("loan.approved.notified")).toBe(false);
  });
});

describe("Convex validators are built from domain constants", () => {
  it("exposes a validator for every constant-backed enum", () => {
    for (const validator of [
      categoryValidator,
      conditionValidator,
      loanStatusValidator,
      userRoleValidator,
      loanEventTypeValidator,
    ]) {
      expect(validator.kind).toBe("union");
    }
    expect(loanStatusValidator.isOptional).toBe("required");
  });
});
