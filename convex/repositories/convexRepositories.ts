import type { GenericMutationCtx, GenericQueryCtx } from "convex/server";
import { internal } from "../_generated/api";
import type { DataModel, Id, TableNames } from "../_generated/dataModel";
import type { LoanEventType } from "../domain/notificationFactory";
import type {
  AutomationEventEntity,
  LoanEntity,
  LoanStatus,
  ToolCategory,
  ToolEntity,
  UserEntity,
} from "../domain/types";
import {
  AutomationCommandService,
  AutomationQueryService,
} from "../services/automationService";
import { LoanCommandService } from "../services/loanCommandService";
import { LoanQueryService } from "../services/loanQueryService";
import type {
  AutomationEventReader,
  AutomationEventRepository,
  LoanEventScheduler,
  LoanReader,
  LoanRepository,
  ToolReader,
  ToolRepository,
  UserReader,
  UserRepository,
} from "../services/repositories";
import { ToolCommandService, ToolQueryService } from "../services/toolService";
import { UserCommandService, UserQueryService } from "../services/userService";

type ReadCtx = GenericQueryCtx<DataModel>;
type WriteCtx = GenericMutationCtx<DataModel>;

function normalizeTableId<T extends TableNames>(
  ctx: ReadCtx,
  table: T,
  rawId: string,
): Id<T> | null {
  return ctx.db.normalizeId(table, rawId);
}

function requireNormalizedId<T extends TableNames>(
  ctx: ReadCtx,
  table: T,
  rawId: string,
): Id<T> {
  const normalized = ctx.db.normalizeId(table, rawId);
  if (!normalized) {
    throw new Error(`Invalid ${table} identifier: ${rawId}`);
  }
  return normalized;
}

export class ConvexUserReader implements UserReader {
  constructor(protected readonly ctx: ReadCtx) {}

  async findByClerkId(clerkId: string): Promise<UserEntity | null> {
    return await this.ctx.db
      .query("users")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", clerkId))
      .unique();
  }

  async findById(userId: string): Promise<UserEntity | null> {
    const normalizedId = normalizeTableId(this.ctx, "users", userId);
    if (!normalizedId) {
      return null;
    }
    return await this.ctx.db.get(normalizedId);
  }

  async findByIds(userIds: string[]): Promise<UserEntity[]> {
    const normalized = userIds
      .map((id) => normalizeTableId(this.ctx, "users", id))
      .filter((id): id is Id<"users"> => id !== null);
    const docs = await Promise.all(normalized.map((id) => this.ctx.db.get(id)));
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
}

export class ConvexUserRepository
  extends ConvexUserReader
  implements UserRepository
{
  constructor(private readonly writeCtx: WriteCtx) {
    super(writeCtx);
  }

  async insert(data: Omit<UserEntity, "_id">): Promise<string> {
    return await this.writeCtx.db.insert("users", data);
  }

  async patch(userId: string, patch: Partial<UserEntity>): Promise<void> {
    const id = requireNormalizedId(this.writeCtx, "users", userId);
    const { _id: _, ...rest } = patch;
    await this.writeCtx.db.patch(id, rest);
  }
}

export class ConvexToolReader implements ToolReader {
  constructor(protected readonly ctx: ReadCtx) {}

  async findById(toolId: string): Promise<ToolEntity | null> {
    const normalizedId = normalizeTableId(this.ctx, "tools", toolId);
    if (!normalizedId) {
      return null;
    }
    return await this.ctx.db.get(normalizedId);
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
    const normalizedOwner = normalizeTableId(this.ctx, "users", ownerId);
    if (!normalizedOwner) {
      return [];
    }
    return await this.ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", normalizedOwner))
      .order("desc")
      .collect();
  }
}

export class ConvexToolRepository
  extends ConvexToolReader
  implements ToolRepository
{
  constructor(private readonly writeCtx: WriteCtx) {
    super(writeCtx);
  }

  async insert(data: Omit<ToolEntity, "_id">): Promise<string> {
    const ownerId = requireNormalizedId(this.writeCtx, "users", data.ownerId);
    return await this.writeCtx.db.insert("tools", {
      ...data,
      ownerId,
    });
  }

  async patch(
    toolId: string,
    patch: Partial<
      Pick<
        ToolEntity,
        "name" | "category" | "condition" | "description" | "updatedAt"
      >
    >,
  ): Promise<void> {
    const id = requireNormalizedId(this.writeCtx, "tools", toolId);
    await this.writeCtx.db.patch(id, patch);
  }

  async delete(toolId: string): Promise<void> {
    const id = requireNormalizedId(this.writeCtx, "tools", toolId);
    await this.writeCtx.db.delete(id);
  }
}

export class ConvexLoanReader implements LoanReader {
  constructor(protected readonly ctx: ReadCtx) {}

  async findById(loanId: string): Promise<LoanEntity | null> {
    const normalizedId = normalizeTableId(this.ctx, "loans", loanId);
    if (!normalizedId) {
      return null;
    }
    return await this.ctx.db.get(normalizedId);
  }

  async listByToolAndStatus(
    toolId: string,
    status: LoanStatus,
  ): Promise<LoanEntity[]> {
    const normalizedTool = normalizeTableId(this.ctx, "tools", toolId);
    if (!normalizedTool) {
      return [];
    }
    return await this.ctx.db
      .query("loans")
      .withIndex("by_tool_status", (q) =>
        q.eq("toolId", normalizedTool).eq("status", status),
      )
      .collect();
  }

  async listByBorrower(borrowerId: string): Promise<LoanEntity[]> {
    const normalizedBorrower = normalizeTableId(this.ctx, "users", borrowerId);
    if (!normalizedBorrower) {
      return [];
    }
    return await this.ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", normalizedBorrower))
      .order("desc")
      .collect();
  }

  async listByLender(lenderId: string): Promise<LoanEntity[]> {
    const normalizedLender = normalizeTableId(this.ctx, "users", lenderId);
    if (!normalizedLender) {
      return [];
    }
    return await this.ctx.db
      .query("loans")
      .withIndex("by_lender", (q) => q.eq("lenderId", normalizedLender))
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
}

export class ConvexLoanRepository
  extends ConvexLoanReader
  implements LoanRepository
{
  constructor(private readonly writeCtx: WriteCtx) {
    super(writeCtx);
  }

  async insert(data: Omit<LoanEntity, "_id">): Promise<string> {
    const toolId = requireNormalizedId(this.writeCtx, "tools", data.toolId);
    const lenderId = requireNormalizedId(this.writeCtx, "users", data.lenderId);
    const borrowerId = requireNormalizedId(
      this.writeCtx,
      "users",
      data.borrowerId,
    );
    return await this.writeCtx.db.insert("loans", {
      ...data,
      toolId,
      lenderId,
      borrowerId,
    });
  }

  async patch(loanId: string, patch: Partial<LoanEntity>): Promise<void> {
    const id = requireNormalizedId(this.writeCtx, "loans", loanId);
    const {
      _id: _,
      toolId,
      lenderId,
      borrowerId,
      ...rest
    } = patch;
    await this.writeCtx.db.patch(id, {
      ...rest,
      ...(toolId
        ? { toolId: requireNormalizedId(this.writeCtx, "tools", toolId) }
        : {}),
      ...(lenderId
        ? { lenderId: requireNormalizedId(this.writeCtx, "users", lenderId) }
        : {}),
      ...(borrowerId
        ? {
            borrowerId: requireNormalizedId(
              this.writeCtx,
              "users",
              borrowerId,
            ),
          }
        : {}),
    });
  }
}

export class ConvexAutomationEventReader implements AutomationEventReader {
  constructor(protected readonly ctx: ReadCtx) {}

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
    const normalizedLoan = normalizeTableId(this.ctx, "loans", loanId);
    if (!normalizedLoan) {
      return [];
    }
    return await this.ctx.db
      .query("automationEvents")
      .withIndex("by_loan", (q) => q.eq("loanId", normalizedLoan))
      .order("desc")
      .take(limit);
  }
}

export class ConvexAutomationEventRepository
  extends ConvexAutomationEventReader
  implements AutomationEventRepository
{
  constructor(private readonly writeCtx: WriteCtx) {
    super(writeCtx);
  }

  async insert(data: Omit<AutomationEventEntity, "_id">): Promise<string> {
    const loanId = requireNormalizedId(this.writeCtx, "loans", data.loanId);
    return await this.writeCtx.db.insert("automationEvents", {
      ...data,
      loanId,
    });
  }
}

export class ConvexLoanEventScheduler implements LoanEventScheduler {
  constructor(private readonly ctx: WriteCtx) {}

  async scheduleLoanEvent(
    loanId: string,
    eventType: LoanEventType,
  ): Promise<void> {
    const id = requireNormalizedId(this.ctx, "loans", loanId);
    await this.ctx.scheduler.runAfter(0, internal.webhooks.dispatchLoanEvent, {
      loanId: id,
      eventType,
    });
  }
}

export function createUserQueryService(ctx: ReadCtx): UserQueryService {
  return new UserQueryService(new ConvexUserReader(ctx));
}

export function createUserCommandService(ctx: WriteCtx): UserCommandService {
  return new UserCommandService(new ConvexUserRepository(ctx));
}

export function createToolQueryService(ctx: ReadCtx): ToolQueryService {
  return new ToolQueryService(
    new ConvexToolReader(ctx),
    new ConvexUserReader(ctx),
    new ConvexLoanReader(ctx),
  );
}

export function createToolCommandService(ctx: WriteCtx): ToolCommandService {
  return new ToolCommandService(
    new ConvexToolRepository(ctx),
    new ConvexLoanRepository(ctx),
  );
}

export function createLoanQueryService(ctx: ReadCtx): LoanQueryService {
  return new LoanQueryService(
    new ConvexLoanReader(ctx),
    new ConvexUserReader(ctx),
    new ConvexAutomationEventReader(ctx),
  );
}

export function createLoanCommandService(ctx: WriteCtx): LoanCommandService {
  return new LoanCommandService(
    new ConvexLoanRepository(ctx),
    new ConvexToolReader(ctx),
    new ConvexLoanEventScheduler(ctx),
  );
}

export function createAutomationQueryService(
  ctx: ReadCtx,
): AutomationQueryService {
  return new AutomationQueryService(
    new ConvexLoanReader(ctx),
    new ConvexUserReader(ctx),
    new ConvexAutomationEventReader(ctx),
  );
}

export function createAutomationCommandService(
  ctx: WriteCtx,
): AutomationCommandService {
  return new AutomationCommandService(
    new ConvexLoanRepository(ctx),
    new ConvexAutomationEventRepository(ctx),
  );
}
