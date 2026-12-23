import { defineConfig } from "vite-plus";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export default defineConfig({
  resolve: {
    alias: {
      "@": resolve(__dirname, "src"),
      "@cloudflare/kumo": resolve(__dirname, "src/index.ts"),
    },
  },
  test: {
    // Vitest 5 compatibility: keep the v4 defaults until tests are reviewed.
    clearMocks: false,
    fakeTimers: { toNotFake: ["Temporal"] },
    // Vitest 5 compatibility: inline projects get their own Vite server, as in v4.
    sharedViteServer: false,
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["**/*.test.{ts,tsx}", "**/*.stories.{ts,tsx}", "**/index.ts"],
    },
    projects: [
      // Unit tests
      {
        // Vitest 5 compatibility: don't inherit the root config (v4 behavior).
        extends: false,
        resolve: {
          alias: {
            "@": resolve(__dirname, "src"),
            "@cloudflare/kumo": resolve(__dirname, "src/index.ts"),
          },
        },
        test: {
          name: "unit",
          environment: "happy-dom",
          include: [
            "src/**/*.{test,spec}.{ts,tsx}",
            "scripts/**/*.{test,spec}.ts",
            "tests/**/*.{test,spec}.ts",
          ],
          exclude: ["**/*.browser.test.{ts,tsx}"],
          setupFiles: ["./tests/setup.ts"],
          globals: true,
        },
      },
    ],
  },
});
