"use client";

import { useState } from "react";
import type { Id } from "@convex/_generated/dataModel";
import type { EnrichedLoanView } from "@convex/services/loanService";
import type { UserRole } from "@convex/domain/types";
import { LoanCard } from "@/components/loans/LoanCard";
import type { AuthenticatedToolItem } from "@/components/tools/BrowseToolsTab";
import { TrustedLenderBadge } from "@/components/ui/StatusBadges";
import { ShieldCheck, Trash2 } from "lucide-react";

export interface AdminUserItem {
  _id: string;
  displayName: string;
  role: UserRole;
  isTrustedLender: boolean;
}

export function AdminPanelTab({
  users,
  tools,
  loans,
  onToggleTrusted,
  onDeleteTool,
}: {
  users: AdminUserItem[] | undefined;
  tools: AuthenticatedToolItem[] | undefined;
  loans: EnrichedLoanView[] | undefined;
  onToggleTrusted: (userId: Id<"users">, isTrusted: boolean) => void;
  onDeleteTool: (toolId: Id<"tools">) => Promise<void>;
}) {
  const [confirmingToolId, setConfirmingToolId] = useState<string | null>(null);
  const [deletingToolId, setDeletingToolId] = useState<string | null>(null);

  async function handleConfirmDelete(toolId: Id<"tools">) {
    setDeletingToolId(toolId);
    try {
      await onDeleteTool(toolId);
    } finally {
      setDeletingToolId(null);
      setConfirmingToolId(null);
    }
  }

  return (
    <section className="space-y-8">
      <div>
        <h2 className="mb-3 text-lg font-semibold text-stone-900">
          Neighbors &amp; Trusted Lender status
        </h2>
        <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-stone-200 text-sm">
            <thead className="bg-[#F5F3EE] text-left text-xs font-semibold text-stone-600">
              <tr>
                <th className="px-4 py-3">Neighbor</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Trust badge</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {(users ?? []).map((u) => (
                <tr key={u._id} className="hover:bg-stone-50/70">
                  <td className="px-4 py-3 font-medium text-stone-900">
                    {u.displayName}
                  </td>
                  <td className="px-4 py-3 capitalize text-stone-600">
                    {u.role}
                  </td>
                  <td className="px-4 py-3">
                    {u.isTrustedLender ? (
                      <TrustedLenderBadge />
                    ) : (
                      <span className="text-xs text-stone-500">Standard</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() =>
                        onToggleTrusted(
                          u._id as Id<"users">,
                          !u.isTrustedLender,
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 transition hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-900 cursor-pointer"
                    >
                      <ShieldCheck
                        className="h-3.5 w-3.5 text-emerald-800"
                        aria-hidden="true"
                      />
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
        <h2 className="mb-3 text-lg font-semibold text-stone-900">
          Manage all listings ({tools?.length ?? 0})
        </h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {(tools ?? []).map((tool) => {
            const isConfirming = confirmingToolId === tool._id;
            const isDeleting = deletingToolId === tool._id;
            return (
              <div
                key={tool._id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3 shadow-sm"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-stone-900">
                    {tool.name}
                  </p>
                  <p className="text-xs text-stone-600">
                    Owner: {tool.ownerDisplayName} • {tool.status}
                  </p>
                </div>

                {isConfirming ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isDeleting}
                      onClick={() => setConfirmingToolId(null)}
                      className="rounded-md border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-900 disabled:opacity-50 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={isDeleting}
                      onClick={() =>
                        handleConfirmDelete(tool._id as Id<"tools">)
                      }
                      className="rounded-md bg-rose-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-700 disabled:opacity-50 cursor-pointer"
                    >
                      {isDeleting ? "Removing..." : "Confirm remove"}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmingToolId(tool._id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-medium text-rose-800 transition hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-700 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Remove
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div>
        <h2 className="mb-3 text-lg font-semibold text-stone-900">
          All loans ({loans?.length ?? 0})
        </h2>
        {!loans || loans.length === 0 ? (
          <div className="rounded-xl border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-stone-600">
            No loans recorded.
          </div>
        ) : (
          <div className="space-y-3">
            {loans.map((loan) => (
              <LoanCard key={loan._id} loan={loan} perspective="admin" />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
