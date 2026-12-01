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
import { LoanStatusBadge, TrustedLenderBadge } from "@/components/ui/StatusBadges";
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
    <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold text-zinc-900">
              {loan.toolName}
            </h3>
            <LoanStatusBadge status={loan.status} isOverdue={isOverdue} />
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-600">
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5 text-zinc-400" />
              {loan.startDate} to {loan.endDate}
            </span>
            {perspective === "borrower" && (
              <span className="inline-flex items-center gap-1.5">
                Lender: <strong className="font-medium text-zinc-800">{loan.lenderDisplayName}</strong>
                {loan.isLenderTrusted && <TrustedLenderBadge />}
              </span>
            )}
            {perspective === "lender" && (
              <span>
                Borrower: <strong className="font-medium text-zinc-800">{loan.borrowerDisplayName}</strong>
              </span>
            )}
            {perspective === "admin" && (
              <span className="inline-flex flex-wrap items-center gap-1.5">
                <span>
                  Lender: <strong className="font-medium text-zinc-800">{loan.lenderDisplayName}</strong>
                </span>
                {loan.isLenderTrusted && <TrustedLenderBadge />}
                <span className="text-zinc-300">•</span>
                <span>
                  Borrower: <strong className="font-medium text-zinc-800">{loan.borrowerDisplayName}</strong>
                </span>
              </span>
            )}
          </div>

          {loan.note && (
            <p className="mt-1.5 text-xs italic text-zinc-600">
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
                onClick={() => handleDecide("approved")}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" />
                Approve
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => handleDecide("declined")}
                className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-stone-50 disabled:opacity-50 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                Decline
              </button>
            </>
          )}

          {(perspective === "lender" || perspective === "admin") &&
            loan.status === "approved" && (
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={handleReturn}
                className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Mark returned
              </button>
            )}
        </div>
      </div>

      {/* Bonus: Display recent n8n automation activity on each loan */}
      {(latestEvent || loan.lastReminderSentAt || loan.lastNotificationSentAt) && (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-stone-100 pt-2.5 text-xs text-zinc-500">
          {loan.lastReminderSentAt ? (
            <span className="inline-flex items-center gap-1 text-amber-700">
              <Bell className="h-3.5 w-3.5" />
              Reminder sent {formatRelativeActivityTime(loan.lastReminderSentAt)}
            </span>
          ) : latestEvent ? (
            <span className="inline-flex items-center gap-1">
              <Bell className="h-3.5 w-3.5 text-zinc-400" />
              {latestEvent.summary} {formatRelativeActivityTime(latestEvent.createdAt)}
            </span>
          ) : null}
        </div>
      )}

      {error && (
        <p className="mt-2 rounded-lg bg-rose-50 px-3 py-1.5 text-xs text-rose-700">
          {error}
        </p>
      )}
    </div>
  );
}
