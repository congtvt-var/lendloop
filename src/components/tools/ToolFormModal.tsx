"use client";

import { useId, useState, type FormEvent } from "react";
import { useMutation } from "convex/react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import {
  TOOL_CATEGORIES,
  TOOL_CATEGORY_LABELS,
  TOOL_CONDITIONS,
  TOOL_CONDITION_LABELS,
  type ToolCategory,
  type ToolCondition,
} from "@convex/lib/validation";
import { ModalShell } from "@/components/ui/ModalShell";
import { formatUserError } from "@/lib/formatError";

interface InitialToolValues {
  _id: Id<"tools">;
  name: string;
  category: ToolCategory;
  condition: ToolCondition;
  description: string;
}

const INPUT_CLASS =
  "mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 transition focus:border-emerald-900 focus:outline-none focus:ring-2 focus:ring-emerald-900/15";

export function ToolFormModal({
  initialTool,
  onClose,
}: {
  initialTool?: InitialToolValues;
  onClose: () => void;
}) {
  const createTool = useMutation(api.tools.create);
  const updateTool = useMutation(api.tools.update);

  const nameId = useId();
  const categoryId = useId();
  const conditionId = useId();
  const descriptionId = useId();

  const [name, setName] = useState(initialTool?.name ?? "");
  const [category, setCategory] = useState<ToolCategory>(
    initialTool?.category ?? "power_tools",
  );
  const [condition, setCondition] = useState<ToolCondition>(
    initialTool?.condition ?? "good",
  );
  const [description, setDescription] = useState(
    initialTool?.description ?? "",
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isEditing = Boolean(initialTool);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      if (isEditing && initialTool) {
        await updateTool({
          toolId: initialTool._id,
          name,
          category,
          condition,
          description,
        });
      } else {
        await createTool({
          name,
          category,
          condition,
          description,
        });
      }
      onClose();
    } catch (err) {
      setError(formatUserError(err, "Failed to save tool."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ModalShell
      title={isEditing ? "Edit tool listing" : "List a tool"}
      subtitle="Visible only to signed-in neighborhood members"
      busy={submitting}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor={nameId}
              className="block text-xs font-semibold text-stone-700"
            >
              Tool name
            </label>
            <span className="text-[11px] tabular-nums text-stone-500">
              {name.length}/80
            </span>
          </div>
          <input
            id={nameId}
            type="text"
            required
            autoFocus
            minLength={2}
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. DeWalt 20V Cordless Drill"
            className={INPUT_CLASS}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor={categoryId}
              className="block text-xs font-semibold text-stone-700"
            >
              Category
            </label>
            <select
              id={categoryId}
              value={category}
              onChange={(e) => setCategory(e.target.value as ToolCategory)}
              className={INPUT_CLASS}
            >
              {TOOL_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {TOOL_CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor={conditionId}
              className="block text-xs font-semibold text-stone-700"
            >
              Condition
            </label>
            <select
              id={conditionId}
              value={condition}
              onChange={(e) => setCondition(e.target.value as ToolCondition)}
              className={INPUT_CLASS}
            >
              {TOOL_CONDITIONS.map((cond) => (
                <option key={cond} value={cond}>
                  {TOOL_CONDITION_LABELS[cond]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor={descriptionId}
              className="block text-xs font-semibold text-stone-700"
            >
              Short description
            </label>
            <span className="text-[11px] tabular-nums text-stone-500">
              {description.length}/400
            </span>
          </div>
          <textarea
            id={descriptionId}
            required
            minLength={5}
            maxLength={400}
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Includes charger and two batteries. Great for weekend shelving or deck repairs."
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
            {submitting
              ? "Saving..."
              : isEditing
                ? "Save changes"
                : "Publish listing"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
