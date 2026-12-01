import { describe, expect, it, vi } from "vitest";
import { WebhookSigner } from "@convex/lib/security";
import {
  handleAutomationAckHttpRequest,
  handleOverdueLoansHttpRequest,
} from "@convex/services/httpHandlers";

describe("HTTP webhook endpoint handlers", () => {
  const secret = "super_secret_key_for_tests";
  const nowMs = 1_796_000_000_000;

  it("handles GET /webhooks/n8n/overdue-loans auth and success", async () => {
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

    // Authorized with signed canonical GET payload
    const signer = new WebhookSigner(secret);
    const { timestamp, signature } = await signer.sign(
      "GET:/webhooks/n8n/overdue-loans",
      nowMs,
    );
    const okRes = await handleOverdueLoansHttpRequest({
      request: new Request(
        "https://example.convex.site/webhooks/n8n/overdue-loans?today=2026-12-05",
        {
          headers: {
            "X-LendLoop-Timestamp": timestamp,
            "X-LendLoop-Signature": signature,
          },
        },
      ),
      secret,
      fetchOverdueLoans,
      nowMs,
    });
    expect(okRes.status).toBe(200);
    expect(await okRes.json()).toEqual({ todayIso: "2026-12-05", loans: [] });

    // Authorized without ?today param (exercises default fallback branch)
    const noDateRes = await handleOverdueLoansHttpRequest({
      request: new Request("https://example.convex.site/webhooks/n8n/overdue-loans", {
        headers: {
          "X-LendLoop-Timestamp": timestamp,
          "X-LendLoop-Signature": signature,
        },
      }),
      secret,
      fetchOverdueLoans,
      nowMs,
    });
    expect(noDateRes.status).toBe(200);
    expect(await noDateRes.json()).toEqual({ todayIso: "2026-12-02", loans: [] });

    // Malformed ?today param -> 400
    const badDateRes = await handleOverdueLoansHttpRequest({
      request: new Request(
        "https://example.convex.site/webhooks/n8n/overdue-loans?today=not-a-date",
        {
          headers: {
            "X-LendLoop-Timestamp": timestamp,
            "X-LendLoop-Signature": signature,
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

    // Invalid signature -> 401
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

    // Malformed JSON -> 400
    expect((await signedPost("{bad")).status).toBe(400);

    // Non-object JSON -> 400
    expect((await signedPost("[]")).status).toBe(400);

    // Missing required strings -> 400
    expect((await signedPost(JSON.stringify({ idempotencyKey: "x" }))).status).toBe(400);

    // Loan not found -> 404
    const notFound = await signedPost(
      JSON.stringify({
        idempotencyKey: "k1",
        loanId: "missing",
        eventType: "overdue.reminder.sent",
        summary: "Reminder sent",
      }),
    );
    expect(notFound.status).toBe(404);

    // Success -> 200
    const success = await signedPost(
      JSON.stringify({
        idempotencyKey: "k2",
        loanId: "loan_1",
        eventType: "overdue.reminder.sent",
        summary: "Reminder sent",
      }),
    );
    expect(success.status).toBe(200);
    expect(await success.json()).toEqual({ ok: true, deduplicated: false });
  });
});
