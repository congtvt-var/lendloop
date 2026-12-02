import { ConflictError, ForbiddenError } from "../domain/errors";
import {
  ALLOWED_LOAN_TRANSITIONS,
  type ActorIdentity,
  type LoanStatus,
} from "../domain/types";

export function assertLoanTransition(
  currentStatus: LoanStatus,
  nextStatus: LoanStatus,
): void {
  const allowed = ALLOWED_LOAN_TRANSITIONS[currentStatus];
  if (!allowed.includes(nextStatus)) {
    throw new ConflictError(
      `Cannot transition loan from "${currentStatus}" to "${nextStatus}".`,
    );
  }
}

export function assertAdmin(actor: ActorIdentity): void {
  if (actor.role !== "admin") {
    throw new ForbiddenError("Forbidden: Admin role required.");
  }
}

export function assertOwner(
  actor: ActorIdentity,
  ownerId: string,
  message: string,
): void {
  if (ownerId !== actor.userId) {
    throw new ForbiddenError(message);
  }
}

export function assertOwnerOrAdmin(
  actor: ActorIdentity,
  ownerId: string,
  message: string,
): void {
  if (actor.role !== "admin" && ownerId !== actor.userId) {
    throw new ForbiddenError(message);
  }
}

export function assertCanUpdateTool(
  actor: ActorIdentity,
  toolOwnerId: string,
): void {
  assertOwner(
    actor,
    toolOwnerId,
    "Forbidden: Only the listing owner can edit this tool.",
  );
}

export function assertCanDeleteTool(
  actor: ActorIdentity,
  toolOwnerId: string,
): void {
  assertOwnerOrAdmin(
    actor,
    toolOwnerId,
    "Forbidden: Only the listing owner or an admin can delete this tool.",
  );
}

export function assertCanDecideLoan(
  actor: ActorIdentity,
  toolOwnerId: string,
): void {
  assertOwner(
    actor,
    toolOwnerId,
    "Forbidden: Only the tool owner can approve or decline requests.",
  );
}

export function assertCanMarkReturned(
  actor: ActorIdentity,
  toolOwnerId: string,
): void {
  assertOwnerOrAdmin(
    actor,
    toolOwnerId,
    "Forbidden: Only the tool owner or an admin can mark a loan returned.",
  );
}
