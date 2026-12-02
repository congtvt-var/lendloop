"use client";

import { useRef, type KeyboardEvent } from "react";
import { UserButton } from "@clerk/nextjs";
import { Plus, Shield } from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { PRIMARY_BUTTON_CLASS } from "@/components/ui/formStyles";
import { TrustedLenderBadge } from "@/components/ui/StatusBadges";
import type { DashboardTab } from "@/types/lendloop";

/** Shared with the dashboard panel so each tab is programmatically tied to its content. */
export const DASHBOARD_PANEL_ID = "dashboard-panel";

export function tabElementId(tab: DashboardTab): string {
  return `dashboard-tab-${tab}`;
}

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

  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  function focusTabAt(nextIndex: number) {
    onSelectTab(tabs[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      focusTabAt((index + 1) % tabs.length);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      focusTabAt((index - 1 + tabs.length) % tabs.length);
    } else if (event.key === "Home") {
      event.preventDefault();
      focusTabAt(0);
    } else if (event.key === "End") {
      event.preventDefault();
      focusTabAt(tabs.length - 1);
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-stone-200 bg-surface/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
        <div className="min-w-0 shrink-0">
          <BrandLogo hideTaglineOnMobile />
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {isTrustedLender && (
            <div className="hidden md:block">
              <TrustedLenderBadge />
            </div>
          )}
          {isAdmin && (
            <span className="hidden items-center gap-1 rounded-full bg-ink px-2.5 py-0.5 text-xs font-semibold text-white md:inline-flex">
              <Shield className="h-3 w-3" aria-hidden="true" />
              Admin
            </span>
          )}
          <button
            type="button"
            onClick={onClickListTool}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap ${PRIMARY_BUTTON_CLASS}`}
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
        {tabs.map((tab, index) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              id={tabElementId(tab.id)}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={DASHBOARD_PANEL_ID}
              tabIndex={active ? 0 : -1}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
              onClick={() => onSelectTab(tab.id)}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-pine cursor-pointer ${
                active
                  ? "border-pine text-pine"
                  : "border-transparent text-ink-muted hover:border-stone-300 hover:text-ink"
              }`}
            >
              <span>{tab.label}</span>
              {tab.badgeCount !== undefined && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                    active
                      ? "bg-pine/10 text-pine"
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
