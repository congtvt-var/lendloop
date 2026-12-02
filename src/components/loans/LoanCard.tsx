"use client";

import { useState } from "react";
import { useMutation } from "convex/react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import {
  formatRelativeActivityTime,
  getTodayIsoDate,
  type LoanStatus,
} from "@convex/lib/validation";
import { formatUserError } from "@/lib/formatError";
import { formatLoanDurationLabel } from "@/lib/uiHelpers";
import {
  LoanStatusBadge,
  TrustedLenderBadge,
} from "@/components/ui/StatusBadges";
import { Bell, Calendar, Check, RotateCcw, X } from "lucide-react";

export interface EnrichedLoan {
  _id: string;
  toolId: string;
  toolName: string;
  startDate: string;
  endDate: string;
  note?: string;
  status: LoanStatus;
  lenderDisplayName: string;
  isLenderTrusted: boolean;
  borrowerDisplayName: string;
  lastNotificationSentAt?: number;
  lastReminderSentAt?: number;
  lastAutomationMessage?: string;
  automationEvents: {
    _id: string;
    eventType: string;
    summary: string;
    createdAt: number;
  }[];
  createdAt: number;
}

export function LoanCard({
  loan,
  perspective,
}: {
  loan: EnrichedLoan;
  perspective: "borrower" | "lender" | "admin";
}) {
  const decideRequest = useMutation(api.loans.decideRequest);
  const markReturned = useMutation(api.loans.markReturned);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const todayIso = getTodayIsoDate();
  const isOverdue = loan.status === "approved" && loan.endDate < todayIso;
  const durationLabel = formatLoanDurationLabel(loan.startDate, loan.endDate);

  async function handleDecide(decision: "approved" | "declined") {
    setBusyAction(decision);
    setError(null);
    try {
      await decideRequest({ loanId: loan._id as Id<"loans">, decision });
    } catch (err) {
      setError(formatUserError(err, "Action failed."));
    } finally {
      setBusyAction(null);
    }
  }

  async function handleReturn() {
    setBusyAction("returned");
    setError(null);
    try {
      await markReturned({ loanId: loan._id as Id<"loans"> });
    } catch (err) {
      setError(formatUserError(err, "Action failed."));
    } finally {
      setBusyAction(null);
    }
  }

  const latestEvent = loan.automationEvents[0];

  return (
    <article
      className={`rounded-xl border bg-white p-5 shadow-sm transition ${
        isOverdue ? "border-red-200 ring-1 ring-red-100" : "border-stone-200"
      }`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold text-stone-900">
              {loan.toolName}
            </h3>
            <LoanStatusBadge status={loan.status} isOverdue={isOverdue} />
            {durationLabel && (
              <span className="rounded-md bg-[#F5F3EE] px-2 py-0.5 text-[11px] font-medium text-stone-700 ring-1 ring-inset ring-stone-200">
                {durationLabel}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-600">
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Calendar className="h-3.5 w-3.5 text-stone-500" aria-hidden="true" />
              {loan.startDate} to {loan.endDate}
            </span>
            {perspective === "borrower" && (
              <span className="inline-flex items-center gap-1.5">
                Lender:{" "}
                <strong className="font-semibold text-stone-900">
                  {loan.lenderDisplayName}
                </strong>
                {loan.isLenderTrusted && <TrustedLenderBadge />}
              </span>
            )}
            {perspective === "lender" && (
              <span>
                Borrower:{" "}
                <strong className="font-semibold text-stone-900">
                  {loan.borrowerDisplayName}
                </strong>
              </span>
            )}
            {perspective === "admin" && (
              <span className="inline-flex flex-wrap items-center gap-1.5">
                <span>
                  Lender:{" "}
                  <strong className="font-semibold text-stone-900">
                    {loan.lenderDisplayName}
                  </strong>
                </span>
                {loan.isLenderTrusted && <TrustedLenderBadge />}
                <span className="text-stone-300" aria-hidden="true">
                  •
                </span>
                <span>
                  Borrower:{" "}
                  <strong className="font-semibold text-stone-900">
                    {loan.borrowerDisplayName}
                  </strong>
                </span>
              </span>
            )}
          </div>

          {loan.note && (
            <p className="mt-1.5 rounded-lg bg-[#FAF9F6] px-3 py-2 text-xs italic text-stone-700">
              “{loan.note}”
            </p>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {perspective === "lender" && loan.status === "pending" && (
            <>
              <button
                type="button"
                disabled={busyAction !== null}
                aria-busy={busyAction === "approved"}
                onClick={() => handleDecide("approved")}
                className="inline-flex items-center gap-1 rounded-lg bg-[#14532D] px-3 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-[#166534] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-900 focus-visible:ring-offset-1 disabled:opacity-50 cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                {busyAction === "approved" ? "Approving..." : "Approve"}
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                aria-busy={busyAction === "declined"}
                onClick={() => handleDecide("declined")}
                className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-900 disabled:opacity-50 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                {busyAction === "declined" ? "Declining..." : "Decline"}
              </button>
            </>
          )}

          {(perspective === "lender" || perspective === "admin") &&
            loan.status === "approved" && (
              <button
                type="button"
                disabled={busyAction !== null}
                aria-busy={busyAction === "returned"}
                onClick={handleReturn}
                className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-stone-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-900 focus-visible:ring-offset-1 disabled:opacity-50 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                {busyAction === "returned" ? "Updating..." : "Mark returned"}
              </button>
            )}
        </div>
      </div>

      {(latestEvent || loan.lastReminderSentAt || loan.lastNotificationSentAt) && (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-stone-100 pt-2.5 text-xs text-stone-600">
          {loan.lastReminderSentAt ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-amber-800">
              <Bell className="h-3.5 w-3.5" aria-hidden="true" />
              Reminder sent {formatRelativeActivityTime(loan.lastReminderSentAt)}
            </span>
          ) : latestEvent ? (
            <span className="inline-flex items-center gap-1.5">
              <Bell className="h-3.5 w-3.5 text-stone-400" aria-hidden="true" />
              {latestEvent.summary}{" "}
              {formatRelativeActivityTime(latestEvent.createdAt)}
            </span>
          ) : null}
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-800"
        >
          {error}
        </p>
      )}
    </article>
  );
}
