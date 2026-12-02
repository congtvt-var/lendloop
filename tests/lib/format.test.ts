import { describe, expect, it } from "vitest";
import { formatLoanDurationLabel, formatRelativeActivityTime } from "@/lib/format";

describe("formatLoanDurationLabel", () => {
  it("names same-day and multi-day loans, and rejects invalid ranges", () => {
    expect(formatLoanDurationLabel("2026-12-01", "2026-12-01")).toBe("Same-day loan");
    expect(formatLoanDurationLabel("2026-12-01", "2026-12-04")).toBe("4-day loan");
    expect(formatLoanDurationLabel("2026-12-05", "2026-12-01")).toBeNull();
    expect(formatLoanDurationLabel("bad", "2026-12-01")).toBeNull();
  });
});

describe("formatRelativeActivityTime", () => {
  const now = 1_796_000_000_000;

  it("uses singular and plural units at each boundary", () => {
    expect(formatRelativeActivityTime(now - 20_000, now)).toBe("just now");
    expect(formatRelativeActivityTime(now - 60_000, now)).toBe("1 minute ago");
    expect(formatRelativeActivityTime(now - 5 * 60_000, now)).toBe("5 minutes ago");
    expect(formatRelativeActivityTime(now - 3_600_000, now)).toBe("1 hour ago");
    expect(formatRelativeActivityTime(now - 3 * 3_600_000, now)).toBe("3 hours ago");
    expect(formatRelativeActivityTime(now - 86_400_000, now)).toBe("1 day ago");
    expect(formatRelativeActivityTime(now - 2 * 86_400_000, now)).toBe("2 days ago");
  });

  it("clamps future timestamps to 'just now' and defaults the clock to now", () => {
    expect(formatRelativeActivityTime(now + 60_000, now)).toBe("just now");
    expect(formatRelativeActivityTime(Date.now())).toBe("just now");
  });
});
