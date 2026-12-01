import { describe, expect, it } from "vitest";
import { ForbiddenError, UnauthorizedError } from "@convex/domain/errors";
import { extractRoleFromJwt, requireSignedInUser } from "@convex/lib/auth";
import type { AuthCtx } from "@convex/lib/auth";

describe("auth identity & JWT role extraction", () => {
  it("extracts admin role from direct claim or publicMetadata", () => {
    expect(extractRoleFromJwt({ role: "admin" })).toBe("admin");
    expect(
      extractRoleFromJwt({ publicMetadata: { role: "admin" } }),
    ).toBe("admin");
    expect(extractRoleFromJwt({ role: "user" })).toBeNull();
  });

  it("resolves signed-in user or throws domain errors", async () => {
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

    const regularUserCtx = {
      auth: { getUserIdentity: async () => ({ subject: "c_1" }) },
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

    const jwtAdminCtx = {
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
    const admin = await requireSignedInUser(jwtAdminCtx);
    expect(admin.actor).toEqual({ userId: "u_1", role: "admin" });

    expect(new ForbiddenError("x").statusCode).toBe(403);
  });
});
