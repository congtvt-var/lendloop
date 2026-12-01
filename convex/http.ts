import { httpRouter } from "convex/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { httpAction } from "./_generated/server";
import {
  handleAutomationAckHttpRequest,
  handleOverdueLoansHttpRequest,
} from "./services/httpHandlers";

const http = httpRouter();

http.route({
  path: "/webhooks/n8n/overdue-loans",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    return await handleOverdueLoansHttpRequest({
      request,
      secret: process.env.LENDLOOP_WEBHOOK_SECRET,
      fetchOverdueLoans: (todayIso) =>
        ctx.runQuery(internal.loans.getOverdueLoansInternal, { todayIso }),
    });
  }),
});

http.route({
  path: "/webhooks/n8n/automation-ack",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    return await handleAutomationAckHttpRequest({
      request,
      secret: process.env.LENDLOOP_WEBHOOK_SECRET,
      recordAutomation: (input) =>
        ctx.runMutation(internal.loans.recordAutomationActivityInternal, {
          ...input,
          loanId: input.loanId as Id<"loans">,
        }),
    });
  }),
});

export default http;
