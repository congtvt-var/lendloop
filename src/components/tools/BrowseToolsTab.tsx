"use client";

import { useState } from "react";
import type { Id } from "@convex/_generated/dataModel";
import {
  AvailabilityToggle,
  matchesSearch,
  ToolSearchInput,
  type AvailabilityFilter,
} from "@/components/tools/BrowseFilters";
import { CategoryFilter, type CategorySelection } from "@/components/tools/CategoryFilter";
import { ToolCardShell } from "@/components/tools/ToolCardShell";
import {
  AvailabilityBadge,
  CategoryBadge,
  ConditionBadge,
  TrustedLenderBadge,
} from "@/components/ui/StatusBadges";
import type { AuthenticatedToolItem } from "@/types/lendloop";

export function BrowseToolsTab({
  tools,
  selectedCategory,
  onSelectCategory,
  searchQuery,
  onChangeSearch,
  onRequestBorrow,
}: {
  tools: AuthenticatedToolItem[] | undefined;
  selectedCategory: CategorySelection;
  onSelectCategory: (category: CategorySelection) => void;
  searchQuery: string;
  onChangeSearch: (query: string) => void;
  onRequestBorrow: (tool: { _id: Id<"tools">; name: string }) => void;
}) {
  const [availability, setAvailability] = useState<AvailabilityFilter>("all");

  const filtered = (tools ?? []).filter(
    (tool) =>
      (availability === "all" || tool.status === "available") &&
      matchesSearch(tool, searchQuery),
  );

  const hasActiveFilters =
    selectedCategory !== "all" || searchQuery.trim() !== "" || availability !== "all";

  function resetFilters() {
    onSelectCategory("all");
    onChangeSearch("");
    setAvailability("all");
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <CategoryFilter
          selected={selectedCategory}
          onSelect={onSelectCategory}
          label="Filter tools by category"
        />
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <AvailabilityToggle value={availability} onChange={setAvailability} />
          <ToolSearchInput value={searchQuery} onChange={onChangeSearch} />
        </div>
      </div>

      {tools === undefined ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-44 animate-pulse rounded-xl border border-stone-200 bg-surface p-5"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-stone-300 bg-surface p-10 text-center">
          <p className="text-sm font-semibold text-ink">No tools match your current filter.</p>
          <p className="mt-1 text-xs text-ink-muted">
            Try clearing your search or showing all categories and availability.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 rounded-lg border border-stone-300 bg-surface px-3.5 py-1.5 text-xs font-medium text-ink transition hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </div>
      ) : (
        <>
          <p className="text-xs font-medium tabular-nums text-ink-muted">
            Showing {filtered.length} {filtered.length === 1 ? "tool" : "tools"}
          </p>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((tool) => (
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
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
                      <span>
                        By{" "}
                        <strong className="font-semibold text-ink">
                          {tool.isOwner ? "You" : tool.ownerDisplayName}
                        </strong>
                      </span>
                      {tool.isOwnerTrustedLender && <TrustedLenderBadge />}
                    </div>

                    {!tool.isOwner && (
                      <button
                        type="button"
                        onClick={() => onRequestBorrow({ _id: tool._id, name: tool.name })}
                        className="shrink-0 rounded-lg bg-pine px-3 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-pine-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine focus-visible:ring-offset-1 cursor-pointer"
                      >
                        {tool.status === "borrowed" ? "Book future dates" : "Request borrow"}
                      </button>
                    )}
                  </div>
                }
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
