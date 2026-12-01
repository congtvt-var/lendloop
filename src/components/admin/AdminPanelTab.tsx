"use client";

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
  onDeleteTool: (toolId: Id<"tools">, toolName: string) => void;
}) {
  return (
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
              {(users ?? []).map((u) => (
                <tr key={u._id}>
                  <td className="px-4 py-3 font-medium text-zinc-900">
                    {u.displayName}
                  </td>
                  <td className="px-4 py-3 capitalize text-zinc-600">{u.role}</td>
                  <td className="px-4 py-3">
                    {u.isTrustedLender ? (
                      <TrustedLenderBadge />
                    ) : (
                      <span className="text-xs text-zinc-400">Standard</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() =>
                        onToggleTrusted(u._id as Id<"users">, !u.isTrustedLender)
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
          {(tools ?? []).map((tool) => (
            <div
              key={tool._id}
              className="flex items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3 shadow-sm"
            >
              <div>
                <p className="text-sm font-medium text-zinc-900">{tool.name}</p>
                <p className="text-xs text-zinc-500">
                  Owner: {tool.ownerDisplayName} • {tool.status}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onDeleteTool(tool._id as Id<"tools">, tool.name)}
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
          All loans ({loans?.length ?? 0})
        </h2>
        {!loans || loans.length === 0 ? (
          <p className="text-sm text-zinc-500">No loans recorded.</p>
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
