"use client";

import { useState } from "react";
import { ToolCardShell } from "@/components/tools/ToolCardShell";
import {
  AvailabilityBadge,
  CategoryBadge,
  ConditionBadge,
} from "@/components/ui/StatusBadges";
import type { EditableTool, MyListingItem } from "@/types/lendloop";
import { Pencil, Plus, Trash2 } from "lucide-react";

export function MyListingsTab({
  listings,
  onAddTool,
  onEditTool,
  onDeleteTool,
}: {
  listings: MyListingItem[] | undefined;
  onAddTool: () => void;
  onEditTool: (tool: EditableTool) => void;
  onDeleteTool: (toolId: string) => Promise<void>;
}) {
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function handleConfirmDelete(toolId: string) {
    setDeletingId(toolId);
    try {
      await onDeleteTool(toolId);
    } finally {
      setDeletingId(null);
      setConfirmingId(null);
    }
  }

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold text-ink">My listings</h1>
        <button
          type="button"
          onClick={onAddTool}
          className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-surface px-3 py-1.5 text-xs font-medium text-ink shadow-sm transition hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add tool
        </button>
      </div>

      {!listings || listings.length === 0 ? (
        <div className="rounded-xl border border-dashed border-stone-300 bg-surface p-10 text-center">
          <p className="text-sm font-semibold text-ink">
            You haven’t listed any tools yet.
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Share a drill, ladder, or garden gear so neighbors can request to borrow it.
          </p>
          <button
            type="button"
            onClick={onAddTool}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-pine px-3.5 py-2 text-xs font-medium text-white shadow-sm transition hover:bg-pine-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            List your first tool
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {listings.map((tool) => {
            const isConfirming = confirmingId === tool._id;
            const isDeleting = deletingId === tool._id;
            return (
              <ToolCardShell
                key={tool._id}
                title={tool.name}
                headerRight={<AvailabilityBadge status={tool.status} />}
                badges={
                  <>
                    <CategoryBadge category={tool.category} />
                    <ConditionBadge condition={tool.condition} />
                  </>
                }
                body={tool.description}
                footer={
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {isConfirming ? (
                      <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-lg bg-rose-50 px-3 py-2">
                        <span className="text-xs font-medium text-rose-900">
                          Remove “{tool.name}”?
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => setConfirmingId(null)}
                            className="rounded-md border border-stone-300 bg-surface px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine disabled:opacity-50 cursor-pointer"
                          >
                            Keep
                          </button>
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => handleConfirmDelete(tool._id)}
                            className="rounded-md bg-rose-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-700 disabled:opacity-50 cursor-pointer"
                          >
                            {isDeleting ? "Removing..." : "Confirm delete"}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            onEditTool({
                              _id: tool._id,
                              name: tool.name,
                              category: tool.category,
                              condition: tool.condition,
                              description: tool.description,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-surface px-3 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmingId(tool._id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-surface px-3 py-1.5 text-xs font-medium text-rose-800 transition hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-700 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                }
              />
            );
          })}
        </div>
      )}
    </section>
  );
}
