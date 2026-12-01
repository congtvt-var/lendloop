import { describe, expect, it } from "vitest";
import { ForbiddenError, NotFoundError, UnauthorizedError } from "@convex/domain/errors";
import { UserService } from "@convex/services/userService";
import { InMemoryUserRepo } from "./helpers/inMemoryRepos";

describe("UserService", () => {
  it("rejects unauthenticated sync attempts", async () => {
    const service = new UserService(new InMemoryUserRepo());
    await expect(
      service.syncCurrentUser({
        clerkId: "",
        displayName: "Anon",
        jwtRole: null,
      }),
    ).rejects.toThrow(UnauthorizedError);
  });

  it("creates, updates, and preserves/upgrades admin role without client escalation", async () => {
    const repo = new InMemoryUserRepo();
    let now = 1000;
    const service = new UserService(repo, () => now);

    const id = await service.syncCurrentUser({
      clerkId: "clerk_1",
      displayName: "Alice",
      email: "alice@example.com",
      jwtRole: null,
    });

    const created = await repo.findById(id);
    expect(created?.role).toBe("user");
    expect(created?.isTrustedLender).toBe(false);

    now = 2000;
    await service.syncCurrentUser({
      clerkId: "clerk_1",
      displayName: "Alice M.",
      jwtRole: "admin",
    });

    const updated = await repo.findById(id);
    expect(updated?.displayName).toBe("Alice M.");
    expect(updated?.email).toBe("alice@example.com");
    expect(updated?.role).toBe("admin");

    const profile = await service.getCurrentProfile("clerk_1", null);
    expect(profile?.role).toBe("admin");

    expect(await service.getCurrentProfile(null, null)).toBeNull();
    expect(await service.getCurrentProfile("missing_clerk", null)).toBeNull();

    const jwtAdminId = await service.syncCurrentUser({
      clerkId: "clerk_2",
      displayName: "Bob",
      jwtRole: "admin",
    });
    expect((await repo.findById(jwtAdminId))?.role).toBe("admin");
    const jwtProfile = await service.getCurrentProfile("clerk_2", "admin");
    expect(jwtProfile?.role).toBe("admin");

    // Existing regular user synced again without admin claim stays regular user
    await service.syncCurrentUser({
      clerkId: id ? "clerk_u2" : "clerk_u2",
      displayName: "Regular 2",
      jwtRole: null,
    });
    await service.syncCurrentUser({
      clerkId: "clerk_u2",
      displayName: "Regular 2 Updated",
      jwtRole: null,
    });
    expect((await service.getCurrentProfile("clerk_u2", null))?.role).toBe("user");
  });

  it("covers getCurrentProfile fallback role for regular users", async () => {
    const repo = new InMemoryUserRepo();
    const service = new UserService(repo);
    await service.syncCurrentUser({
      clerkId: "clerk_u",
      displayName: "Regular",
      jwtRole: null,
    });
    const profile = await service.getCurrentProfile("clerk_u", null);
    expect(profile?.role).toBe("user");
  });

  it("enforces admin RBAC for listing users and toggling Trusted Lender", async () => {
    const repo = new InMemoryUserRepo();
    const service = new UserService(repo, () => 5000);

    const bobId = await service.syncCurrentUser({
      clerkId: "c_bob",
      displayName: "Bob",
      email: "bob@example.com",
      jwtRole: null,
    });
    const aliceId = await service.syncCurrentUser({
      clerkId: "c_alice",
      displayName: "Alice",
      email: "alice@example.com",
      jwtRole: "admin",
    });

    const regularActor = { userId: bobId, role: "user" as const };
    const adminActor = { userId: aliceId, role: "admin" as const };

    await expect(service.listUsersForAdmin(regularActor)).rejects.toThrow(
      ForbiddenError,
    );
    const listed = await service.listUsersForAdmin(adminActor);
    expect(listed.map((u) => u.displayName)).toEqual(["Alice", "Bob"]);

    await expect(
      service.setTrustedLender(regularActor, bobId, true),
    ).rejects.toThrow(ForbiddenError);
    await expect(
      service.setTrustedLender(adminActor, "missing", true),
    ).rejects.toThrow(NotFoundError);

    await service.setTrustedLender(adminActor, bobId, true);
    expect((await repo.findById(bobId))?.isTrustedLender).toBe(true);
  });

  it("supports internal role assignment by email", async () => {
    const repo = new InMemoryUserRepo();
    const service = new UserService(repo);
    await service.syncCurrentUser({
      clerkId: "c_1",
      displayName: "Dev",
      email: "dev@example.com",
      jwtRole: null,
    });

    await expect(
      service.setRoleByEmailInternal("nobody@example.com", "admin"),
    ).rejects.toThrow(NotFoundError);

    const res = await service.setRoleByEmailInternal("dev@example.com", "admin");
    expect(res.role).toBe("admin");
  });
});
