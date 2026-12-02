"use client";

import { useMemo, useState } from "react";
import { SignInButton } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import { TOOL_CATEGORY_LABELS } from "@convex/domain/types";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { CategoryFilter, type CategorySelection } from "@/components/tools/CategoryFilter";
import { ToolCardShell } from "@/components/tools/ToolCardShell";
import { PRIMARY_BUTTON_CLASS, SECONDARY_BUTTON_CLASS } from "@/components/ui/formStyles";
import { CategoryBadge } from "@/components/ui/StatusBadges";
import { Lock } from "lucide-react";

const LOADING_PLACEHOLDER_COUNT = 3;

export function PublicBoard() {
  const publicTools = useQuery(api.tools.listPublicAvailable);
  const [selectedCategory, setSelectedCategory] = useState<CategorySelection>("all");

  const filteredTools = useMemo(() => {
    if (!publicTools) return undefined;
    if (selectedCategory === "all") return publicTools;
    return publicTools.filter((tool) => tool.category === selectedCategory);
  }, [publicTools, selectedCategory]);

  return (
    <div className="min-h-screen bg-canvas">
      <header className="border-b border-stone-200 bg-surface/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 sm:py-4">
          <BrandLogo hideTaglineOnMobile />
          <SignInButton mode="modal">
            <button
              type="button"
              className={`shrink-0 whitespace-nowrap ${PRIMARY_BUTTON_CLASS}`}
            >
              Sign in to lend or borrow
            </button>
          </SignInButton>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              Available neighborhood tools
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-ink-muted">
              Sign in with your neighbor account to inspect tool condition, list your own gear,
              or submit borrow requests.
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 self-start rounded-full border border-stone-200 bg-surface-muted px-3 py-1 text-xs font-medium text-stone-700 sm:self-auto">
            <Lock className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
            Owner details hidden until signed in
          </div>
        </div>

        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <CategoryFilter
            selected={selectedCategory}
            onSelect={setSelectedCategory}
            label="Filter public tools by category"
          />
          {filteredTools !== undefined && (
            <p className="text-xs font-medium tabular-nums text-ink-muted">
              {filteredTools.length} {filteredTools.length === 1 ? "tool" : "tools"} available
            </p>
          )}
        </div>

        {filteredTools === undefined ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: LOADING_PLACEHOLDER_COUNT }, (_, index) => (
              <div
                key={index}
                className="h-28 animate-pulse rounded-xl border border-stone-200 bg-surface p-5"
              />
            ))}
          </div>
        ) : filteredTools.length === 0 ? (
          <EmptyState
            categoryLabel={
              selectedCategory === "all" ? null : TOOL_CATEGORY_LABELS[selectedCategory]
            }
            onShowAll={() => setSelectedCategory("all")}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredTools.map((tool) => (
              <ToolCardShell
                key={tool._id}
                title={tool.name}
                footer={
                  <div className="flex items-center justify-between gap-2">
                    <CategoryBadge category={tool.category} />
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-pine">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-700" aria-hidden="true" />
                      Available
                    </span>
                  </div>
                }
              />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

function EmptyState({
  categoryLabel,
  onShowAll,
}: {
  categoryLabel: string | null;
  onShowAll: () => void;
}) {
  if (categoryLabel === null) {
    return (
      <div className="rounded-xl border border-dashed border-stone-300 bg-surface p-10 text-center">
        <p className="text-sm font-semibold text-ink">No available tools listed right now.</p>
        <p className="mt-1 text-xs text-ink-muted">
          Sign in to be the first neighbor to list a tool.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-dashed border-stone-300 bg-surface p-10 text-center">
      <p className="text-sm font-semibold text-ink">
        No {categoryLabel.toLowerCase()} available right now.
      </p>
      <p className="mt-1 text-xs text-ink-muted">
        Try another category, or sign in to see every listing and request future dates.
      </p>
      <button type="button" onClick={onShowAll} className={`mt-4 ${SECONDARY_BUTTON_CLASS}`}>
        Show all categories
      </button>
    </div>
  );
}
