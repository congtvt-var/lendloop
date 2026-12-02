import type { ToolCategory } from "@convex/domain/types";
import { getInclusiveDaysBetween } from "@convex/lib/dates";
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

const CATEGORY_ICON_MAP: Record<ToolCategory, LucideIcon> = {
  power_tools: Hammer,
  garden: Sprout,
  kitchen: Utensils,
  camping: Tent,
  electronics: Plug,
  automotive: Car,
  other: Package,
};

export function getCategoryIcon(category: ToolCategory): LucideIcon {
  return CATEGORY_ICON_MAP[category];
}

export function formatLoanDurationLabel(
  startDate: string,
  endDate: string,
): string | null {
  const days = getInclusiveDaysBetween(startDate, endDate);
  if (days === null) {
    return null;
  }
  return days === 1 ? "Same-day loan" : `${days}-day loan`;
}

export function formatRelativeActivityTime(
  timestampMs: number,
  nowMs: number = Date.now(),
): string {
  const deltaSeconds = Math.max(0, Math.floor((nowMs - timestampMs) / 1000));
  if (deltaSeconds < 60) {
    return "just now";
  }
  const minutes = Math.floor(deltaSeconds / 60);
  if (minutes < 60) {
    return `${minutes} ${minutes === 1 ? "minute" : "minutes"} ago`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  }
  const days = Math.floor(hours / 24);
  return `${days} ${days === 1 ? "day" : "days"} ago`;
}
