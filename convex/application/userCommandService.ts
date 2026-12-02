import { UnauthorizedError, NotFoundError } from "../domain/errors";
import { assertAdmin } from "../domain/policies";
import type { UserId } from "../domain/ids";
import type { ActorIdentity, UserRole } from "../domain/types";
import type { Clock, UserRepository } from "./ports";

export interface SyncClerkUserInput {
  clerkId: string;
  displayName: string;
  email?: string;
}

/**
 * Account lifecycle. The `users.role` column is the only source of authorization
 * truth. Identity claims never change it, so Clerk metadata cannot escalate or
 * retain privileges.
 */
export class UserCommandService {
  constructor(
    private readonly users: UserRepository,
    private readonly clock: Clock = () => Date.now(),
  ) {}

  async syncCurrentUser(input: SyncClerkUserInput): Promise<UserId> {
    if (!input.clerkId) {
      throw new UnauthorizedError("Unauthorized: Authentication required.");
    }

    const now = this.clock();
    const normalizedEmail = input.email?.trim().toLowerCase() || undefined;
    const existing = await this.users.findByClerkId(input.clerkId);
    if (existing) {
      await this.users.patch(existing._id, {
        displayName: input.displayName,
        email: normalizedEmail ?? existing.email,
        updatedAt: now,
      });
      return existing._id;
    }

    return await this.users.insert({
      clerkId: input.clerkId,
      displayName: input.displayName,
      email: normalizedEmail,
      role: "user",
      isTrustedLender: false,
      createdAt: now,
      updatedAt: now,
    });
  }

  async setTrustedLender(
    actor: ActorIdentity,
    targetUserId: UserId,
    isTrusted: boolean,
  ): Promise<void> {
    assertAdmin(actor);
    const target = await this.users.findById(targetUserId);
    if (!target) {
      throw new NotFoundError("User not found.");
    }
    await this.users.patch(targetUserId, {
      isTrustedLender: isTrusted,
      updatedAt: this.clock(),
    });
  }

  /** Operator-only path (Convex CLI). It is not reachable from a client. */
  async setRoleByEmailInternal(
    email: string,
    role: UserRole,
  ): Promise<{ userId: UserId; role: UserRole }> {
    const normalized = email.trim().toLowerCase();
    const user = await this.users.findByEmail(normalized);
    if (!user) {
      throw new NotFoundError(`No synced user found with email ${normalized}`);
    }
    await this.users.patch(user._id, { role, updatedAt: this.clock() });
    return { userId: user._id, role };
  }
}
