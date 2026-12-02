import { isValidIsoDate } from "../domain/dates";
import { buildCanonicalHttpRequest } from "./canonicalRequest";
import { WebhookSigner } from "./hmac";
import type { OverdueLoansPayload } from "../application/automationQueryService";
import type { AutomationActivityResult } from "../application/automationCommandService";

/*
 * Inbound HTTP handlers for n8n. Each handler authenticates first, then parses,
 * and only then calls the application layer. The transport concerns (status
 * codes, JSON bodies) stay here, and the business logic does not depend on them.
 */

export const OVERDUE_LOANS_PATH = "/webhooks/n8n/overdue-loans";
export const AUTOMATION_ACK_PATH = "/webhooks/n8n/automation-ack";

export function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export type ParseResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string };

/** Raw ack body from n8n. The loan id is still a string until the entrypoint parses it. */
export type AutomationAckBody = {
  idempotencyKey: string;
  loanId: string;
  eventType: string;
  summary: string;
};

const REQUIRED_ACK_FIELDS = ["idempotencyKey", "loanId", "eventType", "summary"] as const;

/** Pure parser for the ack body. Every field must be a non-empty string. */
export function parseAutomationAckBody(
  rawBody: string,
): ParseResult<AutomationAckBody> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return { ok: false, error: "Malformed JSON body" };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, error: "Request body must be a JSON object" };
  }

  const record = parsed as Record<string, unknown>;
  const allPresent = REQUIRED_ACK_FIELDS.every(
    (field) => typeof record[field] === "string" && (record[field] as string).trim() !== "",
  );
  if (!allPresent) {
    return {
      ok: false,
      error: `Missing or empty required string fields: ${REQUIRED_ACK_FIELDS.join(", ")}`,
    };
  }

  return {
    ok: true,
    value: {
      idempotencyKey: record.idempotencyKey as string,
      loanId: record.loanId as string,
      eventType: record.eventType as string,
      summary: record.summary as string,
    },
  };
}

export async function handleOverdueLoansRequest(params: {
  request: Request;
  secret: string | undefined;
  fetchOverdueLoans: (todayIso?: string) => Promise<OverdueLoansPayload>;
  nowMs?: number;
}): Promise<Response> {
  const url = new URL(params.request.url);
  const verification = await new WebhookSigner(params.secret).verify({
    signature: params.request.headers.get("X-LendLoop-Signature"),
    timestamp: params.request.headers.get("X-LendLoop-Timestamp"),
    canonicalPayload: buildCanonicalHttpRequest("GET", params.request.url),
    nowMs: params.nowMs,
  });
  if (!verification.ok) {
    return jsonResponse({ error: verification.reason }, 401);
  }

  const todayParam = url.searchParams.get("today") ?? undefined;
  if (todayParam !== undefined && !isValidIsoDate(todayParam)) {
    return jsonResponse(
      { error: "Invalid 'today' query parameter; expected YYYY-MM-DD" },
      400,
    );
  }

  return jsonResponse(await params.fetchOverdueLoans(todayParam), 200);
}

export async function handleAutomationAckRequest(params: {
  request: Request;
  secret: string | undefined;
  recordAutomation: (input: AutomationAckBody) => Promise<AutomationActivityResult>;
  nowMs?: number;
}): Promise<Response> {
  const rawBody = await params.request.text();
  const verification = await new WebhookSigner(params.secret).verify({
    signature: params.request.headers.get("X-LendLoop-Signature"),
    timestamp: params.request.headers.get("X-LendLoop-Timestamp"),
    canonicalPayload: rawBody,
    nowMs: params.nowMs,
  });
  if (!verification.ok) {
    return jsonResponse({ error: verification.reason }, 401);
  }

  const parsed = parseAutomationAckBody(rawBody);
  if (!parsed.ok) {
    return jsonResponse({ error: parsed.error }, 400);
  }

  const result = await params.recordAutomation(parsed.value);
  return jsonResponse(result, result.ok ? 200 : 404);
}
