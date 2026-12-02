import type { ToolCategory } from "@convex/domain/types";
import { isValidIsoDate } from "@convex/lib/validation";
import {
  Car,
  Cpu,
  Hammer,
  Sprout,
  Tent,
  Utensils,
  Wrench,
  type LucideIcon,
} from "lucide-react";

const CATEGORY_ICONS: Record<ToolCategory, LucideIcon> = {
  power_tools: Hammer,
  garden: Sprout,
  kitchen: Utensils,
  camping: Tent,
  electronics: Cpu,
  automotive: Car,
  other: Wrench,
};

export function getCategoryIcon(category: ToolCategory): LucideIcon {
  return CATEGORY_ICONS[category] ?? Wrench;
}

/**
 * Calculates inclusive loan day count for valid YYYY-MM-DD bounds.
 * Returns null if dates are incomplete or inverted.
 */
export function getInclusiveLoanDays(
  startDate: string,
  endDate: string,
): number | null {
  if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) {
    return null;
  }
  if (endDate < startDate) {
    return null;
  }
  const startMs = Date.parse(`${startDate}T00:00:00.000Z`);
  const endMs = Date.parse(`${endDate}T00:00:00.000Z`);
  return Math.round((endMs - startMs) / (1000 * 60 * 60 * 24)) + 1;
}

export function formatLoanDurationLabel(
  startDate: string,
  endDate: string,
): string | null {
  const days = getInclusiveLoanDays(startDate, endDate);
  if (days === null) {
    return null;
  }
  return `${days} ${days === 1 ? "day" : "days"}`;
}
