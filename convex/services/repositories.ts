import type {
  AutomationEventEntity,
  LoanEntity,
  LoanStatus,
  ToolCategory,
  ToolCondition,
  ToolEntity,
  UserEntity,
  UserRole,
} from "../domain/types";
import type { LoanEventType } from "../domain/notificationFactory";

export interface UserRepository {
  findByClerkId(clerkId: string): Promise<UserEntity | null>;
  findById(userId: string): Promise<UserEntity | null>;
  findByIds(userIds: string[]): Promise<UserEntity[]>;
  findByEmail(email: string): Promise<UserEntity | null>;
  listAll(): Promise<UserEntity[]>;
  insert(data: Omit<UserEntity, "_id">): Promise<string>;
  patch(userId: string, patch: Partial<UserEntity>): Promise<void>;
}

export interface ToolRepository {
  findById(toolId: string): Promise<ToolEntity | null>;
  listAvailable(): Promise<ToolEntity[]>;
  listAll(category?: ToolCategory): Promise<ToolEntity[]>;
  listByOwner(ownerId: string): Promise<ToolEntity[]>;
  insert(data: Omit<ToolEntity, "_id">): Promise<string>;
  patch(
    toolId: string,
    patch: Partial<Pick<ToolEntity, "name" | "category" | "condition" | "description" | "status" | "updatedAt">>,
  ): Promise<void>;
  delete(toolId: string): Promise<void>;
}

export interface LoanRepository {
  findById(loanId: string): Promise<LoanEntity | null>;
  listByToolAndStatus(toolId: string, status: LoanStatus): Promise<LoanEntity[]>;
  listByBorrower(borrowerId: string): Promise<LoanEntity[]>;
  listByLender(lenderId: string): Promise<LoanEntity[]>;
  listByStatus(status: LoanStatus): Promise<LoanEntity[]>;
  listAll(): Promise<LoanEntity[]>;
  insert(data: Omit<LoanEntity, "_id">): Promise<string>;
  patch(loanId: string, patch: Partial<LoanEntity>): Promise<void>;
}

export interface AutomationEventRepository {
  findByIdempotencyKey(key: string): Promise<AutomationEventEntity | null>;
  listRecentByLoan(loanId: string, limit: number): Promise<AutomationEventEntity[]>;
  insert(data: Omit<AutomationEventEntity, "_id">): Promise<string>;
}

export interface LoanEventScheduler {
  scheduleLoanEvent(loanId: string, eventType: LoanEventType): Promise<void>;
}

export interface CreateToolInput {
  name: string;
  category: ToolCategory;
  condition: ToolCondition;
  description: string;
}

export interface UpdateToolInput extends CreateToolInput {
  toolId: string;
}
