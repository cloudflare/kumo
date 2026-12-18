"use client";

import { useContext, useCallback } from "react";
import { CodeContext } from "./context";
import { normalizeLanguage } from "./normalize";
import type { HighlightedCode, UseCodeHighlighterResult } from "./types";

/**
 * Hook for accessing syntax highlighting in custom implementations.
 *
 * Must be used within a `<CodeProvider>` (or deprecated `<ShikiProvider>`).
 *
 * @example
 * ```tsx
 * import { useCodeHighlighter } from "@cloudflare/kumo/code";
 *
 * function CustomCodeBlock({ code, lang }) {
 *   const { tokenize, isLoading } = useCodeHighlighter();
 *   if (isLoading) return <pre><code>{code}</code></pre>;
 *   const highlighted = tokenize(code, lang);
 *   // ...
 * }
 * ```
 */
export function useCodeHighlighter(): UseCodeHighlighterResult {
  const context = useContext(CodeContext);

  if (!context) {
    throw new Error(
      "useCodeHighlighter must be used within a CodeProvider. " +
        "Wrap your app with <CodeProvider> from '@cloudflare/kumo/code'.",
    );
  }

  const { engine, isLoading, error, languages, labels } = context;

  const tokenize = useCallback(
    (code: string, lang: string): HighlightedCode | null => {
      if (!engine) {
        return null;
      }

      if (!engine.supportsLanguage(lang)) {
        const normalized = normalizeLanguage(lang);
        if (languages !== "all") {
          console.warn(
            `[Kumo CodeBlock] Language "${lang}" is not in the CodeProvider's languages list. ` +
              `Add it to the languages array: languages={[...existing, '${normalized || lang}']} or pass languages="all". ` +
              `Rendering as plain text.`,
          );
        } else {
          console.warn(
            `[Kumo CodeBlock] Language "${lang}" is not supported. Rendering as plain text.`,
          );
        }
        return null;
      }

      try {
        return engine.tokenize(code, lang);
      } catch (err) {
        console.warn(
          `[Kumo CodeBlock] Failed to highlight code with language "${lang}":`,
          err,
        );
        return null;
      }
    },
    [engine, languages],
  );

  const highlight = useCallback(
    (code: string, lang: string): string | null => {
      if (!engine) {
        return null;
      }

      if (!engine.supportsLanguage(lang)) {
        const normalized = normalizeLanguage(lang);
        if (languages !== "all") {
          console.warn(
            `[Kumo CodeBlock] Language "${lang}" is not in the CodeProvider's languages list. ` +
              `Add it to the languages array: languages={[...existing, '${normalized || lang}']} or pass languages="all". ` +
              `Rendering as plain text.`,
          );
        } else {
          console.warn(
            `[Kumo CodeBlock] Language "${lang}" is not supported. Rendering as plain text.`,
          );
        }
        return null;
      }

      try {
        return engine.highlightHtml(code, lang);
      } catch (err) {
        console.warn(
          `[Kumo CodeBlock] Failed to highlight code with language "${lang}":`,
          err,
        );
        return null;
      }
    },
    [engine, languages],
  );

  return {
    tokenize,
    highlight,
    isLoading,
    isReady: !isLoading && engine !== null,
    error,
    labels,
  };
}
