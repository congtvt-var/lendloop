import { describe, expect, it } from "vitest";
import { ForbiddenError, UnauthorizedError } from "@convex/domain/errors";
import { requireSignedInUser } from "@convex/lib/auth";
import type { AuthCtx } from "@convex/lib/auth";

describe("auth identity & single-source DB role resolution", () => {
  it("resolves signed-in user role strictly from DB or throws domain errors", async () => {
    const noAuthCtx = {
      auth: { getUserIdentity: async () => null },
    } as unknown as AuthCtx;
    await expect(requireSignedInUser(noAuthCtx)).rejects.toThrow(
      UnauthorizedError,
    );

    const unsyncedCtx = {
      auth: { getUserIdentity: async () => ({ subject: "c_new" }) },
      db: {
        query: () => ({
          withIndex: () => ({
            unique: async () => null,
          }),
        }),
      },
    } as unknown as AuthCtx;
    await expect(requireSignedInUser(unsyncedCtx)).rejects.toThrow(
      UnauthorizedError,
    );

    // Even if JWT carries metadata, DB `users.role` is the sole authority
    const regularUserCtx = {
      auth: {
        getUserIdentity: async () => ({
          subject: "c_1",
          publicMetadata: { role: "admin" },
        }),
      },
      db: {
        query: () => ({
          withIndex: () => ({
            unique: async () => ({ _id: "u_1", role: "user" }),
          }),
        }),
      },
    } as unknown as AuthCtx;
    const regular = await requireSignedInUser(regularUserCtx);
    expect(regular.actor).toEqual({ userId: "u_1", role: "user" });

    const dbAdminCtx = {
      auth: { getUserIdentity: async () => ({ subject: "c_1" }) },
      db: {
        query: () => ({
          withIndex: () => ({
            unique: async () => ({ _id: "u_1", role: "admin" }),
          }),
        }),
      },
    } as unknown as AuthCtx;
    const admin = await requireSignedInUser(dbAdminCtx);
    expect(admin.actor).toEqual({ userId: "u_1", role: "admin" });

    expect(new ForbiddenError("x").statusCode).toBe(403);
  });
});
