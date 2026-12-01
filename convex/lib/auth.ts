import { UnauthorizedError } from "../domain/errors";
import type { UserRole } from "../domain/types";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { Doc } from "../_generated/dataModel";
import type { ActorIdentity } from "./validation";

export type AuthCtx = QueryCtx | MutationCtx;

/**
 * Extracts a trusted role claim from the verified Clerk JWT if present.
 * Note: Clients cannot forge JWT claims; regular users default to "user".
 */
export function extractRoleFromJwt(
  identity: Record<string, unknown>,
): UserRole | null {
  const directRole = identity.role;
  if (directRole === "admin") {
    return "admin";
  }
  const publicMetadata = identity.publicMetadata as
    | Record<string, unknown>
    | undefined;
  if (publicMetadata?.role === "admin") {
    return "admin";
  }
  return null;
}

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

  const jwtRole = extractRoleFromJwt(
    identity as unknown as Record<string, unknown>,
  );
  const effectiveRole: UserRole =
    jwtRole === "admin" || user.role === "admin" ? "admin" : "user";

  return {
    user,
    actor: {
      userId: user._id,
      role: effectiveRole,
    },
  };
}
