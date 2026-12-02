import { describe, expect, it } from "vitest";
import { UnauthorizedError } from "@convex/domain/errors";
import { requireSignedInUser, type AuthContext } from "@convex/adapters/convex/auth";
import { testId } from "../helpers/inMemoryRepos";

function ctxWith(identity: unknown, user: unknown): AuthContext {
  return {
    auth: { getUserIdentity: async () => identity },
    db: {
      query: () => ({
        withIndex: () => ({
          unique: async () => user,
        }),
      }),
    },
  } as unknown as AuthContext;
}

describe("requireSignedInUser", () => {
  it("rejects requests without a verified identity", async () => {
    await expect(requireSignedInUser(ctxWith(null, null))).rejects.toThrow(UnauthorizedError);
  });

  it("rejects identities whose neighbor profile has not synced yet", async () => {
    await expect(
      requireSignedInUser(ctxWith({ subject: "c_new" }, null)),
    ).rejects.toThrow("still syncing");
  });

  it("takes the role from the database even when the JWT claims admin", async () => {
    const userId = testId("users", "1");
    const result = await requireSignedInUser(
      ctxWith(
        { subject: "c_1", publicMetadata: { role: "admin" } },
        { _id: userId, role: "user" },
      ),
    );
    expect(result.actor).toEqual({ userId, role: "user" });
  });

  it("grants admin only when the database says so", async () => {
    const userId = testId("users", "2");
    const result = await requireSignedInUser(
      ctxWith({ subject: "c_2" }, { _id: userId, role: "admin" }),
    );
    expect(result.actor).toEqual({ userId, role: "admin" });
    expect(result.user._id).toBe(userId);
  });
});
