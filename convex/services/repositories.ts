import type {
  AutomationEventEntity,
  LoanEntity,
  LoanStatus,
  ToolCategory,
  ToolCondition,
  ToolEntity,
  UserEntity,
} from "../domain/types";
import type { LoanEventType } from "../domain/notificationFactory";

export interface UserReader {
  findByClerkId(clerkId: string): Promise<UserEntity | null>;
  findById(userId: string): Promise<UserEntity | null>;
  findByIds(userIds: string[]): Promise<UserEntity[]>;
  findByEmail(email: string): Promise<UserEntity | null>;
  listAll(): Promise<UserEntity[]>;
}

export interface UserWriter {
  insert(data: Omit<UserEntity, "_id">): Promise<string>;
  patch(userId: string, patch: Partial<UserEntity>): Promise<void>;
}

export type UserRepository = UserReader & UserWriter;

export interface ToolReader {
  findById(toolId: string): Promise<ToolEntity | null>;
  listAll(category?: ToolCategory): Promise<ToolEntity[]>;
  listByOwner(ownerId: string): Promise<ToolEntity[]>;
}

export interface ToolWriter {
  insert(data: Omit<ToolEntity, "_id">): Promise<string>;
  patch(
    toolId: string,
    patch: Partial<
      Pick<
        ToolEntity,
        "name" | "category" | "condition" | "description" | "updatedAt"
      >
    >,
  ): Promise<void>;
  delete(toolId: string): Promise<void>;
}

export type ToolRepository = ToolReader & ToolWriter;

export interface LoanReader {
  findById(loanId: string): Promise<LoanEntity | null>;
  listByToolAndStatus(toolId: string, status: LoanStatus): Promise<LoanEntity[]>;
  listByBorrower(borrowerId: string): Promise<LoanEntity[]>;
  listByLender(lenderId: string): Promise<LoanEntity[]>;
  listByStatus(status: LoanStatus): Promise<LoanEntity[]>;
  listAll(): Promise<LoanEntity[]>;
}

export interface LoanWriter {
  insert(data: Omit<LoanEntity, "_id">): Promise<string>;
  patch(loanId: string, patch: Partial<LoanEntity>): Promise<void>;
}

export type LoanRepository = LoanReader & LoanWriter;

export interface AutomationEventReader {
  findByIdempotencyKey(key: string): Promise<AutomationEventEntity | null>;
  listRecentByLoan(
    loanId: string,
    limit: number,
  ): Promise<AutomationEventEntity[]>;
}

export interface AutomationEventWriter {
  insert(data: Omit<AutomationEventEntity, "_id">): Promise<string>;
}

export type AutomationEventRepository = AutomationEventReader &
  AutomationEventWriter;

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
