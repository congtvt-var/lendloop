"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import type { ToolCategory } from "@convex/domain/types";
import { formatUserError } from "@/lib/formatError";

/**
 * Encapsulates dashboard queries and mutations. Uses a single live subscription
 * for authenticated tools and derives filtered browse views locally so admins
 * and members never maintain duplicate subscriptions or suffer filter flashes.
 */
export function useDashboardData(selectedCategory: ToolCategory | "all") {
  const currentUser = useQuery(api.users.getCurrentUser);
  const [actionError, setActionError] = useState<string | null>(null);

  const isSynced = Boolean(currentUser);
  const isAdmin = currentUser?.role === "admin";

  const allTools = useQuery(api.tools.listAuthenticated, isSynced ? {} : "skip");
  const myListings = useQuery(api.tools.listMyListings, isSynced ? {} : "skip");
  const myRequests = useQuery(api.loans.listMyRequests, isSynced ? {} : "skip");
  const incomingRequests = useQuery(
    api.loans.listIncomingRequests,
    isSynced ? {} : "skip",
  );

  const adminAllLoans = useQuery(
    api.loans.listAllLoansAdmin,
    isAdmin ? {} : "skip",
  );
  const adminUsers = useQuery(
    api.users.listLendersForAdmin,
    isAdmin ? {} : "skip",
  );

  const browseTools = useMemo(() => {
    if (!allTools) return undefined;
    if (selectedCategory === "all") return allTools;
    return allTools.filter((tool) => tool.category === selectedCategory);
  }, [allTools, selectedCategory]);

  const adminAllTools = isAdmin ? allTools : undefined;

  const removeTool = useMutation(api.tools.remove);
  const setTrustedLender = useMutation(api.users.setTrustedLender);

  const pendingIncomingCount =
    incomingRequests?.filter((r) => r.status === "pending").length ?? 0;

  async function handleDeleteTool(toolId: Id<"tools">) {
    setActionError(null);
    try {
      await removeTool({ toolId });
    } catch (err) {
      setActionError(formatUserError(err, "Could not delete listing."));
    }
  }

  async function handleToggleTrusted(userId: Id<"users">, isTrusted: boolean) {
    setActionError(null);
    try {
      await setTrustedLender({ userId, isTrusted });
    } catch (err) {
      setActionError(formatUserError(err, "Could not update lender status."));
    }
  }

  return {
    currentUser,
    isSynced,
    isAdmin,
    browseTools,
    myListings,
    myRequests,
    incomingRequests,
    adminAllTools,
    adminAllLoans,
    adminUsers,
    pendingIncomingCount,
    actionError,
    setActionError,
    handleDeleteTool,
    handleToggleTrusted,
  };
}
