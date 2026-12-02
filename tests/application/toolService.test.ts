import { describe, expect, it } from "vitest";
import { ConflictError, ForbiddenError, NotFoundError } from "@convex/domain/errors";
import { ToolCommandService } from "@convex/application/toolCommandService";
import { ToolQueryService } from "@convex/application/toolQueryService";
import {
  InMemoryLoanRepo,
  InMemoryToolRepo,
  InMemoryUserRepo,
  RecordingScheduler,
  testId,
} from "../helpers/inMemoryRepos";

describe("ToolQueryService & ToolCommandService", () => {
  const dec01Now = Date.parse("2026-12-01T10:00:00.000Z");

  async function setup(nowValue = dec01Now) {
    const users = new InMemoryUserRepo();
    const tools = new InMemoryToolRepo();
    const loans = new InMemoryLoanRepo();
    const scheduler = new RecordingScheduler();
    let now = nowValue;
    const query = new ToolQueryService(tools, users, loans, () => now);
    const cmd = new ToolCommandService(tools, loans, scheduler, () => now);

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
      scheduler,
      query,
      cmd,
      setNow: (value: number) => {
        now = value;
      },
      alice: { userId: aliceId, role: "user" as const },
      bob: { userId: bobId, role: "user" as const },
      admin: { userId: adminId, role: "admin" as const },
    };
  }

  it("derives availability from loans that have started, and keeps the public projection minimal", async () => {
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

    // A reservation starting Dec 10 does not make the drill unavailable today.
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
    // A loan that started today means the saw is physically with a borrower.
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
    expect(publicItems).toEqual([{ _id: drillId, name: "Cordless Drill", category: "power_tools" }]);
    expect("ownerId" in publicItems[0]).toBe(false);
    expect("description" in publicItems[0]).toBe(false);

    const authItems = await query.listAuthenticated(bob);
    expect(authItems.find((t) => t._id === drillId)?.status).toBe("available");
    expect(authItems.find((t) => t._id === sawId)?.status).toBe("borrowed");

    const listings = await query.listMyListings(alice);
    expect(listings.find((t) => t._id === drillId)?.status).toBe("available");
    expect(listings.find((t) => t._id === sawId)?.status).toBe("borrowed");
  });

  it("lists authenticated tools with a neighbor fallback name and filters by category", async () => {
    const { query, tools, bob } = await setup();
    await tools.insert({
      name: "Camping Tent",
      category: "camping",
      condition: "good",
      description: "4-person waterproof dome tent",
      ownerId: testId("users", "orphan"),
      createdAt: 1000,
      updatedAt: 1000,
    });

    const filtered = await query.listAuthenticated(bob, "camping");
    expect(filtered).toHaveLength(1);
    expect(filtered[0].ownerDisplayName).toBe("Neighbor");
    expect(filtered[0].isOwnerTrustedLender).toBe(false);
    expect(filtered[0].isOwner).toBe(false);
  });

  it("enforces ownership on update and reflects the change in listings", async () => {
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
        toolId: testId("tools", "missing"),
        name: "Missing",
        category: "garden",
        condition: "fair",
        description: "Does not exist",
      }),
    ).rejects.toThrow(NotFoundError);

    setNow(dec01Now + 5000);
    await cmd.update(alice, {
      toolId: id,
      name: "  Heavy Steel Rake ",
      category: "garden",
      condition: "like_new",
      description: "Updated description for steel rake",
    });
    const [updated] = await query.listAuthenticated(alice);
    expect(updated.name).toBe("Heavy Steel Rake");
    expect(updated.isOwner).toBe(true);
    expect(updated.isOwnerTrustedLender).toBe(true);
  });

  it("creates a listing with trimmed, validated fields", async () => {
    const { cmd, tools, alice } = await setup();
    await expect(
      cmd.create(alice, { name: "X", category: "other", condition: "good", description: "Fine" }),
    ).rejects.toThrow();

    const id = await cmd.create(alice, {
      name: "  Ladder  ",
      category: "other",
      condition: "good",
      description: "  Six foot step ladder  ",
    });
    expect(await tools.findById(id)).toMatchObject({
      name: "Ladder",
      description: "Six foot step ladder",
      ownerId: alice.userId,
    });
  });

  it("blocks removal by a non-owner and a missing tool", async () => {
    const { cmd, bob, alice } = await setup();
    await expect(cmd.remove(alice, testId("tools", "missing"))).rejects.toThrow(NotFoundError);
    const id = await cmd.create(alice, {
      name: "Blender",
      category: "kitchen",
      condition: "new",
      description: "High speed countertop blender",
    });
    await expect(cmd.remove(bob, id)).rejects.toThrow(ForbiddenError);
  });

  it("blocks owner removal while a borrower has the tool, but lets an admin recover it", async () => {
    const { cmd, loans, scheduler, alice, bob, admin } = await setup();
    const id = await cmd.create(alice, {
      name: "Blender",
      category: "kitchen",
      condition: "new",
      description: "High speed countertop blender",
    });
    const inHandLoanId = await loans.insert({
      toolId: id,
      toolNameSnapshot: "Blender",
      lenderId: alice.userId,
      borrowerId: bob.userId,
      startDate: "2026-12-01",
      endDate: "2026-12-03",
      status: "approved",
      createdAt: 1000,
      updatedAt: 1000,
    });

    await expect(cmd.remove(alice, id)).rejects.toThrow(ConflictError);
    expect(scheduler.dispatched).toEqual([]);

    await cmd.remove(admin, id);
    expect((await loans.findById(inHandLoanId))?.status).toBe("cancelled");
    expect(scheduler.dispatched).toEqual([{ loanId: inHandLoanId, eventType: "loan.cancelled" }]);
  });

  it("cancels open loans and notifies borrowers when the owner removes a listing", async () => {
    const { cmd, loans, tools, scheduler, alice, bob } = await setup();
    const id = await cmd.create(alice, {
      name: "Toaster",
      category: "kitchen",
      condition: "good",
      description: "Two-slice stainless steel toaster",
    });

    // A future reservation does not block removal; it is cancelled and the borrower is told.
    const futureApprovedId = await loans.insert({
      toolId: id,
      toolNameSnapshot: "Toaster",
      lenderId: alice.userId,
      borrowerId: bob.userId,
      startDate: "2026-12-05",
      endDate: "2026-12-06",
      status: "approved",
      createdAt: 1000,
      updatedAt: 1000,
    });
    const pendingId = await loans.insert({
      toolId: id,
      toolNameSnapshot: "Toaster",
      lenderId: alice.userId,
      borrowerId: bob.userId,
      startDate: "2026-12-08",
      endDate: "2026-12-09",
      status: "pending",
      createdAt: 1000,
      updatedAt: 1000,
    });
    const returnedId = await loans.insert({
      toolId: id,
      toolNameSnapshot: "Toaster",
      lenderId: alice.userId,
      borrowerId: bob.userId,
      startDate: "2026-11-01",
      endDate: "2026-11-02",
      status: "returned",
      createdAt: 1000,
      updatedAt: 1000,
    });

    await cmd.remove(alice, id);

    expect(await tools.findById(id)).toBeNull();
    expect((await loans.findById(futureApprovedId))?.status).toBe("cancelled");
    expect((await loans.findById(futureApprovedId))?.lastAutomationMessage).toBe("Listing removed");
    expect((await loans.findById(pendingId))?.status).toBe("cancelled");
    // Historical loans are left untouched.
    expect((await loans.findById(returnedId))?.status).toBe("returned");

    expect(scheduler.dispatched.map((e) => e.eventType).sort()).toEqual([
      "loan.cancelled",
      "loan.cancelled",
    ]);
    expect(scheduler.dispatched.map((e) => e.loanId).sort()).toEqual(
      [futureApprovedId, pendingId].sort(),
    );
  });

  it("uses the wall clock when no clock is injected", async () => {
    const users = new InMemoryUserRepo();
    const tools = new InMemoryToolRepo();
    const loans = new InMemoryLoanRepo();
    const scheduler = new RecordingScheduler();
    const ownerId = await users.insert({
      clerkId: "c_owner",
      displayName: "Owner",
      role: "user",
      isTrustedLender: false,
      createdAt: 1,
      updatedAt: 1,
    });
    const owner = { userId: ownerId, role: "user" as const };

    const query = new ToolQueryService(tools, users, loans);
    const cmd = new ToolCommandService(tools, loans, scheduler);
    const id = await cmd.create(owner, {
      name: "Shovel",
      category: "garden",
      condition: "good",
      description: "Sturdy long-handled shovel",
    });
    expect(await query.listPublicAvailable()).toHaveLength(1);
    await cmd.update(owner, {
      toolId: id,
      name: "Shovel",
      category: "garden",
      condition: "good",
      description: "Sturdy long-handled shovel",
    });
    await cmd.remove(owner, id);
    expect(await query.listMyListings(owner)).toEqual([]);
  });
});
