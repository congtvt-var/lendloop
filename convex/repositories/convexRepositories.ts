import type { GenericMutationCtx, GenericQueryCtx } from "convex/server";
import { internal } from "../_generated/api";
import type { DataModel, Id } from "../_generated/dataModel";
import type { LoanEventType } from "../domain/notificationFactory";
import type {
  AutomationEventEntity,
  LoanEntity,
  LoanStatus,
  ToolCategory,
  ToolEntity,
  UserEntity,
} from "../domain/types";
import type {
  AutomationEventRepository,
  LoanEventScheduler,
  LoanRepository,
  ToolRepository,
  UserRepository,
} from "../services/repositories";
import { LoanService } from "../services/loanService";
import { ToolService } from "../services/toolService";
import { UserService } from "../services/userService";

type AnyDbCtx = GenericQueryCtx<DataModel> | GenericMutationCtx<DataModel>;

export class ConvexUserRepository implements UserRepository {
  constructor(private readonly ctx: AnyDbCtx) {}

  async findByClerkId(clerkId: string): Promise<UserEntity | null> {
    return await this.ctx.db
      .query("users")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", clerkId))
      .unique();
  }

  async findById(userId: string): Promise<UserEntity | null> {
    const normalizedId = this.ctx.db.normalizeId("users", userId);
    if (!normalizedId) {
      return null;
    }
    return await this.ctx.db.get(normalizedId);
  }

  async findByIds(userIds: string[]): Promise<UserEntity[]> {
    const docs = await Promise.all(
      userIds.map((id) => this.ctx.db.get(id as Id<"users">)),
    );
    return docs.filter((d): d is NonNullable<typeof d> => d !== null);
  }

  async findByEmail(email: string): Promise<UserEntity | null> {
    return await this.ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", email))
      .first();
  }

  async listAll(): Promise<UserEntity[]> {
    return await this.ctx.db.query("users").collect();
  }

  async insert(data: Omit<UserEntity, "_id">): Promise<string> {
    const writableCtx = this.ctx as GenericMutationCtx<DataModel>;
    return await writableCtx.db.insert("users", data);
  }

  async patch(userId: string, patch: Partial<UserEntity>): Promise<void> {
    const writableCtx = this.ctx as GenericMutationCtx<DataModel>;
    const { _id: _, ...rest } = patch;
    await writableCtx.db.patch(userId as Id<"users">, rest);
  }
}

export class ConvexToolRepository implements ToolRepository {
  constructor(private readonly ctx: AnyDbCtx) {}

  async findById(toolId: string): Promise<ToolEntity | null> {
    const normalizedId = this.ctx.db.normalizeId("tools", toolId);
    if (!normalizedId) {
      return null;
    }
    return await this.ctx.db.get(normalizedId);
  }

  async listAvailable(): Promise<ToolEntity[]> {
    return await this.ctx.db
      .query("tools")
      .withIndex("by_status", (q) => q.eq("status", "available"))
      .order("desc")
      .collect();
  }

  async listAll(category?: ToolCategory): Promise<ToolEntity[]> {
    if (category) {
      return await this.ctx.db
        .query("tools")
        .withIndex("by_category", (q) => q.eq("category", category))
        .order("desc")
        .collect();
    }
    return await this.ctx.db.query("tools").order("desc").collect();
  }

  async listByOwner(ownerId: string): Promise<ToolEntity[]> {
    return await this.ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", ownerId as Id<"users">))
      .order("desc")
      .collect();
  }

  async insert(data: Omit<ToolEntity, "_id">): Promise<string> {
    const writableCtx = this.ctx as GenericMutationCtx<DataModel>;
    return await writableCtx.db.insert("tools", {
      ...data,
      ownerId: data.ownerId as Id<"users">,
    });
  }

  async patch(
    toolId: string,
    patch: Partial<
      Pick<
        ToolEntity,
        "name" | "category" | "condition" | "description" | "status" | "updatedAt"
      >
    >,
  ): Promise<void> {
    const writableCtx = this.ctx as GenericMutationCtx<DataModel>;
    await writableCtx.db.patch(toolId as Id<"tools">, patch);
  }

  async delete(toolId: string): Promise<void> {
    const writableCtx = this.ctx as GenericMutationCtx<DataModel>;
    await writableCtx.db.delete(toolId as Id<"tools">);
  }
}

export class ConvexLoanRepository implements LoanRepository {
  constructor(private readonly ctx: AnyDbCtx) {}

  async findById(loanId: string): Promise<LoanEntity | null> {
    const normalizedId = this.ctx.db.normalizeId("loans", loanId);
    if (!normalizedId) {
      return null;
    }
    return await this.ctx.db.get(normalizedId);
  }

  async listByToolAndStatus(
    toolId: string,
    status: LoanStatus,
  ): Promise<LoanEntity[]> {
    return await this.ctx.db
      .query("loans")
      .withIndex("by_tool_status", (q) =>
        q.eq("toolId", toolId as Id<"tools">).eq("status", status),
      )
      .collect();
  }

  async listByBorrower(borrowerId: string): Promise<LoanEntity[]> {
    return await this.ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) =>
        q.eq("borrowerId", borrowerId as Id<"users">),
      )
      .order("desc")
      .collect();
  }

  async listByLender(lenderId: string): Promise<LoanEntity[]> {
    return await this.ctx.db
      .query("loans")
      .withIndex("by_lender", (q) => q.eq("lenderId", lenderId as Id<"users">))
      .order("desc")
      .collect();
  }

  async listByStatus(status: LoanStatus): Promise<LoanEntity[]> {
    return await this.ctx.db
      .query("loans")
      .withIndex("by_status", (q) => q.eq("status", status))
      .collect();
  }

  async listAll(): Promise<LoanEntity[]> {
    return await this.ctx.db.query("loans").order("desc").collect();
  }

  async insert(data: Omit<LoanEntity, "_id">): Promise<string> {
    const writableCtx = this.ctx as GenericMutationCtx<DataModel>;
    return await writableCtx.db.insert("loans", {
      ...data,
      toolId: data.toolId as Id<"tools">,
      lenderId: data.lenderId as Id<"users">,
      borrowerId: data.borrowerId as Id<"users">,
    });
  }

  async patch(loanId: string, patch: Partial<LoanEntity>): Promise<void> {
    const writableCtx = this.ctx as GenericMutationCtx<DataModel>;
    const {
      _id: _,
      toolId,
      lenderId,
      borrowerId,
      ...rest
    } = patch;
    await writableCtx.db.patch(loanId as Id<"loans">, {
      ...rest,
      ...(toolId ? { toolId: toolId as Id<"tools"> } : {}),
      ...(lenderId ? { lenderId: lenderId as Id<"users"> } : {}),
      ...(borrowerId ? { borrowerId: borrowerId as Id<"users"> } : {}),
    });
  }
}

export class ConvexAutomationEventRepository
  implements AutomationEventRepository
{
  constructor(private readonly ctx: AnyDbCtx) {}

  async findByIdempotencyKey(
    key: string,
  ): Promise<AutomationEventEntity | null> {
    return await this.ctx.db
      .query("automationEvents")
      .withIndex("by_idempotency_key", (q) => q.eq("idempotencyKey", key))
      .first();
  }

  async listRecentByLoan(
    loanId: string,
    limit: number,
  ): Promise<AutomationEventEntity[]> {
    return await this.ctx.db
      .query("automationEvents")
      .withIndex("by_loan", (q) => q.eq("loanId", loanId as Id<"loans">))
      .order("desc")
      .take(limit);
  }

  async insert(data: Omit<AutomationEventEntity, "_id">): Promise<string> {
    const writableCtx = this.ctx as GenericMutationCtx<DataModel>;
    return await writableCtx.db.insert("automationEvents", {
      ...data,
      loanId: data.loanId as Id<"loans">,
    });
  }
}

export class ConvexLoanEventScheduler implements LoanEventScheduler {
  constructor(private readonly ctx: GenericMutationCtx<DataModel>) {}

  async scheduleLoanEvent(
    loanId: string,
    eventType: LoanEventType,
  ): Promise<void> {
    await this.ctx.scheduler.runAfter(0, internal.webhooks.dispatchLoanEvent, {
      loanId: loanId as Id<"loans">,
      eventType,
    });
  }
}

export function createUserService(ctx: AnyDbCtx): UserService {
  return new UserService(new ConvexUserRepository(ctx));
}

export function createToolService(ctx: AnyDbCtx): ToolService {
  return new ToolService(
    new ConvexToolRepository(ctx),
    new ConvexUserRepository(ctx),
    new ConvexLoanRepository(ctx),
  );
}

export function createLoanService(ctx: AnyDbCtx): LoanService {
  const noopScheduler: LoanEventScheduler = {
    async scheduleLoanEvent() {},
  };
  const scheduler =
    "scheduler" in ctx
      ? new ConvexLoanEventScheduler(ctx)
      : noopScheduler;

  return new LoanService(
    new ConvexLoanRepository(ctx),
    new ConvexToolRepository(ctx),
    new ConvexUserRepository(ctx),
    new ConvexAutomationEventRepository(ctx),
    scheduler,
  );
}
