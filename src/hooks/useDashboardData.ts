"use client";

import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import type { ToolCategory } from "@convex/domain/types";
import { formatUserError } from "@/lib/formatError";

/**
 * Encapsulates dashboard queries and mutations so view components remain focused
 * on presentation. Admin queries fetch unfiltered listings independently of the
 * Browse tab category filter.
 */
export function useDashboardData(selectedCategory: ToolCategory | "all") {
  const currentUser = useQuery(api.users.getCurrentUser);
  const [actionError, setActionError] = useState<string | null>(null);

  const isSynced = Boolean(currentUser);
  const isAdmin = currentUser?.role === "admin";

  const browseTools = useQuery(
    api.tools.listAuthenticated,
    isSynced
      ? {
          category: selectedCategory === "all" ? undefined : selectedCategory,
        }
      : "skip",
  );
  const myListings = useQuery(api.tools.listMyListings, isSynced ? {} : "skip");
  const myRequests = useQuery(api.loans.listMyRequests, isSynced ? {} : "skip");
  const incomingRequests = useQuery(
    api.loans.listIncomingRequests,
    isSynced ? {} : "skip",
  );

  const adminAllTools = useQuery(
    api.tools.listAuthenticated,
    isAdmin ? {} : "skip",
  );
  const adminAllLoans = useQuery(
    api.loans.listAllLoansAdmin,
    isAdmin ? {} : "skip",
  );
  const adminUsers = useQuery(
    api.users.listLendersForAdmin,
    isAdmin ? {} : "skip",
  );

  const removeTool = useMutation(api.tools.remove);
  const setTrustedLender = useMutation(api.users.setTrustedLender);

  const pendingIncomingCount =
    incomingRequests?.filter((r) => r.status === "pending").length ?? 0;

  async function handleDeleteTool(toolId: string) {
    setActionError(null);
    try {
      await removeTool({ toolId: toolId as Id<"tools"> });
    } catch (err) {
      setActionError(formatUserError(err, "Could not delete listing."));
    }
  }

  async function handleToggleTrusted(userId: string, isTrusted: boolean) {
    setActionError(null);
    try {
      await setTrustedLender({
        userId: userId as Id<"users">,
        isTrusted,
      });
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
