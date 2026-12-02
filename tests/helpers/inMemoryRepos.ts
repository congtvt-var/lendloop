import type { Id, TableNames } from "@convex/_generated/dataModel";
import type { AutomationEventId, LoanId, ToolId, UserId } from "@convex/domain/ids";
import type { LoanEventType, AutomationEventEntity, LoanEntity, LoanStatus, ToolCategory, ToolEntity, UserEntity } from "@convex/domain/types";
import type {
  AutomationEventRepository,
  LoanEventScheduler,
  LoanPatch,
  LoanRepository,
  ToolPatch,
  ToolRepository,
  UserPatch,
  UserRepository,
} from "@convex/application/ports";

/** Test-only: mints a typed id. Production ids always come from Convex. */
export function testId<T extends TableNames>(table: T, key: string): Id<T> {
  return `${table}_${key}` as Id<T>;
}

export class InMemoryUserRepo implements UserRepository {
  private seq = 0;
  readonly store = new Map<string, UserEntity>();

  async findByClerkId(clerkId: string): Promise<UserEntity | null> {
    return Array.from(this.store.values()).find((u) => u.clerkId === clerkId) ?? null;
  }

  async findById(userId: UserId): Promise<UserEntity | null> {
    return this.store.get(userId) ?? null;
  }

  async findByIds(userIds: UserId[]): Promise<UserEntity[]> {
    return userIds
      .map((id) => this.store.get(id))
      .filter((u): u is UserEntity => u !== undefined);
  }

  async findByEmail(email: string): Promise<UserEntity | null> {
    return Array.from(this.store.values()).find((u) => u.email === email) ?? null;
  }

  async listAll(): Promise<UserEntity[]> {
    return Array.from(this.store.values());
  }

  async insert(data: Omit<UserEntity, "_id">): Promise<UserId> {
    this.seq += 1;
    const id = testId("users", String(this.seq));
    this.store.set(id, { _id: id, ...data });
    return id;
  }

  async patch(userId: UserId, patch: UserPatch): Promise<void> {
    const existing = this.store.get(userId);
    if (existing) {
      this.store.set(userId, { ...existing, ...patch });
    }
  }
}

export class InMemoryToolRepo implements ToolRepository {
  private seq = 0;
  readonly store = new Map<string, ToolEntity>();

  async findById(toolId: ToolId): Promise<ToolEntity | null> {
    return this.store.get(toolId) ?? null;
  }

  async listAll(category?: ToolCategory): Promise<ToolEntity[]> {
    const all = Array.from(this.store.values());
    return category ? all.filter((t) => t.category === category) : all;
  }

  async listByOwner(ownerId: UserId): Promise<ToolEntity[]> {
    return Array.from(this.store.values()).filter((t) => t.ownerId === ownerId);
  }

  async insert(data: Omit<ToolEntity, "_id">): Promise<ToolId> {
    this.seq += 1;
    const id = testId("tools", String(this.seq));
    this.store.set(id, { _id: id, ...data });
    return id;
  }

  async patch(toolId: ToolId, patch: ToolPatch): Promise<void> {
    const existing = this.store.get(toolId);
    if (existing) {
      this.store.set(toolId, { ...existing, ...patch });
    }
  }

  async delete(toolId: ToolId): Promise<void> {
    this.store.delete(toolId);
  }
}

export class InMemoryLoanRepo implements LoanRepository {
  private seq = 0;
  readonly store = new Map<string, LoanEntity>();

  private filter(predicate: (loan: LoanEntity) => boolean): LoanEntity[] {
    return Array.from(this.store.values()).filter(predicate);
  }

  async findById(loanId: LoanId): Promise<LoanEntity | null> {
    return this.store.get(loanId) ?? null;
  }

  async listByToolAndStatus(toolId: ToolId, status: LoanStatus): Promise<LoanEntity[]> {
    return this.filter((l) => l.toolId === toolId && l.status === status);
  }

  async listByStatusStartedBy(status: LoanStatus, todayIso: string): Promise<LoanEntity[]> {
    return this.filter((l) => l.status === status && l.startDate <= todayIso);
  }

  async listByStatus(status: LoanStatus): Promise<LoanEntity[]> {
    return this.filter((l) => l.status === status);
  }

  async listByBorrower(borrowerId: UserId): Promise<LoanEntity[]> {
    return this.filter((l) => l.borrowerId === borrowerId);
  }

  async listByLender(lenderId: UserId): Promise<LoanEntity[]> {
    return this.filter((l) => l.lenderId === lenderId);
  }

  async listAll(): Promise<LoanEntity[]> {
    return Array.from(this.store.values());
  }

  async insert(data: Omit<LoanEntity, "_id">): Promise<LoanId> {
    this.seq += 1;
    const id = testId("loans", String(this.seq));
    this.store.set(id, { _id: id, ...data });
    return id;
  }

  async patch(loanId: LoanId, patch: LoanPatch): Promise<void> {
    const existing = this.store.get(loanId);
    if (existing) {
      this.store.set(loanId, { ...existing, ...patch });
    }
  }
}

export class InMemoryAutomationRepo implements AutomationEventRepository {
  private seq = 0;
  readonly events: AutomationEventEntity[] = [];

  async findByIdempotencyKey(key: string): Promise<AutomationEventEntity | null> {
    return this.events.find((e) => e.idempotencyKey === key) ?? null;
  }

  async listRecentByLoan(loanId: LoanId, limit: number): Promise<AutomationEventEntity[]> {
    return this.events
      .filter((e) => e.loanId === loanId)
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, limit);
  }

  async insert(data: Omit<AutomationEventEntity, "_id">): Promise<AutomationEventId> {
    this.seq += 1;
    const id = testId("automationEvents", String(this.seq));
    this.events.push({ _id: id, ...data });
    return id;
  }
}

export class RecordingScheduler implements LoanEventScheduler {
  readonly dispatched: Array<{ loanId: LoanId; eventType: LoanEventType }> = [];

  async scheduleLoanEvent(loanId: LoanId, eventType: LoanEventType): Promise<void> {
    this.dispatched.push({ loanId, eventType });
  }
}
