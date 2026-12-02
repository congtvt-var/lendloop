"use client";

import { useMemo, useState } from "react";
import { SignInButton } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import {
  TOOL_CATEGORIES,
  TOOL_CATEGORY_LABELS,
  type ToolCategory,
} from "@convex/domain/types";
import { CategoryBadge } from "@/components/ui/StatusBadges";
import { getCategoryIcon } from "@/lib/uiHelpers";
import { Lock, Wrench } from "lucide-react";

export function PublicBoard() {
  const publicTools = useQuery(api.tools.listPublicAvailable);
  const [selectedCategory, setSelectedCategory] = useState<
    ToolCategory | "all"
  >("all");

  const filteredTools = useMemo(() => {
    if (!publicTools) return undefined;
    if (selectedCategory === "all") return publicTools;
    return publicTools.filter((tool) => tool.category === selectedCategory);
  }, [publicTools, selectedCategory]);

  return (
    <div className="min-h-screen bg-[#FAF9F6]">
      <header className="border-b border-stone-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#14532D] text-white shadow-sm">
              <Wrench className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-stone-900">
                LendLoop
              </span>
              <p className="text-xs text-stone-600">
                Borrow what you need. Lend what you don’t.
              </p>
            </div>
          </div>

          <SignInButton mode="modal">
            <button
              type="button"
              className="rounded-lg bg-[#14532D] px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-[#166534] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-900 focus-visible:ring-offset-2 cursor-pointer"
            >
              Sign in to lend or borrow
            </button>
          </SignInButton>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">
              Available neighborhood tools
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-stone-600">
              Sign in with your neighbor account to inspect tool condition, list
              your own gear, or submit borrow requests.
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 self-start rounded-full border border-stone-200 bg-[#F5F3EE] px-3 py-1 text-xs font-medium text-stone-700 sm:self-auto">
            <Lock className="h-3.5 w-3.5 text-stone-600" aria-hidden="true" />
            Owner details hidden until signed in
          </div>
        </div>

        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div
            className="flex flex-wrap gap-1.5"
            role="group"
            aria-label="Filter public tools by category"
          >
            <button
              type="button"
              onClick={() => setSelectedCategory("all")}
              aria-pressed={selectedCategory === "all"}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-900 cursor-pointer ${
                selectedCategory === "all"
                  ? "bg-[#14532D] text-white shadow-sm"
                  : "border border-stone-200 bg-white text-stone-700 hover:bg-stone-100"
              }`}
            >
              All categories
            </button>
            {TOOL_CATEGORIES.map((category) => {
              const Icon = getCategoryIcon(category);
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-900 cursor-pointer ${
                    active
                      ? "bg-[#14532D] text-white shadow-sm"
                      : "border border-stone-200 bg-white text-stone-700 hover:bg-stone-100"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {TOOL_CATEGORY_LABELS[category]}
                </button>
              );
            })}
          </div>

          {filteredTools !== undefined && (
            <p className="text-xs font-medium tabular-nums text-stone-600">
              {filteredTools.length}{" "}
              {filteredTools.length === 1 ? "tool" : "tools"} available
            </p>
          )}
        </div>

        {filteredTools === undefined ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-28 animate-pulse rounded-xl border border-stone-200 bg-white p-5"
              />
            ))}
          </div>
        ) : filteredTools.length === 0 ? (
          <div className="rounded-xl border border-dashed border-stone-300 bg-white p-10 text-center">
            <p className="text-sm font-semibold text-stone-800">
              {selectedCategory === "all"
                ? "No available tools listed right now."
                : `No ${TOOL_CATEGORY_LABELS[selectedCategory].toLowerCase()} available right now.`}
            </p>
            <p className="mt-1 text-xs text-stone-600">
              {selectedCategory === "all"
                ? "Sign in to be the first neighbor to list a tool."
                : "Try viewing another category or sign in to check upcoming returns."}
            </p>
            {selectedCategory !== "all" && (
              <button
                type="button"
                onClick={() => setSelectedCategory("all")}
                className="mt-4 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 transition hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-900 cursor-pointer"
              >
                Show all categories
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredTools.map((tool) => (
              <article
                key={tool._id}
                className="flex flex-col justify-between rounded-xl border border-stone-200 bg-white p-5 shadow-sm transition hover:border-stone-300 hover:shadow-md"
              >
                <h2 className="text-base font-semibold leading-snug text-stone-900">
                  {tool.name}
                </h2>
                <div className="mt-4 flex items-center justify-between gap-2 pt-3 border-t border-stone-100">
                  <CategoryBadge category={tool.category} />
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-900">
                    <span
                      className="h-1.5 w-1.5 rounded-full bg-emerald-700"
                      aria-hidden="true"
                    />
                    Available
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
