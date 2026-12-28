import type { RuleSeverity } from "./types";

/**
 * Rule severities of the `@cloudflare/kumo/oxlint` preset. Shared by the JS
 * preset and by `scripts/css-build.ts`, which writes `oxlint.preset.json`.
 */
export const KUMO_OXLINT_RULES: Record<string, RuleSeverity> = {
  "kumo/no-primitive-colors": "error",
  "kumo/no-tailwind-dark-variant": "error",
  "kumo/no-deprecated-components": "error",
  "kumo/no-deprecated-props": "error",
  "kumo/no-onclick-navigation": "error",
  "kumo/tooltip-no-interactive-content": "error",
  "kumo/no-list-child-spacing": "error",
};
