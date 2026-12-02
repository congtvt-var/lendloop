import { describe, expect, it } from "vitest";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@convex/domain/errors";
import { LoanCommandService } from "@convex/application/loanCommandService";
import {
  InMemoryLoanRepo,
  InMemoryToolRepo,
  InMemoryUserRepo,
  RecordingScheduler,
  testId,
} from "../helpers/inMemoryRepos";

describe("LoanCommandService", () => {
  const fixedNow = Date.parse("2026-12-01T10:00:00.000Z");

  async function setup(nowValue = fixedNow) {
    let clockMs = nowValue;
    const users = new InMemoryUserRepo();
    const tools = new InMemoryToolRepo();
    const loans = new InMemoryLoanRepo();
    const scheduler = new RecordingScheduler();

    const service = new LoanCommandService(
      loans,
      tools,
      scheduler,
      () => clockMs,
    );

    const aliceId = await users.insert({
      clerkId: "c_alice",
      displayName: "Alice",
      role: "user",
      isTrustedLender: true,
      createdAt: clockMs,
      updatedAt: clockMs,
    });
    const bobId = await users.insert({
      clerkId: "c_bob",
      displayName: "Bob",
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
    const danId = await users.insert({
      clerkId: "c_dan",
      displayName: "Dan",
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
      createdAt: clockMs,
      updatedAt: clockMs,
    });

    return {
      tools,
      loans,
      scheduler,
      service,
      drillId,
      setClock: (v: number) => {
        clockMs = v;
      },
      alice: { userId: aliceId, role: "user" as const },
      bob: { userId: bobId, role: "user" as const },
      carol: { userId: carolId, role: "user" as const },
      dan: { userId: danId, role: "user" as const },
      admin: { userId: adminId, role: "admin" as const },
    };
  }

  it("allows non-overlapping reservations even when another future or active loan is approved, while rejecting overlapping dates", async () => {
    const { service, loans, scheduler, drillId, alice, bob, carol, dan, setClock } =
      await setup();

    // Missing tool or self-borrowing rejected
    await expect(
      service.requestBorrow(bob, {
        toolId: testId("tools", "missing"),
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

    // Bob requests 10-12/12; Carol requests 20-22/12; Dan requests overlapping 11-13/12
    const bobLoanId = await service.requestBorrow(bob, {
      toolId: drillId,
      startDate: "2026-12-10",
      endDate: "2026-12-12",
      note: "Installing shelves",
    });

    // Duplicate pending request by same borrower rejected
    await expect(
      service.requestBorrow(bob, {
        toolId: drillId,
        startDate: "2026-12-15",
        endDate: "2026-12-16",
      }),
    ).rejects.toThrow(ConflictError);

    const carolLoanId = await service.requestBorrow(carol, {
      toolId: drillId,
      startDate: "2026-12-20",
      endDate: "2026-12-22",
    });

    const overlappingDanId = await service.requestBorrow(dan, {
      toolId: drillId,
      startDate: "2026-12-11",
      endDate: "2026-12-13",
    });

    // Non-owner cannot approve
    await expect(
      service.decideRequest(bob, bobLoanId, "approved"),
    ).rejects.toThrow(ForbiddenError);

    // Approving Bob auto-declines Dan's overlapping request, but KEEPS Carol's 20-22/12 request pending!
    await service.decideRequest(alice, bobLoanId, "approved");
    expect((await loans.findById(overlappingDanId))?.status).toBe("declined");
    expect((await loans.findById(carolLoanId))?.status).toBe("pending");

    // Owner CAN approve Carol's non-overlapping 20-22/12 request!
    await service.decideRequest(alice, carolLoanId, "approved");
    expect((await loans.findById(carolLoanId))?.status).toBe("approved");

    // New request overlapping Bob's 10-12/12 window IS rejected
    await expect(
      service.requestBorrow(dan, {
        toolId: drillId,
        startDate: "2026-12-12",
        endDate: "2026-12-14",
      }),
    ).rejects.toThrow(ConflictError);

    // New request for non-overlapping window 25-26/12 SUCCEEDS even while tool has approved loans
    const danFutureLoanId = await service.requestBorrow(dan, {
      toolId: drillId,
      startDate: "2026-12-25",
      endDate: "2026-12-26",
    });
    expect((await loans.findById(danFutureLoanId))?.status).toBe("pending");

    expect(scheduler.dispatched.map((e) => e.eventType)).toEqual([
      "loan.requested",
      "loan.requested",
      "loan.requested",
      "loan.declined",
      "loan.approved",
      "loan.approved",
      "loan.requested",
    ]);

    // Non-owner cannot mark returned
    await expect(service.markReturned(bob, bobLoanId)).rejects.toThrow(
      ForbiddenError,
    );
    // Cannot mark an unstarted future reservation returned before its start date
    await expect(service.markReturned(alice, bobLoanId)).rejects.toThrow(
      ConflictError,
    );

    // Advance to loan start date -> owner marks Bob's loan returned, freeing those dates
    setClock(Date.parse("2026-12-10T10:00:00.000Z"));
    await service.markReturned(alice, bobLoanId);
    expect((await loans.findById(bobLoanId))?.status).toBe("returned");

    // Reset clock to Dec 1; overdue loan ending Nov 30 still blocks Dec 1 requests until returned
    setClock(fixedNow);
    const overdueLoanId = await loans.insert({
      toolId: drillId,
      toolNameSnapshot: "Hammer Drill",
      lenderId: alice.userId,
      borrowerId: bob.userId,
      startDate: "2026-11-28",
      endDate: "2026-11-30",
      status: "approved",
      createdAt: fixedNow,
      updatedAt: fixedNow,
    });
    await expect(
      service.requestBorrow(dan, {
        toolId: drillId,
        startDate: "2026-12-01",
        endDate: "2026-12-02",
      }),
    ).rejects.toThrow(ConflictError);
    await service.markReturned(alice, overdueLoanId);
  });

  it("supports cancelling pending and unstarted approved loans while blocking active in-hand cancellations", async () => {
    const { service, loans, scheduler, drillId, alice, bob, carol, dan, setClock } =
      await setup();

    await expect(
      service.cancelLoan(bob, testId("loans", "missing")),
    ).rejects.toThrow(NotFoundError);

    const pendingId = await service.requestBorrow(bob, {
      toolId: drillId,
      startDate: "2026-12-15",
      endDate: "2026-12-16",
    });
    // Stranger cannot cancel someone else's loan
    await expect(service.cancelLoan(carol, pendingId)).rejects.toThrow(ForbiddenError);

    // Borrower withdraws pending request -> loan.withdrawn sent to lender
    await service.cancelLoan(bob, pendingId);
    expect((await loans.findById(pendingId))?.status).toBe("cancelled");

    // Lender cancels an unstarted future approved booking even when UTC has rolled into startDate
    // (e.g. Dec 1 20:00 in UTC-8 = Dec 2 04:00 UTC) so western-timezone UI never deadlocks
    const futureApprovedId = await service.requestBorrow(dan, {
      toolId: drillId,
      startDate: "2026-12-02",
      endDate: "2026-12-04",
    });
    await service.decideRequest(alice, futureApprovedId, "approved");
    setClock(Date.parse("2026-12-02T04:00:00.000Z"));
    await service.cancelLoan(alice, futureApprovedId);
    expect((await loans.findById(futureApprovedId))?.status).toBe("cancelled");

    // Once a loan has started across all timezones, it cannot be cancelled — must mark returned
    setClock(fixedNow);
    const activeLoanId = await service.requestBorrow(carol, {
      toolId: drillId,
      startDate: "2026-12-01",
      endDate: "2026-12-03",
    });
    await service.decideRequest(alice, activeLoanId, "approved");
    setClock(Date.parse("2026-12-01T14:00:00.000Z")); // minLocalToday = 2026-12-01
    await expect(service.cancelLoan(carol, activeLoanId)).rejects.toThrow(
      ConflictError,
    );

    expect(scheduler.dispatched.map((e) => e.eventType)).toContain("loan.withdrawn");
    expect(scheduler.dispatched.map((e) => e.eventType)).toContain("loan.cancelled");
  });

  it("handles decline, missing entities, and overlapping approval guards", async () => {
    const { service, loans, tools, scheduler, drillId, alice, bob, carol, admin, setClock } =
      await setup();

    await expect(
      service.decideRequest(alice, testId("loans", "missing"), "approved"),
    ).rejects.toThrow(NotFoundError);
    await expect(service.markReturned(alice, testId("loans", "missing"))).rejects.toThrow(
      NotFoundError,
    );

    const loanId = await service.requestBorrow(bob, {
      toolId: drillId,
      startDate: "2026-12-02",
      endDate: "2026-12-04",
    });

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

    await service.decideRequest(alice, loanId, "declined");
    expect((await loans.findById(loanId))?.status).toBe("declined");

    const loanOrphan = await loans.insert({
      toolId: testId("tools", "deleted"),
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

    // Default clock path (use yesterday-to-tomorrow relative to clock so loan is active)
    const todayIso = new Date().toISOString().slice(0, 10);
    const defaultService = new LoanCommandService(loans, tools, scheduler);
    const approvedOrphan = await loans.insert({
      toolId: testId("tools", "deleted"),
      toolNameSnapshot: "Ghost",
      lenderId: alice.userId,
      borrowerId: bob.userId,
      startDate: todayIso,
      endDate: "2099-12-12",
      status: "approved",
      createdAt: fixedNow,
      updatedAt: fixedNow,
    });
    setClock(Date.now());
    await defaultService.markReturned(admin, approvedOrphan);
    expect((await loans.findById(approvedOrphan))?.status).toBe("returned");
  });
});
