import { describe, expect, it } from "vitest";
import { buildCanonicalHttpRequest } from "@convex/integrations/canonicalRequest";

describe("buildCanonicalHttpRequest", () => {
  const base = "https://example.convex.site/webhooks/n8n/overdue-loans";

  it("upper-cases the method and omits the query when there is none", () => {
    expect(buildCanonicalHttpRequest("get", base)).toBe("GET:/webhooks/n8n/overdue-loans");
  });

  it("sorts parameters by name, then by value", () => {
    expect(buildCanonicalHttpRequest("GET", `${base}?b=2&a=1&a=0`)).toBe(
      "GET:/webhooks/n8n/overdue-loans?a=0&a=1&b=2",
    );
  });

  it("orders keys by UTF-16 code units, not by locale collation", () => {
    // localeCompare would place "a" before "B"; code-unit order places "B" (0x42) first.
    expect(buildCanonicalHttpRequest("GET", `${base}?a=1&B=2`)).toBe(
      "GET:/webhooks/n8n/overdue-loans?B=2&a=1",
    );
  });

  it("is independent of the order the caller sent parameters in", () => {
    expect(buildCanonicalHttpRequest("GET", `${base}?today=2026-12-05&z=1`)).toBe(
      buildCanonicalHttpRequest("GET", `${base}?z=1&today=2026-12-05`),
    );
  });
});
