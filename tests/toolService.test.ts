import { describe, expect, it } from "vitest";
import { ConflictError, ForbiddenError, NotFoundError } from "@convex/domain/errors";
import { ToolCommandService, ToolQueryService } from "@convex/services/toolService";
import {
  InMemoryLoanRepo,
  InMemoryToolRepo,
  InMemoryUserRepo,
} from "./helpers/inMemoryRepos";

describe("ToolQueryService & ToolCommandService", () => {
  const dec01Now = Date.parse("2026-12-01T10:00:00.000Z");

  async function setup(nowValue = dec01Now) {
    const users = new InMemoryUserRepo();
    const tools = new InMemoryToolRepo();
    const loans = new InMemoryLoanRepo();
    let now = nowValue;
    const query = new ToolQueryService(tools, users, loans, () => now);
    const cmd = new ToolCommandService(tools, loans, () => now);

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
      query,
      cmd,
      setNow: (v: number) => {
        now = v;
      },
      alice: { userId: aliceId, role: "user" as const },
      bob: { userId: bobId, role: "user" as const },
      admin: { userId: adminId, role: "admin" as const },
    };
  }

  it("derives availability dynamically from today's active approved loans and keeps public projection minimal", async () => {
    const { query, cmd, loans, alice, bob } = await setup();
    const drillId = await cmd.create(alice, {
      name: "Cordless Drill",
      category: "power_tools",
      condition: "like_new",
      description: "20V drill with charger and two batteries",
    });
    const sawId = await cmd.create(alice, {
      name: "Circular Saw",
      category: "power_tools",
      condition: "good",
      description: "Corded 7-1/4 inch circular saw",
    });

    // Future approved reservation (Dec 10-12) keeps drill available TODAY (Dec 1)
    await loans.insert({
      toolId: drillId,
      toolNameSnapshot: "Cordless Drill",
      lenderId: alice.userId,
      borrowerId: bob.userId,
      startDate: "2026-12-10",
      endDate: "2026-12-12",
      status: "approved",
      createdAt: dec01Now,
      updatedAt: dec01Now,
    });

    // Active approved loan TODAY (Dec 1) marks saw as borrowed today
    await loans.insert({
      toolId: sawId,
      toolNameSnapshot: "Circular Saw",
      lenderId: alice.userId,
      borrowerId: bob.userId,
      startDate: "2026-12-01",
      endDate: "2026-12-03",
      status: "approved",
      createdAt: dec01Now,
      updatedAt: dec01Now,
    });

    const publicItems = await query.listPublicAvailable();
    expect(publicItems).toEqual([
      { _id: drillId, name: "Cordless Drill", category: "power_tools" },
    ]);
    expect("ownerId" in publicItems[0]).toBe(false);
    expect("description" in publicItems[0]).toBe(false);

    const authItems = await query.listAuthenticated(bob);
    expect(authItems.find((t) => t._id === drillId)?.status).toBe("available");
    expect(authItems.find((t) => t._id === sawId)?.status).toBe("borrowed");

    const listings = await query.listMyListings(alice);
    expect(listings.find((t) => t._id === drillId)?.status).toBe("available");
    expect(listings.find((t) => t._id === sawId)?.status).toBe("borrowed");
  });

  it("lists authenticated tools with fallback owner name and filters by category", async () => {
    const { query, tools, bob } = await setup();
    await tools.insert({
      name: "Camping Tent",
      category: "camping",
      condition: "good",
      description: "4-person waterproof dome tent",
      ownerId: "orphan_user_id",
      createdAt: 1000,
      updatedAt: 1000,
    });

    const filtered = await query.listAuthenticated(bob, "camping");
    expect(filtered).toHaveLength(1);
    expect(filtered[0].ownerDisplayName).toBe("Neighbor");
    expect(filtered[0].isOwnerTrustedLender).toBe(false);
    expect(filtered[0].isOwner).toBe(false);
  });

  it("enforces ownership on update and lists my listings", async () => {
    const { query, cmd, alice, bob, setNow } = await setup();
    const id = await cmd.create(alice, {
      name: "Rake",
      category: "garden",
      condition: "good",
      description: "Steel garden rake in great shape",
    });

    expect(await query.listMyListings(alice)).toHaveLength(1);

    await expect(
      cmd.update(bob, {
        toolId: id,
        name: "Hacked",
        category: "garden",
        condition: "fair",
        description: "Should fail",
      }),
    ).rejects.toThrow(ForbiddenError);

    await expect(
      cmd.update(alice, {
        toolId: "missing",
        name: "Missing",
        category: "garden",
        condition: "fair",
        description: "Does not exist",
      }),
    ).rejects.toThrow(NotFoundError);

    setNow(dec01Now + 5000);
    await cmd.update(alice, {
      toolId: id,
      name: "Heavy Steel Rake",
      category: "garden",
      condition: "like_new",
      description: "Updated description for steel rake",
    });
    const list = await query.listAuthenticated(alice);
    expect(list[0].name).toBe("Heavy Steel Rake");
    expect(list[0].isOwner).toBe(true);
    expect(list[0].isOwnerTrustedLender).toBe(true);
  });

  it("handles delete authorization and active vs pending loan cleanup", async () => {
    const { cmd, query, tools, users, loans, alice, bob, admin } = await setup();
    await expect(cmd.remove(alice, "missing")).rejects.toThrow(NotFoundError);

    const id = await cmd.create(alice, {
      name: "Blender",
      category: "kitchen",
      condition: "new",
      description: "High speed countertop blender",
    });

    await expect(cmd.remove(bob, id)).rejects.toThrow(ForbiddenError);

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

    await expect(cmd.remove(alice, id)).rejects.toThrow(ConflictError);

    const defaultQuery = new ToolQueryService(tools, users, loans);
    const defaultCmd = new ToolCommandService(tools, loans);
    const id2 = await defaultCmd.create(alice, {
      name: "Toaster",
      category: "kitchen",
      condition: "good",
      description: "Two-slice stainless steel toaster",
    });
    expect(await defaultQuery.listPublicAvailable()).toHaveLength(1);
    await defaultCmd.remove(alice, id2);
    expect(await tools.findById(id2)).toBeNull();

    await cmd.remove(admin, id);
    expect((await loans.findById(approvedLoanId))?.status).toBe("returned");
    expect((await loans.findById(pendingLoanId))?.status).toBe("declined");
  });
});
