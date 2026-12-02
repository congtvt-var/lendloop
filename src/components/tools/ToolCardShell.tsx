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
    <article className="flex flex-col justify-between rounded-xl border border-stone-200 bg-surface p-5 shadow-sm transition hover:border-stone-300 hover:shadow-md">
      <div>
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-base font-semibold leading-snug text-ink">
            {title}
          </h2>
          {headerRight}
        </div>
        {badges && <div className="mt-2.5 flex flex-wrap gap-1.5">{badges}</div>}
        {body && (
          <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-ink-muted">
            {body}
          </p>
        )}
      </div>

      <div className="mt-4 border-t border-stone-100 pt-3">{footer}</div>
    </article>
  );
}
