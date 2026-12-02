import type { ToolId, UserId } from "../domain/ids";
import { getTodayIsoDate } from "../domain/dates";
import type {
  ActorIdentity,
  ToolAvailability,
  ToolCategory,
  ToolCondition,
  ToolEntity,
} from "../domain/types";
import { loadToolIdsWithBorrower } from "./availability";
import type { Clock, LoanReader, ToolReader, UserReader } from "./ports";

export interface PublicToolSummary {
  _id: ToolId;
  name: string;
  category: ToolCategory;
}

export interface AuthenticatedToolView {
  _id: ToolId;
  name: string;
  category: ToolCategory;
  condition: ToolCondition;
  description: string;
  status: ToolAvailability;
  isOwner: boolean;
  ownerDisplayName: string;
  isOwnerTrustedLender: boolean;
  createdAt: number;
}

export type MyListingView = ToolEntity & { status: ToolAvailability };

/** Read-side use cases for tools. Every method is side-effect free. */
export class ToolQueryService {
  constructor(
    private readonly tools: ToolReader,
    private readonly users: UserReader,
    private readonly loans: LoanReader,
    private readonly clock: Clock = () => Date.now(),
  ) {}

  /** Public projection: only name and category of tools not with a borrower today. */
  async listPublicAvailable(): Promise<PublicToolSummary[]> {
    const todayIso = getTodayIsoDate(this.clock());
    const [allTools, withBorrower] = await Promise.all([
      this.tools.listAll(),
      loadToolIdsWithBorrower(this.loans, todayIso),
    ]);

    return allTools
      .filter((tool) => !withBorrower.has(tool._id))
      .map((tool) => ({ _id: tool._id, name: tool.name, category: tool.category }));
  }

  async listAuthenticated(
    actor: ActorIdentity,
    category?: ToolCategory,
  ): Promise<AuthenticatedToolView[]> {
    const todayIso = getTodayIsoDate(this.clock());
    const [items, withBorrower] = await Promise.all([
      this.tools.listAll(category),
      loadToolIdsWithBorrower(this.loans, todayIso),
    ]);

    const ownerIds: UserId[] = Array.from(new Set(items.map((item) => item.ownerId)));
    const owners = await this.users.findByIds(ownerIds);
    const ownerById = new Map(owners.map((owner) => [owner._id, owner]));

    return items.map((tool) => {
      const owner = ownerById.get(tool.ownerId);
      return {
        _id: tool._id,
        name: tool.name,
        category: tool.category,
        condition: tool.condition,
        description: tool.description,
        status: withBorrower.has(tool._id) ? "borrowed" : "available",
        isOwner: tool.ownerId === actor.userId,
        ownerDisplayName: owner?.displayName ?? "Neighbor",
        isOwnerTrustedLender: owner?.isTrustedLender ?? false,
        createdAt: tool.createdAt,
      };
    });
  }

  async listMyListings(actor: ActorIdentity): Promise<MyListingView[]> {
    const todayIso = getTodayIsoDate(this.clock());
    const [listings, withBorrower] = await Promise.all([
      this.tools.listByOwner(actor.userId),
      loadToolIdsWithBorrower(this.loans, todayIso),
    ]);

    return listings.map((tool) => ({
      ...tool,
      status: withBorrower.has(tool._id) ? "borrowed" : "available",
    }));
  }
}
