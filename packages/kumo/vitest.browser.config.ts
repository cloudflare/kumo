import { defineConfig } from "vite-plus";
import { playwright } from "vite-plus/test/browser-playwright";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    // Vitest 5 compatibility: keep the v4 defaults until tests are reviewed.
    clearMocks: false,
    fakeTimers: { toNotFake: ["Temporal"] },
    include: ["**/*.browser.test.tsx"],
    setupFiles: ["./tests/setup-browser.css"],
    browser: {
      enabled: true,
      provider: playwright(),
      // https://vitest.dev/config/browser/playwright
      instances: [{ browser: "chromium" }],
      // Vitest 5 compatibility: v4 matched locator text loosely by default.
      locators: { exact: false },
    },
    /**
     * Intentionally tiny timeout because components should render quick
     */
    testTimeout: 2_000,
  },
});
