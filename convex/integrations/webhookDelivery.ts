/**
 * Outbound webhook delivery policy. This module takes `fetch` and `sleep` as
 * dependencies, so the retry rules can be tested without a network.
 */

export const WEBHOOK_MAX_ATTEMPTS = 3;
const BASE_BACKOFF_MS = 500;

export type DeliveryResult =
  | { delivered: true; attempts: number }
  | { delivered: false; attempts: number; reason: string };

export interface DeliveryDependencies {
  fetch: typeof fetch;
  sleep: (ms: number) => Promise<void>;
}

/**
 * 429 and 5xx mean "try again later". Other 4xx responses are permanent: the
 * request is wrong, and retrying it three times only adds load.
 */
export function isRetryableStatus(status: number): boolean {
  return status === 429 || status >= 500;
}

/** Exponential backoff: 500ms, 1000ms, 2000ms, ... */
export function backoffDelayMs(attempt: number): number {
  return BASE_BACKOFF_MS * 2 ** (attempt - 1);
}

export async function deliverWebhook(params: {
  url: string;
  body: string;
  headers: Record<string, string>;
  deps: DeliveryDependencies;
  maxAttempts?: number;
}): Promise<DeliveryResult> {
  const { url, body, headers, deps } = params;
  const maxAttempts = params.maxAttempts ?? WEBHOOK_MAX_ATTEMPTS;
  let reason = "Unknown error";

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const response = await deps.fetch(url, { method: "POST", headers, body });
      if (response.ok) {
        return { delivered: true, attempts: attempt };
      }
      reason = `HTTP ${response.status} ${response.statusText}`.trim();
      if (!isRetryableStatus(response.status)) {
        return { delivered: false, attempts: attempt, reason };
      }
    } catch (err) {
      reason = err instanceof Error ? err.message : "Network error";
    }

    if (attempt < maxAttempts) {
      await deps.sleep(backoffDelayMs(attempt));
    }
  }

  return { delivered: false, attempts: maxAttempts, reason };
}
