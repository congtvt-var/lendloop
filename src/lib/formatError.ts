/**
 * Strips Convex RPC wrapper prefixes (e.g. "[CONVEX M(...)] Uncaught Error: ")
 * so UI forms display concise domain error messages.
 */
export function formatUserError(err: unknown, fallback: string): string {
  if (!(err instanceof Error) || !err.message.trim()) {
    return fallback;
  }
  const cleaned = err.message
    .replace(/^\[CONVEX[^\]]*\]\s*/i, "")
    .replace(/^(?:Server Error\s*)?Uncaught (?:Error|[A-Za-z]+Error):\s*/i, "")
    .trim();
  return cleaned || fallback;
}
