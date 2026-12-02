import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { WebhookSigner } from "@convex/integrations/hmac";
import {
  handleAutomationAckRequest,
  handleOverdueLoansRequest,
} from "@convex/integrations/inboundHttp";

interface WorkflowJson {
  nodes: Array<{
    id: string;
    parameters: {
      jsCode?: string;
    };
  }>;
}

const require = createRequire(import.meta.url);

function loadWorkflow(name: string): WorkflowJson {
  const fullPath = path.resolve(process.cwd(), "n8n/workflows", name);
  return JSON.parse(fs.readFileSync(fullPath, "utf8")) as WorkflowJson;
}

function getNodeCode(wf: WorkflowJson, id: string): string {
  const node = wf.nodes.find((n) => n.id === id);
  if (!node?.parameters.jsCode) {
    throw new Error(`Missing jsCode for node ${id}`);
  }
  return node.parameters.jsCode;
}

describe("n8n workflow HMAC golden parity with Convex backend", () => {
  const secret = "golden_shared_secret_1234567890";
  const convexSiteUrl = "https://lendloop-test.convex.site/";

  it("produces matching GET overdue-loans signature from overdue-reminders workflow code node", async () => {
    const wf = loadWorkflow("overdue-reminders.json");
    const signCode = getNodeCode(wf, "sign-get-overdue");

    const runner = new Function("require", "$env", signCode);
    const result = runner(require, {
      LENDLOOP_WEBHOOK_SECRET: secret,
      CONVEX_HTTP_SITE_URL: convexSiteUrl,
    }) as Array<{
      json: { convexSiteUrl: string; timestamp: string; signature: string };
    }>;

    const { convexSiteUrl: cleanBase, timestamp, signature } = result[0].json;
    expect(cleanBase).toBe("https://lendloop-test.convex.site");

    const res = await handleOverdueLoansRequest({
      request: new Request(`${cleanBase}/webhooks/n8n/overdue-loans`, {
        headers: {
          "X-LendLoop-Timestamp": timestamp,
          "X-LendLoop-Signature": signature,
        },
      }),
      secret,
      fetchOverdueLoans: async () => ({ todayIso: "2026-12-03", loans: [] }),
    });
    expect(res.status).toBe(200);
  });

  it("verifies outbound Convex WebhookSigner payloads inside request-notification workflow and accepts its signed ack", async () => {
    const wf = loadWorkflow("request-notification.json");
    const verifyCode = getNodeCode(wf, "verify-hmac");
    const ackCode = getNodeCode(wf, "format-and-sign");

    const payloadObj = {
      idempotencyKey: "loan.requested:loan_1:2026-12-01",
      loanId: "loan_1",
      eventType: "loan.requested",
      recipientRole: "lender",
      recipientDisplayName: "Alice",
      message: "Bob requested Drill",
      toolName: "Drill",
      status: "pending",
    };
    const rawBody = JSON.stringify(payloadObj);

    const signer = new WebhookSigner(secret);
    const { timestamp, signature } = await signer.sign({ canonicalPayload: rawBody });

    const verifyFn = new Function("require", "$env", "$input", verifyCode);
    const verified = verifyFn(
      require,
      { LENDLOOP_WEBHOOK_SECRET: secret },
      {
        first: () => ({
          json: {
            headers: {
              "X-LendLoop-Signature": signature,
              "X-LendLoop-Timestamp": timestamp,
            },
            rawBody,
            body: payloadObj,
          },
        }),
      },
    ) as Array<{ json: Record<string, unknown> }>;

    expect(verified[0].json.valid).toBe(true);

    const ackFn = new Function("require", "$env", "$input", ackCode);
    const ackOutput = ackFn(
      require,
      {
        LENDLOOP_WEBHOOK_SECRET: secret,
        CONVEX_HTTP_SITE_URL: convexSiteUrl,
      },
      {
        first: () => verified[0],
      },
    ) as Array<{
      json: {
        writeBackUrl: string;
        writeBackRawBody: string;
        writeBackTimestamp: string;
        writeBackSignature: string;
      };
    }>;

    const { writeBackUrl, writeBackRawBody, writeBackTimestamp, writeBackSignature } =
      ackOutput[0].json;

    const ackRes = await handleAutomationAckRequest({
      request: new Request(writeBackUrl, {
        method: "POST",
        headers: {
          "X-LendLoop-Timestamp": writeBackTimestamp,
          "X-LendLoop-Signature": writeBackSignature,
        },
        body: writeBackRawBody,
      }),
      secret,
      recordAutomation: async () => ({ ok: true, deduplicated: false }),
    });

    expect(ackRes.status).toBe(200);
  });
});
