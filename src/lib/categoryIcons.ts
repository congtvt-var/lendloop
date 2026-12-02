import type { ToolCategory } from "@convex/domain/types";
import {
  Car,
  Hammer,
  Package,
  Plug,
  Sprout,
  Tent,
  Utensils,
  type LucideIcon,
} from "lucide-react";

/** Typed as a total map, so adding a category without an icon fails to compile. */
const CATEGORY_ICONS: Record<ToolCategory, LucideIcon> = {
  power_tools: Hammer,
  garden: Sprout,
  kitchen: Utensils,
  camping: Tent,
  electronics: Plug,
  automotive: Car,
  other: Package,
};

export function getCategoryIcon(category: ToolCategory): LucideIcon {
  return CATEGORY_ICONS[category];
}
