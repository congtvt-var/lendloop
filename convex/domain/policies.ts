import { ForbiddenError } from "./errors";
import type { UserId } from "./ids";
import type { ActorIdentity } from "./types";

/*
 * Authorization policies. They are pure functions of the actor and the resource
 * owner, so every rule can be unit-tested without a database.
 */

export function assertAdmin(actor: ActorIdentity): void {
  if (actor.role !== "admin") {
    throw new ForbiddenError("Forbidden: Admin role required.");
  }
}

function isOwner(actor: ActorIdentity, ownerId: UserId): boolean {
  return ownerId === actor.userId;
}

function isAdmin(actor: ActorIdentity): boolean {
  return actor.role === "admin";
}

export function assertCanUpdateTool(actor: ActorIdentity, ownerId: UserId): void {
  if (!isOwner(actor, ownerId)) {
    throw new ForbiddenError("Forbidden: Only the listing owner can edit this tool.");
  }
}

export function assertCanDeleteTool(actor: ActorIdentity, ownerId: UserId): void {
  if (!isAdmin(actor) && !isOwner(actor, ownerId)) {
    throw new ForbiddenError(
      "Forbidden: Only the listing owner or an admin can delete this tool.",
    );
  }
}

export function assertCanDecideLoan(actor: ActorIdentity, lenderId: UserId): void {
  if (!isOwner(actor, lenderId)) {
    throw new ForbiddenError(
      "Forbidden: Only the tool owner can approve or decline requests.",
    );
  }
}

export function assertCanMarkReturned(actor: ActorIdentity, lenderId: UserId): void {
  if (!isAdmin(actor) && !isOwner(actor, lenderId)) {
    throw new ForbiddenError(
      "Forbidden: Only the tool owner or an admin can mark a loan returned.",
    );
  }
}

export function assertCanCancelLoan(
  actor: ActorIdentity,
  loan: { borrowerId: UserId; lenderId: UserId },
): void {
  if (!isAdmin(actor) && !isOwner(actor, loan.borrowerId) && !isOwner(actor, loan.lenderId)) {
    throw new ForbiddenError(
      "Forbidden: Only the borrower, tool owner, or an admin can cancel this loan.",
    );
  }
}
