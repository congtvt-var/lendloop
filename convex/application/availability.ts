import type { ToolId } from "../domain/ids";
import type { LoanReader } from "./ports";

/**
 * Tools currently with a borrower on `todayIso`. Availability is derived from
 * loans, so there is no status field to keep in sync when loans change.
 */
export async function loadToolIdsWithBorrower(
  loans: LoanReader,
  todayIso: string,
): Promise<Set<ToolId>> {
  const started = await loans.listByStatusStartedBy("approved", todayIso);
  return new Set(started.map((loan) => loan.toolId));
}
