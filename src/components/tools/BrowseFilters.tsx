"use client";

import { useId } from "react";
import { Search, X } from "lucide-react";

export type AvailabilityFilter = "all" | "available";

export function AvailabilityToggle({
  value,
  onChange,
}: {
  value: AvailabilityFilter;
  onChange: (value: AvailabilityFilter) => void;
}) {
  const options: Array<{ value: AvailabilityFilter; label: string; activeClass: string }> = [
    { value: "all", label: "All", activeClass: "text-ink" },
    { value: "available", label: "Available today", activeClass: "text-pine" },
  ];

  return (
    <div
      className="inline-flex rounded-lg border border-stone-200 bg-surface-muted p-0.5"
      role="group"
      aria-label="Filter by availability"
    >
      {options.map((option) => {
        const active = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            aria-pressed={active}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine cursor-pointer ${
              active ? `bg-surface shadow-sm ${option.activeClass}` : "text-ink-muted hover:text-ink"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function ToolSearchInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const inputId = useId();

  return (
    <div className="relative w-full sm:w-64">
      <label htmlFor={inputId} className="sr-only">
        Search neighborhood tools
      </label>
      <Search
        className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-stone-400"
        aria-hidden="true"
      />
      <input
        id={inputId}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search tools or gear..."
        className="w-full rounded-lg border border-stone-200 bg-surface py-1.5 pr-8 pl-9 text-sm text-ink transition focus:border-pine focus:outline-none focus:ring-2 focus:ring-pine/20"
      />
      {value.length > 0 && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="absolute top-1.5 right-1.5 rounded-md p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine cursor-pointer"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

/** Case-insensitive match against name and description. An empty query matches everything. */
export function matchesSearch(
  item: { name: string; description: string },
  query: string,
): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) {
    return true;
  }
  return (
    item.name.toLowerCase().includes(needle) ||
    item.description.toLowerCase().includes(needle)
  );
}
