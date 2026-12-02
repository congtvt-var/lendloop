"use client";

import { useEffect, useState } from "react";
import { useMutation } from "convex/react";
import { api } from "@convex/_generated/api";
import { getLocalTodayIsoDate } from "@convex/domain/dates";
import {
  LoanStatusBadge,
  TrustedLenderBadge,
} from "@/components/ui/StatusBadges";
import { formatUserError } from "@/lib/formatError";
import {
  formatLoanDurationLabel,
  formatRelativeActivityTime,
} from "@/lib/format";
import type { EnrichedLoan } from "@/types/lendloop";
import { Bell, Calendar, Check, RotateCcw, X } from "lucide-react";

type PendingLoanAction = "approved" | "declined" | "returned" | "cancelled";

export function LoanCard({
  loan,
  perspective,
}: {
  loan: EnrichedLoan;
  perspective: "borrower" | "lender" | "admin";
}) {
  const decideRequest = useMutation(api.loans.decideRequest);
  const cancelRequest = useMutation(api.loans.cancelRequest);
  const markReturned = useMutation(api.loans.markReturned);
  const [pendingAction, setPendingAction] =
    useState<PendingLoanAction | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
  }, [loan.status]);

  const todayIso = getLocalTodayIsoDate();
  const isOverdue = loan.status === "approved" && loan.endDate < todayIso;
  const isFutureBooking = loan.status === "approved" && loan.startDate > todayIso;
  const durationLabel = formatLoanDurationLabel(loan.startDate, loan.endDate);

  async function runLoanAction(action: PendingLoanAction) {
    setPendingAction(action);
    setError(null);
    try {
      if (action === "returned") {
        await markReturned({ loanId: loan._id });
      } else if (action === "cancelled") {
        await cancelRequest({ loanId: loan._id });
      } else {
        await decideRequest({ loanId: loan._id, decision: action });
      }
    } catch (err) {
      setError(formatUserError(err, "Action failed."));
    } finally {
      setPendingAction(null);
    }
  }

  const isBusy = pendingAction !== null;
  const latestEvent = loan.automationEvents[0];

  return (
    <article
      className={`rounded-xl border bg-surface p-5 shadow-sm transition ${
        isOverdue ? "border-red-200 ring-1 ring-red-100" : "border-stone-200"
      }`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold text-ink">
              {loan.toolName}
            </h3>
            <LoanStatusBadge status={loan.status} isOverdue={isOverdue} />
            {durationLabel && (
              <span className="rounded-md bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-stone-700 ring-1 ring-inset ring-stone-200">
                {durationLabel}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Calendar className="h-3.5 w-3.5 text-stone-500" aria-hidden="true" />
              {loan.startDate} to {loan.endDate}
            </span>
            {perspective === "borrower" && (
              <span className="inline-flex items-center gap-1.5">
                Lender:{" "}
                <strong className="font-semibold text-ink">
                  {loan.lenderDisplayName}
                </strong>
                {loan.isLenderTrusted && <TrustedLenderBadge />}
              </span>
            )}
            {perspective === "lender" && (
              <span>
                Borrower:{" "}
                <strong className="font-semibold text-ink">
                  {loan.borrowerDisplayName}
                </strong>
              </span>
            )}
            {perspective === "admin" && (
              <span className="inline-flex flex-wrap items-center gap-1.5">
                <span>
                  Lender:{" "}
                  <strong className="font-semibold text-ink">
                    {loan.lenderDisplayName}
                  </strong>
                </span>
                {loan.isLenderTrusted && <TrustedLenderBadge />}
                <span className="text-stone-300" aria-hidden="true">
                  •
                </span>
                <span>
                  Borrower:{" "}
                  <strong className="font-semibold text-ink">
                    {loan.borrowerDisplayName}
                  </strong>
                </span>
              </span>
            )}
          </div>

          {loan.note && (
            <p className="mt-1.5 rounded-lg bg-canvas px-3 py-2 text-xs italic text-stone-700">
              “{loan.note}”
            </p>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {perspective === "borrower" &&
            (loan.status === "pending" || isFutureBooking) && (
              <button
                type="button"
                disabled={isBusy}
                aria-busy={pendingAction === "cancelled"}
                onClick={() => runLoanAction("cancelled")}
                className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-surface px-3 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine disabled:opacity-50 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                {pendingAction === "cancelled"
                  ? "Cancelling..."
                  : loan.status === "pending"
                    ? "Withdraw"
                    : "Cancel booking"}
              </button>
            )}

          {perspective === "lender" && loan.status === "pending" && (
            <>
              <button
                type="button"
                disabled={isBusy}
                aria-busy={pendingAction === "approved"}
                onClick={() => runLoanAction("approved")}
                className="inline-flex items-center gap-1 rounded-lg bg-pine px-3 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-pine-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine focus-visible:ring-offset-1 disabled:opacity-50 cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                {pendingAction === "approved" ? "Approving..." : "Approve"}
              </button>
              <button
                type="button"
                disabled={isBusy}
                aria-busy={pendingAction === "declined"}
                onClick={() => runLoanAction("declined")}
                className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-surface px-3 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine disabled:opacity-50 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                {pendingAction === "declined" ? "Declining..." : "Decline"}
              </button>
            </>
          )}

          {(perspective === "lender" || perspective === "admin") &&
            loan.status === "approved" &&
            (isFutureBooking ? (
              <button
                type="button"
                disabled={isBusy}
                aria-busy={pendingAction === "cancelled"}
                onClick={() => runLoanAction("cancelled")}
                className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-surface px-3 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine disabled:opacity-50 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                {pendingAction === "cancelled"
                  ? "Cancelling..."
                  : "Cancel booking"}
              </button>
            ) : (
              <button
                type="button"
                disabled={isBusy}
                aria-busy={pendingAction === "returned"}
                onClick={() => runLoanAction("returned")}
                className="inline-flex items-center gap-1 rounded-lg bg-ink px-3 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-stone-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine focus-visible:ring-offset-1 disabled:opacity-50 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                {pendingAction === "returned" ? "Updating..." : "Mark returned"}
              </button>
            ))}
        </div>
      </div>

      {(loan.lastReminderSentAt || latestEvent || loan.lastAutomationMessage) && (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-stone-100 pt-2.5 text-xs text-ink-muted">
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
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <Bell className="h-3.5 w-3.5 text-stone-400" aria-hidden="true" />
              {loan.lastAutomationMessage}
              {loan.lastNotificationSentAt
                ? ` ${formatRelativeActivityTime(loan.lastNotificationSentAt)}`
                : ""}
            </span>
          )}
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
