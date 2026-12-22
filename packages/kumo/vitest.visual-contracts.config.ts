import { defineConfig } from "vite-plus";
import { playwright } from "vite-plus/test/browser-playwright";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Prebundle feedback runtime imports to avoid reloading the test iframe mid-test.
  optimizeDeps: {
    include: ["motion/react", "motion/react-mini", "@base-ui/react/slider"],
  },
  test: {
    include: ["**/*.visual.browser.test.tsx"],
    setupFiles: ["./tests/setup-browser.css"],
    browser: {
      enabled: true,
      provider: playwright(),
      instances: [{ browser: "chromium" }],
      screenshotFailures: true,
    },
    testTimeout: 2_000,
  },
});
