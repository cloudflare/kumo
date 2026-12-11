/**
 * Server-side utilities for syntax highlighting powered by `@pierre/highlights`.
 *
 * Works in Node.js (Next.js RSC, Astro, Remix, build scripts) and Cloudflare
 * Workers (`workerd` conditional exports load pre-compiled `.wasm` modules).
 *
 * Uses `github-light` for light mode and `vesper` for dark mode via CSS `light-dark()`.
 *
 * @example
 * ```tsx
 * // Next.js RSC / Astro — structured tokens for unified <CodeBlock>
 * import { tokenizeCode } from "@cloudflare/kumo/code/server";
 * import { CodeBlock } from "@cloudflare/kumo/code";
 *
 * export default async function Page() {
 *   const code = `const x = 1;`;
 *   const highlighted = await tokenizeCode(code, "tsx");
 *   return <CodeBlock code={code} highlighted={highlighted} showLineNumbers />;
 * }
 * ```
 */

import { createHighlighter } from "@pierre/highlights/core";
import type { ReactNode } from "react";
import {
  convertTokensResult,
  loadPierreLanguages,
  loadPierreThemes,
  normalizeLanguage,
} from "./languages";
import type {
  HighlightedCode,
  LanguageInput,
  ShikiEngine,
  SupportedLanguage,
} from "./types";

const utf8Decoder = new TextDecoder();

export interface HighlightCodeOptions {
  /** @deprecated Engine selection is no longer needed; ignored. */
  engine?: ShikiEngine;
}

export interface CreateHighlighterOptions {
  /** @deprecated Engine selection is no longer needed; ignored. */
  engine?: ShikiEngine;
  /** Languages to support. Accepts canonical names or common aliases. */
  languages: LanguageInput[];
}

export interface ServerHighlighter {
  /** Highlight code and return an HTML string with `light-dark()` colors. */
  highlight: (code: string, lang: LanguageInput | (string & {})) => string;
  /** Tokenize code into structured `HighlightedCode` for `<CodeBlock highlighted={...} />`. */
  tokenize: (
    code: string,
    lang: LanguageInput | (string & {}),
  ) => HighlightedCode;
  /** Dispose the highlighter when done. */
  dispose: () => void;
}

/**
 * One-off HTML highlighting for a single code snippet.
 *
 * For multiple snippets, prefer `createServerHighlighter()`.
 * For `<CodeBlock highlighted={...} />`, prefer `tokenizeCode()`.
 */
export async function highlightCode(
  code: string,
  lang: LanguageInput | (string & {}),
  _options: HighlightCodeOptions = {},
): Promise<string> {
  const normalized = normalizeLanguage(lang);
  if (!normalized) {
    throw new Error(`[Kumo Code] Unsupported language "${lang}".`);
  }

  const [themes, langModules] = await Promise.all([
    loadPierreThemes(),
    loadPierreLanguages([normalized]),
  ]);

  const highlighter = await createHighlighter({
    langs: langModules,
    themes: [themes.light, themes.dark],
  });

  return utf8Decoder.decode(
    highlighter.codeToHtml(code, {
      lang: normalized,
      themes: { light: "github-light", dark: "vesper" },
      defaultColor: "light-dark()",
    }),
  );
}

/**
 * One-off structured tokenization for a single code snippet.
 *
 * Pass the returned `HighlightedCode` to `<CodeBlock code={code} highlighted={highlighted} />`
 * for zero-client-JS syntax highlighting with line numbers, diff lines, and focus lines.
 */
export async function tokenizeCode(
  code: string,
  lang: LanguageInput | (string & {}),
): Promise<HighlightedCode> {
  const normalized = normalizeLanguage(lang);
  if (!normalized) {
    throw new Error(`[Kumo Code] Unsupported language "${lang}".`);
  }

  const [themes, langModules] = await Promise.all([
    loadPierreThemes(),
    loadPierreLanguages([normalized]),
  ]);

  const highlighter = await createHighlighter({
    langs: langModules,
    themes: [themes.light, themes.dark],
  });

  return convertTokensResult(
    highlighter.codeToTokens(code, {
      lang: normalized,
      themes: { light: "github-light", dark: "vesper" },
      defaultColor: "light-dark()",
    }),
    normalized,
  );
}

/**
 * Create a reusable server highlighter for multiple code snippets.
 */
export async function createServerHighlighter(
  options: CreateHighlighterOptions,
): Promise<ServerHighlighter> {
  const validLanguages = [
    ...new Set(
      options.languages
        .map((lang) => normalizeLanguage(lang))
        .filter((lang): lang is SupportedLanguage => lang !== null),
    ),
  ];

  const [themes, langModules] = await Promise.all([
    loadPierreThemes(),
    loadPierreLanguages(validLanguages),
  ]);

  const highlighter = await createHighlighter({
    langs: langModules,
    themes: [themes.light, themes.dark],
  });

  return {
    highlight: (code: string, lang: LanguageInput | (string & {})): string => {
      const normalized = normalizeLanguage(lang) ?? lang;
      return utf8Decoder.decode(
        highlighter.codeToHtml(code, {
          lang: normalized,
          themes: { light: "github-light", dark: "vesper" },
          defaultColor: "light-dark()",
        }),
      );
    },
    tokenize: (
      code: string,
      lang: LanguageInput | (string & {}),
    ): HighlightedCode => {
      const normalized = normalizeLanguage(lang) ?? lang;
      return convertTokensResult(
        highlighter.codeToTokens(code, {
          lang: normalized,
          themes: { light: "github-light", dark: "vesper" },
          defaultColor: "light-dark()",
        }),
        normalized,
      );
    },
    dispose: () => {
      // @pierre/highlights instances are garbage-collected cleanly
    },
  };
}

/**
 * Props for the server `CodeBlock` HTML wrapper component.
 */
export interface CodeBlockProps {
  /** Pre-rendered HTML from `highlightCode()` or `createServerHighlighter().highlight()` */
  html: string;
  /** Accessible label for the scrollable code region. @default "Code snippet" */
  ariaLabel?: string;
  /** Additional CSS classes for the container */
  className?: string;
}

/**
 * Server component that wraps pre-rendered HTML from `highlightCode()`.
 *
 * For full features (line numbers, diff lines, focus lines, copy button),
 * use `tokenizeCode()` with `<CodeBlock highlighted={...} />` from `@cloudflare/kumo/code`.
 */
export function CodeBlock({
  html,
  ariaLabel = "Code snippet",
  className,
}: CodeBlockProps): ReactNode {
  const containerClass = className
    ? `group relative w-full min-w-0 rounded-md border border-kumo-fill bg-kumo-base ${className}`
    : "group relative w-full min-w-0 rounded-md border border-kumo-fill bg-kumo-base";

  return (
    <div className={containerClass}>
      <div
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- scrollable code region must be keyboard-focusable (WCAG 2.1.1)
        tabIndex={0}
        role="region"
        aria-label={ariaLabel}
        className="overflow-x-auto rounded-md focus-visible:ring-2 focus-visible:ring-kumo-brand focus-visible:outline-hidden focus-visible:ring-inset"
      >
        <div
          className="kumo-code kumo-shiki [&>pre]:!m-0 [&>pre]:!bg-transparent [&>pre]:p-4 [&>pre]:font-mono [&>pre]:text-sm [&>pre]:leading-relaxed"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      </div>
    </div>
  );
}
