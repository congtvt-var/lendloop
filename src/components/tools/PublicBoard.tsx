"use client";

import { SignInButton } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import { CategoryBadge } from "@/components/ui/StatusBadges";
import { Lock, Wrench } from "lucide-react";

export function PublicBoard() {
  const publicTools = useQuery(api.tools.listPublicAvailable);

  return (
    <div className="min-h-screen bg-stone-50">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-900 text-white">
              <Wrench className="h-4 w-4" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-zinc-900">
                LendLoop
              </span>
              <p className="text-xs text-zinc-500">
                Borrow what you need. Lend what you don’t.
              </p>
            </div>
          </div>

          <SignInButton mode="modal">
            <button
              type="button"
              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-zinc-800 cursor-pointer"
            >
              Sign in to lend or borrow
            </button>
          </SignInButton>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
              Available neighborhood tools
            </h1>
            <p className="mt-1 text-sm text-zinc-600">
              Sign in with your neighbor account to view tool details, list your own gear, or submit borrow requests.
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-stone-100 px-3 py-1 text-xs text-stone-600">
            <Lock className="h-3.5 w-3.5" />
            Owner details hidden until signed in
          </div>
        </div>

        {publicTools === undefined ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-24 animate-pulse rounded-xl border border-stone-200 bg-white p-5"
              />
            ))}
          </div>
        ) : publicTools.length === 0 ? (
          <div className="rounded-xl border border-dashed border-stone-300 bg-white p-10 text-center">
            <p className="text-sm font-medium text-zinc-800">
              No available tools listed right now.
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Sign in to be the first neighbor to list a tool!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {publicTools.map((tool) => (
              <div
                key={tool._id}
                className="flex flex-col justify-between rounded-xl border border-stone-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-base font-medium text-zinc-900">
                    {tool.name}
                  </h2>
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <CategoryBadge category={tool.category} />
                  <span className="text-xs font-medium text-emerald-700">
                    Available
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
