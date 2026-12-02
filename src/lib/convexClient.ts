import { ConvexReactClient } from "convex/react";

export function isConfiguredEnvValue(value: string | undefined): value is string {
  return Boolean(
    value &&
      value.trim().length > 0 &&
      !value.includes("replace_me") &&
      !value.includes("replace-me"),
  );
}

const clientCache = new Map<string, ConvexReactClient>();

export function getConvexClient(
  url: string | undefined,
): ConvexReactClient | null {
  if (!isConfiguredEnvValue(url)) {
    return null;
  }
  const existing = clientCache.get(url);
  if (existing) {
    return existing;
  }
  const client = new ConvexReactClient(url);
  clientCache.set(url, client);
  return client;
}
