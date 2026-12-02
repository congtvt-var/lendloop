import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],
      include: [
        "convex/domain/**/*.ts",
        "convex/lib/**/*.ts",
        "convex/services/**/*.ts",
        "convex/repositories/**/*.ts",
        "src/lib/**/*.ts",
      ],
      exclude: ["convex/services/repositories.ts"],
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
