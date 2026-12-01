"use client";

import { UserButton } from "@clerk/nextjs";
import { Plus, Shield, Wrench } from "lucide-react";
import { TrustedLenderBadge } from "@/components/ui/StatusBadges";

export type DashboardTab =
  | "browse"
  | "my-listings"
  | "my-requests"
  | "incoming"
  | "admin";

export function Navbar({
  isAdmin,
  isTrustedLender,
  activeTab,
  onSelectTab,
  onClickListTool,
  counts,
}: {
  isAdmin: boolean;
  isTrustedLender: boolean;
  activeTab: DashboardTab;
  onSelectTab: (tab: DashboardTab) => void;
  onClickListTool: () => void;
  counts: {
    myListings: number;
    myRequests: number;
    pendingIncoming: number;
  };
}) {
  const tabs: Array<{ id: DashboardTab; label: string }> = [
    { id: "browse", label: "Browse tools" },
    { id: "my-listings", label: `My listings (${counts.myListings})` },
    { id: "my-requests", label: `My requests (${counts.myRequests})` },
    {
      id: "incoming",
      label: `Incoming requests${counts.pendingIncoming > 0 ? ` (${counts.pendingIncoming})` : ""}`,
    },
    ...(isAdmin ? [{ id: "admin" as const, label: "Admin" }] : []),
  ];

  return (
    <header className="border-b border-stone-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-900 text-white">
            <Wrench className="h-4 w-4" />
          </div>
          <div>
            <span className="text-lg font-bold tracking-tight text-zinc-900">
              LendLoop
            </span>
            <p className="hidden text-xs text-zinc-500 sm:block">
              Borrow what you need. Lend what you don’t.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {isTrustedLender && <TrustedLenderBadge />}
          {isAdmin && (
            <span className="inline-flex items-center gap-1 rounded-full bg-zinc-900 px-2.5 py-0.5 text-xs font-medium text-white">
              <Shield className="h-3 w-3" />
              Admin
            </span>
          )}
          <button
            type="button"
            onClick={onClickListTool}
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-zinc-800 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            List a tool
          </button>
          <UserButton afterSignOutUrl="/" />
        </div>
      </div>

      <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 sm:px-6">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition cursor-pointer ${
                active
                  ? "border-zinc-900 text-zinc-900"
                  : "border-transparent text-zinc-500 hover:border-stone-300 hover:text-zinc-800"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
