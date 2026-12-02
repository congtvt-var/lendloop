import { describe, expect, it, vi } from "vitest";
import {
  backoffDelayMs,
  deliverWebhook,
  isRetryableStatus,
  WEBHOOK_MAX_ATTEMPTS,
} from "@convex/integrations/webhookDelivery";

function response(status: number, statusText = ""): Response {
  return new Response(null, { status, statusText });
}

const params = {
  url: "https://n8n.example/webhook/lendloop",
  body: "{}",
  headers: { "Content-Type": "application/json" },
};

describe("webhook retry policy", () => {
  it("retries 429 and 5xx only", () => {
    expect(isRetryableStatus(429)).toBe(true);
    expect(isRetryableStatus(500)).toBe(true);
    expect(isRetryableStatus(503)).toBe(true);
    expect(isRetryableStatus(400)).toBe(false);
    expect(isRetryableStatus(401)).toBe(false);
    expect(isRetryableStatus(404)).toBe(false);
  });

  it("backs off exponentially from 500ms", () => {
    expect([1, 2, 3].map(backoffDelayMs)).toEqual([500, 1000, 2000]);
  });
});

describe("deliverWebhook", () => {
  it("returns on the first 2xx without sleeping", async () => {
    const fetchFn = vi.fn(async () => response(200));
    const sleep = vi.fn(async () => {});
    const result = await deliverWebhook({ ...params, deps: { fetch: fetchFn, sleep } });
    expect(result).toEqual({ delivered: true, attempts: 1 });
    expect(sleep).not.toHaveBeenCalled();
  });

  it("sends a POST with the given body and headers", async () => {
    const fetchFn = vi.fn(async () => response(204));
    await deliverWebhook({ ...params, deps: { fetch: fetchFn, sleep: async () => {} } });
    expect(fetchFn).toHaveBeenCalledWith(params.url, {
      method: "POST",
      headers: params.headers,
      body: params.body,
    });
  });

  it("recovers after transient 5xx responses", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(response(503))
      .mockResolvedValueOnce(response(200));
    const sleep = vi.fn(async () => {});
    const result = await deliverWebhook({ ...params, deps: { fetch: fetchFn, sleep } });
    expect(result).toEqual({ delivered: true, attempts: 2 });
    expect(sleep).toHaveBeenCalledWith(500);
  });

  it("does not retry a permanent 4xx failure", async () => {
    const fetchFn = vi.fn(async () => response(401, "Unauthorized"));
    const sleep = vi.fn(async () => {});
    const result = await deliverWebhook({ ...params, deps: { fetch: fetchFn, sleep } });
    expect(result).toEqual({
      delivered: false,
      attempts: 1,
      reason: "HTTP 401 Unauthorized",
    });
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(sleep).not.toHaveBeenCalled();
  });

  it("gives up after the maximum attempts on repeated network errors", async () => {
    const fetchFn = vi.fn(async () => {
      throw new Error("socket hang up");
    });
    const sleep = vi.fn(async (_ms: number) => {});
    const result = await deliverWebhook({ ...params, deps: { fetch: fetchFn, sleep } });
    expect(result).toEqual({ delivered: false, attempts: WEBHOOK_MAX_ATTEMPTS, reason: "socket hang up" });
    expect(fetchFn).toHaveBeenCalledTimes(WEBHOOK_MAX_ATTEMPTS);
    // Sleeps between attempts only, never after the final one.
    expect(sleep.mock.calls.map(([ms]) => ms)).toEqual([500, 1000]);
  });

  it("reports a non-Error thrown value as a network error", async () => {
    const fetchFn = vi.fn(async () => {
      throw "boom";
    });
    const result = await deliverWebhook({
      ...params,
      maxAttempts: 1,
      deps: { fetch: fetchFn, sleep: async () => {} },
    });
    expect(result).toEqual({ delivered: false, attempts: 1, reason: "Network error" });
  });

  it("returns the last 5xx reason when retries are exhausted", async () => {
    const fetchFn = vi.fn(async () => response(502, "Bad Gateway"));
    const result = await deliverWebhook({
      ...params,
      maxAttempts: 2,
      deps: { fetch: fetchFn, sleep: async () => {} },
    });
    expect(result).toEqual({ delivered: false, attempts: 2, reason: "HTTP 502 Bad Gateway" });
  });

  it("uses a generic reason when a status line is empty", async () => {
    const fetchFn = vi.fn(async () => response(400));
    const result = await deliverWebhook({ ...params, deps: { fetch: fetchFn, sleep: async () => {} } });
    expect(result).toEqual({ delivered: false, attempts: 1, reason: "HTTP 400" });
  });
});
