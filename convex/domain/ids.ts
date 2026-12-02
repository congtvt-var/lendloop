import type { Id } from "../_generated/dataModel";

/**
 * Typed document identifiers shared across the domain, application and UI.
 * Convex's `Id` is already a branded string, so using it directly means no
 * layer has to cast raw strings. Raw input is parsed once, at the entrypoint.
 */
export type UserId = Id<"users">;
export type ToolId = Id<"tools">;
export type LoanId = Id<"loans">;
export type AutomationEventId = Id<"automationEvents">;
