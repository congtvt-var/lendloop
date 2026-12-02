import type { FunctionReturnType } from "convex/server";
import type { Id } from "@convex/_generated/dataModel";
import type { api } from "@convex/_generated/api";
import type { ToolCategory, ToolCondition } from "@convex/domain/types";

export type PublicToolSummary = FunctionReturnType<
  typeof api.tools.listPublicAvailable
>[number];

export type AuthenticatedToolItem = FunctionReturnType<
  typeof api.tools.listAuthenticated
>[number];

export type MyListingItem = FunctionReturnType<
  typeof api.tools.listMyListings
>[number];

export type EnrichedLoan = FunctionReturnType<
  typeof api.loans.listMyRequests
>[number];

export type AdminUserItem = FunctionReturnType<
  typeof api.users.listLendersForAdmin
>[number];

export interface EditableTool {
  _id: Id<"tools">;
  name: string;
  category: ToolCategory;
  condition: ToolCondition;
  description: string;
}

export type DashboardTab =
  | "browse"
  | "my-listings"
  | "my-requests"
  | "incoming"
  | "admin";
