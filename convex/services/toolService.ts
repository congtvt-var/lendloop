import { ConflictError, NotFoundError } from "../domain/errors";
import type {
  ActorIdentity,
  ToolAvailabilityStatus,
  ToolCategory,
  ToolCondition,
} from "../domain/types";
import { getTodayIsoDate } from "../lib/dates";
import { assertCanDeleteTool, assertCanUpdateTool } from "../lib/rbac";
import { assertNonEmptyText } from "../lib/text";
import type {
  CreateToolInput,
  LoanReader,
  LoanRepository,
  ToolReader,
  ToolRepository,
  UpdateToolInput,
  UserReader,
} from "./repositories";

export interface PublicToolSummary {
  _id: string;
  name: string;
  category: ToolCategory;
}

export interface AuthenticatedToolView {
  _id: string;
  name: string;
  category: ToolCategory;
  condition: ToolCondition;
  description: string;
  status: ToolAvailabilityStatus;
  isOwner: boolean;
  ownerDisplayName: string;
  isOwnerTrustedLender: boolean;
  createdAt: number;
}

export interface MyListingView {
  _id: string;
  name: string;
  category: ToolCategory;
  condition: ToolCondition;
  description: string;
  ownerId: string;
  status: ToolAvailabilityStatus;
  createdAt: number;
  updatedAt: number;
}

/**
 * Derives the set of tool IDs currently out with a borrower on `todayIso`
 * (approved loans whose start date has begun and which are not yet returned).
 * Future reservations (`startDate > todayIso`) do not mark the tool as borrowed today.
 */
async function loadCurrentlyBorrowedToolIds(
  loans: LoanReader,
  todayIso: string,
): Promise<Set<string>> {
  const approvedLoans = await loans.listByStatus("approved");
  const borrowedIds = new Set<string>();
  for (const loan of approvedLoans) {
    if (loan.startDate <= todayIso) {
      borrowedIds.add(loan.toolId);
    }
  }
  return borrowedIds;
}

export class ToolQueryService {
  constructor(
    private readonly tools: ToolReader,
    private readonly users: UserReader,
    private readonly loans: LoanReader,
    private readonly clock: () => number = () => Date.now(),
  ) {}

  /**
   * Public read-only projection enforcing strict data minimization:
   * returns ONLY name and category of tools not currently borrowed today.
   */
  async listPublicAvailable(): Promise<PublicToolSummary[]> {
    const todayIso = getTodayIsoDate(this.clock());
    const [allTools, borrowedIds] = await Promise.all([
      this.tools.listAll(),
      loadCurrentlyBorrowedToolIds(this.loans, todayIso),
    ]);

    return allTools
      .filter((tool) => !borrowedIds.has(tool._id))
      .map((tool) => ({
        _id: tool._id,
        name: tool.name,
        category: tool.category,
      }));
  }

  async listAuthenticated(
    actor: ActorIdentity,
    category?: ToolCategory,
  ): Promise<AuthenticatedToolView[]> {
    const todayIso = getTodayIsoDate(this.clock());
    const [items, borrowedIds] = await Promise.all([
      this.tools.listAll(category),
      loadCurrentlyBorrowedToolIds(this.loans, todayIso),
    ]);

    const ownerIds = Array.from(new Set(items.map((item) => item.ownerId)));
    const owners = await this.users.findByIds(ownerIds);
    const ownerMap = new Map(owners.map((o) => [o._id, o]));

    return items.map((tool) => {
      const owner = ownerMap.get(tool.ownerId);
      return {
        _id: tool._id,
        name: tool.name,
        category: tool.category,
        condition: tool.condition,
        description: tool.description,
        status: borrowedIds.has(tool._id) ? "borrowed" : "available",
        isOwner: tool.ownerId === actor.userId,
        ownerDisplayName: owner?.displayName ?? "Neighbor",
        isOwnerTrustedLender: owner?.isTrustedLender ?? false,
        createdAt: tool.createdAt,
      };
    });
  }

  async listMyListings(actor: ActorIdentity): Promise<MyListingView[]> {
    const todayIso = getTodayIsoDate(this.clock());
    const [listings, borrowedIds] = await Promise.all([
      this.tools.listByOwner(actor.userId),
      loadCurrentlyBorrowedToolIds(this.loans, todayIso),
    ]);

    return listings.map((tool) => ({
      ...tool,
      status: borrowedIds.has(tool._id) ? "borrowed" : "available",
    }));
  }
}

export class ToolCommandService {
  constructor(
    private readonly tools: ToolRepository,
    private readonly loans: LoanRepository,
    private readonly clock: () => number = () => Date.now(),
  ) {}

  async create(actor: ActorIdentity, input: CreateToolInput): Promise<string> {
    const name = assertNonEmptyText(input.name, "Tool name", 2, 80);
    const description = assertNonEmptyText(
      input.description,
      "Description",
      5,
      400,
    );
    const now = this.clock();

    return await this.tools.insert({
      name,
      category: input.category,
      condition: input.condition,
      description,
      ownerId: actor.userId,
      createdAt: now,
      updatedAt: now,
    });
  }

  async update(actor: ActorIdentity, input: UpdateToolInput): Promise<void> {
    const existing = await this.tools.findById(input.toolId);
    if (!existing) {
      throw new NotFoundError("Tool not found.");
    }

    assertCanUpdateTool(actor, existing.ownerId);

    const name = assertNonEmptyText(input.name, "Tool name", 2, 80);
    const description = assertNonEmptyText(
      input.description,
      "Description",
      5,
      400,
    );

    await this.tools.patch(input.toolId, {
      name,
      category: input.category,
      condition: input.condition,
      description,
      updatedAt: this.clock(),
    });
  }

  async remove(actor: ActorIdentity, toolId: string): Promise<void> {
    const existing = await this.tools.findById(toolId);
    if (!existing) {
      throw new NotFoundError("Tool not found.");
    }

    assertCanDeleteTool(actor, existing.ownerId);

    const activeApproved = await this.loans.listByToolAndStatus(
      toolId,
      "approved",
    );
    if (activeApproved.length > 0 && actor.role !== "admin") {
      throw new ConflictError(
        "Cannot delete a tool while it has an active approved loan. Mark it returned first.",
      );
    }

    const now = this.clock();
    const toClose = [
      ...(await this.loans.listByToolAndStatus(toolId, "pending")),
      ...(actor.role === "admin" ? activeApproved : []),
    ];

    await Promise.all(
      toClose.map((loan) =>
        this.loans.patch(loan._id, {
          status: loan.status === "approved" ? "returned" : "declined",
          lastAutomationMessage: "Listing removed",
          updatedAt: now,
        }),
      ),
    );

    await this.tools.delete(toolId);
  }
}
