"use client";

import { useState } from "react";
import type { Id } from "@convex/_generated/dataModel";
import type { ToolCategory, ToolCondition } from "@convex/domain/types";
import {
  AvailabilityBadge,
  CategoryBadge,
  ConditionBadge,
} from "@/components/ui/StatusBadges";
import { Pencil, Plus, Trash2 } from "lucide-react";

export interface MyListingItem {
  _id: string;
  name: string;
  category: ToolCategory;
  condition: ToolCondition;
  description: string;
  status: "available" | "borrowed";
}

export function MyListingsTab({
  listings,
  onAddTool,
  onEditTool,
  onDeleteTool,
}: {
  listings: MyListingItem[] | undefined;
  onAddTool: () => void;
  onEditTool: (tool: {
    _id: Id<"tools">;
    name: string;
    category: ToolCategory;
    condition: ToolCondition;
    description: string;
  }) => void;
  onDeleteTool: (toolId: Id<"tools">) => Promise<void>;
}) {
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function handleConfirmDelete(toolId: Id<"tools">) {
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
        <h1 className="text-lg font-semibold text-stone-900">My listings</h1>
        <button
          type="button"
          onClick={onAddTool}
          className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 shadow-sm transition hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-900 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add tool
        </button>
      </div>

      {!listings || listings.length === 0 ? (
        <div className="rounded-xl border border-dashed border-stone-300 bg-white p-10 text-center">
          <p className="text-sm font-semibold text-stone-800">
            You haven’t listed any tools yet.
          </p>
          <p className="mt-1 text-xs text-stone-600">
            Share a drill, ladder, or garden gear so neighbors can request to borrow it.
          </p>
          <button
            type="button"
            onClick={onAddTool}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-3.5 py-2 text-xs font-medium text-white shadow-sm transition hover:bg-[#166534] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-900 cursor-pointer"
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
              <article
                key={tool._id}
                className="flex flex-col justify-between rounded-xl border border-stone-200 bg-white p-5 shadow-sm transition hover:border-stone-300"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-base font-semibold text-stone-900">
                      {tool.name}
                    </h2>
                    <AvailabilityBadge status={tool.status} />
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    <CategoryBadge category={tool.category} />
                    <ConditionBadge condition={tool.condition} />
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-stone-600">
                    {tool.description}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-stone-100 pt-3">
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
                          className="rounded-md border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-900 disabled:opacity-50 cursor-pointer"
                        >
                          Keep
                        </button>
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() =>
                            handleConfirmDelete(tool._id as Id<"tools">)
                          }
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
                            _id: tool._id as Id<"tools">,
                            name: tool.name,
                            category: tool.category,
                            condition: tool.condition,
                            description: tool.description,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-900 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmingId(tool._id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-800 transition hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-700 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Delete
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
