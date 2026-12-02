import { getTodayIsoDate } from "../domain/dates";
import { ConflictError, NotFoundError } from "../domain/errors";
import type { ToolId } from "../domain/ids";
import { assertCanDeleteTool, assertCanUpdateTool } from "../domain/policies";
import { assertLoanTransition, isLoanInHand } from "../domain/loanRules";
import type { ActorIdentity } from "../domain/types";
import { normalizeToolFields } from "../domain/validation";
import type {
  Clock,
  CreateToolInput,
  LoanEventScheduler,
  LoanRepository,
  ToolRepository,
  UpdateToolInput,
} from "./ports";

/** Write-side use cases for tools. */
export class ToolCommandService {
  constructor(
    private readonly tools: ToolRepository,
    private readonly loans: LoanRepository,
    private readonly scheduler: LoanEventScheduler,
    private readonly clock: Clock = () => Date.now(),
  ) {}

  async create(actor: ActorIdentity, input: CreateToolInput): Promise<ToolId> {
    const fields = normalizeToolFields(input);
    const now = this.clock();
    return await this.tools.insert({
      ...fields,
      category: input.category,
      condition: input.condition,
      ownerId: actor.userId,
      createdAt: now,
      updatedAt: now,
    });
  }

  async update(actor: ActorIdentity, input: UpdateToolInput): Promise<void> {
    const existing = await this.requireTool(input.toolId);
    assertCanUpdateTool(actor, existing.ownerId);

    const fields = normalizeToolFields(input);
    await this.tools.patch(input.toolId, {
      ...fields,
      category: input.category,
      condition: input.condition,
      updatedAt: this.clock(),
    });
  }

  /**
   * Removes a listing and closes its open loans. Each open loan is cancelled and
   * its borrower is notified. A tool currently with a borrower can only be removed
   * by an admin, because the item has to be recovered first.
   */
  async remove(actor: ActorIdentity, toolId: ToolId): Promise<void> {
    const existing = await this.requireTool(toolId);
    assertCanDeleteTool(actor, existing.ownerId);

    const now = this.clock();
    const todayIso = getTodayIsoDate(now);
    const approved = await this.loans.listByToolAndStatus(toolId, "approved");
    const inHand = approved.filter((loan) => isLoanInHand(loan, todayIso));

    if (inHand.length > 0 && actor.role !== "admin") {
      throw new ConflictError(
        "Cannot delete a tool while a borrower has it. Mark it returned first.",
      );
    }

    const pending = await this.loans.listByToolAndStatus(toolId, "pending");
    const openLoans = [...pending, ...approved];

    await Promise.all(
      openLoans.map(async (loan) => {
        assertLoanTransition(loan.status, "cancelled");
        await this.loans.patch(loan._id, {
          status: "cancelled",
          lastAutomationMessage: "Listing removed",
          updatedAt: now,
        });
        await this.scheduler.scheduleLoanEvent(loan._id, "loan.cancelled");
      }),
    );

    await this.tools.delete(toolId);
  }

  private async requireTool(toolId: ToolId) {
    const tool = await this.tools.findById(toolId);
    if (!tool) {
      throw new NotFoundError("Tool not found.");
    }
    return tool;
  }
}
