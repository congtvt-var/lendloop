import type { ReactNode } from "react";

/** Pill-shaped toggle used for category filters. `aria-pressed` exposes its state. */
export function FilterChip({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine cursor-pointer ${
        active
          ? "bg-pine text-white shadow-sm"
          : "border border-stone-200 bg-surface text-stone-700 hover:bg-stone-100"
      }`}
    >
      {icon}
      {children}
    </button>
  );
}
