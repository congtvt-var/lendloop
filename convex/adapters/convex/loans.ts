import type { GenericDatabaseReader, GenericDatabaseWriter } from "convex/server";
import type { DataModel } from "../../_generated/dataModel";
import type { LoanId, ToolId, UserId } from "../../domain/ids";
import type { LoanEntity, LoanStatus } from "../../domain/types";
import type {
  LoanPatch,
  LoanReader,
  LoanRepository,
} from "../../application/ports";

type Reader = GenericDatabaseReader<DataModel>;
type Writer = GenericDatabaseWriter<DataModel>;

export class ConvexLoanReader implements LoanReader {
  constructor(protected readonly db: Reader) {}

  async findById(loanId: LoanId): Promise<LoanEntity | null> {
    return await this.db.get(loanId);
  }

  async listByToolAndStatus(toolId: ToolId, status: LoanStatus): Promise<LoanEntity[]> {
    return await this.db
      .query("loans")
      .withIndex("by_tool_status", (q) => q.eq("toolId", toolId).eq("status", status))
      .collect();
  }

  async listByStatusStartedBy(status: LoanStatus, todayIso: string): Promise<LoanEntity[]> {
    return await this.db
      .query("loans")
      .withIndex("by_status_start", (q) =>
        q.eq("status", status).lte("startDate", todayIso),
      )
      .collect();
  }

  async listByStatus(status: LoanStatus): Promise<LoanEntity[]> {
    return await this.db
      .query("loans")
      .withIndex("by_status_start", (q) => q.eq("status", status))
      .collect();
  }

  async listByBorrower(borrowerId: UserId): Promise<LoanEntity[]> {
    return await this.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", borrowerId))
      .order("desc")
      .collect();
  }

  async listByLender(lenderId: UserId): Promise<LoanEntity[]> {
    return await this.db
      .query("loans")
      .withIndex("by_lender", (q) => q.eq("lenderId", lenderId))
      .order("desc")
      .collect();
  }

  async listAll(): Promise<LoanEntity[]> {
    return await this.db.query("loans").order("desc").collect();
  }
}

export class ConvexLoanRepository extends ConvexLoanReader implements LoanRepository {
  constructor(private readonly writer: Writer) {
    super(writer);
  }

  async insert(data: Omit<LoanEntity, "_id">): Promise<LoanId> {
    return await this.writer.insert("loans", data);
  }

  async patch(loanId: LoanId, patch: LoanPatch): Promise<void> {
    await this.writer.patch(loanId, patch);
  }
}
