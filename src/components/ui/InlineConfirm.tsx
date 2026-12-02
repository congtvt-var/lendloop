"use client";

/**
 * Inline destructive confirmation. It replaces a native `confirm()` dialog with an
 * in-place control that is keyboard-accessible and can show a pending state.
 */
export function InlineConfirm({
  question,
  cancelLabel,
  confirmLabel,
  pendingLabel,
  busy,
  onCancel,
  onConfirm,
}: {
  question: string;
  cancelLabel: string;
  confirmLabel: string;
  pendingLabel: string;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-lg bg-rose-50 px-3 py-2">
      <span className="text-xs font-medium text-rose-900">{question}</span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={busy}
          onClick={onCancel}
          className="rounded-md border border-stone-300 bg-surface px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine disabled:opacity-50 cursor-pointer"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onConfirm}
          className="rounded-md bg-rose-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-700 disabled:opacity-50 cursor-pointer"
        >
          {busy ? pendingLabel : confirmLabel}
        </button>
      </div>
    </div>
  );
}
