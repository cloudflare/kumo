/**
 * Minimal ESLint / Oxlint JS plugin types.
 *
 * Kept self-contained so `@cloudflare/kumo/oxlint` requires zero runtime
 * dependencies (no `oxlint`, `eslint`, or `vite-plus` needed at runtime).
 */

export interface AstNode {
  type: string;
  parent?: AstNode | null;
  [key: string]: unknown;
}

export interface RuleReport {
  node: AstNode;
  messageId: string;
  data?: Record<string, string>;
}

export interface RuleContext {
  filename?: string;
  report(descriptor: RuleReport): void;
}

export type RuleVisitor = Record<string, ((node: AstNode) => void) | undefined>;

export interface OxlintRule {
  meta: {
    type: "problem" | "suggestion" | "layout";
    docs: {
      description: string;
    };
    messages: Record<string, string>;
    schema?: unknown[];
  };
  create(context: RuleContext): RuleVisitor;
}

export interface OxlintPlugin {
  meta: {
    name: string;
  };
  rules: Record<string, OxlintRule>;
}

export type RuleSeverity = "off" | "warn" | "error";

export interface OxlintPreset {
  jsPlugins: Array<string | { name: string; specifier: string }>;
  rules: Record<string, RuleSeverity>;
}
