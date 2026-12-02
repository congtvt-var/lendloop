import { ValidationError } from "../domain/errors";

export function assertNonEmptyText(
  value: string,
  fieldName: string,
  minLength: number,
  maxLength: number,
): string {
  const trimmed = value.trim();
  if (trimmed.length < minLength || trimmed.length > maxLength) {
    throw new ValidationError(
      `${fieldName} must be between ${minLength} and ${maxLength} characters.`,
    );
  }
  return trimmed;
}

export interface ClerkIdentityLike {
  subject: string;
  name?: string;
  givenName?: string;
  nickname?: string;
  email?: string;
}

/**
 * Derives a neighbor-friendly display name without leaking email addresses or
 * email local-parts to other signed-in users.
 */
export function derivePublicDisplayName(identity: {
  name?: string;
  givenName?: string;
  nickname?: string;
}): string {
  return (
    identity.name?.trim() ||
    identity.givenName?.trim() ||
    identity.nickname?.trim() ||
    "Neighbor"
  );
}
