import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { categoryValidator, conditionValidator } from "./domain/validators";
import { requireSignedInUser } from "./lib/auth";
import {
  createToolCommandService,
  createToolQueryService,
} from "./repositories/convexRepositories";

export const listPublicAvailable = query({
  args: {},
  handler: async (ctx) => {
    return await createToolQueryService(ctx).listPublicAvailable();
  },
});

export const listAuthenticated = query({
  args: {
    category: v.optional(categoryValidator),
  },
  handler: async (ctx, args) => {
    const { actor } = await requireSignedInUser(ctx);
    return await createToolQueryService(ctx).listAuthenticated(
      actor,
      args.category,
    );
  },
});

export const listMyListings = query({
  args: {},
  handler: async (ctx) => {
    const { actor } = await requireSignedInUser(ctx);
    return await createToolQueryService(ctx).listMyListings(actor);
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
    return await createToolCommandService(ctx).create(actor, args);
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
    await createToolCommandService(ctx).update(actor, args);
  },
});

export const remove = mutation({
  args: {
    toolId: v.id("tools"),
  },
  handler: async (ctx, args) => {
    const { actor } = await requireSignedInUser(ctx);
    await createToolCommandService(ctx).remove(actor, args.toolId);
  },
});
