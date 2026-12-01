import { describe, expect, it } from "vitest";
import {
  constantTimeEqual,
  signWebhookPayload,
  verifyWebhookSignature,
} from "@convex/lib/security";

describe("webhook HMAC security", () => {
  const secret = "a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90";
  const nowMs = 1_796_000_000_000;
  const ts = Math.floor(nowMs / 1000).toString();
  const payload = JSON.stringify({ loanId: "loan_123", eventType: "loan.requested" });

  it("verifies a validly signed payload within replay window", async () => {
    const signature = await signWebhookPayload(secret, ts, payload);
    const result = await verifyWebhookSignature({
      secret,
      signatureHeader: signature,
      timestampHeader: ts,
      canonicalPayload: payload,
      nowMs,
    });
    expect(result).toEqual({ ok: true });
  });

  it("rejects tampered payloads", async () => {
    const signature = await signWebhookPayload(secret, ts, payload);
    const tampered = JSON.stringify({ loanId: "loan_999", eventType: "loan.requested" });
    const result = await verifyWebhookSignature({
      secret,
      signatureHeader: signature,
      timestampHeader: ts,
      canonicalPayload: tampered,
      nowMs,
    });
    expect(result.ok).toBe(false);
  });

  it("rejects tampered timestamps even with original signature", async () => {
    const signature = await signWebhookPayload(secret, ts, payload);
    const shiftedTs = (Number(ts) + 10).toString();
    const result = await verifyWebhookSignature({
      secret,
      signatureHeader: signature,
      timestampHeader: shiftedTs,
      canonicalPayload: payload,
      nowMs,
    });
    expect(result.ok).toBe(false);
  });

  it("rejects expired timestamps outside the 5-minute replay window", async () => {
    const staleTs = (Math.floor(nowMs / 1000) - 301).toString();
    const signature = await signWebhookPayload(secret, staleTs, payload);
    const result = await verifyWebhookSignature({
      secret,
      signatureHeader: signature,
      timestampHeader: staleTs,
      canonicalPayload: payload,
      nowMs,
    });
    expect(result).toEqual({
      ok: false,
      reason: "Webhook timestamp outside replay window",
    });
  });

  it("fails closed when secret or headers are missing", async () => {
    expect(
      await verifyWebhookSignature({
        secret: undefined,
        signatureHeader: "sha256=deadbeef",
        timestampHeader: ts,
        canonicalPayload: payload,
        nowMs,
      }),
    ).toEqual({ ok: false, reason: "Webhook secret is not configured" });

    expect(
      await verifyWebhookSignature({
        secret,
        signatureHeader: null,
        timestampHeader: ts,
        canonicalPayload: payload,
        nowMs,
      }),
    ).toEqual({ ok: false, reason: "Missing signature or timestamp header" });
  });

  it("compares equal and unequal strings in constant time helper", () => {
    expect(constantTimeEqual("sha256=abc", "sha256=abc")).toBe(true);
    expect(constantTimeEqual("sha256=abc", "sha256=abd")).toBe(false);
    expect(constantTimeEqual("sha256=abc", "sha256=abcd")).toBe(false);
  });
});
