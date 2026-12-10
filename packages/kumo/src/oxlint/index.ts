import { fileURLToPath } from "node:url";
import { noDeprecatedComponentsRule } from "./rules/no-deprecated-components";
import { noDeprecatedPropsRule } from "./rules/no-deprecated-props";
import { noListChildSpacingRule } from "./rules/no-list-child-spacing";
import { noOnclickNavigationRule } from "./rules/no-onclick-navigation";
import { noPrimitiveColorsRule } from "./rules/no-primitive-colors";
import { noTailwindDarkVariantRule } from "./rules/no-tailwind-dark-variant";
import { tooltipNoInteractiveContentRule } from "./rules/tooltip-no-interactive-content";
import type { OxlintPlugin, OxlintPreset, RuleSeverity } from "./types";

export type {
  AstNode,
  OxlintPlugin,
  OxlintPreset,
  OxlintRule,
  RuleContext,
  RuleReport,
  RuleSeverity,
  RuleVisitor,
} from "./types";

export const rules = {
  "no-primitive-colors": noPrimitiveColorsRule,
  "no-tailwind-dark-variant": noTailwindDarkVariantRule,
  "no-deprecated-components": noDeprecatedComponentsRule,
  "no-deprecated-props": noDeprecatedPropsRule,
  "no-onclick-navigation": noOnclickNavigationRule,
  "tooltip-no-interactive-content": tooltipNoInteractiveContentRule,
  "no-list-child-spacing": noListChildSpacingRule,
};

export const KUMO_OXLINT_RULES: Record<string, RuleSeverity> = {
  "kumo/no-primitive-colors": "error",
  "kumo/no-tailwind-dark-variant": "error",
  "kumo/no-deprecated-components": "error",
  "kumo/no-deprecated-props": "error",
  "kumo/no-onclick-navigation": "error",
  "kumo/tooltip-no-interactive-content": "error",
  "kumo/no-list-child-spacing": "error",
};

export const plugin: OxlintPlugin = {
  meta: {
    name: "kumo",
  },
  rules,
};

const pluginPath = fileURLToPath(import.meta.url);

/**
 * Ready-to-use Oxlint preset for Kumo consumers.
 *
 * @example
 * ```ts
 * // oxlint.config.ts
 * import { preset } from "@cloudflare/kumo/oxlint";
 * import { defineConfig } from "oxlint";
 *
 * export default defineConfig({
 *   extends: [preset],
 * });
 * ```
 */
export const preset: OxlintPreset = {
  jsPlugins: [
    {
      name: "kumo",
      specifier: pluginPath,
    },
  ],
  rules: { ...KUMO_OXLINT_RULES },
};

export default plugin;
