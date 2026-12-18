import type { ReactNode } from "react";

/**
 * Supported languages for syntax highlighting.
 *
 * Kumo bundles a curated subset of languages to keep client bundle size small.
 * Pass `languages="all"` to `CodeProvider` to support all built-in languages.
 */
export type SupportedLanguage =
  | "javascript"
  | "typescript"
  | "jsx"
  | "tsx"
  | "json"
  | "jsonc"
  | "html"
  | "css"
  | "python"
  | "yaml"
  | "markdown"
  | "graphql"
  | "sql"
  | "bash"
  | "shell"
  | "diff"
  | "hcl"
  | "toml";

/**
 * Common language aliases mapped to their canonical SupportedLanguage names.
 *
 * Markdown code fences often use short aliases (e.g., `js`, `ts`, `sh`) that
 * don't match the canonical grammar names but should resolve to them.
 */
export const LANGUAGE_ALIASES = {
  js: "javascript",
  cjs: "javascript",
  mjs: "javascript",
  ts: "typescript",
  cts: "typescript",
  mts: "typescript",
  sh: "bash",
  zsh: "bash",
  yml: "yaml",
  py: "python",
  md: "markdown",
  gql: "graphql",
} as const satisfies Record<string, SupportedLanguage>;

/** A known alias that maps to a SupportedLanguage. */
export type LanguageAlias = keyof typeof LANGUAGE_ALIASES;

/** Any language identifier accepted by CodeProvider and highlight functions. */
export type LanguageInput = SupportedLanguage | LanguageAlias;

/**
 * A single styled token within a line of highlighted code.
 * Engine-agnostic and JSON-serializable for server-to-client transfer.
 */
export interface CodeToken {
  /** Token text without line breaks. */
  content: string;
  /** Inline CSS properties (camelCase) for this token. */
  style?: Record<string, string>;
}

/**
 * Pre-highlighted code result produced by `@cloudflare/kumo/code/server`
 * or `useCodeHighlighter().tokenize()`, accepted by `<CodeBlock highlighted={...} />`.
 */
export interface HighlightedCode {
  /** Tokenized lines in source order, one array per line. */
  lines: CodeToken[][];
  /** Language identifier used for highlighting. */
  lang?: string;
}

/** A 1-indexed line number or inclusive `[start, end]` range. */
export type LineRange = number | [number, number];

/** 1-indexed line numbers or ranges to mark as added or removed in a diff view. */
export interface CodeBlockDiffLines {
  /** Lines marked as added (`+` gutter marker and screen-reader cue). */
  added?: LineRange[];
  /** Lines marked as removed (`-` gutter marker and screen-reader cue). */
  removed?: LineRange[];
}

/** Visual appearance of `<CodeBlock>`. */
export type CodeBlockVariant = "default" | "plain";

/**
 * Localized labels for code block UI elements.
 */
export interface CodeBlockLabels {
  /** Label for copy button (default: "Copy") */
  copy?: string;
  /** Label shown after copying (default: "Copied!") */
  copied?: string;
  /** Accessible label for the scrollable code region */
  regionLabel?: string;
  /** Screen-reader prefix for added diff lines (default: "Added line") */
  diffAdded?: string;
  /** Screen-reader prefix for removed diff lines (default: "Removed line") */
  diffRemoved?: string;
}

/**
 * Props for CodeProvider component.
 */
export interface CodeProviderProps {
  /**
   * Languages to support.
   * - Pass an array of language names/aliases to lazy-load only those modules.
   * - Pass `"all"` to load all built-in languages.
   * @default ["typescript", "tsx", "javascript", "jsx", "bash", "json", "css", "html"]
   */
  languages?: LanguageInput[] | "all";

  /**
   * Localized labels for UI elements (copy button, region label, diff cues).
   * Can be overridden at the component level.
   * @example { copy: "Copier", copied: "Copié!" }
   */
  labels?: CodeBlockLabels;

  /** React children */
  children: ReactNode;
}

/**
 * Return value from `useCodeHighlighter` hook.
 */
export interface UseCodeHighlighterResult {
  /**
   * Tokenize code into structured lines for custom rendering or `<CodeBlock highlighted={...} />`.
   * Returns `null` if the highlighter is not ready or highlighting fails.
   */
  tokenize: (
    code: string,
    lang: LanguageInput | (string & {}),
  ) => HighlightedCode | null;

  /**
   * Highlight code and return an HTML string.
   * Returns `null` if the highlighter is not ready or highlighting fails.
   */
  highlight: (
    code: string,
    lang: LanguageInput | (string & {}),
  ) => string | null;

  /** True while the syntax highlighter is loading. */
  isLoading: boolean;

  /** True when `tokenize()` and `highlight()` are ready to call. */
  isReady: boolean;

  /** Error if highlighter initialization failed. */
  error: Error | null;

  /** Localized labels from provider. */
  labels: CodeBlockLabels;
}

/**
 * Props for the unified `<CodeBlock>` component.
 */
export interface CodeBlockProps {
  /** Raw source code (used for copy-to-clipboard, fallback, and client highlighting). */
  code: string;

  /**
   * Language name or alias (e.g. `"tsx"`, `"ts"`, `"bash"`, `"jsonc"`, `"hcl"`).
   * Omit or pass `"plain"` / `"text"` for unhighlighted monospace text.
   */
  lang?: LanguageInput | (string & {});

  /**
   * Optional pre-highlighted result from `@cloudflare/kumo/code/server`.
   * When provided, skips client-side WASM highlighting and works without `<CodeProvider>`.
   */
  highlighted?: HighlightedCode;

  /** Optional header filename or title (e.g. `"wrangler.jsonc"`). */
  title?: string;

  /** Appearance: bordered card (`"default"`) or frameless (`"plain"`). @default "default" */
  variant?: CodeBlockVariant;

  /** Show line numbers gutter (`aria-hidden`, excluded from copy). @default false */
  showLineNumbers?: boolean;

  /** Starting line number when `showLineNumbers` is true. @default 1 */
  startLine?: number;

  /** 1-indexed lines or `[start, end]` ranges to visually emphasize. */
  highlightLines?: LineRange[];

  /** 1-indexed lines to mark as added/removed (with `+`/`-` markers and screen-reader cues). */
  diffLines?: CodeBlockDiffLines;

  /** 1-indexed lines or `[start, end]` ranges to focus (dims all other lines until hover/focus). */
  focusLines?: LineRange[];

  /** Show copy-to-clipboard button. @default true for variant="default", false for "plain" */
  showCopyButton?: boolean;

  /** Soft-wrap long lines instead of horizontal scroll. @default false */
  wrap?: boolean;

  /** Override provider labels for this instance. */
  labels?: CodeBlockLabels;

  /** Additional CSS classes for the outer container. */
  className?: string;
}

// ============================================================================
// Deprecated Shiki-era types (kept for backwards compatibility; no major bump)
// ============================================================================

/**
 * @deprecated Engine selection is no longer needed; `CodeProvider` uses a single fast WASM engine.
 */
export type ShikiEngine = "javascript" | "wasm";

/**
 * @deprecated Use `CodeBlockLabels` instead.
 */
export type CodeHighlightedLabels = CodeBlockLabels;

/**
 * @deprecated Use `CodeProviderProps` instead.
 */
export interface ShikiProviderProps {
  /** @deprecated Ignored; `CodeProvider` no longer requires an engine choice. */
  engine?: ShikiEngine;
  /** Languages to support. */
  languages: LanguageInput[];
  /** Localized labels for UI elements. */
  labels?: CodeHighlightedLabels;
  /** React children */
  children: ReactNode;
}

/**
 * @deprecated Use `UseCodeHighlighterResult` instead.
 */
export interface UseShikiHighlighterResult {
  highlight: (
    code: string,
    lang: LanguageInput | (string & {}),
  ) => string | null;
  isLoading: boolean;
  isReady: boolean;
  error: Error | null;
  labels: CodeHighlightedLabels;
}

/**
 * @deprecated Use `CodeBlockVariant` instead.
 */
export type CodeHighlightedVariant = CodeBlockVariant;

/**
 * @deprecated Use `CodeBlockProps` instead.
 */
export interface CodeHighlightedProps {
  /** Source code to display */
  code: string;
  /** Language identifier for syntax highlighting */
  lang: LanguageInput | (string & {});
  /** Display line numbers */
  showLineNumbers?: boolean;
  /** Lines to visually emphasize (1-indexed) */
  highlightLines?: LineRange[];
  /** Override provider labels for this instance */
  labels?: CodeHighlightedLabels;
  /** Additional CSS classes */
  className?: string;
  /** Code block appearance. @default "default" */
  variant?: CodeHighlightedVariant;
  /** Show copy-to-clipboard button. @default false */
  showCopyButton?: boolean;
}

/** @deprecated Use SupportedLanguage instead */
export type BundledLanguage = SupportedLanguage;
