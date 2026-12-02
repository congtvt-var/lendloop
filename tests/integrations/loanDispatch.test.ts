import { describe, expect, it, vi } from "vitest";
import { dispatchLoanNotification, type DispatchDependencies } from "@convex/integrations/loanDispatch";
import { WebhookSigner } from "@convex/integrations/hmac";
import { testId } from "../helpers/inMemoryRepos";

const loanId = testId("loans", "1");
const context = {
  loanId,
  toolName: "Drill",
  status: "pending" as const,
  startDate: "2026-12-10",
  endDate: "2026-12-12",
  lenderDisplayName: "Alice",
  borrowerDisplayName: "Bob",
};

function makeDeps(overrides: Partial<DispatchDependencies> = {}) {
  const recorded: Array<Parameters<DispatchDependencies["recordOutcome"]>[0]> = [];
  const logged: string[] = [];
  const deps: DispatchDependencies = {
    loadContext: async () => context,
    recordOutcome: async (record) => {
      recorded.push(record);
    },
    env: { webhookUrl: "https://n8n.example/hook", webhookSecret: "dispatch_secret_for_tests" },
    logError: (message) => logged.push(message),
    fetch: vi.fn(async () => new Response(null, { status: 200 })) as unknown as typeof fetch,
    sleep: async () => {},
    nowMs: () => 1_796_000_000_000,
    ...overrides,
  };
  return { deps, recorded, logged };
}

describe("dispatchLoanNotification", () => {
  it("reports a missing loan without delivering or recording anything", async () => {
    const fetchFn = vi.fn(async () => new Response(null, { status: 200 }));
    const { deps, recorded } = makeDeps({
      loadContext: async () => null,
      fetch: fetchFn as unknown as typeof fetch,
    });
    expect(await dispatchLoanNotification(loanId, "loan.requested", deps)).toEqual({
      status: "missing-loan",
    });
    expect(fetchFn).not.toHaveBeenCalled();
    expect(recorded).toEqual([]);
  });

  it("records a skip when webhook configuration is absent", async () => {
    const { deps, recorded, logged } = makeDeps({ env: {} });
    const outcome = await dispatchLoanNotification(loanId, "loan.requested", deps);
    expect(outcome).toEqual({ status: "unconfigured" });
    expect(recorded).toEqual([
      {
        loanId,
        idempotencyKey: "dispatch-unconfigured:loan.requested:loans_1:pending",
        eventType: "loan.requested",
        summary: "Notification skipped: webhook environment not configured",
      },
    ]);
    expect(logged[0]).toContain("Missing N8N_REQUEST_NOTIFICATION_WEBHOOK_URL");
  });

  it("delivers a signed, minimized payload that verifies with the shared secret", async () => {
    const fetchFn = vi.fn(async () => new Response(null, { status: 200 }));
    const { deps, recorded } = makeDeps({ fetch: fetchFn as unknown as typeof fetch });

    const outcome = await dispatchLoanNotification(loanId, "loan.requested", deps);
    expect(outcome).toEqual({ status: "delivered", attempts: 1 });
    expect(recorded).toEqual([]);

    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://n8n.example/hook");
    const headers = init.headers as Record<string, string>;
    expect(headers["X-LendLoop-Event"]).toBe("loan.requested");

    const body = init.body as string;
    const verified = await new WebhookSigner("dispatch_secret_for_tests").verify({
      signature: headers["X-LendLoop-Signature"],
      timestamp: headers["X-LendLoop-Timestamp"],
      canonicalPayload: body,
      nowMs: 1_796_000_000_000,
    });
    expect(verified).toEqual({ ok: true });

    const sent = JSON.parse(body) as Record<string, unknown>;
    expect(sent.recipientRole).toBe("lender");
    expect(sent.occurredAt).toBe(new Date(1_796_000_000_000).toISOString());
    expect(Object.keys(sent)).not.toContain("email");
  });

  it("uses the wall clock when no clock is injected", async () => {
    const { deps } = makeDeps({ nowMs: undefined });
    expect(await dispatchLoanNotification(loanId, "loan.requested", deps)).toEqual({
      status: "delivered",
      attempts: 1,
    });
  });

  it("records a failure and logs it when delivery exhausts its retries", async () => {
    const fetchFn = vi.fn(async () => new Response(null, { status: 503, statusText: "Unavailable" }));
    const { deps, recorded, logged } = makeDeps({ fetch: fetchFn as unknown as typeof fetch });

    const outcome = await dispatchLoanNotification(loanId, "loan.approved", deps);
    expect(outcome).toEqual({
      status: "failed",
      attempts: 3,
      reason: "HTTP 503 Unavailable",
    });
    expect(recorded).toEqual([
      {
        loanId,
        idempotencyKey: "dispatch-failed:loan.approved:loans_1:pending",
        eventType: "loan.approved",
        summary: "Notification delivery failed",
      },
    ]);
    expect(logged[0]).toContain("after 3 attempt(s)");
  });
});
