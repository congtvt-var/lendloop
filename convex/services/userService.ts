import { NotFoundError, UnauthorizedError } from "../domain/errors";
import type { ActorIdentity, UserEntity, UserRole } from "../domain/types";
import { assertAdmin } from "../lib/validation";
import type { UserRepository } from "./repositories";

export interface SyncClerkUserInput {
  clerkId: string;
  displayName: string;
  email?: string;
  jwtRole: UserRole | null;
}

export class UserService {
  constructor(
    private readonly users: UserRepository,
    private readonly clock: () => number = () => Date.now(),
  ) {}

  async syncCurrentUser(input: SyncClerkUserInput): Promise<string> {
    if (!input.clerkId) {
      throw new UnauthorizedError("Unauthorized: Authentication required.");
    }

    const now = this.clock();
    const existing = await this.users.findByClerkId(input.clerkId);
    if (existing) {
      await this.users.patch(existing._id, {
        displayName: input.displayName,
        email: input.email ?? existing.email,
        role: input.jwtRole === "admin" ? "admin" : existing.role,
        updatedAt: now,
      });
      return existing._id;
    }

    return await this.users.insert({
      clerkId: input.clerkId,
      displayName: input.displayName,
      email: input.email,
      role: input.jwtRole === "admin" ? "admin" : "user",
      isTrustedLender: false,
      createdAt: now,
      updatedAt: now,
    });
  }

  async getCurrentProfile(
    clerkId: string | null,
    jwtRole: UserRole | null,
  ): Promise<{
    _id: string;
    displayName: string;
    role: UserRole;
    isTrustedLender: boolean;
  } | null> {
    if (!clerkId) {
      return null;
    }
    const user = await this.users.findByClerkId(clerkId);
    if (!user) {
      return null;
    }
    return {
      _id: user._id,
      displayName: user.displayName,
      role: jwtRole === "admin" || user.role === "admin" ? "admin" : "user",
      isTrustedLender: user.isTrustedLender,
    };
  }

  async listUsersForAdmin(actor: ActorIdentity): Promise<
    Array<{
      _id: string;
      displayName: string;
      role: UserRole;
      isTrustedLender: boolean;
      createdAt: number;
    }>
  > {
    assertAdmin(actor);
    const all: UserEntity[] = await this.users.listAll();
    return all
      .map((u) => ({
        _id: u._id,
        displayName: u.displayName,
        role: u.role,
        isTrustedLender: u.isTrustedLender,
        createdAt: u.createdAt,
      }))
      .sort((a, b) => a.displayName.localeCompare(b.displayName));
  }

  async setTrustedLender(
    actor: ActorIdentity,
    targetUserId: string,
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

  async setRoleByEmailInternal(
    email: string,
    role: UserRole,
  ): Promise<{ userId: string; role: UserRole }> {
    const normalized = email.trim();
    const user = await this.users.findByEmail(normalized);
    if (!user) {
      throw new NotFoundError(`No synced user found with email ${normalized}`);
    }
    await this.users.patch(user._id, {
      role,
      updatedAt: this.clock(),
    });
    return { userId: user._id, role };
  }
}
