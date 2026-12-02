import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],
      // Pure logic and adapters are covered at 100%. Convex entrypoints (`convex/*.ts`)
      // only wire these modules together, and the React UI is covered by rendering tests.
      include: [
        "convex/domain/**/*.ts",
        "convex/application/**/*.ts",
        "convex/integrations/**/*.ts",
        "convex/adapters/**/*.ts",
        "convex/validators.ts",
        "src/lib/**/*.ts",
      ],
      exclude: ["convex/domain/ids.ts"],
      thresholds: {
        lines: 100,
        functions: 100,
        branches: 100,
        statements: 100,
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "@convex": path.resolve(__dirname, "./convex"),
    },
  },
  esbuild: {
    jsx: "automatic",
  },
});
