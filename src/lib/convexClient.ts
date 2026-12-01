import { ConvexReactClient } from "convex/react";

export function isConfiguredEnvValue(value: string | undefined): value is string {
  return Boolean(
    value &&
      value.trim().length > 0 &&
      !value.includes("replace_me") &&
      !value.includes("replace-me"),
  );
}

/**
 * Module-scoped singleton container ensuring only one ConvexReactClient
 * instance is created per deployment URL in the browser lifecycle.
 */
class ConvexClientSingleton {
  private static instance: ConvexReactClient | null = null;
  private static activeUrl: string | null = null;

  static getClient(url: string | undefined): ConvexReactClient | null {
    if (!isConfiguredEnvValue(url)) {
      return null;
    }
    if (!ConvexClientSingleton.instance || ConvexClientSingleton.activeUrl !== url) {
      ConvexClientSingleton.instance = new ConvexReactClient(url);
      ConvexClientSingleton.activeUrl = url;
    }
    return ConvexClientSingleton.instance;
  }

  static resetForTests(): void {
    ConvexClientSingleton.instance = null;
    ConvexClientSingleton.activeUrl = null;
  }
}

export function getConvexClient(url: string | undefined): ConvexReactClient | null {
  return ConvexClientSingleton.getClient(url);
}

export function resetConvexClientSingleton(): void {
  ConvexClientSingleton.resetForTests();
}
