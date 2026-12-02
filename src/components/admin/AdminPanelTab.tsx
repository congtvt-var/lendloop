"use client";

import { useState } from "react";
import type { Id } from "@convex/_generated/dataModel";
import { LoanCard } from "@/components/loans/LoanCard";
import { InlineConfirm } from "@/components/ui/InlineConfirm";
import { TrustedLenderBadge } from "@/components/ui/StatusBadges";
import type {
  AdminUserItem,
  AuthenticatedToolItem,
  EnrichedLoan,
} from "@/types/lendloop";
import { ShieldCheck, Trash2 } from "lucide-react";

export function AdminPanelTab({
  users,
  tools,
  loans,
  onToggleTrusted,
  onDeleteTool,
}: {
  users: AdminUserItem[] | undefined;
  tools: AuthenticatedToolItem[] | undefined;
  loans: EnrichedLoan[] | undefined;
  onToggleTrusted: (userId: Id<"users">, isTrusted: boolean) => void;
  onDeleteTool: (toolId: Id<"tools">) => Promise<void>;
}) {
  const [confirmingToolId, setConfirmingToolId] = useState<Id<"tools"> | null>(null);
  const [deletingToolId, setDeletingToolId] = useState<Id<"tools"> | null>(null);

  async function confirmDelete(toolId: Id<"tools">) {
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
        <h2 className="mb-3 text-lg font-semibold text-ink">Neighbors &amp; Trusted Lender status</h2>
        <div className="overflow-x-auto rounded-xl border border-stone-200 bg-surface shadow-sm">
          <table className="min-w-full divide-y divide-stone-200 text-sm">
            <thead className="bg-surface-muted text-left text-xs font-semibold text-ink-muted">
              <tr>
                <th scope="col" className="whitespace-nowrap px-4 py-3">Neighbor</th>
                <th scope="col" className="whitespace-nowrap px-4 py-3">Role</th>
                <th scope="col" className="whitespace-nowrap px-4 py-3">Trust badge</th>
                <th scope="col" className="whitespace-nowrap px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {(users ?? []).map((user) => (
                <tr key={user._id} className="hover:bg-stone-50/70">
                  <td className="px-4 py-3 font-medium text-ink">{user.displayName}</td>
                  <td className="px-4 py-3 capitalize text-ink-muted">{user.role}</td>
                  <td className="px-4 py-3">
                    {user.isTrustedLender ? (
                      <TrustedLenderBadge />
                    ) : (
                      <span className="text-xs text-stone-500">Standard</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => onToggleTrusted(user._id, !user.isTrustedLender)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-surface px-2.5 py-1 text-xs font-medium text-stone-700 transition hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine cursor-pointer"
                    >
                      <ShieldCheck className="h-3.5 w-3.5 text-pine" aria-hidden="true" />
                      {user.isTrustedLender ? "Remove trusted" : "Mark Trusted Lender"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <h2 className="mb-3 text-lg font-semibold text-ink">
          Manage all listings ({tools?.length ?? 0})
        </h2>
        {!tools || tools.length === 0 ? (
          <div className="rounded-xl border border-dashed border-stone-300 bg-surface p-8 text-center text-sm text-ink-muted">
            No tools listed yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {tools.map((tool) => (
              <div
                key={tool._id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-surface px-4 py-3 shadow-sm"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">{tool.name}</p>
                  <p className="text-xs text-ink-muted">
                    Owner: {tool.ownerDisplayName} • {tool.status}
                  </p>
                </div>

                {confirmingToolId === tool._id ? (
                  <InlineConfirm
                    question={`Remove “${tool.name}”?`}
                    cancelLabel="Cancel"
                    confirmLabel="Confirm remove"
                    pendingLabel="Removing..."
                    busy={deletingToolId === tool._id}
                    onCancel={() => setConfirmingToolId(null)}
                    onConfirm={() => confirmDelete(tool._id)}
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmingToolId(tool._id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-surface px-2.5 py-1 text-xs font-medium text-rose-800 transition hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-700 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <h2 className="mb-3 text-lg font-semibold text-ink">All loans ({loans?.length ?? 0})</h2>
        {!loans || loans.length === 0 ? (
          <div className="rounded-xl border border-dashed border-stone-300 bg-surface p-8 text-center text-sm text-ink-muted">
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
