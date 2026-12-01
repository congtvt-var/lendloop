import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireSignedInUser } from "./lib/auth";
import { createToolService } from "./repositories/convexRepositories";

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

export const listPublicAvailable = query({
  args: {},
  handler: async (ctx) => {
    return await createToolService(ctx).listPublicAvailable();
  },
});

export const listAuthenticated = query({
  args: {
    category: v.optional(categoryValidator),
  },
  handler: async (ctx, args) => {
    const { actor } = await requireSignedInUser(ctx);
    return await createToolService(ctx).listAuthenticated(actor, args.category);
  },
});

export const listMyListings = query({
  args: {},
  handler: async (ctx) => {
    const { actor } = await requireSignedInUser(ctx);
    return await createToolService(ctx).listMyListings(actor);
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
    const { actor } = await requireSignedInUser(ctx);
    return await createToolService(ctx).create(actor, args);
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
    await createToolService(ctx).update(actor, args);
  },
});

export const remove = mutation({
  args: {
    toolId: v.id("tools"),
  },
  handler: async (ctx, args) => {
    const { actor } = await requireSignedInUser(ctx);
    await createToolService(ctx).remove(actor, args.toolId);
  },
});
