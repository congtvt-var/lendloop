import { TOOL_CATEGORIES, TOOL_CATEGORY_LABELS, type ToolCategory } from "@convex/domain/types";
import { FilterChip } from "@/components/ui/FilterChip";
import { getCategoryIcon } from "@/lib/categoryIcons";

export type CategorySelection = ToolCategory | "all";

/** "All categories" plus one chip per category, shared by the public and member boards. */
export function CategoryFilter({
  selected,
  onSelect,
  label,
}: {
  selected: CategorySelection;
  onSelect: (category: CategorySelection) => void;
  label: string;
}) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
      <FilterChip active={selected === "all"} onClick={() => onSelect("all")}>
        All categories
      </FilterChip>
      {TOOL_CATEGORIES.map((category) => {
        const Icon = getCategoryIcon(category);
        return (
          <FilterChip
            key={category}
            active={selected === category}
            onClick={() => onSelect(category)}
            icon={<Icon className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            {TOOL_CATEGORY_LABELS[category]}
          </FilterChip>
        );
      })}
    </div>
  );
}
