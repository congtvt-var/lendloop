"use client";

import { useId, useState } from "react";
import {
  TOOL_CATEGORIES,
  TOOL_CATEGORY_LABELS,
  type ToolCategory,
} from "@convex/domain/types";
import { ToolCardShell } from "@/components/tools/ToolCardShell";
import {
  AvailabilityBadge,
  CategoryBadge,
  ConditionBadge,
  TrustedLenderBadge,
} from "@/components/ui/StatusBadges";
import { getCategoryIcon } from "@/lib/uiHelpers";
import type { AuthenticatedToolItem } from "@/types/lendloop";
import { Search, X } from "lucide-react";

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
  onRequestBorrow: (tool: { _id: string; name: string }) => void;
}) {
  const searchInputId = useId();
  const [availabilityFilter, setAvailabilityFilter] = useState<
    "all" | "available"
  >("all");

  const filtered = (tools ?? []).filter((tool) => {
    if (availabilityFilter === "available" && tool.status !== "available") {
      return false;
    }
    if (!searchQuery.trim()) {
      return true;
    }
    const q = searchQuery.toLowerCase();
    return (
      tool.name.toLowerCase().includes(q) ||
      tool.description.toLowerCase().includes(q)
    );
  });

  const hasActiveFilters =
    selectedCategory !== "all" ||
    searchQuery.trim().length > 0 ||
    availabilityFilter !== "all";

  function handleResetFilters() {
    onSelectCategory("all");
    onChangeSearch("");
    setAvailabilityFilter("all");
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          className="flex flex-wrap gap-1.5"
          role="group"
          aria-label="Filter tools by category"
        >
          <button
            type="button"
            onClick={() => onSelectCategory("all")}
            aria-pressed={selectedCategory === "all"}
            className={`rounded-full px-3 py-1.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine cursor-pointer ${
              selectedCategory === "all"
                ? "bg-pine text-white shadow-sm"
                : "border border-stone-200 bg-surface text-stone-700 hover:bg-stone-100"
            }`}
          >
            All categories
          </button>
          {TOOL_CATEGORIES.map((cat) => {
            const Icon = getCategoryIcon(cat);
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => onSelectCategory(cat)}
                aria-pressed={active}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine cursor-pointer ${
                  active
                    ? "bg-pine text-white shadow-sm"
                    : "border border-stone-200 bg-surface text-stone-700 hover:bg-stone-100"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {TOOL_CATEGORY_LABELS[cat]}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div
            className="inline-flex rounded-lg border border-stone-200 bg-surface-muted p-0.5"
            role="group"
            aria-label="Filter by availability"
          >
            <button
              type="button"
              onClick={() => setAvailabilityFilter("all")}
              aria-pressed={availabilityFilter === "all"}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine cursor-pointer ${
                availabilityFilter === "all"
                  ? "bg-surface text-ink shadow-sm"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setAvailabilityFilter("available")}
              aria-pressed={availabilityFilter === "available"}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine cursor-pointer ${
                availabilityFilter === "available"
                  ? "bg-surface text-pine shadow-sm"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              Available today
            </button>
          </div>

          <div className="relative w-full sm:w-64">
            <label htmlFor={searchInputId} className="sr-only">
              Search neighborhood tools
            </label>
            <Search
              className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-stone-400"
              aria-hidden="true"
            />
            <input
              id={searchInputId}
              type="search"
              value={searchQuery}
              onChange={(e) => onChangeSearch(e.target.value)}
              placeholder="Search tools or gear..."
              className="w-full rounded-lg border border-stone-200 bg-surface py-1.5 pr-8 pl-9 text-sm text-ink transition focus:border-pine focus:outline-none focus:ring-2 focus:ring-pine/20"
            />
            {searchQuery.length > 0 && (
              <button
                type="button"
                onClick={() => onChangeSearch("")}
                aria-label="Clear search"
                className="absolute top-1.5 right-1.5 rounded-md p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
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
          <p className="text-sm font-semibold text-ink">
            No tools match your current filter.
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Try clearing your search or showing all categories and availability.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-4 rounded-lg border border-stone-300 bg-surface px-3.5 py-1.5 text-xs font-medium text-ink transition hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between text-xs font-medium text-ink-muted">
            <span className="tabular-nums">
              Showing {filtered.length}{" "}
              {filtered.length === 1 ? "tool" : "tools"}
            </span>
          </div>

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
                        onClick={() =>
                          onRequestBorrow({
                            _id: tool._id,
                            name: tool.name,
                          })
                        }
                        className="shrink-0 rounded-lg bg-pine px-3 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-pine-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine focus-visible:ring-offset-1 cursor-pointer"
                      >
                        {tool.status === "borrowed"
                          ? "Book future dates"
                          : "Request borrow"}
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
