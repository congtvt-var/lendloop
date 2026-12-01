import {
  TOOL_CATEGORY_LABELS,
  TOOL_CONDITION_LABELS,
  type LoanStatus,
  type ToolCategory,
  type ToolCondition,
} from "@convex/lib/validation";
import { ShieldCheck } from "lucide-react";

export function CategoryBadge({ category }: { category: ToolCategory }) {
  return (
    <span className="inline-flex items-center rounded-md bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-700 ring-1 ring-inset ring-stone-200">
      {TOOL_CATEGORY_LABELS[category] ?? category}
    </span>
  );
}

export function ConditionBadge({ condition }: { condition: ToolCondition }) {
  return (
    <span className="inline-flex items-center rounded-md bg-zinc-50 px-2 py-0.5 text-xs font-medium text-zinc-600 ring-1 ring-inset ring-zinc-200">
      {TOOL_CONDITION_LABELS[condition] ?? condition}
    </span>
  );
}

export function AvailabilityBadge({
  status,
}: {
  status: "available" | "borrowed";
}) {
  if (status === "available") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
        Available
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-600/20">
      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
      Borrowed
    </span>
  );
}

const LOAN_STATUS_STYLES: Record<LoanStatus, string> = {
  pending: "bg-sky-50 text-sky-700 ring-sky-600/20",
  approved: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  declined: "bg-rose-50 text-rose-700 ring-rose-600/20",
  returned: "bg-stone-100 text-stone-700 ring-stone-300",
};

export function LoanStatusBadge({
  status,
  isOverdue,
}: {
  status: LoanStatus;
  isOverdue?: boolean;
}) {
  if (isOverdue) {
    return (
      <span className="inline-flex items-center rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700 ring-1 ring-inset ring-red-600/30">
        Overdue
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ring-1 ring-inset ${LOAN_STATUS_STYLES[status]}`}
    >
      {status}
    </span>
  );
}

export function TrustedLenderBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700 ring-1 ring-inset ring-indigo-600/20">
      <ShieldCheck className="h-3.5 w-3.5" />
      Trusted Lender
    </span>
  );
}
