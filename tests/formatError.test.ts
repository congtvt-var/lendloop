import { describe, expect, it } from "vitest";
import { formatUserError } from "@/lib/formatError";

describe("formatUserError", () => {
  it("strips Convex RPC wrapper prefixes cleanly", () => {
    expect(
      formatUserError(
        new Error(
          "[CONVEX M(loans:requestBorrow)] Server Error Uncaught ConflictError: This tool is already reserved.",
        ),
        "Fallback",
      ),
    ).toBe("This tool is already reserved.");

    expect(
      formatUserError(
        new Error("Uncaught Error: Only the tool owner can approve."),
        "Fallback",
      ),
    ).toBe("Only the tool owner can approve.");
  });

  it("returns fallback for non-Error or empty error messages", () => {
    expect(formatUserError("raw string", "Fallback msg")).toBe("Fallback msg");
    expect(formatUserError(new Error("   "), "Fallback msg")).toBe("Fallback msg");
    expect(
      formatUserError(new Error("[CONVEX M(x)] "), "Fallback msg"),
    ).toBe("Fallback msg");
  });
});
