import { describe, expect, it, vi } from "vitest";
import { WebhookSigner } from "@convex/lib/security";
import {
  handleAutomationAckHttpRequest,
  handleOverdueLoansHttpRequest,
} from "@convex/services/httpHandlers";

describe("HTTP webhook endpoint handlers", () => {
  const secret = "super_secret_key_for_tests";
  const nowMs = 1_796_000_000_000;

  it("handles GET /webhooks/n8n/overdue-loans auth, rejects unsigned query tampering, and returns signed results", async () => {
    const fetchOverdueLoans = vi.fn(async (today?: string) => ({
      todayIso: today ?? "2026-12-02",
      loans: [],
    }));

    // Unauthorized without signature
    const unauthRes = await handleOverdueLoansHttpRequest({
      request: new Request("https://example.convex.site/webhooks/n8n/overdue-loans"),
      secret,
      fetchOverdueLoans,
      nowMs,
    });
    expect(unauthRes.status).toBe(401);
    expect(fetchOverdueLoans).not.toHaveBeenCalled();

    const signer = new WebhookSigner(secret);

    // Signature for base path MUST NOT authorize a tampered ?today query
    const baseSig = await signer.sign("GET:/webhooks/n8n/overdue-loans", nowMs);
    const tamperedQueryRes = await handleOverdueLoansHttpRequest({
      request: new Request(
        "https://example.convex.site/webhooks/n8n/overdue-loans?today=2099-12-31",
        {
          headers: {
            "X-LendLoop-Timestamp": baseSig.timestamp,
            "X-LendLoop-Signature": baseSig.signature,
          },
        },
      ),
      secret,
      fetchOverdueLoans,
      nowMs,
    });
    expect(tamperedQueryRes.status).toBe(401);
    expect(fetchOverdueLoans).not.toHaveBeenCalled();

    // Base GET without query succeeds with base signature
    const noDateRes = await handleOverdueLoansHttpRequest({
      request: new Request("https://example.convex.site/webhooks/n8n/overdue-loans", {
        headers: {
          "X-LendLoop-Timestamp": baseSig.timestamp,
          "X-LendLoop-Signature": baseSig.signature,
        },
      }),
      secret,
      fetchOverdueLoans,
      nowMs,
    });
    expect(noDateRes.status).toBe(200);
    expect(await noDateRes.json()).toEqual({ todayIso: "2026-12-02", loans: [] });

    // Properly signed ?today=2026-12-05 succeeds
    const datedSig = await signer.sign(
      "GET:/webhooks/n8n/overdue-loans?today=2026-12-05",
      nowMs,
    );
    const okRes = await handleOverdueLoansHttpRequest({
      request: new Request(
        "https://example.convex.site/webhooks/n8n/overdue-loans?today=2026-12-05",
        {
          headers: {
            "X-LendLoop-Timestamp": datedSig.timestamp,
            "X-LendLoop-Signature": datedSig.signature,
          },
        },
      ),
      secret,
      fetchOverdueLoans,
      nowMs,
    });
    expect(okRes.status).toBe(200);
    expect(await okRes.json()).toEqual({ todayIso: "2026-12-05", loans: [] });

    // Properly signed malformed ?today param -> 400
    const badDateSig = await signer.sign(
      "GET:/webhooks/n8n/overdue-loans?today=not-a-date",
      nowMs,
    );
    const badDateRes = await handleOverdueLoansHttpRequest({
      request: new Request(
        "https://example.convex.site/webhooks/n8n/overdue-loans?today=not-a-date",
        {
          headers: {
            "X-LendLoop-Timestamp": badDateSig.timestamp,
            "X-LendLoop-Signature": badDateSig.signature,
          },
        },
      ),
      secret,
      fetchOverdueLoans,
      nowMs,
    });
    expect(badDateRes.status).toBe(400);
  });

  it("handles POST /webhooks/n8n/automation-ack auth, validation, not-found, and success", async () => {
    const signer = new WebhookSigner(secret);
    const recordAutomation = vi.fn(async (input) => {
      if (input.loanId === "missing") {
        return { ok: false as const, deduplicated: false as const, reason: "Not found" };
      }
      return { ok: true as const, deduplicated: false };
    });

    async function signedPost(body: string) {
      const { timestamp, signature } = await signer.sign(body, nowMs);
      return await handleAutomationAckHttpRequest({
        request: new Request(
          "https://example.convex.site/webhooks/n8n/automation-ack",
          {
            method: "POST",
            headers: {
              "X-LendLoop-Timestamp": timestamp,
              "X-LendLoop-Signature": signature,
            },
            body,
          },
        ),
        secret,
        recordAutomation,
        nowMs,
      });
    }

    const unauth = await handleAutomationAckHttpRequest({
      request: new Request(
        "https://example.convex.site/webhooks/n8n/automation-ack",
        { method: "POST", body: "{}" },
      ),
      secret,
      recordAutomation,
      nowMs,
    });
    expect(unauth.status).toBe(401);

    expect((await signedPost("{not json")).status).toBe(400);
    expect((await signedPost("[]")).status).toBe(400);
    expect(
      (await signedPost(JSON.stringify({ idempotencyKey: "k", loanId: "" }))).status,
    ).toBe(400);

    const notFoundRes = await signedPost(
      JSON.stringify({
        idempotencyKey: "k1",
        loanId: "missing",
        eventType: "loan.requested.notified",
        summary: "Notification delivered",
      }),
    );
    expect(notFoundRes.status).toBe(404);

    const okRes = await signedPost(
      JSON.stringify({
        idempotencyKey: "k2",
        loanId: "loan_1",
        eventType: "loan.requested.notified",
        summary: "Notification delivered",
      }),
    );
    expect(okRes.status).toBe(200);
    expect(await okRes.json()).toEqual({ ok: true, deduplicated: false });
  });
});
