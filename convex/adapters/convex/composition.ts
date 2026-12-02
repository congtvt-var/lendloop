import type {
  GenericDatabaseReader,
  GenericDatabaseWriter,
  Scheduler,
} from "convex/server";
import type { DataModel } from "../../_generated/dataModel";
import { AutomationCommandService } from "../../application/automationCommandService";
import { AutomationQueryService } from "../../application/automationQueryService";
import { LoanCommandService } from "../../application/loanCommandService";
import { LoanQueryService } from "../../application/loanQueryService";
import { ToolCommandService } from "../../application/toolCommandService";
import { ToolQueryService } from "../../application/toolQueryService";
import { UserCommandService } from "../../application/userCommandService";
import { UserQueryService } from "../../application/userQueryService";
import { ConvexAutomationEventReader, ConvexAutomationEventRepository } from "./automation";
import { ConvexLoanEventScheduler } from "./scheduler";
import { ConvexLoanReader, ConvexLoanRepository } from "./loans";
import { ConvexToolReader, ConvexToolRepository } from "./tools";
import { ConvexUserReader, ConvexUserRepository } from "./users";

/*
 * Composition root for Convex. It is the only place where adapters are wired to
 * application services. Query functions receive a read context, so a query cannot
 * reach a write method, and the type system enforces that.
 */

export interface ReadContext {
  db: GenericDatabaseReader<DataModel>;
}

export interface WriteContext {
  db: GenericDatabaseWriter<DataModel>;
  scheduler: Scheduler;
}

export function createUserQueryService(ctx: ReadContext): UserQueryService {
  return new UserQueryService(new ConvexUserReader(ctx.db));
}

export function createUserCommandService(ctx: WriteContext): UserCommandService {
  return new UserCommandService(new ConvexUserRepository(ctx.db));
}

export function createToolQueryService(ctx: ReadContext): ToolQueryService {
  return new ToolQueryService(
    new ConvexToolReader(ctx.db),
    new ConvexUserReader(ctx.db),
    new ConvexLoanReader(ctx.db),
  );
}

export function createToolCommandService(ctx: WriteContext): ToolCommandService {
  return new ToolCommandService(
    new ConvexToolRepository(ctx.db),
    new ConvexLoanRepository(ctx.db),
    new ConvexLoanEventScheduler(ctx.scheduler),
  );
}

export function createLoanQueryService(ctx: ReadContext): LoanQueryService {
  return new LoanQueryService(
    new ConvexLoanReader(ctx.db),
    new ConvexUserReader(ctx.db),
    new ConvexAutomationEventReader(ctx.db),
  );
}

export function createLoanCommandService(ctx: WriteContext): LoanCommandService {
  return new LoanCommandService(
    new ConvexLoanRepository(ctx.db),
    new ConvexToolReader(ctx.db),
    new ConvexLoanEventScheduler(ctx.scheduler),
  );
}

export function createAutomationQueryService(ctx: ReadContext): AutomationQueryService {
  return new AutomationQueryService(
    new ConvexLoanReader(ctx.db),
    new ConvexUserReader(ctx.db),
    new ConvexAutomationEventReader(ctx.db),
  );
}

export function createAutomationCommandService(ctx: WriteContext): AutomationCommandService {
  return new AutomationCommandService(
    new ConvexLoanRepository(ctx.db),
    new ConvexAutomationEventRepository(ctx.db),
  );
}
