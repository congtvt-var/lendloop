/**
 * Cryptographic HMAC-SHA256 helpers built strictly on the Web Crypto API so
 * they execute identically in Convex's V8 isolate runtime, Next.js Edge/Node,
 * and Vitest without Node-only built-ins.
 */

const DEFAULT_MAX_TIMESTAMP_SKEW_SECONDS = 300;
const SIGNATURE_PREFIX = "sha256=";

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Constant-time string/byte comparison to prevent timing side-channel leaks
 * when verifying HMAC signatures.
 */
export function constantTimeEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const aBytes = encoder.encode(a);
  const bBytes = encoder.encode(b);
  const maxLen = Math.max(aBytes.length, bBytes.length);

  let diff = aBytes.length ^ bBytes.length;
  for (let i = 0; i < maxLen; i += 1) {
    const byteA = i < aBytes.length ? aBytes[i] : 0;
    const byteB = i < bBytes.length ? bBytes[i] : 0;
    diff |= byteA ^ byteB;
  }
  return diff === 0;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  if (!secret) {
    throw new Error("Webhook secret must be configured and non-empty.");
  }
  const keyData = new TextEncoder().encode(secret);
  return crypto.subtle.importKey(
    "raw",
    keyData,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
}

/**
 * Computes `sha256=<hex>` over `${timestamp}.${canonicalPayload}`.
 * Binding the timestamp into the signed payload prevents replay attacks even
 * if an attacker mutates the timestamp header.
 */
export async function signWebhookPayload(
  secret: string,
  timestampSeconds: string,
  canonicalPayload: string,
): Promise<string> {
  const key = await importHmacKey(secret);
  const signedMessage = `${timestampSeconds}.${canonicalPayload}`;
  const signatureBuffer = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(signedMessage),
  );
  return `${SIGNATURE_PREFIX}${toHex(new Uint8Array(signatureBuffer))}`;
}

export interface VerifyWebhookInput {
  secret: string | undefined;
  signatureHeader: string | null;
  timestampHeader: string | null;
  canonicalPayload: string;
  nowMs?: number;
  maxSkewSeconds?: number;
}

export type VerifyWebhookResult =
  | { ok: true }
  | { ok: false; reason: string };

/**
 * Verifies an incoming webhook request's timestamp window and HMAC-SHA256
 * signature. Fails closed whenever secrets or headers are missing/invalid.
 */
export async function verifyWebhookSignature(
  input: VerifyWebhookInput,
): Promise<VerifyWebhookResult> {
  const {
    secret,
    signatureHeader,
    timestampHeader,
    canonicalPayload,
    nowMs = Date.now(),
    maxSkewSeconds = DEFAULT_MAX_TIMESTAMP_SKEW_SECONDS,
  } = input;

  if (!secret) {
    return { ok: false, reason: "Webhook secret is not configured" };
  }
  if (!signatureHeader || !timestampHeader) {
    return { ok: false, reason: "Missing signature or timestamp header" };
  }

  const parsedTimestamp = Number(timestampHeader);
  if (!Number.isInteger(parsedTimestamp) || parsedTimestamp <= 0) {
    return { ok: false, reason: "Malformed timestamp header" };
  }

  const nowSeconds = Math.floor(nowMs / 1000);
  if (Math.abs(nowSeconds - parsedTimestamp) > maxSkewSeconds) {
    return { ok: false, reason: "Webhook timestamp outside replay window" };
  }

  const expectedSignature = await signWebhookPayload(
    secret,
    timestampHeader,
    canonicalPayload,
  );

  if (!constantTimeEqual(signatureHeader, expectedSignature)) {
    return { ok: false, reason: "Invalid webhook HMAC signature" };
  }

  return { ok: true };
}
