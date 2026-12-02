import { describe, expect, it } from "vitest";
import {
  WebhookSigner,
  buildCanonicalHttpRequest,
  constantTimeEqual,
  signWebhookPayload,
  verifyWebhookSignature,
} from "@convex/lib/security";

describe("webhook HMAC security & canonical request signing", () => {
  const secret = "a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90";
  const nowMs = 1_796_000_000_000;
  const ts = Math.floor(nowMs / 1000).toString();
  const payload = JSON.stringify({ loanId: "loan_123", eventType: "loan.requested" });

  it("canonicalizes GET path and sorted query parameters deterministically", () => {
    expect(
      buildCanonicalHttpRequest(
        "get",
        "https://example.convex.site/webhooks/n8n/overdue-loans",
      ),
    ).toBe("GET:/webhooks/n8n/overdue-loans");

    expect(
      buildCanonicalHttpRequest(
        "GET",
        "https://example.convex.site/webhooks/n8n/overdue-loans?b=2&a=1&a=0",
      ),
    ).toBe("GET:/webhooks/n8n/overdue-loans?a=0&a=1&b=2");
  });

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

  it("rejects tampered payloads and timestamps", async () => {
    const signature = await signWebhookPayload(secret, ts, payload);
    expect(
      (
        await verifyWebhookSignature({
          secret,
          signatureHeader: signature,
          timestampHeader: ts,
          canonicalPayload: JSON.stringify({ loanId: "tampered" }),
          nowMs,
        })
      ).ok,
    ).toBe(false);

    expect(
      (
        await verifyWebhookSignature({
          secret,
          signatureHeader: signature,
          timestampHeader: (Number(ts) + 10).toString(),
          canonicalPayload: payload,
          nowMs,
        })
      ).ok,
    ).toBe(false);
  });

  it("rejects malformed or expired timestamps and missing inputs", async () => {
    const staleTs = (Math.floor(nowMs / 1000) - 301).toString();
    const signature = await signWebhookPayload(secret, staleTs, payload);

    expect(
      await verifyWebhookSignature({
        secret,
        signatureHeader: signature,
        timestampHeader: staleTs,
        canonicalPayload: payload,
        nowMs,
      }),
    ).toEqual({
      ok: false,
      reason: "Webhook timestamp outside replay window",
    });

    expect(
      await verifyWebhookSignature({
        secret,
        signatureHeader: signature,
        timestampHeader: "not-a-number",
        canonicalPayload: payload,
        nowMs,
      }),
    ).toEqual({ ok: false, reason: "Malformed timestamp header" });

    expect(
      await verifyWebhookSignature({
        secret: undefined,
        signatureHeader: "sha256=deadbeef",
        timestampHeader: ts,
        canonicalPayload: payload,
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

    await expect(signWebhookPayload("", ts, payload)).rejects.toThrow();
  });

  it("supports WebhookSigner encapsulation and fails when secret empty", async () => {
    const signer = new WebhookSigner(secret);
    const { timestamp, signature } = await signer.sign(payload);
    expect(await signer.verify(signature, timestamp, payload)).toEqual({
      ok: true,
    });

    const unconfiguredSigner = new WebhookSigner(undefined);
    await expect(unconfiguredSigner.sign(payload)).rejects.toThrow();
  });

  it("compares equal and unequal strings in constant time", () => {
    expect(constantTimeEqual("sha256=abc", "sha256=abc")).toBe(true);
    expect(constantTimeEqual("sha256=abc", "sha256=abd")).toBe(false);
    expect(constantTimeEqual("sha256=abc", "sha256=abcd")).toBe(false);
    expect(constantTimeEqual("sha256=abcd", "sha256=abc")).toBe(false);
  });
});
