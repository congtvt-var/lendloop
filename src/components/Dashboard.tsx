"use client";

import { useMutation, useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import type { ToolCategory, ToolCondition } from "@convex/domain/types";
import { useState } from "react";
import { AdminPanelTab } from "./admin/AdminPanelTab";
import { Navbar, type DashboardTab } from "./layout/Navbar";
import { BorrowModal } from "./loans/BorrowModal";
import { LoansListTab } from "./loans/LoansListTab";
import { BrowseToolsTab } from "./tools/BrowseToolsTab";
import { MyListingsTab } from "./tools/MyListingsTab";
import { ToolFormModal } from "./tools/ToolFormModal";

interface EditableTool {
  _id: Id<"tools">;
  name: string;
  category: ToolCategory;
  condition: ToolCondition;
  description: string;
}

export function Dashboard() {
  const currentUser = useQuery(api.users.getCurrentUser);
  const [selectedCategory, setSelectedCategory] = useState<ToolCategory | "all">(
    "all",
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<DashboardTab>("browse");

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingTool, setEditingTool] = useState<EditableTool | null>(null);
  const [borrowingTool, setBorrowingTool] = useState<{
    _id: Id<"tools">;
    name: string;
  } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const isSynced = Boolean(currentUser);
  const isAdmin = currentUser?.role === "admin";

  const allTools = useQuery(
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

  async function handleDeleteTool(toolId: Id<"tools">, toolName: string) {
    if (!window.confirm(`Remove "${toolName}" from LendLoop?`)) {
      return;
    }
    setActionError(null);
    try {
      await removeTool({ toolId });
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not delete listing.",
      );
    }
  }

  async function handleToggleTrusted(userId: Id<"users">, isTrusted: boolean) {
    setActionError(null);
    try {
      await setTrustedLender({ userId, isTrusted });
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not update lender status.",
      );
    }
  }

  return (
    <div className="min-h-screen bg-stone-50">
      <Navbar
        isAdmin={isAdmin}
        isTrustedLender={Boolean(currentUser?.isTrustedLender)}
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActionError(null);
          setActiveTab(tab);
        }}
        onClickListTool={() => setShowCreateModal(true)}
        counts={{
          myListings: myListings?.length ?? 0,
          myRequests: myRequests?.length ?? 0,
          pendingIncoming: pendingIncomingCount,
        }}
      />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {actionError && (
          <div className="mb-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {actionError}
          </div>
        )}

        {!isSynced ? (
          <div className="rounded-xl border border-stone-200 bg-white p-8 text-center text-sm text-zinc-500">
            Syncing your neighbor profile...
          </div>
        ) : (
          <>
            {activeTab === "browse" && (
              <BrowseToolsTab
                tools={allTools}
                selectedCategory={selectedCategory}
                onSelectCategory={setSelectedCategory}
                searchQuery={searchQuery}
                onChangeSearch={setSearchQuery}
                onRequestBorrow={setBorrowingTool}
              />
            )}

            {activeTab === "my-listings" && (
              <MyListingsTab
                listings={myListings}
                onAddTool={() => setShowCreateModal(true)}
                onEditTool={setEditingTool}
                onDeleteTool={handleDeleteTool}
              />
            )}

            {activeTab === "my-requests" && (
              <LoansListTab
                title="My borrow requests"
                emptyMessage="You haven’t requested any tools yet."
                loans={myRequests}
                perspective="borrower"
              />
            )}

            {activeTab === "incoming" && (
              <LoansListTab
                title="Incoming requests on your tools"
                emptyMessage="No borrow requests on your tools yet."
                loans={incomingRequests}
                perspective="lender"
              />
            )}

            {activeTab === "admin" && isAdmin && (
              <AdminPanelTab
                users={adminUsers}
                tools={allTools}
                loans={adminAllLoans}
                onToggleTrusted={handleToggleTrusted}
                onDeleteTool={handleDeleteTool}
              />
            )}
          </>
        )}
      </main>

      {showCreateModal && (
        <ToolFormModal onClose={() => setShowCreateModal(false)} />
      )}
      {editingTool && (
        <ToolFormModal
          initialTool={editingTool}
          onClose={() => setEditingTool(null)}
        />
      )}
      {borrowingTool && (
        <BorrowModal
          toolId={borrowingTool._id}
          toolName={borrowingTool.name}
          onClose={() => setBorrowingTool(null)}
        />
      )}
    </div>
  );
}
