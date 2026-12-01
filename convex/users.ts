import { v } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server";
import { extractRoleFromJwt, requireSignedInUser } from "./lib/auth";
import { assertAdmin } from "./lib/validation";

/**
 * Syncs the authenticated Clerk identity into the Convex users table.
 * Privilege safety: Clients cannot pass a `role` field; role defaults to
 * "user" unless explicitly asserted by Clerk's signed JWT claims or promoted
 * via internal CLI administration.
 */
export const syncCurrentUser = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Unauthorized: Authentication required.");
    }

    const now = Date.now();
    const displayName =
      identity.name?.trim() ||
      identity.nickname?.trim() ||
      identity.email?.split("@")[0] ||
      "Neighbor";
    const email = identity.email?.trim();
    const jwtRole = extractRoleFromJwt(
      identity as unknown as Record<string, unknown>,
    );

    const existing = await ctx.db
      .query("users")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", identity.subject))
      .unique();

    if (existing) {
      await ctx.db.patch(existing._id, {
        displayName,
        email: email ?? existing.email,
        role: jwtRole === "admin" ? "admin" : existing.role,
        updatedAt: now,
      });
      return existing._id;
    }

    return await ctx.db.insert("users", {
      clerkId: identity.subject,
      displayName,
      email,
      role: jwtRole === "admin" ? "admin" : "user",
      isTrustedLender: false,
      createdAt: now,
      updatedAt: now,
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

    const user = await ctx.db
      .query("users")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", identity.subject))
      .unique();

    if (!user) {
      return null;
    }

    const jwtRole = extractRoleFromJwt(
      identity as unknown as Record<string, unknown>,
    );

    return {
      _id: user._id,
      displayName: user.displayName,
      role: jwtRole === "admin" || user.role === "admin" ? "admin" : "user",
      isTrustedLender: user.isTrustedLender,
    };
  },
});

export const listLendersForAdmin = query({
  args: {},
  handler: async (ctx) => {
    const { actor } = await requireSignedInUser(ctx);
    assertAdmin(actor);

    const users = await ctx.db.query("users").collect();
    return users
      .map((u) => ({
        _id: u._id,
        displayName: u.displayName,
        role: u.role,
        isTrustedLender: u.isTrustedLender,
        createdAt: u.createdAt,
      }))
      .sort((a, b) => a.displayName.localeCompare(b.displayName));
  },
});

export const setTrustedLender = mutation({
  args: {
    userId: v.id("users"),
    isTrusted: v.boolean(),
  },
  handler: async (ctx, args) => {
    const { actor } = await requireSignedInUser(ctx);
    assertAdmin(actor);

    const target = await ctx.db.get(args.userId);
    if (!target) {
      throw new Error("User not found.");
    }

    await ctx.db.patch(args.userId, {
      isTrustedLender: args.isTrusted,
      updatedAt: Date.now(),
    });
  },
});

/**
 * CLI/Dashboard-only internal mutation to promote/demote an admin safely
 * without exposing any privilege-escalation endpoint to browser clients.
 */
export const setRoleInternal = internalMutation({
  args: {
    email: v.string(),
    role: v.union(v.literal("user"), v.literal("admin")),
  },
  handler: async (ctx, args) => {
    const normalizedEmail = args.email.trim();
    const user = await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", normalizedEmail))
      .first();

    if (!user) {
      throw new Error(`No synced user found with email ${normalizedEmail}`);
    }

    await ctx.db.patch(user._id, {
      role: args.role,
      updatedAt: Date.now(),
    });
    return { userId: user._id, role: args.role };
  },
});
