import type { LoanEventType } from "@convex/domain/notificationFactory";
import type {
  AutomationEventEntity,
  LoanEntity,
  LoanStatus,
  ToolCategory,
  ToolEntity,
  UserEntity,
} from "@convex/domain/types";
import type {
  AutomationEventRepository,
  LoanEventScheduler,
  LoanRepository,
  ToolRepository,
  UserRepository,
} from "@convex/services/repositories";

export class InMemoryUserRepo implements UserRepository {
  private seq = 0;
  readonly store = new Map<string, UserEntity>();

  async findByClerkId(clerkId: string): Promise<UserEntity | null> {
    for (const user of this.store.values()) {
      if (user.clerkId === clerkId) return user;
    }
    return null;
  }

  async findById(userId: string): Promise<UserEntity | null> {
    return this.store.get(userId) ?? null;
  }

  async findByIds(userIds: string[]): Promise<UserEntity[]> {
    return userIds
      .map((id) => this.store.get(id))
      .filter((u): u is UserEntity => Boolean(u));
  }

  async findByEmail(email: string): Promise<UserEntity | null> {
    for (const user of this.store.values()) {
      if (user.email === email) return user;
    }
    return null;
  }

  async listAll(): Promise<UserEntity[]> {
    return Array.from(this.store.values());
  }

  async insert(data: Omit<UserEntity, "_id">): Promise<string> {
    this.seq += 1;
    const id = `user_${this.seq}`;
    this.store.set(id, { _id: id, ...data });
    return id;
  }

  async patch(userId: string, patch: Partial<UserEntity>): Promise<void> {
    const existing = this.store.get(userId);
    if (existing) {
      this.store.set(userId, { ...existing, ...patch });
    }
  }
}

export class InMemoryToolRepo implements ToolRepository {
  private seq = 0;
  readonly store = new Map<string, ToolEntity>();

  async findById(toolId: string): Promise<ToolEntity | null> {
    return this.store.get(toolId) ?? null;
  }

  async listAvailable(): Promise<ToolEntity[]> {
    return Array.from(this.store.values()).filter((t) => t.status === "available");
  }

  async listAll(category?: ToolCategory): Promise<ToolEntity[]> {
    const all = Array.from(this.store.values());
    return category ? all.filter((t) => t.category === category) : all;
  }

  async listByOwner(ownerId: string): Promise<ToolEntity[]> {
    return Array.from(this.store.values()).filter((t) => t.ownerId === ownerId);
  }

  async insert(data: Omit<ToolEntity, "_id">): Promise<string> {
    this.seq += 1;
    const id = `tool_${this.seq}`;
    this.store.set(id, { _id: id, ...data });
    return id;
  }

  async patch(
    toolId: string,
    patch: Partial<
      Pick<ToolEntity, "name" | "category" | "condition" | "description" | "status" | "updatedAt">
    >,
  ): Promise<void> {
    const existing = this.store.get(toolId);
    if (existing) {
      this.store.set(toolId, { ...existing, ...patch });
    }
  }

  async delete(toolId: string): Promise<void> {
    this.store.delete(toolId);
  }
}

export class InMemoryLoanRepo implements LoanRepository {
  private seq = 0;
  readonly store = new Map<string, LoanEntity>();

  async findById(loanId: string): Promise<LoanEntity | null> {
    return this.store.get(loanId) ?? null;
  }

  async listByToolAndStatus(
    toolId: string,
    status: LoanStatus,
  ): Promise<LoanEntity[]> {
    return Array.from(this.store.values()).filter(
      (l) => l.toolId === toolId && l.status === status,
    );
  }

  async listByBorrower(borrowerId: string): Promise<LoanEntity[]> {
    return Array.from(this.store.values()).filter(
      (l) => l.borrowerId === borrowerId,
    );
  }

  async listByLender(lenderId: string): Promise<LoanEntity[]> {
    return Array.from(this.store.values()).filter(
      (l) => l.lenderId === lenderId,
    );
  }

  async listByStatus(status: LoanStatus): Promise<LoanEntity[]> {
    return Array.from(this.store.values()).filter((l) => l.status === status);
  }

  async listAll(): Promise<LoanEntity[]> {
    return Array.from(this.store.values());
  }

  async insert(data: Omit<LoanEntity, "_id">): Promise<string> {
    this.seq += 1;
    const id = `loan_${this.seq}`;
    this.store.set(id, { _id: id, ...data });
    return id;
  }

  async patch(loanId: string, patch: Partial<LoanEntity>): Promise<void> {
    const existing = this.store.get(loanId);
    if (existing) {
      this.store.set(loanId, { ...existing, ...patch });
    }
  }
}

export class InMemoryAutomationRepo implements AutomationEventRepository {
  private seq = 0;
  readonly events: AutomationEventEntity[] = [];

  async findByIdempotencyKey(
    key: string,
  ): Promise<AutomationEventEntity | null> {
    return this.events.find((e) => e.idempotencyKey === key) ?? null;
  }

  async listRecentByLoan(
    loanId: string,
    limit: number,
  ): Promise<AutomationEventEntity[]> {
    return this.events
      .filter((e) => e.loanId === loanId)
      .slice(-limit)
      .reverse();
  }

  async insert(data: Omit<AutomationEventEntity, "_id">): Promise<string> {
    this.seq += 1;
    const id = `evt_${this.seq}`;
    this.events.push({ _id: id, ...data });
    return id;
  }
}

export class RecordingScheduler implements LoanEventScheduler {
  readonly dispatched: Array<{ loanId: string; eventType: LoanEventType }> = [];

  async scheduleLoanEvent(
    loanId: string,
    eventType: LoanEventType,
  ): Promise<void> {
    this.dispatched.push({ loanId, eventType });
  }
}
