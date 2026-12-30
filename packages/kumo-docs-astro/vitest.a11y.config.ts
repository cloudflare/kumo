import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite-plus";
import { playwright } from "vite-plus/test/browser-playwright";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { kumoHmrPlugin } from "./src/lib/vite-plugin-kumo-hmr";

const rootDir = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  plugins: [kumoHmrPlugin(), react(), tailwindcss()],
  resolve: {
    alias: {
      "~": resolve(rootDir, "src"),
    },
  },
  test: {
    clearMocks: false,
    fakeTimers: { toNotFake: ["Temporal"] },
    include: ["tests/**/*.a11y.browser.test.tsx"],
    setupFiles: ["./tests/setup-a11y.css"],
    browser: {
      enabled: true,
      provider: playwright(),
      instances: [{ browser: "chromium" }],
      locators: { exact: false },
    },
    testTimeout: 30_000,
  },
});
