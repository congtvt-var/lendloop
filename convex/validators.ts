import { v, type VLiteral } from "convex/values";
import {
  LOAN_EVENT_TYPES,
  LOAN_STATUSES,
  TOOL_CATEGORIES,
  TOOL_CONDITIONS,
  USER_ROLES,
} from "./domain/types";

/**
 * Builds a `v.union` of literals from a domain constant, so Convex validators
 * can never drift from the domain enums. The cast only narrows the tuple shape.
 */
function literalUnion<T extends string>(values: readonly [T, ...T[]]) {
  const members = values.map((item) => v.literal(item)) as [
    VLiteral<T, "required">,
    ...VLiteral<T, "required">[],
  ];
  return v.union(...members);
}

export const categoryValidator = literalUnion(TOOL_CATEGORIES);
export const conditionValidator = literalUnion(TOOL_CONDITIONS);
export const loanStatusValidator = literalUnion(LOAN_STATUSES);
export const userRoleValidator = literalUnion(USER_ROLES);
export const loanEventTypeValidator = literalUnion(LOAN_EVENT_TYPES);
