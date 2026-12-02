import type { GenericDatabaseReader, GenericDatabaseWriter } from "convex/server";
import type { DataModel } from "../../_generated/dataModel";
import type { AutomationEventId, LoanId } from "../../domain/ids";
import type { AutomationEventEntity } from "../../domain/types";
import type {
  AutomationEventReader,
  AutomationEventRepository,
} from "../../application/ports";

type Reader = GenericDatabaseReader<DataModel>;
type Writer = GenericDatabaseWriter<DataModel>;

export class ConvexAutomationEventReader implements AutomationEventReader {
  constructor(protected readonly db: Reader) {}

  async findByIdempotencyKey(key: string): Promise<AutomationEventEntity | null> {
    return await this.db
      .query("automationEvents")
      .withIndex("by_idempotency_key", (q) => q.eq("idempotencyKey", key))
      .first();
  }

  async listRecentByLoan(loanId: LoanId, limit: number): Promise<AutomationEventEntity[]> {
    return await this.db
      .query("automationEvents")
      .withIndex("by_loan", (q) => q.eq("loanId", loanId))
      .order("desc")
      .take(limit);
  }
}

export class ConvexAutomationEventRepository
  extends ConvexAutomationEventReader
  implements AutomationEventRepository
{
  constructor(private readonly writer: Writer) {
    super(writer);
  }

  async insert(data: Omit<AutomationEventEntity, "_id">): Promise<AutomationEventId> {
    return await this.writer.insert("automationEvents", data);
  }
}
