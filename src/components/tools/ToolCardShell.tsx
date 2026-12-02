import type { ReactNode } from "react";

interface ToolCardShellProps {
  title: string;
  headerRight?: ReactNode;
  badges?: ReactNode;
  body?: ReactNode;
  footer: ReactNode;
}

/**
 * Shared card layout used across public, browse, and owner-listing views.
 */
export function ToolCardShell({
  title,
  headerRight,
  badges,
  body,
  footer,
}: ToolCardShellProps) {
  return (
    <article className="flex min-w-0 flex-col justify-between rounded-xl border border-stone-200 bg-surface p-5 shadow-sm transition hover:border-stone-300 hover:shadow-md">
      <div className="min-w-0">
        <div className="flex items-start justify-between gap-2">
          <h2 className="min-w-0 break-words text-base font-semibold leading-snug text-ink">
            {title}
          </h2>
          {headerRight && <div className="shrink-0">{headerRight}</div>}
        </div>
        {badges && <div className="mt-2.5 flex flex-wrap gap-1.5">{badges}</div>}
        {body && (
          <p className="mt-3 line-clamp-3 break-words text-sm leading-relaxed text-ink-muted">
            {body}
          </p>
        )}
      </div>

      <div className="mt-4 border-t border-stone-100 pt-3">{footer}</div>
    </article>
  );
}
