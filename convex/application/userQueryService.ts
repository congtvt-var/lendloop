import { assertAdmin } from "../domain/policies";
import type { UserId } from "../domain/ids";
import type { ActorIdentity, UserRole } from "../domain/types";
import type { UserReader } from "./ports";

export interface CurrentProfileView {
  _id: UserId;
  displayName: string;
  role: UserRole;
  isTrustedLender: boolean;
}

export interface AdminUserView {
  _id: UserId;
  displayName: string;
  role: UserRole;
  isTrustedLender: boolean;
  createdAt: number;
}

export class UserQueryService {
  constructor(private readonly users: UserReader) {}

  async getCurrentProfile(clerkId: string | null): Promise<CurrentProfileView | null> {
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
      role: user.role,
      isTrustedLender: user.isTrustedLender,
    };
  }

  async listUsersForAdmin(actor: ActorIdentity): Promise<AdminUserView[]> {
    assertAdmin(actor);
    const all = await this.users.listAll();
    return all
      .map((user) => ({
        _id: user._id,
        displayName: user.displayName,
        role: user.role,
        isTrustedLender: user.isTrustedLender,
        createdAt: user.createdAt,
      }))
      .sort((a, b) => a.displayName.localeCompare(b.displayName));
  }
}
