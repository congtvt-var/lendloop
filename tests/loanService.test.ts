import { describe, expect, it } from "vitest";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@convex/domain/errors";
import { LoanService } from "@convex/services/loanService";
import {
  InMemoryAutomationRepo,
  InMemoryLoanRepo,
  InMemoryToolRepo,
  InMemoryUserRepo,
  RecordingScheduler,
} from "./helpers/inMemoryRepos";

describe("LoanService", () => {
  const fixedNow = Date.parse("2026-12-01T10:00:00.000Z");

  async function setup(nowValue = fixedNow) {
    let clockMs = nowValue;
    const users = new InMemoryUserRepo();
    const tools = new InMemoryToolRepo();
    const loans = new InMemoryLoanRepo();
    const automation = new InMemoryAutomationRepo();
    const scheduler = new RecordingScheduler();

    const service = new LoanService(
      loans,
      tools,
      users,
      automation,
      scheduler,
      () => clockMs,
    );

    const aliceId = await users.insert({
      clerkId: "c_alice",
      displayName: "Alice",
      email: "alice@example.com",
      role: "user",
      isTrustedLender: true,
      createdAt: clockMs,
      updatedAt: clockMs,
    });
    const bobId = await users.insert({
      clerkId: "c_bob",
      displayName: "Bob",
      email: "bob@example.com",
      role: "user",
      isTrustedLender: false,
      createdAt: clockMs,
      updatedAt: clockMs,
    });
    const carolId = await users.insert({
      clerkId: "c_carol",
      displayName: "Carol",
      role: "user",
      isTrustedLender: false,
      createdAt: clockMs,
      updatedAt: clockMs,
    });
    const adminId = await users.insert({
      clerkId: "c_admin",
      displayName: "Admin",
      role: "admin",
      isTrustedLender: false,
      createdAt: clockMs,
      updatedAt: clockMs,
    });

    const drillId = await tools.insert({
      name: "Hammer Drill",
      category: "power_tools",
      condition: "good",
      description: "Corded hammer drill with masonry bits",
      ownerId: aliceId,
      status: "available",
      createdAt: clockMs,
      updatedAt: clockMs,
    });

    return {
      users,
      tools,
      loans,
      automation,
      scheduler,
      service,
      drillId,
      setClock: (v: number) => {
        clockMs = v;
      },
      alice: { userId: aliceId, role: "user" as const },
      bob: { userId: bobId, role: "user" as const },
      carol: { userId: carolId, role: "user" as const },
      admin: { userId: adminId, role: "admin" as const },
    };
  }

  it("handles full borrow request -> approve (declining overlaps) -> mark returned lifecycle", async () => {
    const {
      service,
      tools,
      loans,
      scheduler,
      drillId,
      alice,
      bob,
      carol,
    } = await setup();

    // Missing tool or self-borrowing rejected
    await expect(
      service.requestBorrow(bob, {
        toolId: "missing",
        startDate: "2026-12-02",
        endDate: "2026-12-04",
      }),
    ).rejects.toThrow(NotFoundError);

    await expect(
      service.requestBorrow(alice, {
        toolId: drillId,
        startDate: "2026-12-02",
        endDate: "2026-12-04",
      }),
    ).rejects.toThrow(ValidationError);

    const bobLoanId = await service.requestBorrow(bob, {
      toolId: drillId,
      startDate: "2026-12-02",
      endDate: "2026-12-04",
      note: "Installing shelves",
    });

    // Duplicate pending request by same borrower rejected
    await expect(
      service.requestBorrow(bob, {
        toolId: drillId,
        startDate: "2026-12-05",
        endDate: "2026-12-06",
      }),
    ).rejects.toThrow(ConflictError);

    // Competing overlapping request from Carol
    const carolLoanId = await service.requestBorrow(carol, {
      toolId: drillId,
      startDate: "2026-12-03",
      endDate: "2026-12-05",
    });

    // Non-owner cannot approve
    await expect(
      service.decideRequest(bob, bobLoanId, "approved"),
    ).rejects.toThrow(ForbiddenError);

    // Approve Bob -> tool becomes borrowed & Carol's overlapping request auto-declined
    await service.decideRequest(alice, bobLoanId, "approved");
    expect((await tools.findById(drillId))?.status).toBe("borrowed");
    expect((await loans.findById(carolLoanId))?.status).toBe("declined");
    expect(scheduler.dispatched.map((e) => e.eventType)).toEqual([
      "loan.requested",
      "loan.requested",
      "loan.declined",
      "loan.approved",
    ]);

    // Borrowing an already-borrowed tool fails
    await expect(
      service.requestBorrow(carol, {
        toolId: drillId,
        startDate: "2026-12-02",
        endDate: "2026-12-03",
      }),
    ).rejects.toThrow(ConflictError);

    // Non-owner cannot mark returned; owner can
    await expect(service.markReturned(bob, bobLoanId)).rejects.toThrow(
      ForbiddenError,
    );
    await service.markReturned(alice, bobLoanId);
    expect((await loans.findById(bobLoanId))?.status).toBe("returned");
    expect((await tools.findById(drillId))?.status).toBe("available");
  });

  it("handles decline, missing loan/tool, and approval conflict edge cases", async () => {
    const { service, loans, tools, drillId, alice, bob, carol, admin } =
      await setup();

    await expect(
      service.decideRequest(alice, "missing", "approved"),
    ).rejects.toThrow(NotFoundError);
    await expect(service.markReturned(alice, "missing")).rejects.toThrow(
      NotFoundError,
    );

    const loanId = await service.requestBorrow(bob, {
      toolId: drillId,
      startDate: "2026-12-02",
      endDate: "2026-12-04",
    });

    // Simulate competing approved overlap even if tool status was manually available
    await loans.insert({
      toolId: drillId,
      toolNameSnapshot: "Hammer Drill",
      lenderId: alice.userId,
      borrowerId: carol.userId,
      startDate: "2026-12-03",
      endDate: "2026-12-06",
      status: "approved",
      createdAt: fixedNow,
      updatedAt: fixedNow,
    });
    await expect(
      service.decideRequest(alice, loanId, "approved"),
    ).rejects.toThrow(ConflictError);

    // Decline path
    await service.decideRequest(alice, loanId, "declined");
    expect((await loans.findById(loanId))?.status).toBe("declined");

    // Cannot approve when tool is already borrowed
    const loan2 = await loans.insert({
      toolId: drillId,
      toolNameSnapshot: "Hammer Drill",
      lenderId: alice.userId,
      borrowerId: bob.userId,
      startDate: "2026-12-10",
      endDate: "2026-12-12",
      status: "pending",
      createdAt: fixedNow,
      updatedAt: fixedNow,
    });
    await tools.patch(drillId, { status: "borrowed" });
    await expect(
      service.decideRequest(alice, loan2, "approved"),
    ).rejects.toThrow(ConflictError);

    // Tool deleted before decision or return
    const loanOrphan = await loans.insert({
      toolId: "deleted_tool",
      toolNameSnapshot: "Ghost",
      lenderId: alice.userId,
      borrowerId: bob.userId,
      startDate: "2026-12-10",
      endDate: "2026-12-12",
      status: "pending",
      createdAt: fixedNow,
      updatedAt: fixedNow,
    });
    await expect(
      service.decideRequest(alice, loanOrphan, "approved"),
    ).rejects.toThrow(NotFoundError);

    const approvedOrphan = await loans.insert({
      toolId: "deleted_tool",
      toolNameSnapshot: "Ghost",
      lenderId: alice.userId,
      borrowerId: bob.userId,
      startDate: "2026-12-10",
      endDate: "2026-12-12",
      status: "approved",
      createdAt: fixedNow,
      updatedAt: fixedNow,
    });
    await service.markReturned(admin, approvedOrphan);
    expect((await loans.findById(approvedOrphan))?.status).toBe("returned");
  });

  it("enriches borrower, incoming, and admin loan views and handles idempotent automation write-backs", async () => {
    const { service, loans, tools, users, automation, scheduler, drillId, alice, bob, admin, setClock } =
      await setup();

    const loanId = await service.requestBorrow(bob, {
      toolId: drillId,
      startDate: "2026-12-01",
      endDate: "2026-12-01",
    });
    await service.decideRequest(alice, loanId, "approved");

    // Notification context lookup (present & missing)
    expect(await service.getNotificationContext("missing")).toBeNull();
    const notifCtx = await service.getNotificationContext(loanId);
    expect(notifCtx?.lenderDisplayName).toBe("Alice");
    expect(notifCtx?.borrowerDisplayName).toBe("Bob");

    // Orphan user fallback in notification & enrichment
    const orphanLoanId = await loans.insert({
      toolId: drillId,
      toolNameSnapshot: "Spare",
      lenderId: "missing_u1",
      borrowerId: "missing_u2",
      startDate: "2026-12-01",
      endDate: "2026-12-01",
      status: "approved",
      createdAt: fixedNow,
      updatedAt: fixedNow,
    });
    const orphanCtx = await service.getNotificationContext(orphanLoanId);
    expect(orphanCtx?.lenderDisplayName).toBe("Neighbor");
    expect(orphanCtx?.borrowerDisplayName).toBe("Neighbor");

    // Automation activity write-back & idempotency
    const missingWriteBack = await service.recordAutomationActivity({
      idempotencyKey: "k_missing",
      loanId: "missing",
      eventType: "loan.requested.notified",
      summary: "Notification delivered",
    });
    expect(missingWriteBack).toEqual({
      ok: false,
      deduplicated: false,
      reason: "Loan not found",
    });

    const ack1 = await service.recordAutomationActivity({
      idempotencyKey: "notif_1",
      loanId,
      eventType: "loan.approved.notified",
      summary: "Notification delivered",
    });
    expect(ack1).toEqual({ ok: true, deduplicated: false });

    const ackDup = await service.recordAutomationActivity({
      idempotencyKey: "notif_1",
      loanId,
      eventType: "loan.approved.notified",
      summary: "Notification delivered",
    });
    expect(ackDup).toEqual({ ok: true, deduplicated: true });

    // Advance 2 days -> loans ending 2026-12-01 are overdue on 2026-12-03
    setClock(Date.parse("2026-12-03T09:00:00.000Z"));
    const overdue = await service.getOverdueLoans();
    expect(overdue.todayIso).toBe("2026-12-03");
    expect(overdue.loans.map((l) => l.loanId)).toEqual([loanId, orphanLoanId]);
    expect(overdue.loans[1].borrowerDisplayName).toBe("Neighbor");

    // Record overdue reminder for loanId -> filtered out on subsequent daily checks
    await service.recordAutomationActivity({
      idempotencyKey: overdue.loans[0].idempotencyKey,
      loanId,
      eventType: "overdue.reminder.sent",
      summary: "Reminder sent",
    });
    const overdueAfter = await service.getOverdueLoans("2026-12-03");
    expect(overdueAfter.loans.map((l) => l.loanId)).toEqual([orphanLoanId]);
    expect(automation.events).toHaveLength(2);

    // Verify list queries & admin RBAC
    await expect(service.listAllLoansAdmin(bob)).rejects.toThrow(ForbiddenError);
    const adminList = await service.listAllLoansAdmin(admin);
    expect(adminList).toHaveLength(2);
    expect(adminList[1].lenderDisplayName).toBe("Neighbor");

    const myReqs = await service.listMyRequests(bob);
    expect(myReqs[0].automationEvents[0].summary).toBe("Reminder sent");
    expect(myReqs[0].isLenderTrusted).toBe(true);

    const incoming = await service.listIncomingRequests(alice);
    expect(incoming).toHaveLength(1);

    // Exercise default system clock constructor path
    const defaultClockService = new LoanService(
      loans,
      tools,
      users,
      automation,
      scheduler,
    );
    expect(await defaultClockService.listIncomingRequests(alice)).toHaveLength(1);
    expect((await defaultClockService.getOverdueLoans()).todayIso).toMatch(
      /^\d{4}-\d{2}-\d{2}$/,
    );
  });
});
