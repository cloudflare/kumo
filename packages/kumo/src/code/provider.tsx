"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  CodeContext,
  type CodeContextValue,
  type InternalCodeEngine,
} from "./context";
import {
  DEFAULT_CODE_LANGUAGES,
  convertTokensResult,
  loadPierreLanguages,
  loadPierreThemes,
  normalizeLanguage,
} from "./languages";
import type {
  CodeBlockLabels,
  CodeProviderProps,
  ShikiProviderProps,
  SupportedLanguage,
} from "./types";

export { normalizeLanguage } from "./normalize";

const DEFAULT_LABELS: CodeBlockLabels = {
  copy: "Copy",
  copied: "Copied!",
  diffAdded: "Added line",
  diffRemoved: "Removed line",
};

const utf8Decoder = new TextDecoder();

/**
 * Provider component that initializes and manages syntax highlighting.
 *
 * Lazy-loads only the requested languages on mount via `@pierre/highlights/core`
 * (or all built-in languages when `languages="all"`). While loading, child
 * `<CodeBlock>` components render plain text with zero layout shift.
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
 */
export function CodeProvider({
  languages = DEFAULT_CODE_LANGUAGES,
  labels,
  children,
}: CodeProviderProps): React.JSX.Element {
  const [state, setState] = useState<{
    engine: InternalCodeEngine | null;
    isLoading: boolean;
    error: Error | null;
    languages: SupportedLanguage[] | "all";
  }>({
    engine: null,
    isLoading: true,
    error: null,
    languages: [],
  });

  // Equivalent inline `languages` arrays must not re-create the highlighter
  const isAllLanguages = languages === "all";
  const languageKey = isAllLanguages
    ? "__all__"
    : [
        ...new Set(
          languages
            .map((lang) => normalizeLanguage(lang))
            .filter((lang): lang is SupportedLanguage => lang !== null),
        ),
      ]
        .sort()
        .join(",");

  useEffect(() => {
    let cancelled = false;

    const validLanguages: SupportedLanguage[] | "all" = isAllLanguages
      ? "all"
      : languageKey
        ? (languageKey.split(",") as SupportedLanguage[])
        : [];

    // Children must fall back to plain text while reinitializing,
    // and a retry after a failed init must not keep showing the stale error.
    setState((prev) =>
      prev.engine || prev.error
        ? { engine: null, isLoading: true, error: null, languages: [] }
        : prev,
    );

    async function initialize() {
      try {
        const themes = await loadPierreThemes();

        let engine: InternalCodeEngine;

        if (validLanguages === "all") {
          const highlights = await import("@pierre/highlights");

          engine = {
            supportsLanguage: (lang: string) =>
              highlights.isSupportedLanguage(lang),
            tokenize: (code: string, lang: string) =>
              convertTokensResult(
                highlights.codeToTokens(code, {
                  lang,
                  themes: { light: themes.light, dark: themes.dark },
                  defaultColor: "light-dark()",
                }),
                lang,
              ),
            highlightHtml: (code: string, lang: string) =>
              utf8Decoder.decode(
                highlights.codeToHtml(code, {
                  lang,
                  themes: { light: themes.light, dark: themes.dark },
                  defaultColor: "light-dark()",
                }),
              ),
          };
        } else {
          const [{ createHighlighter }, langModules] = await Promise.all([
            import("@pierre/highlights/core"),
            loadPierreLanguages(validLanguages),
          ]);

          const highlighter = await createHighlighter({
            langs: langModules,
            themes: [themes.light, themes.dark],
          });

          const loadedSet = new Set(validLanguages);

          engine = {
            supportsLanguage: (lang: string) => {
              const normalized = normalizeLanguage(lang);
              return normalized !== null && loadedSet.has(normalized);
            },
            tokenize: (code: string, lang: string) => {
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
            highlightHtml: (code: string, lang: string) => {
              const normalized = normalizeLanguage(lang) ?? lang;
              return utf8Decoder.decode(
                highlighter.codeToHtml(code, {
                  lang: normalized,
                  themes: { light: "github-light", dark: "vesper" },
                  defaultColor: "light-dark()",
                }),
              );
            },
          };
        }

        if (cancelled) {
          return;
        }

        setState({
          engine,
          isLoading: false,
          error: null,
          languages: validLanguages,
        });
      } catch (err) {
        if (!cancelled) {
          setState({
            engine: null,
            isLoading: false,
            error:
              err instanceof Error
                ? err
                : new Error("Failed to load syntax highlighter"),
            languages: [],
          });
        }
      }
    }

    void initialize();

    return () => {
      cancelled = true;
    };
  }, [isAllLanguages, languageKey]);

  const mergedLabels = useMemo(
    () => ({ ...DEFAULT_LABELS, ...labels }),
    [labels],
  );

  const contextValue = useMemo<CodeContextValue>(
    () => ({
      engine: state.engine,
      isLoading: state.isLoading,
      error: state.error,
      languages: state.languages,
      labels: mergedLabels,
    }),
    [state.engine, state.isLoading, state.error, state.languages, mergedLabels],
  );

  return (
    <CodeContext.Provider value={contextValue}>{children}</CodeContext.Provider>
  );
}

CodeProvider.displayName = "CodeProvider";

/**
 * @deprecated Use `CodeProvider` instead. `engine` is no longer needed.
 */
export function ShikiProvider({
  languages,
  labels,
  children,
}: ShikiProviderProps): React.JSX.Element {
  return (
    <CodeProvider languages={languages} labels={labels}>
      {children}
    </CodeProvider>
  );
}

ShikiProvider.displayName = "ShikiProvider";
