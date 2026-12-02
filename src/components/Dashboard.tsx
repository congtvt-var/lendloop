"use client";

import { useState } from "react";
import type { Id } from "@convex/_generated/dataModel";
import type { ToolCategory } from "@convex/domain/types";
import { useDashboardData } from "@/hooks/useDashboardData";
import type { DashboardTab, EditableTool } from "@/types/lendloop";
import { AdminPanelTab } from "./admin/AdminPanelTab";
import { DASHBOARD_PANEL_ID, Navbar, tabElementId } from "./layout/Navbar";
import { BorrowModal } from "./loans/BorrowModal";
import { LoansListTab } from "./loans/LoansListTab";
import { BrowseToolsTab } from "./tools/BrowseToolsTab";
import { MyListingsTab } from "./tools/MyListingsTab";
import { ToolFormModal } from "./tools/ToolFormModal";

export function Dashboard() {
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

  const {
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
  } = useDashboardData(selectedCategory);

  const effectiveTab: DashboardTab =
    activeTab === "admin" && !isAdmin ? "browse" : activeTab;

  return (
    <div className="min-h-screen bg-canvas">
      <Navbar
        isAdmin={isAdmin}
        isTrustedLender={Boolean(currentUser?.isTrustedLender)}
        activeTab={effectiveTab}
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
          <div
            role="alert"
            className="mb-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
          >
            {actionError}
          </div>
        )}

        {!isSynced ? (
          <div className="rounded-xl border border-stone-200 bg-surface p-8 text-center text-sm text-ink-muted">
            Syncing your neighbor profile...
          </div>
        ) : (
          <div
            id={DASHBOARD_PANEL_ID}
            role="tabpanel"
            aria-labelledby={tabElementId(effectiveTab)}
            tabIndex={0}
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine rounded-xl"
          >
            {effectiveTab === "browse" && (
              <BrowseToolsTab
                tools={browseTools}
                selectedCategory={selectedCategory}
                onSelectCategory={setSelectedCategory}
                searchQuery={searchQuery}
                onChangeSearch={setSearchQuery}
                onRequestBorrow={setBorrowingTool}
              />
            )}

            {effectiveTab === "my-listings" && (
              <MyListingsTab
                listings={myListings}
                onAddTool={() => setShowCreateModal(true)}
                onEditTool={setEditingTool}
                onDeleteTool={handleDeleteTool}
              />
            )}

            {effectiveTab === "my-requests" && (
              <LoansListTab
                title="My borrow requests"
                emptyMessage="You haven’t requested any tools yet."
                loans={myRequests}
                perspective="borrower"
              />
            )}

            {effectiveTab === "incoming" && (
              <LoansListTab
                title="Incoming requests on your tools"
                emptyMessage="No borrow requests on your tools yet."
                loans={incomingRequests}
                perspective="lender"
              />
            )}

            {effectiveTab === "admin" && isAdmin && (
              <AdminPanelTab
                users={adminUsers}
                tools={adminAllTools}
                loans={adminAllLoans}
                onToggleTrusted={handleToggleTrusted}
                onDeleteTool={handleDeleteTool}
              />
            )}
          </div>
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
