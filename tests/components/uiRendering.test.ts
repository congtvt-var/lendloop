import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  AvailabilityBadge,
  CategoryBadge,
  ConditionBadge,
  LoanStatusBadge,
  TrustedLenderBadge,
} from "@/components/ui/StatusBadges";
import { ModalShell } from "@/components/ui/ModalShell";
import { ToolCardShell } from "@/components/tools/ToolCardShell";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { InlineConfirm } from "@/components/ui/InlineConfirm";
import { LoanCard } from "@/components/loans/LoanCard";
import type { EnrichedLoan } from "@/types/lendloop";
import { testId } from "../helpers/inMemoryRepos";

vi.mock("convex/react", () => ({
  useMutation: () => vi.fn(async () => {}),
  useQuery: () => undefined,
}));

describe("UI component rendering & WCAG ARIA attributes", () => {
  it("renders accessible status badges and category icons", () => {
    const html = renderToStaticMarkup(
      createElement(
        "div",
        null,
        createElement(CategoryBadge, { category: "power_tools" }),
        createElement(ConditionBadge, { condition: "like_new" }),
        createElement(AvailabilityBadge, { status: "available" }),
        createElement(AvailabilityBadge, { status: "borrowed" }),
        createElement(LoanStatusBadge, { status: "approved", isOverdue: true }),
        createElement(LoanStatusBadge, { status: "cancelled" }),
        createElement(TrustedLenderBadge),
      ),
    );
    expect(html).toContain("Power Tools");
    expect(html).toContain("Like New");
    expect(html).toContain("Available");
    expect(html).toContain("Borrowed today");
    expect(html).toContain("Overdue");
    expect(html).toContain("cancelled");
    expect(html).toContain("Trusted Lender");
  });

  it("renders accessible dialog markup, inline confirm, brand logo, and tool card shell", () => {
    const modalHtml = renderToStaticMarkup(
      createElement(ModalShell, {
        title: "Edit tool listing",
        subtitle: "Drill",
        onClose: () => {},
        children: createElement("p", null, "Modal body"),
      }),
    );
    expect(modalHtml).toContain('role="dialog"');
    expect(modalHtml).toContain('aria-modal="true"');
    expect(modalHtml).toContain('aria-label="Close modal"');

    const cardHtml = renderToStaticMarkup(
      createElement(ToolCardShell, {
        title: "Ladder",
        footer: createElement(BrandLogo, { hideTaglineOnMobile: true }),
      }),
    );
    expect(cardHtml).toContain("Ladder");
    expect(cardHtml).toContain("LendLoop");

    const confirmHtml = renderToStaticMarkup(
      createElement(InlineConfirm, {
        question: "Remove Drill?",
        cancelLabel: "Keep",
        confirmLabel: "Confirm",
        pendingLabel: "Removing...",
        busy: false,
        onCancel: () => {},
        onConfirm: () => {},
      }),
    );
    expect(confirmHtml).toContain("Remove Drill?");
    expect(confirmHtml).toContain("Confirm");
  });

  it("renders contextual LoanCard actions across pending, future booking, active loan, and automation fallback", () => {
    const baseLoan: Omit<EnrichedLoan, "status" | "startDate" | "endDate"> = {
      _id: testId("loans", "l1"),
      toolId: testId("tools", "t1"),
      toolName: "Cordless Drill",
      lenderDisplayName: "Alice",
      isLenderTrusted: true,
      borrowerDisplayName: "Bob",
      automationEvents: [],
      createdAt: 1000,
    };

    const pendingBorrower = renderToStaticMarkup(
      createElement(LoanCard, {
        loan: {
          ...baseLoan,
          status: "pending",
          startDate: "2099-12-10",
          endDate: "2099-12-12",
        },
        perspective: "borrower",
      }),
    );
    expect(pendingBorrower).toContain("Withdraw");

    const futureLender = renderToStaticMarkup(
      createElement(LoanCard, {
        loan: {
          ...baseLoan,
          status: "approved",
          startDate: "2099-12-10",
          endDate: "2099-12-12",
          lastAutomationMessage: "Notification delivery failed",
          lastNotificationSentAt: Date.now() - 120_000,
        },
        perspective: "lender",
      }),
    );
    expect(futureLender).toContain("Cancel booking");
    expect(futureLender).not.toContain("Mark returned");
    expect(futureLender).toContain("Notification delivery failed");

    const activeLender = renderToStaticMarkup(
      createElement(LoanCard, {
        loan: {
          ...baseLoan,
          status: "approved",
          startDate: "2020-01-01",
          endDate: "2020-01-02",
        },
        perspective: "lender",
      }),
    );
    expect(activeLender).toContain("Mark returned");
    expect(activeLender).toContain("Overdue");
  });
});
