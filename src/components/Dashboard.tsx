"use client";

import { UserButton } from "@clerk/nextjs";
import { useMutation, useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import {
  TOOL_CATEGORIES,
  TOOL_CATEGORY_LABELS,
  type ToolCategory,
  type ToolCondition,
} from "@convex/lib/validation";
import { useState } from "react";
import { BorrowModal } from "./BorrowModal";
import { LoanCard } from "./LoanCard";
import {
  AvailabilityBadge,
  CategoryBadge,
  ConditionBadge,
  TrustedLenderBadge,
} from "./StatusBadges";
import { ToolFormModal } from "./ToolFormModal";
import {
  Pencil,
  Plus,
  Search,
  Shield,
  ShieldCheck,
  Trash2,
  Wrench,
} from "lucide-react";

type ActiveTab = "browse" | "my-listings" | "my-requests" | "incoming" | "admin";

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
  const [activeTab, setActiveTab] = useState<ActiveTab>("browse");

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

  const filteredTools = (allTools ?? []).filter((tool) => {
    if (!searchQuery.trim()) {
      return true;
    }
    const q = searchQuery.toLowerCase();
    return (
      tool.name.toLowerCase().includes(q) ||
      tool.description.toLowerCase().includes(q)
    );
  });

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

  async function handleToggleTrusted(userId: Id<"users">, nextTrusted: boolean) {
    setActionError(null);
    try {
      await setTrustedLender({ userId, isTrusted: nextTrusted });
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not update lender status.",
      );
    }
  }

  return (
    <div className="min-h-screen bg-stone-50">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-900 text-white">
              <Wrench className="h-4 w-4" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-zinc-900">
                LendLoop
              </span>
              <p className="hidden text-xs text-zinc-500 sm:block">
                Borrow what you need. Lend what you don’t.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {currentUser?.isTrustedLender && <TrustedLenderBadge />}
            {isAdmin && (
              <span className="inline-flex items-center gap-1 rounded-full bg-zinc-900 px-2.5 py-0.5 text-xs font-medium text-white">
                <Shield className="h-3 w-3" />
                Admin
              </span>
            )}
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-zinc-800 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              List a tool
            </button>
            <UserButton afterSignOutUrl="/" />
          </div>
        </div>

        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 sm:px-6">
          {(
            [
              { id: "browse", label: "Browse tools" },
              {
                id: "my-listings",
                label: `My listings (${myListings?.length ?? 0})`,
              },
              {
                id: "my-requests",
                label: `My requests (${myRequests?.length ?? 0})`,
              },
              {
                id: "incoming",
                label: `Incoming requests${pendingIncomingCount > 0 ? ` (${pendingIncomingCount})` : ""}`,
              },
              ...(isAdmin ? [{ id: "admin" as const, label: "Admin" }] : []),
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActionError(null);
                  setActiveTab(tab.id);
                }}
                className={`whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition cursor-pointer ${
                  active
                    ? "border-zinc-900 text-zinc-900"
                    : "border-transparent text-zinc-500 hover:border-stone-300 hover:text-zinc-800"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>
      </header>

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
            {/* TAB 1: BROWSE ALL TOOLS */}
            {activeTab === "browse" && (
              <section className="space-y-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedCategory("all")}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition cursor-pointer ${
                        selectedCategory === "all"
                          ? "bg-zinc-900 text-white"
                          : "bg-white text-zinc-700 ring-1 ring-inset ring-stone-200 hover:bg-stone-100"
                      }`}
                    >
                      All categories
                    </button>
                    {TOOL_CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        className={`rounded-full px-3 py-1 text-xs font-medium transition cursor-pointer ${
                          selectedCategory === cat
                            ? "bg-zinc-900 text-white"
                            : "bg-white text-zinc-700 ring-1 ring-inset ring-stone-200 hover:bg-stone-100"
                        }`}
                      >
                        {TOOL_CATEGORY_LABELS[cat]}
                      </button>
                    ))}
                  </div>

                  <div className="relative w-full sm:w-64">
                    <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-zinc-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search tools..."
                      className="w-full rounded-lg border border-stone-200 bg-white py-1.5 pr-3 pl-9 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none"
                    />
                  </div>
                </div>

                {allTools === undefined ? (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {[1, 2, 3].map((i) => (
                      <div
                        key={i}
                        className="h-44 animate-pulse rounded-xl border border-stone-200 bg-white p-5"
                      />
                    ))}
                  </div>
                ) : filteredTools.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-stone-300 bg-white p-10 text-center text-sm text-zinc-500">
                    No tools match your current filter.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {filteredTools.map((tool) => (
                      <div
                        key={tool._id}
                        className="flex flex-col justify-between rounded-xl border border-stone-200 bg-white p-5 shadow-sm"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <h2 className="text-base font-semibold text-zinc-900">
                              {tool.name}
                            </h2>
                            <AvailabilityBadge status={tool.status} />
                          </div>

                          <div className="mt-2 flex flex-wrap gap-1.5">
                            <CategoryBadge category={tool.category} />
                            <ConditionBadge condition={tool.condition} />
                          </div>

                          <p className="mt-3 line-clamp-3 text-sm text-zinc-600">
                            {tool.description}
                          </p>
                        </div>

                        <div className="mt-4 border-t border-stone-100 pt-3">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-500">
                              <span>
                                By{" "}
                                <strong className="font-medium text-zinc-800">
                                  {tool.isOwner ? "You" : tool.ownerDisplayName}
                                </strong>
                              </span>
                              {tool.isOwnerTrustedLender && (
                                <TrustedLenderBadge />
                              )}
                            </div>

                            {!tool.isOwner && tool.status === "available" && (
                              <button
                                type="button"
                                onClick={() =>
                                  setBorrowingTool({
                                    _id: tool._id,
                                    name: tool.name,
                                  })
                                }
                                className="rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 cursor-pointer"
                              >
                                Request borrow
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* TAB 2: MY LISTINGS */}
            {activeTab === "my-listings" && (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h1 className="text-lg font-semibold text-zinc-900">
                    My listings
                  </h1>
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(true)}
                    className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-stone-50 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add tool
                  </button>
                </div>

                {!myListings || myListings.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-stone-300 bg-white p-10 text-center text-sm text-zinc-500">
                    You haven’t listed any tools yet. Click “List a tool” to share with neighbors.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {myListings.map((tool) => (
                      <div
                        key={tool._id}
                        className="flex flex-col justify-between rounded-xl border border-stone-200 bg-white p-5 shadow-sm"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <h2 className="text-base font-semibold text-zinc-900">
                              {tool.name}
                            </h2>
                            <AvailabilityBadge status={tool.status} />
                          </div>
                          <div className="mt-2 flex gap-1.5">
                            <CategoryBadge category={tool.category} />
                            <ConditionBadge condition={tool.condition} />
                          </div>
                          <p className="mt-3 text-sm text-zinc-600">
                            {tool.description}
                          </p>
                        </div>

                        <div className="mt-4 flex justify-end gap-2 border-t border-stone-100 pt-3">
                          <button
                            type="button"
                            onClick={() =>
                              setEditingTool({
                                _id: tool._id,
                                name: tool.name,
                                category: tool.category,
                                condition: tool.condition,
                                description: tool.description,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-stone-50 cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteTool(tool._id, tool.name)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* TAB 3: MY REQUESTS */}
            {activeTab === "my-requests" && (
              <section className="space-y-4">
                <h1 className="text-lg font-semibold text-zinc-900">
                  My borrow requests
                </h1>
                {!myRequests || myRequests.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-stone-300 bg-white p-10 text-center text-sm text-zinc-500">
                    You haven’t requested any tools yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {myRequests.map((loan) => (
                      <LoanCard
                        key={loan._id}
                        loan={loan}
                        perspective="borrower"
                      />
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* TAB 4: INCOMING REQUESTS */}
            {activeTab === "incoming" && (
              <section className="space-y-4">
                <h1 className="text-lg font-semibold text-zinc-900">
                  Incoming requests on your tools
                </h1>
                {!incomingRequests || incomingRequests.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-stone-300 bg-white p-10 text-center text-sm text-zinc-500">
                    No borrow requests on your tools yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {incomingRequests.map((loan) => (
                      <LoanCard
                        key={loan._id}
                        loan={loan}
                        perspective="lender"
                      />
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* TAB 5: ADMIN OVERSIGHT (RBAC-enforced server-side as well) */}
            {activeTab === "admin" && isAdmin && (
              <section className="space-y-8">
                <div>
                  <h2 className="mb-3 text-lg font-semibold text-zinc-900">
                    Neighbors &amp; Trusted Lender status
                  </h2>
                  <div className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm">
                    <table className="min-w-full divide-y divide-stone-200 text-sm">
                      <thead className="bg-stone-50 text-left text-xs font-medium text-zinc-500">
                        <tr>
                          <th className="px-4 py-3">Neighbor</th>
                          <th className="px-4 py-3">Role</th>
                          <th className="px-4 py-3">Trust badge</th>
                          <th className="px-4 py-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {(adminUsers ?? []).map((u) => (
                          <tr key={u._id}>
                            <td className="px-4 py-3 font-medium text-zinc-900">
                              {u.displayName}
                            </td>
                            <td className="px-4 py-3 capitalize text-zinc-600">
                              {u.role}
                            </td>
                            <td className="px-4 py-3">
                              {u.isTrustedLender ? (
                                <TrustedLenderBadge />
                              ) : (
                                <span className="text-xs text-zinc-400">
                                  Standard
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  handleToggleTrusted(u._id, !u.isTrustedLender)
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-stone-50 cursor-pointer"
                              >
                                <ShieldCheck className="h-3.5 w-3.5" />
                                {u.isTrustedLender
                                  ? "Remove trusted"
                                  : "Mark Trusted Lender"}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div>
                  <h2 className="mb-3 text-lg font-semibold text-zinc-900">
                    Manage all listings
                  </h2>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {(allTools ?? []).map((tool) => (
                      <div
                        key={tool._id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3 shadow-sm"
                      >
                        <div>
                          <p className="text-sm font-medium text-zinc-900">
                            {tool.name}
                          </p>
                          <p className="text-xs text-zinc-500">
                            Owner: {tool.ownerDisplayName} • {tool.status}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteTool(tool._id, tool.name)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h2 className="mb-3 text-lg font-semibold text-zinc-900">
                    All loans ({adminAllLoans?.length ?? 0})
                  </h2>
                  {!adminAllLoans || adminAllLoans.length === 0 ? (
                    <p className="text-sm text-zinc-500">No loans recorded.</p>
                  ) : (
                    <div className="space-y-3">
                      {adminAllLoans.map((loan) => (
                        <LoanCard
                          key={loan._id}
                          loan={loan}
                          perspective="admin"
                        />
                      ))}
                    </div>
                  )}
                </div>
              </section>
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
