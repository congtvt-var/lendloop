import { describe, expect, it } from "vitest";
import { TOOL_CATEGORIES } from "@convex/domain/types";
import { getCategoryIcon } from "@/lib/categoryIcons";

describe("getCategoryIcon", () => {
  it("resolves an icon component for every tool category", () => {
    for (const category of TOOL_CATEGORIES) {
      expect(getCategoryIcon(category)).toBeDefined();
    }
  });
});
