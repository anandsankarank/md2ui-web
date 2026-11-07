/// <reference types="vitest" />
import { defineConfig } from "vite";
import { resolve } from "path";

export default defineConfig({
  resolve: {
    alias: {
      "@a-mdui/core": resolve(__dirname, "packages/core/src/index.ts"),
      "@a-mdui/web": resolve(__dirname, "packages/web/src/index.ts"),
      "@a-mdui/react": resolve(__dirname, "packages/react/src/index.ts")
    }
  },
  test: {
    globals: true,
    environment: "happy-dom",
    include: ["packages/*/test/**/*.test.{ts,tsx}"],
    pool: "forks"
  }
});
