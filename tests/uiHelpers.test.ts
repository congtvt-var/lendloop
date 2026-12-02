import { describe, expect, it } from "vitest";
import {
  formatLoanDurationLabel,
  getCategoryIcon,
  getInclusiveLoanDays,
} from "@/lib/uiHelpers";
import type { ToolCategory } from "@convex/domain/types";

describe("uiHelpers", () => {
  it("resolves an icon component for every tool category with fallback", () => {
    const categories: ToolCategory[] = [
      "power_tools",
      "garden",
      "kitchen",
      "camping",
      "electronics",
      "automotive",
      "other",
    ];
    for (const cat of categories) {
      expect(getCategoryIcon(cat)).toBeDefined();
    }
    expect(getCategoryIcon("unknown" as ToolCategory)).toBeDefined();
  });

  it("computes inclusive loan days and labels cleanly", () => {
    expect(getInclusiveLoanDays("2026-12-01", "2026-12-01")).toBe(1);
    expect(getInclusiveLoanDays("2026-12-01", "2026-12-03")).toBe(3);
    expect(getInclusiveLoanDays("2026-12-05", "2026-12-03")).toBeNull();
    expect(getInclusiveLoanDays("invalid", "2026-12-03")).toBeNull();

    expect(formatLoanDurationLabel("2026-12-01", "2026-12-01")).toBe("1 day");
    expect(formatLoanDurationLabel("2026-12-01", "2026-12-04")).toBe("4 days");
    expect(formatLoanDurationLabel("2026-12-05", "2026-12-01")).toBeNull();
  });
});
