import { describe, expect, it } from "vitest";
import { ConflictError, ForbiddenError, NotFoundError } from "@convex/domain/errors";
import { ToolService } from "@convex/services/toolService";
import {
  InMemoryLoanRepo,
  InMemoryToolRepo,
  InMemoryUserRepo,
} from "./helpers/inMemoryRepos";

describe("ToolService", () => {
  async function setup() {
    const users = new InMemoryUserRepo();
    const tools = new InMemoryToolRepo();
    const loans = new InMemoryLoanRepo();
    let now = 1000;
    const service = new ToolService(tools, users, loans, () => now);

    const aliceId = await users.insert({
      clerkId: "c_alice",
      displayName: "Alice",
      email: "alice@example.com",
      role: "user",
      isTrustedLender: true,
      createdAt: now,
      updatedAt: now,
    });
    const bobId = await users.insert({
      clerkId: "c_bob",
      displayName: "Bob",
      email: "bob@example.com",
      role: "user",
      isTrustedLender: false,
      createdAt: now,
      updatedAt: now,
    });
    const adminId = await users.insert({
      clerkId: "c_admin",
      displayName: "Admin",
      role: "admin",
      isTrustedLender: false,
      createdAt: now,
      updatedAt: now,
    });

    return {
      users,
      tools,
      loans,
      service,
      setNow: (v: number) => {
        now = v;
      },
      alice: { userId: aliceId, role: "user" as const },
      bob: { userId: bobId, role: "user" as const },
      admin: { userId: adminId, role: "admin" as const },
    };
  }

  it("strips owner fields strictly on listPublicAvailable", async () => {
    const { service, tools, alice } = await setup();
    const t1 = await service.create(alice, {
      name: "Cordless Drill",
      category: "power_tools",
      condition: "like_new",
      description: "20V drill with charger and two batteries",
    });
    await tools.insert({
      name: "Borrowed Saw",
      category: "power_tools",
      condition: "good",
      description: "Circular saw",
      ownerId: alice.userId,
      status: "borrowed",
      createdAt: 1000,
      updatedAt: 1000,
    });

    const publicItems = await service.listPublicAvailable();
    expect(publicItems).toEqual([
      { _id: t1, name: "Cordless Drill", category: "power_tools" },
    ]);
    expect("ownerId" in publicItems[0]).toBe(false);
    expect("description" in publicItems[0]).toBe(false);
  });

  it("lists authenticated tools with fallback owner name and filters by category", async () => {
    const { service, tools, bob } = await setup();
    await tools.insert({
      name: "Camping Tent",
      category: "camping",
      condition: "good",
      description: "4-person waterproof dome tent",
      ownerId: "orphan_user_id",
      status: "available",
      createdAt: 1000,
      updatedAt: 1000,
    });

    const filtered = await service.listAuthenticated(bob, "camping");
    expect(filtered).toHaveLength(1);
    expect(filtered[0].ownerDisplayName).toBe("Neighbor");
    expect(filtered[0].isOwnerTrustedLender).toBe(false);
    expect(filtered[0].isOwner).toBe(false);
  });

  it("enforces ownership on update and lists my listings", async () => {
    const { service, alice, bob, setNow } = await setup();
    const id = await service.create(alice, {
      name: "Rake",
      category: "garden",
      condition: "good",
      description: "Steel garden rake in great shape",
    });

    expect(await service.listMyListings(alice)).toHaveLength(1);

    await expect(
      service.update(bob, {
        toolId: id,
        name: "Hacked",
        category: "garden",
        condition: "fair",
        description: "Should fail",
      }),
    ).rejects.toThrow(ForbiddenError);

    await expect(
      service.update(alice, {
        toolId: "missing",
        name: "Missing",
        category: "garden",
        condition: "fair",
        description: "Does not exist",
      }),
    ).rejects.toThrow(NotFoundError);

    setNow(2000);
    await service.update(alice, {
      toolId: id,
      name: "Heavy Steel Rake",
      category: "garden",
      condition: "like_new",
      description: "Updated description for steel rake",
    });
    const list = await service.listAuthenticated(alice);
    expect(list[0].name).toBe("Heavy Steel Rake");
    expect(list[0].isOwner).toBe(true);
    expect(list[0].isOwnerTrustedLender).toBe(true);
  });

  it("handles delete authorization and active vs pending loan cleanup", async () => {
    const { service, tools, users, loans, alice, bob, admin } = await setup();
    await expect(service.remove(alice, "missing")).rejects.toThrow(NotFoundError);

    const id = await service.create(alice, {
      name: "Blender",
      category: "kitchen",
      condition: "new",
      description: "High speed countertop blender",
    });

    await expect(service.remove(bob, id)).rejects.toThrow(ForbiddenError);

    const approvedLoanId = await loans.insert({
      toolId: id,
      toolNameSnapshot: "Blender",
      lenderId: alice.userId,
      borrowerId: bob.userId,
      startDate: "2026-12-02",
      endDate: "2026-12-03",
      status: "approved",
      createdAt: 1000,
      updatedAt: 1000,
    });
    const pendingLoanId = await loans.insert({
      toolId: id,
      toolNameSnapshot: "Blender",
      lenderId: alice.userId,
      borrowerId: bob.userId,
      startDate: "2026-12-05",
      endDate: "2026-12-06",
      status: "pending",
      createdAt: 1000,
      updatedAt: 1000,
    });

    // Owner cannot delete while loan is actively approved
    await expect(service.remove(alice, id)).rejects.toThrow(ConflictError);

    // Owner CAN delete their own listing when no active approved loans exist
    const serviceDefaultClock = new ToolService(tools, users, loans);
    const id2 = await serviceDefaultClock.create(alice, {
      name: "Toaster",
      category: "kitchen",
      condition: "good",
      description: "Two-slice stainless steel toaster",
    });
    await serviceDefaultClock.remove(alice, id2);
    expect(await tools.findById(id2)).toBeNull();

    // Admin can delete any listing and closes open loans cleanly
    await service.remove(admin, id);
    expect((await loans.findById(approvedLoanId))?.status).toBe("returned");
    expect((await loans.findById(pendingLoanId))?.status).toBe("declined");
  });
});
