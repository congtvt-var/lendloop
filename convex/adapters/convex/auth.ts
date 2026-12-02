import type { Auth, GenericDatabaseReader } from "convex/server";
import { UnauthorizedError } from "../../domain/errors";
import type { ActorIdentity } from "../../domain/types";
import type { DataModel, Doc } from "../../_generated/dataModel";

export interface AuthContext {
  auth: Auth;
  db: GenericDatabaseReader<DataModel>;
}

/**
 * Resolves the signed-in neighbor from the verified Clerk identity. The role comes
 * from `users.role` only, which is the single source of authorization truth.
 */
export async function requireSignedInUser(ctx: AuthContext): Promise<{
  user: Doc<"users">;
  actor: ActorIdentity;
}> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new UnauthorizedError("Unauthorized: Please sign in to continue.");
  }

  const user = await ctx.db
    .query("users")
    .withIndex("by_clerk_id", (q) => q.eq("clerkId", identity.subject))
    .unique();
  if (!user) {
    throw new UnauthorizedError(
      "User profile is still syncing. Please wait a moment and try again.",
    );
  }

  return { user, actor: { userId: user._id, role: user.role } };
}
