import type {
  AutomationEventId,
  LoanId,
  ToolId,
  UserId,
} from "../domain/ids";
import type { LoanEventType } from "../domain/types";
import type {
  AutomationEventEntity,
  LoanEntity,
  LoanStatus,
  ToolCategory,
  ToolCondition,
  ToolEntity,
  UserEntity,
} from "../domain/types";

/*
 * Ports: the contracts the application layer depends on. Adapters implement
 * them against Convex, and tests implement them in memory. Reads and writes are
 * split so a query can only be wired to a read port.
 */

export type Clock = () => number;

export interface UserReader {
  findByClerkId(clerkId: string): Promise<UserEntity | null>;
  findById(userId: UserId): Promise<UserEntity | null>;
  findByIds(userIds: UserId[]): Promise<UserEntity[]>;
  findByEmail(email: string): Promise<UserEntity | null>;
  listAll(): Promise<UserEntity[]>;
}

export type UserPatch = Partial<Omit<UserEntity, "_id">>;

export interface UserWriter {
  insert(data: Omit<UserEntity, "_id">): Promise<UserId>;
  patch(userId: UserId, patch: UserPatch): Promise<void>;
}

export type UserRepository = UserReader & UserWriter;

export interface ToolReader {
  findById(toolId: ToolId): Promise<ToolEntity | null>;
  listAll(category?: ToolCategory): Promise<ToolEntity[]>;
  listByOwner(ownerId: UserId): Promise<ToolEntity[]>;
}

export type ToolPatch = Partial<
  Pick<ToolEntity, "name" | "category" | "condition" | "description" | "updatedAt">
>;

export interface ToolWriter {
  insert(data: Omit<ToolEntity, "_id">): Promise<ToolId>;
  patch(toolId: ToolId, patch: ToolPatch): Promise<void>;
  delete(toolId: ToolId): Promise<void>;
}

export type ToolRepository = ToolReader & ToolWriter;

export interface LoanReader {
  findById(loanId: LoanId): Promise<LoanEntity | null>;
  listByToolAndStatus(toolId: ToolId, status: LoanStatus): Promise<LoanEntity[]>;
  /** Loans in `status` whose start date is on or before `todayIso`. */
  listByStatusStartedBy(status: LoanStatus, todayIso: string): Promise<LoanEntity[]>;
  listByStatus(status: LoanStatus): Promise<LoanEntity[]>;
  listByBorrower(borrowerId: UserId): Promise<LoanEntity[]>;
  listByLender(lenderId: UserId): Promise<LoanEntity[]>;
  listAll(): Promise<LoanEntity[]>;
}

/** Only fields the application is allowed to change. Identity fields are immutable. */
export type LoanPatch = Partial<
  Pick<
    LoanEntity,
    | "status"
    | "lastNotificationSentAt"
    | "lastReminderSentAt"
    | "lastAutomationMessage"
    | "updatedAt"
  >
>;

export interface LoanWriter {
  insert(data: Omit<LoanEntity, "_id">): Promise<LoanId>;
  patch(loanId: LoanId, patch: LoanPatch): Promise<void>;
}

export type LoanRepository = LoanReader & LoanWriter;

export interface AutomationEventReader {
  findByIdempotencyKey(key: string): Promise<AutomationEventEntity | null>;
  listRecentByLoan(loanId: LoanId, limit: number): Promise<AutomationEventEntity[]>;
}

export interface AutomationEventWriter {
  insert(data: Omit<AutomationEventEntity, "_id">): Promise<AutomationEventId>;
}

export type AutomationEventRepository = AutomationEventReader & AutomationEventWriter;

/** Enqueues outbound notification delivery. It must not run the delivery inline. */
export interface LoanEventScheduler {
  scheduleLoanEvent(loanId: LoanId, eventType: LoanEventType): Promise<void>;
}

export interface CreateToolInput {
  name: string;
  category: ToolCategory;
  condition: ToolCondition;
  description: string;
}

export interface UpdateToolInput extends CreateToolInput {
  toolId: ToolId;
}
