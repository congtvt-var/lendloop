import { v } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server";
import { UnauthorizedError } from "./domain/errors";
import { userRoleValidator } from "./domain/validators";
import { requireSignedInUser } from "./lib/auth";
import { derivePublicDisplayName } from "./lib/text";
import {
  createUserCommandService,
  createUserQueryService,
} from "./repositories/convexRepositories";

export const syncCurrentUser = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new UnauthorizedError("Unauthorized: Authentication required.");
    }

    const displayName = derivePublicDisplayName({
      name: identity.name,
      givenName: identity.givenName,
      nickname: identity.nickname,
    });

    return await createUserCommandService(ctx).syncCurrentUser({
      clerkId: identity.subject,
      displayName,
      email: identity.email?.trim(),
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

    return await createUserQueryService(ctx).getCurrentProfile(identity.subject);
  },
});

export const listLendersForAdmin = query({
  args: {},
  handler: async (ctx) => {
    const { actor } = await requireSignedInUser(ctx);
    return await createUserQueryService(ctx).listUsersForAdmin(actor);
  },
});

export const setTrustedLender = mutation({
  args: {
    userId: v.id("users"),
    isTrusted: v.boolean(),
  },
  handler: async (ctx, args) => {
    const { actor } = await requireSignedInUser(ctx);
    await createUserCommandService(ctx).setTrustedLender(
      actor,
      args.userId,
      args.isTrusted,
    );
  },
});

export const setRoleInternal = internalMutation({
  args: {
    email: v.string(),
    role: userRoleValidator,
  },
  handler: async (ctx, args) => {
    return await createUserCommandService(ctx).setRoleByEmailInternal(
      args.email,
      args.role,
    );
  },
});
