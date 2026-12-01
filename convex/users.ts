import { v } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server";
import { extractRoleFromJwt, requireSignedInUser } from "./lib/auth";
import { createUserService } from "./repositories/convexRepositories";

export const syncCurrentUser = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Unauthorized: Authentication required.");
    }

    const displayName =
      identity.name?.trim() ||
      identity.nickname?.trim() ||
      identity.email?.split("@")[0] ||
      "Neighbor";

    return await createUserService(ctx).syncCurrentUser({
      clerkId: identity.subject,
      displayName,
      email: identity.email?.trim(),
      jwtRole: extractRoleFromJwt(
        identity as unknown as Record<string, unknown>,
      ),
    });
  },
});

export const getCurrentUser = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return null;
    }

    return await createUserService(ctx).getCurrentProfile(
      identity.subject,
      extractRoleFromJwt(identity as unknown as Record<string, unknown>),
    );
  },
});

export const listLendersForAdmin = query({
  args: {},
  handler: async (ctx) => {
    const { actor } = await requireSignedInUser(ctx);
    return await createUserService(ctx).listUsersForAdmin(actor);
  },
});

export const setTrustedLender = mutation({
  args: {
    userId: v.id("users"),
    isTrusted: v.boolean(),
  },
  handler: async (ctx, args) => {
    const { actor } = await requireSignedInUser(ctx);
    await createUserService(ctx).setTrustedLender(
      actor,
      args.userId,
      args.isTrusted,
    );
  },
});

export const setRoleInternal = internalMutation({
  args: {
    email: v.string(),
    role: v.union(v.literal("user"), v.literal("admin")),
  },
  handler: async (ctx, args) => {
    return await createUserService(ctx).setRoleByEmailInternal(
      args.email,
      args.role,
    );
  },
});
