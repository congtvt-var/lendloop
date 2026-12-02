"use client";

import { useState } from "react";
import type { Id } from "@convex/_generated/dataModel";
import { ToolCardShell } from "@/components/tools/ToolCardShell";
import { InlineConfirm } from "@/components/ui/InlineConfirm";
import {
  AvailabilityBadge,
  CategoryBadge,
  ConditionBadge,
} from "@/components/ui/StatusBadges";
import type { EditableTool, MyListingItem } from "@/types/lendloop";
import { Pencil, Plus, Trash2 } from "lucide-react";

const ACTION_BUTTON_CLASS =
  "inline-flex items-center gap-1 rounded-lg border bg-surface px-3 py-1.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 cursor-pointer";

export function MyListingsTab({
  listings,
  onAddTool,
  onEditTool,
  onDeleteTool,
}: {
  listings: MyListingItem[] | undefined;
  onAddTool: () => void;
  onEditTool: (tool: EditableTool) => void;
  onDeleteTool: (toolId: Id<"tools">) => Promise<void>;
}) {
  const [confirmingId, setConfirmingId] = useState<Id<"tools"> | null>(null);
  const [deletingId, setDeletingId] = useState<Id<"tools"> | null>(null);

  async function confirmDelete(toolId: Id<"tools">) {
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
          className={`${ACTION_BUTTON_CLASS} border-stone-300 text-ink shadow-sm hover:bg-stone-50 focus-visible:ring-pine`}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add tool
        </button>
      </div>

      {!listings || listings.length === 0 ? (
        <div className="rounded-xl border border-dashed border-stone-300 bg-surface p-10 text-center">
          <p className="text-sm font-semibold text-ink">You haven’t listed any tools yet.</p>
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
          {listings.map((tool) => (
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
                confirmingId === tool._id ? (
                  <InlineConfirm
                    question={`Remove “${tool.name}”?`}
                    cancelLabel="Keep"
                    confirmLabel="Confirm delete"
                    pendingLabel="Removing..."
                    busy={deletingId === tool._id}
                    onCancel={() => setConfirmingId(null)}
                    onConfirm={() => confirmDelete(tool._id)}
                  />
                ) : (
                  <div className="flex flex-wrap items-center justify-end gap-2">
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
                      className={`${ACTION_BUTTON_CLASS} border-stone-300 text-stone-700 hover:bg-stone-50 focus-visible:ring-pine`}
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingId(tool._id)}
                      className={`${ACTION_BUTTON_CLASS} border-rose-200 text-rose-800 hover:bg-rose-50 focus-visible:ring-rose-700`}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Delete
                    </button>
                  </div>
                )
              }
            />
          ))}
        </div>
      )}
    </section>
  );
}
