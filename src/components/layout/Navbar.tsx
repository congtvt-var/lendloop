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
  const tabs: Array<{
    id: DashboardTab;
    label: string;
    badgeCount?: number;
  }> = [
    { id: "browse", label: "Browse tools" },
    {
      id: "my-listings",
      label: "My listings",
      badgeCount: counts.myListings,
    },
    {
      id: "my-requests",
      label: "My requests",
      badgeCount: counts.myRequests,
    },
    {
      id: "incoming",
      label: "Incoming requests",
      badgeCount: counts.pendingIncoming > 0 ? counts.pendingIncoming : undefined,
    },
    ...(isAdmin ? [{ id: "admin" as const, label: "Admin" }] : []),
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#14532D] text-white shadow-sm">
            <Wrench className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <span className="text-lg font-bold tracking-tight text-stone-900">
              LendLoop
            </span>
            <p className="hidden text-xs text-stone-600 sm:block">
              Borrow what you need. Lend what you don’t.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3">
          {isTrustedLender && <TrustedLenderBadge />}
          {isAdmin && (
            <span className="inline-flex items-center gap-1 rounded-full bg-stone-900 px-2.5 py-0.5 text-xs font-semibold text-white">
              <Shield className="h-3 w-3" aria-hidden="true" />
              Admin
            </span>
          )}
          <button
            type="button"
            onClick={onClickListTool}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-3.5 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-[#166534] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-900 focus-visible:ring-offset-2 cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>List a tool</span>
          </button>
          <UserButton afterSignOutUrl="/" />
        </div>
      </div>

      <nav
        aria-label="Dashboard sections"
        role="tablist"
        className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 sm:px-6"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelectTab(tab.id)}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-900 cursor-pointer ${
                active
                  ? "border-[#14532D] text-[#14532D]"
                  : "border-transparent text-stone-600 hover:border-stone-300 hover:text-stone-900"
              }`}
            >
              <span>{tab.label}</span>
              {tab.badgeCount !== undefined && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                    active
                      ? "bg-emerald-900/10 text-[#14532D]"
                      : "bg-stone-100 text-stone-700"
                  }`}
                >
                  {tab.badgeCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
