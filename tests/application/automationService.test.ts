import { describe, expect, it } from "vitest";
import { AutomationCommandService } from "@convex/application/automationCommandService";
import { AutomationQueryService } from "@convex/application/automationQueryService";
import {
  InMemoryAutomationRepo,
  InMemoryLoanRepo,
  InMemoryUserRepo,
  testId,
} from "../helpers/inMemoryRepos";

describe("AutomationQueryService & AutomationCommandService", () => {
  it("lists overdue reminders idempotently and records write-backs cleanly", async () => {
    const t0 = Date.parse("2026-12-01T10:00:00.000Z");
    const users = new InMemoryUserRepo();
    const loans = new InMemoryLoanRepo();
    const automation = new InMemoryAutomationRepo();

    let clock = t0;
    const query = new AutomationQueryService(loans, users, automation, () => clock);
    const cmd = new AutomationCommandService(loans, automation, () => clock);

    const aliceId = await users.insert({
      clerkId: "c_alice",
      displayName: "Alice",
      role: "user",
      isTrustedLender: true,
      createdAt: t0,
      updatedAt: t0,
    });
    const bobId = await users.insert({
      clerkId: "c_bob",
      displayName: "Bob",
      role: "user",
      isTrustedLender: false,
      createdAt: t0,
      updatedAt: t0,
    });

    const loanId = await loans.insert({
      toolId: testId("tools", "t1"),
      toolNameSnapshot: "Drill",
      lenderId: aliceId,
      borrowerId: bobId,
      startDate: "2026-12-01",
      endDate: "2026-12-01",
      status: "approved",
      createdAt: t0,
      updatedAt: t0,
    });
    const orphanLoanId = await loans.insert({
      toolId: testId("tools", "t2"),
      toolNameSnapshot: "Saw",
      lenderId: aliceId,
      borrowerId: testId("users", "missing"),
      startDate: "2026-12-01",
      endDate: "2026-12-01",
      status: "approved",
      createdAt: t0,
      updatedAt: t0,
    });

    expect(
      await cmd.recordAutomationActivity({
        idempotencyKey: "k_missing",
        loanId: testId("loans", "missing"),
        eventType: "loan.requested.notified",
        summary: "Notification delivered",
      }),
    ).toEqual({ ok: false, deduplicated: false, reason: "Loan not found" });

    const ack1 = await cmd.recordAutomationActivity({
      idempotencyKey: "notif_1",
      loanId,
      eventType: "loan.approved.notified",
      summary: "Notification delivered",
    });
    expect(ack1).toEqual({ ok: true, deduplicated: false });
    expect((await loans.findById(loanId))?.lastNotificationSentAt).toBe(t0);

    const ackDup = await cmd.recordAutomationActivity({
      idempotencyKey: "notif_1",
      loanId,
      eventType: "loan.approved.notified",
      summary: "Notification delivered",
    });
    expect(ackDup).toEqual({ ok: true, deduplicated: true });

    clock = Date.parse("2026-12-03T09:00:00.000Z");
    const overdue = await query.getOverdueLoans();
    expect(overdue.todayIso).toBe("2026-12-03");
    expect(overdue.loans.map((l) => l.loanId)).toEqual([loanId, orphanLoanId]);
    expect(overdue.loans[1].borrowerDisplayName).toBe("Neighbor");

    await cmd.recordAutomationActivity({
      idempotencyKey: overdue.loans[0].idempotencyKey,
      loanId,
      eventType: "overdue.reminder.sent",
      summary: "Reminder sent",
    });
    expect((await loans.findById(loanId))?.lastReminderSentAt).toBe(clock);

    const overdueAfter = await query.getOverdueLoans("2026-12-03");
    expect(overdueAfter.loans.map((l) => l.loanId)).toEqual([orphanLoanId]);

    // Default clock constructor paths
    const defaultQuery = new AutomationQueryService(loans, users, automation);
    const defaultCmd = new AutomationCommandService(loans, automation);
    expect((await defaultQuery.getOverdueLoans()).todayIso).toMatch(
      /^\d{4}-\d{2}-\d{2}$/,
    );
    expect(
      await defaultCmd.recordAutomationActivity({
        idempotencyKey: "notif_default_clock",
        loanId: orphanLoanId,
        eventType: "loan.approved.notified",
        summary: "Delivered",
      }),
    ).toEqual({ ok: true, deduplicated: false });
  });
});
