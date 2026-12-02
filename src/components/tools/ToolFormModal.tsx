"use client";

import { useId, useState, type FormEvent } from "react";
import { useMutation } from "convex/react";
import { api } from "@convex/_generated/api";
import {
  TOOL_CATEGORIES,
  TOOL_CATEGORY_LABELS,
  TOOL_CONDITIONS,
  TOOL_CONDITION_LABELS,
  TOOL_DESCRIPTION_LIMITS,
  TOOL_NAME_LIMITS,
  type ToolCategory,
  type ToolCondition,
} from "@convex/domain/types";
import { ModalShell } from "@/components/ui/ModalShell";
import {
  INPUT_CLASS,
  PRIMARY_BUTTON_CLASS,
  SECONDARY_BUTTON_CLASS,
} from "@/components/ui/formStyles";
import { formatUserError } from "@/lib/formatError";
import type { EditableTool } from "@/types/lendloop";

export function ToolFormModal({
  initialTool,
  onClose,
}: {
  initialTool?: EditableTool;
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

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      if (initialTool) {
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
      title={initialTool ? "Edit tool listing" : "List a tool"}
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
              {name.length}/{TOOL_NAME_LIMITS.max}
            </span>
          </div>
          <input
            id={nameId}
            type="text"
            required
            autoFocus
            minLength={TOOL_NAME_LIMITS.min}
            maxLength={TOOL_NAME_LIMITS.max}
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
              {description.length}/{TOOL_DESCRIPTION_LIMITS.max}
            </span>
          </div>
          <textarea
            id={descriptionId}
            required
            minLength={TOOL_DESCRIPTION_LIMITS.min}
            maxLength={TOOL_DESCRIPTION_LIMITS.max}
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
            className={SECONDARY_BUTTON_CLASS}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className={PRIMARY_BUTTON_CLASS}
          >
            {submitting
              ? "Saving..."
              : initialTool
                ? "Save changes"
                : "Publish listing"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
