"use client";

import type { Id } from "@convex/_generated/dataModel";
import {
  TOOL_CATEGORIES,
  TOOL_CATEGORY_LABELS,
  type ToolCategory,
  type ToolCondition,
} from "@convex/domain/types";
import {
  AvailabilityBadge,
  CategoryBadge,
  ConditionBadge,
  TrustedLenderBadge,
} from "@/components/ui/StatusBadges";
import { Search } from "lucide-react";

export interface AuthenticatedToolItem {
  _id: string;
  name: string;
  category: ToolCategory;
  condition: ToolCondition;
  description: string;
  status: "available" | "borrowed";
  isOwner: boolean;
  ownerDisplayName: string;
  isOwnerTrustedLender: boolean;
}

export function BrowseToolsTab({
  tools,
  selectedCategory,
  onSelectCategory,
  searchQuery,
  onChangeSearch,
  onRequestBorrow,
}: {
  tools: AuthenticatedToolItem[] | undefined;
  selectedCategory: ToolCategory | "all";
  onSelectCategory: (category: ToolCategory | "all") => void;
  searchQuery: string;
  onChangeSearch: (query: string) => void;
  onRequestBorrow: (tool: { _id: Id<"tools">; name: string }) => void;
}) {
  const filtered = (tools ?? []).filter((tool) => {
    if (!searchQuery.trim()) {
      return true;
    }
    const q = searchQuery.toLowerCase();
    return (
      tool.name.toLowerCase().includes(q) ||
      tool.description.toLowerCase().includes(q)
    );
  });

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => onSelectCategory("all")}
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
              onClick={() => onSelectCategory(cat)}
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
            onChange={(e) => onChangeSearch(e.target.value)}
            placeholder="Search tools..."
            className="w-full rounded-lg border border-stone-200 bg-white py-1.5 pr-3 pl-9 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none"
          />
        </div>
      </div>

      {tools === undefined ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-44 animate-pulse rounded-xl border border-stone-200 bg-white p-5"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-stone-300 bg-white p-10 text-center text-sm text-zinc-500">
          No tools match your current filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((tool) => (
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
                    {tool.isOwnerTrustedLender && <TrustedLenderBadge />}
                  </div>

                  {!tool.isOwner && tool.status === "available" && (
                    <button
                      type="button"
                      onClick={() =>
                        onRequestBorrow({
                          _id: tool._id as Id<"tools">,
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
  );
}
