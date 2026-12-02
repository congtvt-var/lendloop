import { describe, expect, it } from "vitest";
import { WebhookSigner } from "@convex/integrations/hmac";

describe("WebhookSigner (HMAC-SHA256 with replay window)", () => {
  const secret = "a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90";
  const nowMs = 1_796_000_000_000;
  const nowSeconds = Math.floor(nowMs / 1000);
  const payload = JSON.stringify({ loanId: "loan_123", eventType: "loan.requested" });
  const signer = new WebhookSigner(secret);

  it("signs with the wire format: decimal timestamp and sha256=<64 hex>", async () => {
    const { timestamp, signature } = await signer.sign({ canonicalPayload: payload, nowMs });
    expect(timestamp).toBe(String(nowSeconds));
    expect(signature).toMatch(/^sha256=[0-9a-f]{64}$/);
  });

  it("verifies a payload signed by the same secret inside the replay window", async () => {
    const { timestamp, signature } = await signer.sign({ canonicalPayload: payload, nowMs });
    expect(
      await signer.verify({ signature, timestamp, canonicalPayload: payload, nowMs }),
    ).toEqual({ ok: true });
  });

  it("rejects a signature computed for a different payload or timestamp", async () => {
    const { timestamp, signature } = await signer.sign({ canonicalPayload: payload, nowMs });
    const tampered = await signer.verify({
      signature,
      timestamp,
      canonicalPayload: JSON.stringify({ loanId: "tampered" }),
      nowMs,
    });
    expect(tampered).toEqual({ ok: false, reason: "Invalid webhook HMAC signature" });

    const shiftedTimestamp = await signer.verify({
      signature,
      timestamp: String(nowSeconds + 10),
      canonicalPayload: payload,
      nowMs,
    });
    expect(shiftedTimestamp.ok).toBe(false);
  });

  it("rejects a signature made with a different secret", async () => {
    const other = new WebhookSigner("another_secret_value_for_tests_only");
    const { timestamp, signature } = await other.sign({ canonicalPayload: payload, nowMs });
    expect(
      await signer.verify({ signature, timestamp, canonicalPayload: payload, nowMs }),
    ).toEqual({ ok: false, reason: "Invalid webhook HMAC signature" });
  });

  it("rejects timestamps outside the replay window in either direction", async () => {
    const stale = String(nowSeconds - 301);
    const { signature } = await signer.sign({ canonicalPayload: payload, nowMs: (nowSeconds - 301) * 1000 });
    expect(
      await signer.verify({ signature, timestamp: stale, canonicalPayload: payload, nowMs }),
    ).toEqual({ ok: false, reason: "Webhook timestamp outside replay window" });

    const future = String(nowSeconds + 301);
    const future1 = await signer.sign({ canonicalPayload: payload, nowMs: (nowSeconds + 301) * 1000 });
    expect(
      await signer.verify({
        signature: future1.signature,
        timestamp: future,
        canonicalPayload: payload,
        nowMs,
      }),
    ).toEqual({ ok: false, reason: "Webhook timestamp outside replay window" });
  });

  it("accepts a timestamp exactly at the skew boundary", async () => {
    const edge = String(nowSeconds - 300);
    const { signature } = await signer.sign({ canonicalPayload: payload, nowMs: (nowSeconds - 300) * 1000 });
    expect(
      await signer.verify({ signature, timestamp: edge, canonicalPayload: payload, nowMs }),
    ).toEqual({ ok: true });
  });

  it("reports malformed and missing inputs with specific reasons", async () => {
    const base = { canonicalPayload: payload, nowMs };
    const { timestamp, signature } = await signer.sign(base);

    expect(
      await signer.verify({ ...base, signature, timestamp: "not-a-number" }),
    ).toEqual({ ok: false, reason: "Malformed timestamp header" });
    expect(
      await signer.verify({ ...base, signature, timestamp: "1e9" }),
    ).toEqual({ ok: false, reason: "Malformed timestamp header" });
    expect(
      await signer.verify({ ...base, signature: null, timestamp }),
    ).toEqual({ ok: false, reason: "Missing signature or timestamp header" });
    expect(
      await signer.verify({ ...base, signature: "md5=abc", timestamp }),
    ).toEqual({ ok: false, reason: "Malformed signature header" });
    expect(
      await signer.verify({ ...base, signature: "sha256=deadbeef", timestamp }),
    ).toEqual({ ok: false, reason: "Malformed signature header" });
    expect(
      await signer.verify({ ...base, signature: `sha256=${"G".repeat(64)}`, timestamp }),
    ).toEqual({ ok: false, reason: "Malformed signature header" });
  });

  it("fails closed when the secret is missing or empty", async () => {
    const unconfigured = new WebhookSigner(undefined);
    expect(
      await unconfigured.verify({
        signature: "sha256=deadbeef",
        timestamp: String(nowSeconds),
        canonicalPayload: payload,
        nowMs,
      }),
    ).toEqual({ ok: false, reason: "Webhook secret is not configured" });
    await expect(unconfigured.sign({ canonicalPayload: payload, nowMs })).rejects.toThrow(
      "Webhook secret must be configured",
    );
    await expect(new WebhookSigner("").sign({ canonicalPayload: payload, nowMs })).rejects.toThrow();
  });

  it("uses the current time when no clock is injected", async () => {
    const { timestamp, signature } = await signer.sign({ canonicalPayload: payload });
    expect(
      await signer.verify({ signature, timestamp, canonicalPayload: payload }),
    ).toEqual({ ok: true });
  });
});
