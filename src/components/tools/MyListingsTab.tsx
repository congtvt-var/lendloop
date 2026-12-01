"use client";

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
  onDeleteTool: (toolId: Id<"tools">, toolName: string) => void;
}) {
  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold text-zinc-900">My listings</h1>
        <button
          type="button"
          onClick={onAddTool}
          className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-stone-50 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          Add tool
        </button>
      </div>

      {!listings || listings.length === 0 ? (
        <div className="rounded-xl border border-dashed border-stone-300 bg-white p-10 text-center text-sm text-zinc-500">
          You haven’t listed any tools yet. Click “List a tool” to share with neighbors.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {listings.map((tool) => (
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
                <p className="mt-3 text-sm text-zinc-600">{tool.description}</p>
              </div>

              <div className="mt-4 flex justify-end gap-2 border-t border-stone-100 pt-3">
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
                  className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-stone-50 cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onDeleteTool(tool._id as Id<"tools">, tool.name)
                  }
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
  );
}
