/**
 * HMAC-SHA256 request signing for the LendLoop <-> n8n contract.
 *
 * Wire format:
 *   X-LendLoop-Timestamp: <unix seconds, decimal digits>
 *   X-LendLoop-Signature: sha256=<64 lowercase hex chars>
 *   signed bytes = `${timestamp}.${canonicalPayload}`
 *
 * Built on Web Crypto so it runs identically in Convex V8, Next.js and Node.
 * Verification uses `crypto.subtle.verify`, which is constant-time by spec, so
 * no hand-rolled comparison is needed.
 */

export const DEFAULT_MAX_SKEW_SECONDS = 300;
const SIGNATURE_PREFIX = "sha256=";
const HEX_SIGNATURE_PATTERN = /^[0-9a-f]{64}$/;
const DECIMAL_TIMESTAMP_PATTERN = /^\d+$/;

const encoder = new TextEncoder();

/** Copies into a plain ArrayBuffer-backed array, which `crypto.subtle` requires. */
function toBytes(text: string): Uint8Array<ArrayBuffer> {
  const encoded = encoder.encode(text);
  const copy = new Uint8Array(new ArrayBuffer(encoded.byteLength));
  copy.set(encoded);
  return copy;
}

export type VerifyResult = { ok: true } | { ok: false; reason: string };

export interface SignedHeaders {
  timestamp: string;
  signature: string;
}

async function importHmacKey(
  secret: string,
  usage: "sign" | "verify",
): Promise<CryptoKey> {
  return await crypto.subtle.importKey(
    "raw",
    toBytes(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    [usage],
  );
}

function signedBytes(timestamp: string, canonicalPayload: string): Uint8Array<ArrayBuffer> {
  return toBytes(`${timestamp}.${canonicalPayload}`);
}

function toHex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

function fromHex(hex: string): Uint8Array<ArrayBuffer> | null {
  if (!HEX_SIGNATURE_PATTERN.test(hex)) {
    return null;
  }
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function fail(reason: string): VerifyResult {
  return { ok: false, reason };
}

export class WebhookSigner {
  constructor(
    private readonly secret: string | undefined,
    private readonly maxSkewSeconds: number = DEFAULT_MAX_SKEW_SECONDS,
  ) {}

  async sign(params: {
    canonicalPayload: string;
    nowMs?: number;
  }): Promise<SignedHeaders> {
    if (!this.secret) {
      throw new Error("Webhook secret must be configured and non-empty.");
    }
    const timestamp = Math.floor((params.nowMs ?? Date.now()) / 1000).toString();
    const key = await importHmacKey(this.secret, "sign");
    const digest = await crypto.subtle.sign(
      "HMAC",
      key,
      signedBytes(timestamp, params.canonicalPayload),
    );
    return { timestamp, signature: `${SIGNATURE_PREFIX}${toHex(digest)}` };
  }

  async verify(params: {
    signature: string | null;
    timestamp: string | null;
    canonicalPayload: string;
    nowMs?: number;
  }): Promise<VerifyResult> {
    const { signature, timestamp, canonicalPayload } = params;
    if (!this.secret) {
      return fail("Webhook secret is not configured");
    }
    if (!signature || !timestamp) {
      return fail("Missing signature or timestamp header");
    }
    if (!DECIMAL_TIMESTAMP_PATTERN.test(timestamp)) {
      return fail("Malformed timestamp header");
    }
    if (!signature.startsWith(SIGNATURE_PREFIX)) {
      return fail("Malformed signature header");
    }
    const signatureBytes = fromHex(signature.slice(SIGNATURE_PREFIX.length));
    if (!signatureBytes) {
      return fail("Malformed signature header");
    }

    const nowSeconds = Math.floor((params.nowMs ?? Date.now()) / 1000);
    if (Math.abs(nowSeconds - Number(timestamp)) > this.maxSkewSeconds) {
      return fail("Webhook timestamp outside replay window");
    }

    const key = await importHmacKey(this.secret, "verify");
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      signatureBytes,
      signedBytes(timestamp, canonicalPayload),
    );
    return valid ? { ok: true } : fail("Invalid webhook HMAC signature");
  }
}
