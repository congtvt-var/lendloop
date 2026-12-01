import { httpRouter } from "convex/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { httpAction } from "./_generated/server";
import { verifyWebhookSignature } from "./lib/security";

const http = httpRouter();

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/**
 * Signed GET endpoint consumed daily by n8n's Overdue Reminders workflow.
 * Verifies HMAC signature over canonical request string "GET:/webhooks/n8n/overdue-loans".
 */
http.route({
  path: "/webhooks/n8n/overdue-loans",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const verification = await verifyWebhookSignature({
      secret: process.env.LENDLOOP_WEBHOOK_SECRET,
      signatureHeader: request.headers.get("X-LendLoop-Signature"),
      timestampHeader: request.headers.get("X-LendLoop-Timestamp"),
      canonicalPayload: "GET:/webhooks/n8n/overdue-loans",
    });

    if (!verification.ok) {
      return jsonResponse({ error: verification.reason }, 401);
    }

    const url = new URL(request.url);
    const todayParam = url.searchParams.get("today") ?? undefined;
    const overdue = await ctx.runQuery(
      internal.loans.getOverdueLoansInternal,
      { todayIso: todayParam },
    );

    return jsonResponse(overdue, 200);
  }),
});

/**
 * Idempotent signed write-back endpoint invoked by n8n after sending
 * request notifications or overdue reminders.
 */
http.route({
  path: "/webhooks/n8n/automation-ack",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const rawBody = await request.text();
    const verification = await verifyWebhookSignature({
      secret: process.env.LENDLOOP_WEBHOOK_SECRET,
      signatureHeader: request.headers.get("X-LendLoop-Signature"),
      timestampHeader: request.headers.get("X-LendLoop-Timestamp"),
      canonicalPayload: rawBody,
    });

    if (!verification.ok) {
      return jsonResponse({ error: verification.reason }, 401);
    }

    let parsed: {
      idempotencyKey?: unknown;
      loanId?: unknown;
      eventType?: unknown;
      summary?: unknown;
    };
    try {
      parsed = JSON.parse(rawBody) as typeof parsed;
    } catch {
      return jsonResponse({ error: "Malformed JSON body" }, 400);
    }

    if (
      typeof parsed.idempotencyKey !== "string" ||
      typeof parsed.loanId !== "string" ||
      typeof parsed.eventType !== "string" ||
      typeof parsed.summary !== "string"
    ) {
      return jsonResponse(
        {
          error:
            "Missing required string fields: idempotencyKey, loanId, eventType, summary",
        },
        400,
      );
    }

    const result = await ctx.runMutation(
      internal.loans.recordAutomationActivityInternal,
      {
        idempotencyKey: parsed.idempotencyKey,
        loanId: parsed.loanId as Id<"loans">,
        eventType: parsed.eventType,
        summary: parsed.summary,
      },
    );

    return jsonResponse(result, result.ok ? 200 : 404);
  }),
});

export default http;
