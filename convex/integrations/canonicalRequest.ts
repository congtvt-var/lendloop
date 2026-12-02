/**
 * Canonical string for signing an HTTP request whose parameters must not be
 * tampered with (for example `?today=YYYY-MM-DD`).
 *
 * Format: `${METHOD}:${path}` plus `?k=v&...` when there is a query string.
 * Rules, which the n8n workflows must mirror exactly:
 *   - method is upper-cased
 *   - parameters are sorted by name, then by value, in UTF-16 code-unit order
 *   - the query is re-encoded with URLSearchParams (space becomes "+")
 *
 * Comparison uses `<` rather than `localeCompare`. Locale-aware collation
 * differs between runtimes, and a signature must not depend on the runtime.
 */
export function buildCanonicalHttpRequest(method: string, requestUrl: string): string {
  const url = new URL(requestUrl);
  const entries = Array.from(url.searchParams.entries()).sort(compareEntries);
  const query =
    entries.length > 0 ? `?${new URLSearchParams(entries).toString()}` : "";
  return `${method.toUpperCase()}:${url.pathname}${query}`;
}

function compareStrings(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

function compareEntries(
  [keyA, valueA]: [string, string],
  [keyB, valueB]: [string, string],
): number {
  return compareStrings(keyA, keyB) || compareStrings(valueA, valueB);
}
