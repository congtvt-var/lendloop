import { describe, expect, it, vi } from "vitest";
import type { GenericDatabaseWriter, Scheduler } from "convex/server";
import type { DataModel } from "@convex/_generated/dataModel";
import {
  ConvexAutomationEventReader,
  ConvexAutomationEventRepository,
} from "@convex/adapters/convex/automation";
import { ConvexLoanEventScheduler } from "@convex/adapters/convex/scheduler";
import { ConvexLoanReader, ConvexLoanRepository } from "@convex/adapters/convex/loans";
import { ConvexToolReader, ConvexToolRepository } from "@convex/adapters/convex/tools";
import { ConvexUserReader, ConvexUserRepository } from "@convex/adapters/convex/users";
import {
  createAutomationCommandService,
  createAutomationQueryService,
  createLoanCommandService,
  createLoanQueryService,
  createToolCommandService,
  createToolQueryService,
  createUserCommandService,
  createUserQueryService,
} from "@convex/adapters/convex/composition";
import { testId } from "../helpers/inMemoryRepos";

type Row = { _id: string; [field: string]: unknown };

/**
 * Minimal in-memory stand-in for Convex's database. It supports exactly the
 * query shapes the adapters use, and it applies index predicates the same way
 * Convex does: `eq` for equality and `lte` for range.
 */
function createFakeDb() {
  const tables = new Map<string, Map<string, Row>>();
  let seq = 0;
  const table = (name: string) => {
    if (!tables.has(name)) tables.set(name, new Map());
    return tables.get(name)!;
  };
  const tableOf = (id: string) => id.split("_")[0];

  function queryFor(name: string) {
    const all = () => Array.from(table(name).values());
    const chain = (rows: Row[]) => ({
      unique: async () => rows[0] ?? null,
      first: async () => rows[0] ?? null,
      order: (_direction: "asc" | "desc") => chain([...rows].reverse()),
      take: async (n: number) => rows.slice(0, n),
      collect: async () => rows,
    });
    return {
      withIndex: (_name: string, build: (q: unknown) => unknown) => {
        const clauses: Array<{ field: string; op: "eq" | "lte"; value: unknown }> = [];
        const q = {
          eq(field: string, value: unknown) {
            clauses.push({ field, op: "eq", value });
            return q;
          },
          lte(field: string, value: unknown) {
            clauses.push({ field, op: "lte", value });
            return q;
          },
        };
        build(q);
        const matches = all().filter((row) =>
          clauses.every(({ field, op, value }) =>
            op === "eq"
              ? row[field] === value
              : (row[field] as string) <= (value as string),
          ),
        );
        return chain(matches);
      },
      order: (direction: "asc" | "desc") => chain(direction === "desc" ? all().reverse() : all()),
      collect: async () => all(),
    };
  }

  const db = {
    query: (name: string) => queryFor(name),
    get: async (id: string) => table(tableOf(id)).get(id) ?? null,
    insert: vi.fn(async (name: string, data: Record<string, unknown>) => {
      seq += 1;
      const id = `${name}_${seq}`;
      table(name).set(id, { _id: id, ...data });
      return id;
    }),
    patch: vi.fn(async (id: string, patch: Record<string, unknown>) => {
      const existing = table(tableOf(id)).get(id);
      if (existing) table(tableOf(id)).set(id, { ...existing, ...patch });
    }),
    delete: vi.fn(async (id: string) => {
      table(tableOf(id)).delete(id);
    }),
    normalizeId: (name: string, id: string) => (id.startsWith(`${name}_`) ? id : null),
  };

  const scheduler = { runAfter: vi.fn(async () => {}) };
  return {
    /** Typed view for the adapters, which expect Convex's own database interfaces. */
    db: db as unknown as GenericDatabaseWriter<DataModel>,
    scheduler: scheduler as unknown as Scheduler,
    rawScheduler: scheduler,
  };
}

describe("Convex user adapters", () => {
  it("reads users by clerk id, email, and id, skipping missing documents", async () => {
    const fake = createFakeDb();
    const reader = new ConvexUserReader(fake.db);
    const repo = new ConvexUserRepository(fake.db);

    const id = await repo.insert({
      clerkId: "c1",
      displayName: "Alice",
      email: "a@example.com",
      role: "user",
      isTrustedLender: false,
      createdAt: 1,
      updatedAt: 1,
    });
    const bob = await repo.insert({
      clerkId: "c2",
      displayName: "Bob",
      role: "user",
      isTrustedLender: false,
      createdAt: 2,
      updatedAt: 2,
    });

    expect((await reader.findByClerkId("c1"))?._id).toBe(id);
    expect((await reader.findById(id))?.displayName).toBe("Alice");
    expect(await reader.findById(testId("users", "absent"))).toBeNull();
    expect(await reader.findByIds([id, testId("users", "absent"), bob])).toHaveLength(2);
    expect((await reader.findByEmail("a@example.com"))?._id).toBe(id);
    expect(await reader.listAll()).toHaveLength(2);

    await repo.patch(id, { role: "admin", updatedAt: 9 });
    expect((await reader.findById(id))?.role).toBe("admin");
  });
});

describe("Convex tool adapters", () => {
  it("filters by owner and category, and writes through insert, patch, and delete", async () => {
    const fake = createFakeDb();
    const reader = new ConvexToolReader(fake.db);
    const repo = new ConvexToolRepository(fake.db);
    const owner = testId("users", "owner");

    const toolId = await repo.insert({
      name: "Drill",
      category: "power_tools",
      condition: "good",
      description: "Cordless hammer drill",
      ownerId: owner,
      createdAt: 1,
      updatedAt: 1,
    });
    await repo.insert({
      name: "Tent",
      category: "camping",
      condition: "fair",
      description: "Two-person tent",
      ownerId: testId("users", "other"),
      createdAt: 2,
      updatedAt: 2,
    });

    expect((await reader.findById(toolId))?.name).toBe("Drill");
    expect(await reader.listAll()).toHaveLength(2);
    expect(await reader.listAll("camping")).toHaveLength(1);
    expect(await reader.listByOwner(owner)).toHaveLength(1);

    await repo.patch(toolId, { name: "Hammer Drill", updatedAt: 3 });
    expect((await reader.findById(toolId))?.name).toBe("Hammer Drill");

    await repo.delete(toolId);
    expect(await reader.findById(toolId)).toBeNull();
  });
});

describe("Convex loan adapters", () => {
  it("queries loans by tool and status, by start date, by party, and in full", async () => {
    const fake = createFakeDb();
    const reader = new ConvexLoanReader(fake.db);
    const repo = new ConvexLoanRepository(fake.db);
    const tool = testId("tools", "t1");
    const lender = testId("users", "lender");
    const borrower = testId("users", "borrower");
    const base = { toolId: tool, toolNameSnapshot: "Drill", lenderId: lender, borrowerId: borrower, createdAt: 1, updatedAt: 1 };

    const started = await repo.insert({ ...base, startDate: "2026-12-01", endDate: "2026-12-03", status: "approved" });
    const future = await repo.insert({ ...base, startDate: "2026-12-20", endDate: "2026-12-22", status: "approved" });
    const pending = await repo.insert({ ...base, startDate: "2026-12-05", endDate: "2026-12-06", status: "pending" });

    expect(await reader.listByToolAndStatus(tool, "approved")).toHaveLength(2);
    // Only approved loans that have already started count as "with a borrower today".
    const withBorrower = await reader.listByStatusStartedBy("approved", "2026-12-02");
    expect(withBorrower.map((l) => l._id)).toEqual([started]);
    expect(withBorrower.map((l) => l._id)).not.toContain(future);
    expect(await reader.listByStatus("approved")).toHaveLength(2);
    expect(await reader.listByBorrower(borrower)).toHaveLength(3);
    expect(await reader.listByLender(lender)).toHaveLength(3);
    expect(await reader.listAll()).toHaveLength(3);
    expect((await reader.findById(pending))?.status).toBe("pending");
    expect(await reader.findById(testId("loans", "absent"))).toBeNull();

    await repo.patch(pending, { status: "cancelled", updatedAt: 9 });
    expect((await reader.findById(pending))?.status).toBe("cancelled");
  });
});

describe("Convex automation adapters", () => {
  it("looks up events by idempotency key and returns the most recent per loan", async () => {
    const fake = createFakeDb();
    const reader = new ConvexAutomationEventReader(fake.db);
    const repo = new ConvexAutomationEventRepository(fake.db);
    const loanId = testId("loans", "1");

    const first = await repo.insert({
      idempotencyKey: "k1",
      loanId,
      eventType: "loan.approved.notified",
      summary: "Delivered",
      createdAt: 10,
    });
    await repo.insert({
      idempotencyKey: "k2",
      loanId,
      eventType: "overdue.reminder.sent",
      summary: "Reminder",
      createdAt: 20,
    });

    expect((await reader.findByIdempotencyKey("k1"))?._id).toBe(first);
    expect(await reader.findByIdempotencyKey("missing")).toBeNull();
    const recent = await reader.listRecentByLoan(loanId, 1);
    expect(recent).toHaveLength(1);
    expect(recent[0].idempotencyKey).toBe("k2");
  });
});

describe("ConvexLoanEventScheduler", () => {
  it("enqueues the delivery action with the loan id and event type", async () => {
    const fake = createFakeDb();
    const scheduler = new ConvexLoanEventScheduler(fake.scheduler);
    const loanId = testId("loans", "9");

    await scheduler.scheduleLoanEvent(loanId, "loan.cancelled");

    expect(fake.rawScheduler.runAfter).toHaveBeenCalledTimes(1);
    const [delay, , args] = fake.rawScheduler.runAfter.mock.calls[0] as unknown as [
      number,
      unknown,
      { loanId: string; eventType: string },
    ];
    expect(delay).toBe(0);
    expect(args).toEqual({ loanId, eventType: "loan.cancelled" });
  });
});

describe("composition root", () => {
  it("wires every query and command service against the right context", async () => {
    const fake = createFakeDb();
    const readCtx = { db: fake.db };
    const writeCtx = { db: fake.db, scheduler: fake.scheduler };

    expect(createUserQueryService(readCtx).getCurrentProfile).toBeTypeOf("function");
    expect(createUserCommandService(writeCtx).syncCurrentUser).toBeTypeOf("function");
    expect(createToolQueryService(readCtx).listPublicAvailable).toBeTypeOf("function");
    expect(createToolCommandService(writeCtx).remove).toBeTypeOf("function");
    expect(createLoanQueryService(readCtx).listMyRequests).toBeTypeOf("function");
    expect(createLoanCommandService(writeCtx).markReturned).toBeTypeOf("function");
    expect(createAutomationQueryService(readCtx).getOverdueLoans).toBeTypeOf("function");
    expect(createAutomationCommandService(writeCtx).recordAutomationActivity).toBeTypeOf("function");
  });
});
