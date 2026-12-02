import { ValidationError } from "./errors";
import {
  BORROW_NOTE_LIMITS,
  TOOL_DESCRIPTION_LIMITS,
  TOOL_NAME_LIMITS,
} from "./types";

export interface TextLimits {
  readonly min: number;
  readonly max: number;
}

/** Trims and checks length. Returns the trimmed value so callers never store raw input. */
export function assertNonEmptyText(
  value: string,
  fieldName: string,
  limits: TextLimits,
): string {
  const trimmed = value.trim();
  if (trimmed.length < limits.min || trimmed.length > limits.max) {
    throw new ValidationError(
      `${fieldName} must be between ${limits.min} and ${limits.max} characters.`,
    );
  }
  return trimmed;
}

export function normalizeToolFields(input: {
  name: string;
  description: string;
}): { name: string; description: string } {
  return {
    name: assertNonEmptyText(input.name, "Tool name", TOOL_NAME_LIMITS),
    description: assertNonEmptyText(
      input.description,
      "Description",
      TOOL_DESCRIPTION_LIMITS,
    ),
  };
}

/** A blank note is treated as no note. */
export function normalizeBorrowNote(note: string | undefined): string | undefined {
  if (note === undefined || note.trim() === "") {
    return undefined;
  }
  return assertNonEmptyText(note, "Borrow note", BORROW_NOTE_LIMITS);
}
