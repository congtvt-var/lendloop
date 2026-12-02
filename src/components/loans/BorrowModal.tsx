"use client";

import { useId, useState, type FormEvent } from "react";
import { useMutation } from "convex/react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { getLocalTodayIsoDate } from "@convex/domain/dates";
import { BORROW_NOTE_LIMITS } from "@convex/domain/types";
import { ModalShell } from "@/components/ui/ModalShell";
import {
  INPUT_CLASS,
  PRIMARY_BUTTON_CLASS,
  SECONDARY_BUTTON_CLASS,
} from "@/components/ui/formStyles";
import { formatUserError } from "@/lib/formatError";
import { formatLoanDurationLabel } from "@/lib/format";
import { CalendarDays } from "lucide-react";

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
  const todayIso = getLocalTodayIsoDate();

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
          <div className="flex items-center gap-2 rounded-lg border border-stone-200 bg-surface-muted px-3 py-2 text-xs font-medium text-stone-700">
            <CalendarDays className="h-3.5 w-3.5 text-pine" aria-hidden="true" />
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
              {note.length}/{BORROW_NOTE_LIMITS.max}
            </span>
          </div>
          <textarea
            id={noteId}
            rows={2}
            maxLength={BORROW_NOTE_LIMITS.max}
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
            className={SECONDARY_BUTTON_CLASS}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className={PRIMARY_BUTTON_CLASS}
          >
            {submitting ? "Submitting..." : "Send request"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
