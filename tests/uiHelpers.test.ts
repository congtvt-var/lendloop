import { describe, expect, it } from "vitest";
import type { ToolCategory } from "@convex/domain/types";
import {
  formatLoanDurationLabel,
  formatRelativeActivityTime,
  getCategoryIcon,
} from "@/lib/uiHelpers";

describe("uiHelpers", () => {
  it("resolves a Lucide icon component for every tool category", () => {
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
  });

  it("formats loan duration labels cleanly", () => {
    expect(formatLoanDurationLabel("2026-12-01", "2026-12-01")).toBe(
      "Same-day loan",
    );
    expect(formatLoanDurationLabel("2026-12-01", "2026-12-04")).toBe(
      "4-day loan",
    );
    expect(formatLoanDurationLabel("2026-12-05", "2026-12-01")).toBeNull();
    expect(formatLoanDurationLabel("bad", "2026-12-01")).toBeNull();
  });

  it("formats singular and plural relative automation timestamps", () => {
    const now = 1_796_000_000_000;
    expect(formatRelativeActivityTime(now - 20_000, now)).toBe("just now");
    expect(formatRelativeActivityTime(now - 60_000, now)).toBe("1 minute ago");
    expect(formatRelativeActivityTime(now - 5 * 60_000, now)).toBe(
      "5 minutes ago",
    );
    expect(formatRelativeActivityTime(now - 3_600_000, now)).toBe("1 hour ago");
    expect(formatRelativeActivityTime(now - 3 * 3_600_000, now)).toBe(
      "3 hours ago",
    );
    expect(formatRelativeActivityTime(now - 86_400_000, now)).toBe("1 day ago");
    expect(formatRelativeActivityTime(now - 2 * 86_400_000, now)).toBe(
      "2 days ago",
    );
    expect(typeof formatRelativeActivityTime(Date.now())).toBe("string");
  });
});
