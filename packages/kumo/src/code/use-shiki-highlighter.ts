"use client";

import { useContext } from "react";
import { CodeContext } from "./context";
import { useCodeHighlighter } from "./use-code-highlighter";
import type { UseShikiHighlighterResult } from "./types";

/**
 * @deprecated Use `useCodeHighlighter` instead.
 */
export function useShikiHighlighter(): UseShikiHighlighterResult {
  const context = useContext(CodeContext);

  if (!context) {
    throw new Error(
      "useShikiHighlighter must be used within a ShikiProvider. " +
        "Wrap your app with <CodeProvider> (or <ShikiProvider>) from '@cloudflare/kumo/code'.",
    );
  }

  const { highlight, isLoading, isReady, error, labels } = useCodeHighlighter();

  return {
    highlight,
    isLoading,
    isReady,
    error,
    labels,
  };
}
