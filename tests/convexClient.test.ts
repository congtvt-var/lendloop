import { describe, expect, it, vi } from "vitest";
import {
  getConvexClient,
  isConfiguredEnvValue,
  resetConvexClientSingleton,
} from "@/lib/convexClient";

vi.mock("convex/react", () => ({
  ConvexReactClient: class MockConvexClient {
    constructor(public readonly url: string) {}
  },
}));

describe("ConvexClient singleton & env helpers", () => {
  it("validates configured environment values strictly", () => {
    expect(isConfiguredEnvValue(undefined)).toBe(false);
    expect(isConfiguredEnvValue("   ")).toBe(false);
    expect(isConfiguredEnvValue("pk_test_replace_me")).toBe(false);
    expect(isConfiguredEnvValue("https://replace-me.convex.cloud")).toBe(false);
    expect(isConfiguredEnvValue("https://real-app.convex.cloud")).toBe(true);
  });

  it("returns null when unconfigured and caches singleton per URL", () => {
    resetConvexClientSingleton();
    expect(getConvexClient(undefined)).toBeNull();
    expect(getConvexClient("https://replace-me.convex.cloud")).toBeNull();

    const c1 = getConvexClient("https://one.convex.cloud");
    const c2 = getConvexClient("https://one.convex.cloud");
    expect(c1).not.toBeNull();
    expect(c1).toBe(c2);

    const c3 = getConvexClient("https://two.convex.cloud");
    expect(c3).not.toBe(c1);
  });
});
