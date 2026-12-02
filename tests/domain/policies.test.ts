import { describe, expect, it } from "vitest";
import { ForbiddenError } from "@convex/domain/errors";
import {
  assertAdmin,
  assertCanCancelLoan,
  assertCanDecideLoan,
  assertCanDeleteTool,
  assertCanMarkReturned,
  assertCanUpdateTool,
} from "@convex/domain/policies";
import { testId } from "../helpers/inMemoryRepos";

describe("authorization policies", () => {
  const ownerId = testId("users", "owner");
  const owner = { userId: ownerId, role: "user" as const };
  const neighbor = { userId: testId("users", "neighbor"), role: "user" as const };
  const admin = { userId: testId("users", "admin"), role: "admin" as const };

  it("limits tool edits and loan decisions to the owner, even for admins", () => {
    expect(() => assertCanUpdateTool(owner, ownerId)).not.toThrow();
    expect(() => assertCanUpdateTool(neighbor, ownerId)).toThrow(ForbiddenError);
    expect(() => assertCanUpdateTool(admin, ownerId)).toThrow(ForbiddenError);

    expect(() => assertCanDecideLoan(owner, ownerId)).not.toThrow();
    expect(() => assertCanDecideLoan(neighbor, ownerId)).toThrow(ForbiddenError);
    expect(() => assertCanDecideLoan(admin, ownerId)).toThrow(ForbiddenError);
  });

  it("lets the owner or an admin delete tools and mark loans returned", () => {
    expect(() => assertCanDeleteTool(owner, ownerId)).not.toThrow();
    expect(() => assertCanDeleteTool(admin, ownerId)).not.toThrow();
    expect(() => assertCanDeleteTool(neighbor, ownerId)).toThrow(ForbiddenError);

    expect(() => assertCanMarkReturned(owner, ownerId)).not.toThrow();
    expect(() => assertCanMarkReturned(admin, ownerId)).not.toThrow();
    expect(() => assertCanMarkReturned(neighbor, ownerId)).toThrow(ForbiddenError);
  });

  it("requires the admin role for admin-only actions", () => {
    expect(() => assertAdmin(admin)).not.toThrow();
    expect(() => assertAdmin(owner)).toThrow(ForbiddenError);
  });

  it("lets borrower, lender, or admin cancel a loan and rejects strangers", () => {
    const borrowerId = testId("users", "borrower");
    const borrower = { userId: borrowerId, role: "user" as const };
    const loan = { borrowerId, lenderId: ownerId };

    expect(() => assertCanCancelLoan(borrower, loan)).not.toThrow();
    expect(() => assertCanCancelLoan(owner, loan)).not.toThrow();
    expect(() => assertCanCancelLoan(admin, loan)).not.toThrow();
    expect(() => assertCanCancelLoan(neighbor, loan)).toThrow(ForbiddenError);
  });
});
