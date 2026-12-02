import { describe, expect, it, vi } from "vitest";
import { WebhookSigner } from "@convex/integrations/hmac";
import {
  handleAutomationAckRequest,
  handleOverdueLoansRequest,
  parseAutomationAckBody,
} from "@convex/integrations/inboundHttp";

const secret = "super_secret_key_for_tests";
const nowMs = 1_796_000_000_000;
const signer = new WebhookSigner(secret);
const BASE = "https://example.convex.site";

async function signedHeaders(canonicalPayload: string) {
  const { timestamp, signature } = await signer.sign({ canonicalPayload, nowMs });
  return { "X-LendLoop-Timestamp": timestamp, "X-LendLoop-Signature": signature };
}

describe("GET /webhooks/n8n/overdue-loans", () => {
  const fetchOverdueLoans = vi.fn(async (today?: string) => ({
    todayIso: today ?? "2026-12-02",
    loans: [],
  }));

  it("rejects unsigned requests without calling the application layer", async () => {
    fetchOverdueLoans.mockClear();
    const res = await handleOverdueLoansRequest({
      request: new Request(`${BASE}/webhooks/n8n/overdue-loans`),
      secret,
      fetchOverdueLoans,
      nowMs,
    });
    expect(res.status).toBe(401);
    expect(fetchOverdueLoans).not.toHaveBeenCalled();
  });

  it("rejects a base-path signature replayed against a tampered ?today", async () => {
    fetchOverdueLoans.mockClear();
    const headers = await signedHeaders("GET:/webhooks/n8n/overdue-loans");
    const res = await handleOverdueLoansRequest({
      request: new Request(`${BASE}/webhooks/n8n/overdue-loans?today=2099-12-31`, { headers }),
      secret,
      fetchOverdueLoans,
      nowMs,
    });
    expect(res.status).toBe(401);
    expect(fetchOverdueLoans).not.toHaveBeenCalled();
  });

  it("serves the base path and a correctly signed ?today", async () => {
    const baseRes = await handleOverdueLoansRequest({
      request: new Request(`${BASE}/webhooks/n8n/overdue-loans`, {
        headers: await signedHeaders("GET:/webhooks/n8n/overdue-loans"),
      }),
      secret,
      fetchOverdueLoans,
      nowMs,
    });
    expect(baseRes.status).toBe(200);
    expect(await baseRes.json()).toEqual({ todayIso: "2026-12-02", loans: [] });

    const datedRes = await handleOverdueLoansRequest({
      request: new Request(`${BASE}/webhooks/n8n/overdue-loans?today=2026-12-05`, {
        headers: await signedHeaders("GET:/webhooks/n8n/overdue-loans?today=2026-12-05"),
      }),
      secret,
      fetchOverdueLoans,
      nowMs,
    });
    expect(datedRes.status).toBe(200);
    expect(await datedRes.json()).toEqual({ todayIso: "2026-12-05", loans: [] });
  });

  it("returns 400 for a validly signed but malformed ?today", async () => {
    const path = "/webhooks/n8n/overdue-loans?today=not-a-date";
    const res = await handleOverdueLoansRequest({
      request: new Request(`${BASE}${path}`, {
        headers: await signedHeaders(`GET:${path}`),
      }),
      secret,
      fetchOverdueLoans,
      nowMs,
    });
    expect(res.status).toBe(400);
  });
});

describe("POST /webhooks/n8n/automation-ack", () => {
  const recordAutomation = vi.fn(async (input: { loanId: string }) => {
    if (input.loanId === "missing") {
      return { ok: false as const, deduplicated: false as const, reason: "Not found" };
    }
    return { ok: true as const, deduplicated: false };
  });

  async function postAck(body: string) {
    return await handleAutomationAckRequest({
      request: new Request(`${BASE}/webhooks/n8n/automation-ack`, {
        method: "POST",
        headers: await signedHeaders(body),
        body,
      }),
      secret,
      recordAutomation,
      nowMs,
    });
  }

  it("rejects unsigned posts", async () => {
    const res = await handleAutomationAckRequest({
      request: new Request(`${BASE}/webhooks/n8n/automation-ack`, { method: "POST", body: "{}" }),
      secret,
      recordAutomation,
      nowMs,
    });
    expect(res.status).toBe(401);
  });

  it("returns 400 for malformed or incomplete bodies", async () => {
    expect((await postAck("{not json")).status).toBe(400);
    expect((await postAck("[]")).status).toBe(400);
    expect((await postAck(JSON.stringify({ idempotencyKey: "k", loanId: "" }))).status).toBe(400);
  });

  it("maps an unknown loan to 404 and a recorded ack to 200", async () => {
    const notFound = await postAck(
      JSON.stringify({
        idempotencyKey: "k1",
        loanId: "missing",
        eventType: "loan.requested.notified",
        summary: "Notification delivered",
      }),
    );
    expect(notFound.status).toBe(404);

    const ok = await postAck(
      JSON.stringify({
        idempotencyKey: "k2",
        loanId: "loan_1",
        eventType: "loan.requested.notified",
        summary: "Notification delivered",
      }),
    );
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ ok: true, deduplicated: false });
  });
});

describe("parseAutomationAckBody", () => {
  const valid = {
    idempotencyKey: "k",
    loanId: "loan_1",
    eventType: "loan.approved.notified",
    summary: "Delivered",
  };

  it("accepts an object whose four fields are non-empty strings", () => {
    expect(parseAutomationAckBody(JSON.stringify(valid))).toEqual({ ok: true, value: valid });
  });

  it("rejects non-JSON, non-object, and array bodies", () => {
    expect(parseAutomationAckBody("{")).toEqual({ ok: false, error: "Malformed JSON body" });
    expect(parseAutomationAckBody("null")).toEqual({
      ok: false,
      error: "Request body must be a JSON object",
    });
    expect(parseAutomationAckBody("[1]")).toEqual({
      ok: false,
      error: "Request body must be a JSON object",
    });
  });

  it("names the required fields when any is missing, blank, or not a string", () => {
    const expected = {
      ok: false,
      error:
        "Missing or empty required string fields: idempotencyKey, loanId, eventType, summary",
    };
    expect(parseAutomationAckBody(JSON.stringify({ ...valid, summary: "   " }))).toEqual(expected);
    expect(parseAutomationAckBody(JSON.stringify({ ...valid, loanId: 7 }))).toEqual(expected);
    const { eventType: _omit, ...withoutEvent } = valid;
    expect(parseAutomationAckBody(JSON.stringify(withoutEvent))).toEqual(expected);
  });
});
