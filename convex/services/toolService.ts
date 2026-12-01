import { ConflictError, NotFoundError } from "../domain/errors";
import type { ActorIdentity, ToolCategory, ToolEntity } from "../domain/types";
import {
  assertCanDeleteTool,
  assertCanUpdateTool,
  assertNonEmptyText,
} from "../lib/validation";
import type {
  CreateToolInput,
  LoanRepository,
  ToolRepository,
  UpdateToolInput,
  UserRepository,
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
  condition: ToolEntity["condition"];
  description: string;
  status: ToolEntity["status"];
  isOwner: boolean;
  ownerDisplayName: string;
  isOwnerTrustedLender: boolean;
  createdAt: number;
}

export class ToolService {
  constructor(
    private readonly tools: ToolRepository,
    private readonly users: UserRepository,
    private readonly loans: LoanRepository,
    private readonly clock: () => number = () => Date.now(),
  ) {}

  /**
   * Public read-only projection enforcing strict data minimization:
   * returns ONLY name and category of available tools.
   */
  async listPublicAvailable(): Promise<PublicToolSummary[]> {
    const available = await this.tools.listAvailable();
    return available.map((tool) => ({
      _id: tool._id,
      name: tool.name,
      category: tool.category,
    }));
  }

  async listAuthenticated(
    actor: ActorIdentity,
    category?: ToolCategory,
  ): Promise<AuthenticatedToolView[]> {
    const items = await this.tools.listAll(category);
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
        status: tool.status,
        isOwner: tool.ownerId === actor.userId,
        ownerDisplayName: owner?.displayName ?? "Neighbor",
        isOwnerTrustedLender: owner?.isTrustedLender ?? false,
        createdAt: tool.createdAt,
      };
    });
  }

  async listMyListings(actor: ActorIdentity): Promise<ToolEntity[]> {
    return await this.tools.listByOwner(actor.userId);
  }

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
      status: "available",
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
    // Close out any open requests cleanly when a listing is removed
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
