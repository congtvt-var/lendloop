"use client";

import { useId, useState, type FormEvent } from "react";
import { useMutation } from "convex/react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { getTodayIsoDate } from "@convex/lib/validation";
import { ModalShell } from "@/components/ui/ModalShell";
import { formatUserError } from "@/lib/formatError";
import { formatLoanDurationLabel } from "@/lib/uiHelpers";
import { CalendarDays } from "lucide-react";

const INPUT_CLASS =
  "mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 transition focus:border-emerald-900 focus:outline-none focus:ring-2 focus:ring-emerald-900/15";

export function BorrowModal({
  toolId,
  toolName,
  onClose,
}: {
  toolId: Id<"tools">;
  toolName: string;
  onClose: () => void;
}) {
  const requestBorrow = useMutation(api.loans.requestBorrow);
  const todayIso = getTodayIsoDate();

  const startDateId = useId();
  const endDateId = useId();
  const noteId = useId();

  const [startDate, setStartDate] = useState(todayIso);
  const [endDate, setEndDate] = useState(todayIso);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const durationLabel = formatLoanDurationLabel(startDate, endDate);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await requestBorrow({
        toolId,
        startDate,
        endDate,
        note: note.trim() || undefined,
      });
      onClose();
    } catch (err) {
      setError(formatUserError(err, "Failed to send borrow request."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ModalShell
      title="Request to borrow"
      subtitle={toolName}
      busy={submitting}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor={startDateId}
              className="block text-xs font-semibold text-stone-700"
            >
              Start date
            </label>
            <input
              id={startDateId}
              type="date"
              required
              autoFocus
              min={todayIso}
              value={startDate}
              onChange={(e) => {
                const next = e.target.value;
                setStartDate(next);
                if (endDate < next) {
                  setEndDate(next);
                }
              }}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label
              htmlFor={endDateId}
              className="block text-xs font-semibold text-stone-700"
            >
              Return date
            </label>
            <input
              id={endDateId}
              type="date"
              required
              min={startDate}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
        </div>

        {durationLabel && (
          <div className="flex items-center gap-2 rounded-lg border border-stone-200 bg-[#F5F3EE] px-3 py-2 text-xs font-medium text-stone-700">
            <CalendarDays
              className="h-3.5 w-3.5 text-emerald-900"
              aria-hidden="true"
            />
            <span>{durationLabel}</span>
          </div>
        )}

        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor={noteId}
              className="block text-xs font-semibold text-stone-700"
            >
              Note to neighbor (optional)
            </label>
            <span className="text-[11px] tabular-nums text-stone-500">
              {note.length}/280
            </span>
          </div>
          <textarea
            id={noteId}
            rows={2}
            maxLength={280}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Picking up Saturday morning and returning Sunday evening."
            className={INPUT_CLASS}
          />
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800"
          >
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 transition hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-900 disabled:opacity-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-[#14532D] px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-[#166534] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-900 focus-visible:ring-offset-2 disabled:opacity-50 cursor-pointer"
          >
            {submitting ? "Submitting..." : "Send request"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
