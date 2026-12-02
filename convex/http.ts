import { httpRouter } from "convex/server";
import { internal } from "./_generated/api";
import { httpAction } from "./_generated/server";
import {
  AUTOMATION_ACK_PATH,
  handleAutomationAckRequest,
  handleOverdueLoansRequest,
  OVERDUE_LOANS_PATH,
} from "./integrations/inboundHttp";

const http = httpRouter();

http.route({
  path: OVERDUE_LOANS_PATH,
  method: "GET",
  handler: httpAction(async (ctx, request) =>
    handleOverdueLoansRequest({
      request,
      secret: process.env.LENDLOOP_WEBHOOK_SECRET,
      fetchOverdueLoans: (todayIso) =>
        ctx.runQuery(internal.loans.getOverdueLoansInternal, { todayIso }),
    }),
  ),
});

http.route({
  path: AUTOMATION_ACK_PATH,
  method: "POST",
  handler: httpAction(async (ctx, request) =>
    handleAutomationAckRequest({
      request,
      secret: process.env.LENDLOOP_WEBHOOK_SECRET,
      recordAutomation: (input) =>
        ctx.runMutation(internal.loans.recordAutomationActivityInternal, input),
    }),
  ),
});

export default http;
