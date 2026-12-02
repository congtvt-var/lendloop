/**
 * Cryptographic HMAC-SHA256 helpers and WebhookSigner class built on the Web
 * Crypto API so they run identically in Convex V8, Next.js, and Vitest.
 */

const DEFAULT_MAX_TIMESTAMP_SKEW_SECONDS = 300;
const SIGNATURE_PREFIX = "sha256=";

/**
 * Builds a deterministic canonical request string for HMAC signing so query
 * parameters (such as `?today=YYYY-MM-DD`) are integrity-protected against tampering.
 */
export function buildCanonicalHttpRequest(
  method: string,
  requestUrl: string,
): string {
  const url = new URL(requestUrl);
  const sortedEntries = Array.from(url.searchParams.entries()).sort((a, b) =>
    a[0] === b[0] ? a[1].localeCompare(b[1]) : a[0].localeCompare(b[0]),
  );
  const canonicalQuery =
    sortedEntries.length > 0 ? `?${new URLSearchParams(sortedEntries).toString()}` : "";
  return `${method.toUpperCase()}:${url.pathname}${canonicalQuery}`;
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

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
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
}

export async function signWebhookPayload(
  secret: string,
  timestampSeconds: string,
  canonicalPayload: string,
): Promise<string> {
  const key = await importHmacKey(secret);
  const signatureBuffer = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`${timestampSeconds}.${canonicalPayload}`),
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

/**
 * Encapsulates webhook signing and verification policy for a shared secret.
 */
export class WebhookSigner {
  constructor(
    private readonly secret: string | undefined,
    private readonly maxSkewSeconds: number = DEFAULT_MAX_TIMESTAMP_SKEW_SECONDS,
  ) {}

  async sign(canonicalPayload: string, nowMs: number = Date.now()): Promise<{
    timestamp: string;
    signature: string;
  }> {
    if (!this.secret) {
      throw new Error("Webhook secret must be configured and non-empty.");
    }
    const timestamp = Math.floor(nowMs / 1000).toString();
    const signature = await signWebhookPayload(
      this.secret,
      timestamp,
      canonicalPayload,
    );
    return { timestamp, signature };
  }

  async verify(
    signatureHeader: string | null,
    timestampHeader: string | null,
    canonicalPayload: string,
    nowMs: number = Date.now(),
  ): Promise<VerifyWebhookResult> {
    return verifyWebhookSignature({
      secret: this.secret,
      signatureHeader,
      timestampHeader,
      canonicalPayload,
      nowMs,
      maxSkewSeconds: this.maxSkewSeconds,
    });
  }
}
