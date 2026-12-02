import { describe, expect, it, vi } from "vitest";
import type { GenericMutationCtx, GenericQueryCtx } from "convex/server";
import type { DataModel } from "@convex/_generated/dataModel";
import {
  ConvexAutomationEventRepository,
  ConvexLoanEventScheduler,
  ConvexLoanRepository,
  ConvexToolRepository,
  ConvexUserRepository,
  createAutomationCommandService,
  createAutomationQueryService,
  createLoanCommandService,
  createLoanQueryService,
  createToolCommandService,
  createToolQueryService,
  createUserCommandService,
  createUserQueryService,
} from "@convex/repositories/convexRepositories";

function createFakeDbCtx() {
  const tables: Record<string, Map<string, Record<string, unknown>>> = {
    users: new Map(),
    tools: new Map(),
    loans: new Map(),
    automationEvents: new Map(),
  };
  let seq = 0;

  const makeFilter = (table: string) => {
    const docs = () => Array.from(tables[table].values());
    const buildChain = (items: Record<string, unknown>[]) => ({
      unique: async () => items[0] ?? null,
      first: async () => items[0] ?? null,
      order: (_dir: "asc" | "desc") => buildChain([...items].reverse()),
      take: async (limit: number) => items.slice(0, limit),
      collect: async () => items,
    });

    return {
      withIndex: (
        _indexName: string,
        fn: (q: { eq: (field: string, val: unknown) => unknown }) => unknown,
      ) => {
        const predicates: Array<[string, unknown]> = [];
        const builder = {
          eq(field: string, val: unknown) {
            predicates.push([field, val]);
            return builder;
          },
        };
        fn(builder);
        const matched = docs().filter((doc) =>
          predicates.every(([field, val]) => doc[field] === val),
        );
        return buildChain(matched);
      },
      order: (dir: "asc" | "desc") => buildChain(docs()).order(dir),
      collect: async () => docs(),
    };
  };

  const runAfter = vi.fn(async () => {});

  const db = {
    normalizeId: (table: string, id: string) =>
      id.startsWith(`${table}_`) ? id : null,
    get: async (id: string) => {
      const table = id.split("_")[0];
      return tables[table]?.get(id) ?? null;
    },
    query: (table: string) => makeFilter(table),
    insert: async (table: string, data: Record<string, unknown>) => {
      seq += 1;
      const id = `${table}_${seq}`;
      tables[table].set(id, { _id: id, ...data });
      return id;
    },
    patch: async (id: string, patch: Record<string, unknown>) => {
      const table = id.split("_")[0];
      const existing = tables[table].get(id);
      if (existing) {
        tables[table].set(id, { ...existing, ...patch });
      }
    },
    delete: async (id: string) => {
      const table = id.split("_")[0];
      tables[table].delete(id);
    },
  };

  const ctx = {
    db,
    scheduler: { runAfter },
  } as unknown as GenericMutationCtx<DataModel>;

  return { ctx, queryCtx: ctx as unknown as GenericQueryCtx<DataModel>, runAfter };
}

describe("ConvexRepositories adapters & factories", () => {
  it("handles User, Tool, Loan, AutomationEvent adapters, ID normalization, and scheduler", async () => {
    const { ctx, queryCtx, runAfter } = createFakeDbCtx();

    const userRepo = new ConvexUserRepository(ctx);
    const toolRepo = new ConvexToolRepository(ctx);
    const loanRepo = new ConvexLoanRepository(ctx);
    const eventRepo = new ConvexAutomationEventRepository(ctx);
    const scheduler = new ConvexLoanEventScheduler(ctx);

    const u1 = await userRepo.insert({
      clerkId: "c1",
      displayName: "Alice",
      email: "a@example.com",
      role: "user",
      isTrustedLender: false,
      createdAt: 1,
      updatedAt: 1,
    });
    expect((await userRepo.findByClerkId("c1"))?._id).toBe(u1);
    expect((await userRepo.findById(u1))?.displayName).toBe("Alice");
    expect(await userRepo.findById("invalid")).toBeNull();
    expect(await userRepo.findByIds([u1, "invalid", "users_999"])).toHaveLength(1);
    expect((await userRepo.findByEmail("a@example.com"))?._id).toBe(u1);
    expect(await userRepo.listAll()).toHaveLength(1);
    await userRepo.patch(u1, { role: "admin" });
    expect((await userRepo.findById(u1))?.role).toBe("admin");
    await expect(userRepo.patch("bad_id", { role: "user" })).rejects.toThrow();

    const u2 = await userRepo.insert({
      clerkId: "c2",
      displayName: "Bob",
      role: "user",
      isTrustedLender: false,
      createdAt: 2,
      updatedAt: 2,
    });

    const t1 = await toolRepo.insert({
      name: "Drill",
      category: "power_tools",
      condition: "good",
      description: "Cordless hammer drill",
      ownerId: u1,
      createdAt: 1,
      updatedAt: 1,
    });
    expect(await toolRepo.findById("bad")).toBeNull();
    expect((await toolRepo.findById(t1))?.name).toBe("Drill");
    expect(await toolRepo.listAll()).toHaveLength(1);
    expect(await toolRepo.listAll("power_tools")).toHaveLength(1);
    expect(await toolRepo.listByOwner("bad")).toEqual([]);
    expect(await toolRepo.listByOwner(u1)).toHaveLength(1);
    await toolRepo.patch(t1, { name: "Hammer Drill" });
    expect((await toolRepo.findById(t1))?.name).toBe("Hammer Drill");

    const l1 = await loanRepo.insert({
      toolId: t1,
      toolNameSnapshot: "Hammer Drill",
      lenderId: u1,
      borrowerId: u2,
      startDate: "2026-12-01",
      endDate: "2026-12-02",
      status: "pending",
      createdAt: 1,
      updatedAt: 1,
    });
    expect(await loanRepo.findById("bad")).toBeNull();
    expect((await loanRepo.findById(l1))?.status).toBe("pending");
    expect(await loanRepo.listByToolAndStatus("bad", "pending")).toEqual([]);
    expect(await loanRepo.listByToolAndStatus(t1, "pending")).toHaveLength(1);
    expect(await loanRepo.listByBorrower("bad")).toEqual([]);
    expect(await loanRepo.listByBorrower(u2)).toHaveLength(1);
    expect(await loanRepo.listByLender("bad")).toEqual([]);
    expect(await loanRepo.listByLender(u1)).toHaveLength(1);
    expect(await loanRepo.listByStatus("pending")).toHaveLength(1);
    expect(await loanRepo.listAll()).toHaveLength(1);

    await loanRepo.patch(l1, {
      status: "approved",
      toolId: t1,
      lenderId: u1,
      borrowerId: u2,
    });
    expect((await loanRepo.findById(l1))?.status).toBe("approved");
    await loanRepo.patch(l1, { status: "returned" });
    expect((await loanRepo.findById(l1))?.status).toBe("returned");

    const ev1 = await eventRepo.insert({
      idempotencyKey: "k1",
      loanId: l1,
      eventType: "loan.approved.notified",
      summary: "Notification delivered",
      createdAt: 10,
    });
    expect((await eventRepo.findByIdempotencyKey("k1"))?._id).toBe(ev1);
    expect(await eventRepo.listRecentByLoan("bad", 3)).toEqual([]);
    expect(await eventRepo.listRecentByLoan(l1, 3)).toHaveLength(1);

    await scheduler.scheduleLoanEvent(l1, "loan.approved");
    expect(runAfter).toHaveBeenCalledTimes(1);

    await toolRepo.delete(t1);
    expect(await toolRepo.findById(t1)).toBeNull();

    // Service factories wire cleanly without errors
    expect(createUserQueryService(queryCtx)).toBeDefined();
    expect(createUserCommandService(ctx)).toBeDefined();
    expect(createToolQueryService(queryCtx)).toBeDefined();
    expect(createToolCommandService(ctx)).toBeDefined();
    expect(createLoanQueryService(queryCtx)).toBeDefined();
    expect(createLoanCommandService(ctx)).toBeDefined();
    expect(createAutomationQueryService(queryCtx)).toBeDefined();
    expect(createAutomationCommandService(ctx)).toBeDefined();
  });
});
