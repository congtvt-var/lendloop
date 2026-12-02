import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireSignedInUser } from "./adapters/convex/auth";
import {
  createToolCommandService,
  createToolQueryService,
} from "./adapters/convex/composition";
import { categoryValidator, conditionValidator } from "./validators";

const toolFieldsArgs = {
  name: v.string(),
  category: categoryValidator,
  condition: conditionValidator,
  description: v.string(),
};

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
    return await createToolQueryService(ctx).listAuthenticated(actor, args.category);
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
  args: toolFieldsArgs,
  handler: async (ctx, args) => {
    const { actor } = await requireSignedInUser(ctx);
    return await createToolCommandService(ctx).create(actor, args);
  },
});

export const update = mutation({
  args: { toolId: v.id("tools"), ...toolFieldsArgs },
  handler: async (ctx, args) => {
    const { actor } = await requireSignedInUser(ctx);
    await createToolCommandService(ctx).update(actor, args);
  },
});

export const remove = mutation({
  args: { toolId: v.id("tools") },
  handler: async (ctx, args) => {
    const { actor } = await requireSignedInUser(ctx);
    await createToolCommandService(ctx).remove(actor, args.toolId);
  },
});
