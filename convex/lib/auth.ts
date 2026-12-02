import { UnauthorizedError } from "../domain/errors";
import type { ActorIdentity } from "../domain/types";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { Doc } from "../_generated/dataModel";

export type AuthCtx = QueryCtx | MutationCtx;

/**
 * Resolves the signed-in user from Convex DB, treating `users.role` in DB as
 * the single runtime source of truth for authorization.
 */
export async function requireSignedInUser(ctx: AuthCtx): Promise<{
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

  return {
    user,
    actor: {
      userId: user._id,
      role: user.role,
    },
  };
}
