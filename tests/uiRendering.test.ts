import { describe, expect, it } from "vitest";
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
        createElement(TrustedLenderBadge),
      ),
    );
    expect(html).toContain("Power Tools");
    expect(html).toContain("Like New");
    expect(html).toContain("Available");
    expect(html).toContain("Borrowed today");
    expect(html).toContain("Overdue");
    expect(html).toContain("Trusted Lender");
  });

  it("renders accessible dialog markup, brand logo, and tool card shell", () => {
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
  });
});
