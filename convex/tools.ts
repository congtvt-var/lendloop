import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireSignedInUser } from "./lib/auth";
import {
  assertCanDeleteTool,
  assertCanUpdateTool,
  assertNonEmptyText,
} from "./lib/validation";

const categoryValidator = v.union(
  v.literal("power_tools"),
  v.literal("garden"),
  v.literal("kitchen"),
  v.literal("camping"),
  v.literal("electronics"),
  v.literal("automotive"),
  v.literal("other"),
);

const conditionValidator = v.union(
  v.literal("new"),
  v.literal("like_new"),
  v.literal("good"),
  v.literal("fair"),
);

/**
 * PUBLIC QUERY — Strict data minimization:
 * Returns ONLY available tools' id, name, and category.
 * Zero owner details, descriptions, conditions, or user identifiers leave the server.
 */
export const listPublicAvailable = query({
  args: {},
  handler: async (ctx) => {
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_status", (q) => q.eq("status", "available"))
      .order("desc")
      .collect();

    return tools.map((tool) => ({
      _id: tool._id,
      name: tool.name,
      category: tool.category,
    }));
  },
});

export const listAuthenticated = query({
  args: {
    category: v.optional(categoryValidator),
  },
  handler: async (ctx, args) => {
    const { user } = await requireSignedInUser(ctx);

    const tools = args.category
      ? await ctx.db
          .query("tools")
          .withIndex("by_category", (q) => q.eq("category", args.category!))
          .order("desc")
          .collect()
      : await ctx.db.query("tools").order("desc").collect();

    const uniqueOwnerIds = Array.from(new Set(tools.map((t) => t.ownerId)));
    const owners = await Promise.all(uniqueOwnerIds.map((id) => ctx.db.get(id)));
    const ownerMap = new Map(
      owners.filter((o) => o !== null).map((o) => [o!._id, o!]),
    );

    return tools.map((tool) => {
      const owner = ownerMap.get(tool.ownerId);
      return {
        _id: tool._id,
        name: tool.name,
        category: tool.category,
        condition: tool.condition,
        description: tool.description,
        status: tool.status,
        isOwner: tool.ownerId === user._id,
        ownerDisplayName: owner?.displayName ?? "Neighbor",
        isOwnerTrustedLender: owner?.isTrustedLender ?? false,
        createdAt: tool.createdAt,
      };
    });
  },
});

export const listMyListings = query({
  args: {},
  handler: async (ctx) => {
    const { user } = await requireSignedInUser(ctx);

    return await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", user._id))
      .order("desc")
      .collect();
  },
});

export const create = mutation({
  args: {
    name: v.string(),
    category: categoryValidator,
    condition: conditionValidator,
    description: v.string(),
  },
  handler: async (ctx, args) => {
    const { user } = await requireSignedInUser(ctx);
    const name = assertNonEmptyText(args.name, "Tool name", 2, 80);
    const description = assertNonEmptyText(args.description, "Description", 5, 400);
    const now = Date.now();

    return await ctx.db.insert("tools", {
      name,
      category: args.category,
      condition: args.condition,
      description,
      ownerId: user._id,
      status: "available",
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const update = mutation({
  args: {
    toolId: v.id("tools"),
    name: v.string(),
    category: categoryValidator,
    condition: conditionValidator,
    description: v.string(),
  },
  handler: async (ctx, args) => {
    const { actor } = await requireSignedInUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool) {
      throw new Error("Tool not found.");
    }

    assertCanUpdateTool(actor, tool.ownerId);

    const name = assertNonEmptyText(args.name, "Tool name", 2, 80);
    const description = assertNonEmptyText(args.description, "Description", 5, 400);

    await ctx.db.patch(args.toolId, {
      name,
      category: args.category,
      condition: args.condition,
      description,
      updatedAt: Date.now(),
    });
  },
});

export const remove = mutation({
  args: {
    toolId: v.id("tools"),
  },
  handler: async (ctx, args) => {
    const { actor } = await requireSignedInUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool) {
      throw new Error("Tool not found.");
    }

    assertCanDeleteTool(actor, tool.ownerId);

    const activeApprovedLoans = await ctx.db
      .query("loans")
      .withIndex("by_tool_status", (q) =>
        q.eq("toolId", args.toolId).eq("status", "approved"),
      )
      .collect();

    if (activeApprovedLoans.length > 0 && actor.role !== "admin") {
      throw new Error(
        "Cannot delete a tool while it has an active approved loan. Mark it returned first.",
      );
    }

    const pendingLoans = await ctx.db
      .query("loans")
      .withIndex("by_tool_status", (q) =>
        q.eq("toolId", args.toolId).eq("status", "pending"),
      )
      .collect();

    const now = Date.now();
    await Promise.all(
      pendingLoans.map((loan) =>
        ctx.db.patch(loan._id, {
          status: "declined",
          lastAutomationMessage: "Listing removed",
          updatedAt: now,
        }),
      ),
    );

    await ctx.db.delete(args.toolId);
  },
});
