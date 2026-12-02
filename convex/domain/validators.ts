import { v, type VLiteral } from "convex/values";
import {
  LOAN_STATUSES,
  TOOL_CATEGORIES,
  TOOL_CONDITIONS,
  USER_ROLES,
} from "./types";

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
