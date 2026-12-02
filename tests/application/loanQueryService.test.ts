import { describe, expect, it } from "vitest";
import { ForbiddenError } from "@convex/domain/errors";
import { LoanQueryService } from "@convex/application/loanQueryService";
import {
  InMemoryAutomationRepo,
  InMemoryLoanRepo,
  InMemoryUserRepo,
  testId,
} from "../helpers/inMemoryRepos";

describe("LoanQueryService", () => {
  it("enriches borrower, incoming, admin loan views and notification contexts", async () => {
    const fixedNow = Date.parse("2026-12-01T10:00:00.000Z");
    const users = new InMemoryUserRepo();
    const loans = new InMemoryLoanRepo();
    const automation = new InMemoryAutomationRepo();
    const service = new LoanQueryService(loans, users, automation);

    const aliceId = await users.insert({
      clerkId: "c_alice",
      displayName: "Alice",
      role: "user",
      isTrustedLender: true,
      createdAt: fixedNow,
      updatedAt: fixedNow,
    });
    const bobId = await users.insert({
      clerkId: "c_bob",
      displayName: "Bob",
      role: "user",
      isTrustedLender: false,
      createdAt: fixedNow,
      updatedAt: fixedNow,
    });

    const alice = { userId: aliceId, role: "user" as const };
    const bob = { userId: bobId, role: "user" as const };
    const admin = { userId: testId("users", "admin"), role: "admin" as const };

    const loanId = await loans.insert({
      toolId: testId("tools", "1"),
      toolNameSnapshot: "Hammer Drill",
      lenderId: aliceId,
      borrowerId: bobId,
      startDate: "2026-12-01",
      endDate: "2026-12-01",
      status: "approved",
      createdAt: fixedNow,
      updatedAt: fixedNow,
    });
    const orphanLoanId = await loans.insert({
      toolId: testId("tools", "2"),
      toolNameSnapshot: "Spare",
      lenderId: testId("users", "missing1"),
      borrowerId: testId("users", "missing2"),
      startDate: "2026-12-01",
      endDate: "2026-12-01",
      status: "approved",
      createdAt: fixedNow,
      updatedAt: fixedNow,
    });

    await automation.insert({
      idempotencyKey: "overdue-reminder:loan_1:2026-12-03",
      loanId,
      eventType: "overdue.reminder.sent",
      summary: "Reminder sent",
      createdAt: fixedNow + 1000,
    });

    expect(await service.getNotificationContext(testId("loans", "missing"))).toBeNull();
    const notifCtx = await service.getNotificationContext(loanId);
    expect(notifCtx?.lenderDisplayName).toBe("Alice");
    expect(notifCtx?.borrowerDisplayName).toBe("Bob");

    const orphanCtx = await service.getNotificationContext(orphanLoanId);
    expect(orphanCtx?.lenderDisplayName).toBe("Neighbor");
    expect(orphanCtx?.borrowerDisplayName).toBe("Neighbor");

    await expect(service.listAllLoansAdmin(bob)).rejects.toThrow(ForbiddenError);
    const adminList = await service.listAllLoansAdmin(admin);
    expect(adminList).toHaveLength(2);
    expect(adminList[1].lenderDisplayName).toBe("Neighbor");

    const myReqs = await service.listMyRequests(bob);
    expect(myReqs[0].automationEvents[0].summary).toBe("Reminder sent");
    expect(myReqs[0].isLenderTrusted).toBe(true);

    const incoming = await service.listIncomingRequests(alice);
    expect(incoming).toHaveLength(1);
  });
});
