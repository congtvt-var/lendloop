import { describe, expect, it } from "vitest";
import {
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from "@convex/domain/errors";
import { UserCommandService } from "@convex/application/userCommandService";
import { UserQueryService } from "@convex/application/userQueryService";
import { InMemoryUserRepo, testId } from "../helpers/inMemoryRepos";

describe("UserQueryService & UserCommandService", () => {
  it("rejects unauthenticated sync attempts", async () => {
    const cmd = new UserCommandService(new InMemoryUserRepo());
    await expect(
      cmd.syncCurrentUser({
        clerkId: "",
        displayName: "Anon",
      }),
    ).rejects.toThrow(UnauthorizedError);
  });

  it("creates users with default user role and supports DB-authoritative promote and demote", async () => {
    const repo = new InMemoryUserRepo();
    let now = 1000;
    const query = new UserQueryService(repo);
    const cmd = new UserCommandService(repo, () => now);

    const id = await cmd.syncCurrentUser({
      clerkId: "clerk_1",
      displayName: "Alice",
      email: "Alice@Example.com",
    });

    const created = await repo.findById(id);
    expect(created?.role).toBe("user");
    expect(created?.email).toBe("alice@example.com");
    expect(created?.isTrustedLender).toBe(false);

    // Promote via single internal DB authority (case-insensitive email lookup)
    now = 2000;
    await cmd.setRoleByEmailInternal("  ALICE@example.com ", "admin");
    expect((await query.getCurrentProfile("clerk_1"))?.role).toBe("admin");

    // Re-syncing profile updates displayName while preserving DB role
    now = 3000;
    await cmd.syncCurrentUser({
      clerkId: "clerk_1",
      displayName: "Alice M.",
    });
    const updated = await repo.findById(id);
    expect(updated?.displayName).toBe("Alice M.");
    expect(updated?.email).toBe("alice@example.com");
    expect(updated?.role).toBe("admin");

    // Demoting admin -> user immediately revokes admin privileges
    await cmd.setRoleByEmailInternal("alice@example.com", "user");
    const demotedProfile = await query.getCurrentProfile("clerk_1");
    expect(demotedProfile?.role).toBe("user");
    await expect(
      query.listUsersForAdmin({ userId: id, role: demotedProfile!.role }),
    ).rejects.toThrow(ForbiddenError);

    expect(await query.getCurrentProfile(null)).toBeNull();
    expect(await query.getCurrentProfile("missing_clerk")).toBeNull();
  });

  it("enforces admin RBAC for listing users, Trusted Lender, and role changes", async () => {
    const repo = new InMemoryUserRepo();
    const query = new UserQueryService(repo);
    const cmd = new UserCommandService(repo, () => 5000);

    const bobId = await cmd.syncCurrentUser({
      clerkId: "c_bob",
      displayName: "Bob",
      email: "bob@example.com",
    });
    const aliceId = await cmd.syncCurrentUser({
      clerkId: "c_alice",
      displayName: "Alice",
      email: "alice@example.com",
    });
    await cmd.setRoleByEmailInternal("alice@example.com", "admin");

    const regularActor = { userId: bobId, role: "user" as const };
    const adminActor = { userId: aliceId, role: "admin" as const };

    await expect(query.listUsersForAdmin(regularActor)).rejects.toThrow(
      ForbiddenError,
    );
    const listed = await query.listUsersForAdmin(adminActor);
    expect(listed.map((u) => u.displayName)).toEqual(["Alice", "Bob"]);

    await expect(
      cmd.setTrustedLender(regularActor, bobId, true),
    ).rejects.toThrow(ForbiddenError);
    await expect(
      cmd.setTrustedLender(adminActor, testId("users", "missing"), true),
    ).rejects.toThrow(NotFoundError);

    await cmd.setTrustedLender(adminActor, bobId, true);
    expect((await repo.findById(bobId))?.isTrustedLender).toBe(true);

    await expect(
      cmd.setRoleByEmailInternal("unknown@example.com", "admin"),
    ).rejects.toThrow(NotFoundError);

    // Default clock path
    const defaultClockCmd = new UserCommandService(repo);
    await defaultClockCmd.setRoleByEmailInternal("bob@example.com", "admin");
    expect((await repo.findById(bobId))?.role).toBe("admin");
  });
});
