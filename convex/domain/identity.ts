export interface IdentityNameClaims {
  name?: string;
  givenName?: string;
  nickname?: string;
}

/**
 * Public display name for other neighbors. Email is never used, not even its
 * local part, because that would expose contact details to every signed-in user.
 */
export function derivePublicDisplayName(claims: IdentityNameClaims): string {
  return (
    claims.name?.trim() ||
    claims.givenName?.trim() ||
    claims.nickname?.trim() ||
    "Neighbor"
  );
}
