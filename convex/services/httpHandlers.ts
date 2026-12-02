import { isValidIsoDate } from "../lib/dates";
import { buildCanonicalHttpRequest, WebhookSigner } from "../lib/security";

export interface OverdueLoansResponsePayload {
  todayIso: string;
  loans: Array<{
    loanId: string;
    toolName: string;
    dueDate: string;
    borrowerDisplayName: string;
    idempotencyKey: string;
  }>;
}

export interface AutomationAckInput {
  idempotencyKey: string;
  loanId: string;
  eventType: string;
  summary: string;
}

export type AutomationAckOutput =
  | { ok: true; deduplicated: boolean }
  | { ok: false; deduplicated: false; reason: string };

export function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export async function handleOverdueLoansHttpRequest(params: {
  request: Request;
  secret: string | undefined;
  fetchOverdueLoans: (todayIso?: string) => Promise<OverdueLoansResponsePayload>;
  nowMs?: number;
}): Promise<Response> {
  const canonicalPayload = buildCanonicalHttpRequest("GET", params.request.url);
  const signer = new WebhookSigner(params.secret);
  const verification = await signer.verify(
    params.request.headers.get("X-LendLoop-Signature"),
    params.request.headers.get("X-LendLoop-Timestamp"),
    canonicalPayload,
    params.nowMs,
  );

  if (!verification.ok) {
    return jsonResponse({ error: verification.reason }, 401);
  }

  const url = new URL(params.request.url);
  const todayParam = url.searchParams.get("today") ?? undefined;
  if (todayParam !== undefined && !isValidIsoDate(todayParam)) {
    return jsonResponse(
      { error: "Invalid 'today' query parameter; expected YYYY-MM-DD" },
      400,
    );
  }
  const overdue = await params.fetchOverdueLoans(todayParam);
  return jsonResponse(overdue, 200);
}

export async function handleAutomationAckHttpRequest(params: {
  request: Request;
  secret: string | undefined;
  recordAutomation: (input: AutomationAckInput) => Promise<AutomationAckOutput>;
  nowMs?: number;
}): Promise<Response> {
  const rawBody = await params.request.text();
  const signer = new WebhookSigner(params.secret);
  const verification = await signer.verify(
    params.request.headers.get("X-LendLoop-Signature"),
    params.request.headers.get("X-LendLoop-Timestamp"),
    rawBody,
    params.nowMs,
  );

  if (!verification.ok) {
    return jsonResponse({ error: verification.reason }, 401);
  }

  let parsed: Record<string, unknown>;
  try {
    const rawParsed: unknown = JSON.parse(rawBody);
    if (!rawParsed || typeof rawParsed !== "object" || Array.isArray(rawParsed)) {
      return jsonResponse({ error: "Request body must be a JSON object" }, 400);
    }
    parsed = rawParsed as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: "Malformed JSON body" }, 400);
  }

  if (
    typeof parsed.idempotencyKey !== "string" ||
    !parsed.idempotencyKey.trim() ||
    typeof parsed.loanId !== "string" ||
    !parsed.loanId.trim() ||
    typeof parsed.eventType !== "string" ||
    !parsed.eventType.trim() ||
    typeof parsed.summary !== "string" ||
    !parsed.summary.trim()
  ) {
    return jsonResponse(
      {
        error:
          "Missing or empty required string fields: idempotencyKey, loanId, eventType, summary",
      },
      400,
    );
  }

  const result = await params.recordAutomation({
    idempotencyKey: parsed.idempotencyKey,
    loanId: parsed.loanId,
    eventType: parsed.eventType,
    summary: parsed.summary,
  });

  return jsonResponse(result, result.ok ? 200 : 404);
}
