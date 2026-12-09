/**
 * Syntax highlighting for Kumo powered by `@pierre/highlights`.
 *
 * This module is intentionally separate from the main `@cloudflare/kumo` export
 * to avoid bundling syntax highlighting for consumers who don't need it.
 *
 * Uses `github-light` for light mode and `vesper` for dark mode via CSS `light-dark()`.
 *
 * @example
 * ```tsx
 * import { CodeProvider, CodeBlock } from "@cloudflare/kumo/code";
 *
 * function App() {
 *   return (
 *     <CodeProvider languages={["tsx", "bash", "json"]}>
 *       <CodeBlock code="const x = 1;" lang="tsx" />
 *     </CodeProvider>
 *   );
 * }
 * ```
 *
 * @packageDocumentation
 */

// Components
export { CodeProvider, ShikiProvider, normalizeLanguage } from "./provider";
export { CodeBlock } from "./code-block";
export { CodeHighlighted } from "./code-highlighted";

// Hooks
export { useCodeHighlighter } from "./use-code-highlighter";
export { useShikiHighlighter } from "./use-shiki-highlighter";

// Constants
export { LANGUAGE_ALIASES } from "./types";

// Types
export type {
  CodeProviderProps,
  CodeBlockProps,
  CodeBlockVariant,
  CodeBlockLabels,
  CodeBlockDiffLines,
  CodeToken,
  HighlightedCode,
  LineRange,
  UseCodeHighlighterResult,
  SupportedLanguage,
  LanguageAlias,
  LanguageInput,
  // Deprecated Shiki-era types (kept for backwards compatibility)
  ShikiProviderProps,
  CodeHighlightedProps,
  CodeHighlightedVariant,
  CodeHighlightedLabels,
  UseShikiHighlighterResult,
  ShikiEngine,
  BundledLanguage,
} from "./types";
