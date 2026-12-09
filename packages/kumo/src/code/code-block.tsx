"use client";

import React, { useCallback, useContext, useEffect, useMemo } from "react";
import { cn } from "../utils/cn";
import { useCopyFeedback } from "../utils/use-copy-feedback";
import { Button } from "../components/button";
import { CodeContext } from "./context";
import {
  expandLineRanges,
  isPlainLanguage,
  normalizeLanguage,
} from "./normalize";
import type { CodeBlockLabels, CodeBlockProps, CodeToken } from "./types";

const DEFAULT_LABELS: Required<
  Pick<CodeBlockLabels, "copy" | "copied" | "diffAdded" | "diffRemoved">
> = {
  copy: "Copy",
  copied: "Copied!",
  diffAdded: "Added line",
  diffRemoved: "Removed line",
};

/**
 * Unified syntax-highlighted code block powered by `@pierre/highlights`.
 *
 * Accepts either:
 * - `code` + `lang` inside a `<CodeProvider>` (client-side lazy WASM highlighting), or
 * - `code` + `highlighted` from `@cloudflare/kumo/code/server` (zero client WASM).
 *
 * Supports line numbers, line highlighting, diff lines (with `+`/`-` gutter
 * markers and screen-reader cues), focus lines, optional header title,
 * soft-wrapping, and keyboard-accessible scrolling and copy controls.
 */
export function CodeBlock({
  code,
  lang,
  highlighted: preHighlighted,
  title,
  variant = "default",
  showLineNumbers = false,
  startLine = 1,
  highlightLines,
  diffLines,
  focusLines,
  showCopyButton,
  wrap = false,
  labels: labelOverrides,
  className,
}: CodeBlockProps): React.JSX.Element {
  const context = useContext(CodeContext);
  const { copied, runCopy } = useCopyFeedback();

  const resolvedShowCopyButton = showCopyButton ?? variant !== "plain";

  const labels = useMemo(
    () => ({
      ...DEFAULT_LABELS,
      ...context?.labels,
      ...labelOverrides,
    }),
    [context?.labels, labelOverrides],
  );

  const handleCopy = useCallback(async () => {
    await runCopy(
      () => navigator.clipboard.writeText(code),
      (err) =>
        console.error("[Kumo CodeBlock] Failed to copy to clipboard:", err),
    );
  }, [code, runCopy]);

  // Still show the code on error; log once per error, not every render
  const contextError = context?.error ?? null;
  useEffect(() => {
    if (contextError) {
      console.error(
        "[Kumo CodeBlock] Highlighter initialization error:",
        contextError,
      );
    }
  }, [contextError]);

  const engine = context?.engine ?? null;
  const configuredLanguages = context?.languages;

  // Tokenize via CodeProvider when pre-highlighted tokens are not supplied
  const tokenized = useMemo(() => {
    if (preHighlighted) {
      return preHighlighted;
    }

    if (!engine || isPlainLanguage(lang)) {
      return null;
    }

    const targetLang = lang!;
    if (!engine.supportsLanguage(targetLang)) {
      const normalized = normalizeLanguage(targetLang);
      if (configuredLanguages !== "all") {
        console.warn(
          `[Kumo CodeBlock] Language "${targetLang}" is not in the CodeProvider's languages list. ` +
            `Add it to the languages array: languages={[...existing, '${normalized || targetLang}']} or pass languages="all". ` +
            `Rendering as plain text.`,
        );
      } else {
        console.warn(
          `[Kumo CodeBlock] Language "${targetLang}" is not supported. Rendering as plain text.`,
        );
      }
      return null;
    }

    try {
      return engine.tokenize(code, targetLang);
    } catch (err) {
      console.warn(
        `[Kumo CodeBlock] Failed to highlight code with language "${targetLang}":`,
        err,
      );
      return null;
    }
  }, [preHighlighted, engine, code, lang, configuredLanguages]);

  // Fall back to plain lines while loading or when unhighlighted
  const lines: CodeToken[][] = useMemo(() => {
    if (tokenized) {
      return tokenized.lines;
    }
    return code.split("\n").map((line) => (line ? [{ content: line }] : []));
  }, [tokenized, code]);

  const isSingleLine = lines.length === 1;
  const effectiveStartLine = Math.max(1, startLine);
  const lineNumberWidth = String(effectiveStartLine + lines.length - 1).length;

  const highlightSet = useMemo(
    () => expandLineRanges(highlightLines),
    [highlightLines],
  );
  const diffAddedSet = useMemo(
    () => expandLineRanges(diffLines?.added),
    [diffLines?.added],
  );
  const diffRemovedSet = useMemo(
    () => expandLineRanges(diffLines?.removed),
    [diffLines?.removed],
  );
  const focusSet = useMemo(() => expandLineRanges(focusLines), [focusLines]);

  const hasDiff = diffAddedSet.size > 0 || diffRemovedSet.size > 0;
  const hasFocus = focusSet.size > 0;
  const isHighlightedOutput = tokenized !== null;

  const regionLabel =
    labels.regionLabel ??
    (title
      ? `${title} code`
      : lang && !isPlainLanguage(lang)
        ? `${lang} code snippet`
        : "Code snippet");

  const isInlineSingleLineCopy =
    resolvedShowCopyButton && isSingleLine && !title;

  const containerClasses = cn(
    "group/code kumo-code kumo-shiki relative m-0 w-full min-w-0 p-0",
    variant === "plain"
      ? "rounded-none border-0 bg-transparent"
      : "rounded-md border border-kumo-fill bg-kumo-base",
    isInlineSingleLineCopy && "flex items-center",
    className,
  );

  const copyButtonElement = resolvedShowCopyButton ? (
    <Button
      variant="secondary"
      size="sm"
      onClick={handleCopy}
      aria-label={copied ? labels.copied : labels.copy}
    >
      {copied ? labels.copied : labels.copy}
    </Button>
  ) : null;

  const floatingCopyButton =
    resolvedShowCopyButton && !title ? (
      <div
        className={cn(
          isSingleLine
            ? "shrink-0 px-2"
            : variant === "plain"
              ? "absolute top-0 right-0"
              : "absolute top-2 right-2",
          !copied &&
            "opacity-0 transition-opacity group-focus-within/code:opacity-100 group-hover/code:opacity-100 focus-within:opacity-100 motion-reduce:transition-none",
        )}
      >
        {copyButtonElement}
      </div>
    ) : null;

  const preClasses = cn(
    "!m-0 min-w-0 flex-1 !rounded-none !border-0 !bg-transparent",
    "font-mono text-sm leading-relaxed",
    "focus-visible:ring-2 focus-visible:ring-kumo-brand focus-visible:outline-hidden focus-visible:ring-inset",
    wrap ? "break-words whitespace-pre-wrap" : "overflow-x-auto",
    variant === "plain" ? "!p-0" : "!px-0 !py-4",
    !isHighlightedOutput && "text-kumo-subtle",
  );

  return (
    <div className={containerClasses}>
      {title && (
        <div
          className={cn(
            "flex items-center justify-between gap-2 border-b border-kumo-fill px-4 py-2",
            variant === "plain" && "px-0",
          )}
        >
          <span className="truncate font-mono text-xs text-kumo-subtle">
            {title}
          </span>
          {copyButtonElement}
        </div>
      )}

      <pre
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- scrollable code region must be keyboard-focusable (WCAG 2.1.1)
        tabIndex={0}
        role="region"
        aria-label={regionLabel}
        className={preClasses}
      >
        <code
          className={cn(
            "!m-0 block !border-0 !bg-transparent !p-0",
            wrap ? "w-full" : "w-fit min-w-full",
          )}
        >
          {lines.map((lineTokens, index) => {
            const lineNumber = effectiveStartLine + index;
            const isHighlighted = highlightSet.has(lineNumber);
            const isAdded = diffAddedSet.has(lineNumber);
            const isRemoved = !isAdded && diffRemovedSet.has(lineNumber);
            const isFocused = hasFocus && focusSet.has(lineNumber);
            const isDimmed = hasFocus && !isFocused;

            return (
              <span
                key={lineNumber}
                data-line={lineNumber}
                data-highlighted={isHighlighted || undefined}
                data-diff={
                  isAdded ? "added" : isRemoved ? "removed" : undefined
                }
                data-focused={isFocused || undefined}
                data-dimmed={isDimmed || undefined}
                className={cn(
                  "kumo-code-line flex min-h-[1.625em] w-full",
                  variant === "plain" ? "px-0" : "px-4",
                  isHighlighted &&
                    "kumo-code-line-highlighted line-highlighted",
                  isAdded && "bg-kumo-success-tint",
                  isRemoved && "bg-kumo-danger-tint",
                  isDimmed &&
                    "kumo-code-line-dimmed opacity-40 transition-opacity duration-150 group-focus-within/code:opacity-100 group-hover/code:opacity-100 motion-reduce:transition-none",
                )}
              >
                {showLineNumbers && !isSingleLine && (
                  <span
                    aria-hidden="true"
                    className="kumo-line-numbers mr-4 inline-block shrink-0 text-right tabular-nums opacity-40 select-none"
                    style={{ minWidth: `${lineNumberWidth}ch` }}
                  >
                    {lineNumber}
                  </span>
                )}
                {hasDiff && (
                  <span
                    aria-hidden="true"
                    className={cn(
                      "mr-2 inline-block w-3 shrink-0 text-center font-semibold select-none",
                      isAdded && "text-kumo-success",
                      isRemoved && "text-kumo-danger",
                    )}
                  >
                    {isAdded ? "+" : isRemoved ? "-" : " "}
                  </span>
                )}
                {isAdded && (
                  <span className="sr-only select-none">
                    {labels.diffAdded}:{" "}
                  </span>
                )}
                {isRemoved && (
                  <span className="sr-only select-none">
                    {labels.diffRemoved}:{" "}
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  {lineTokens.map((token, tokenIndex) => (
                    <span
                      key={tokenIndex}
                      style={token.style as React.CSSProperties | undefined}
                    >
                      {token.content}
                    </span>
                  ))}
                </span>
              </span>
            );
          })}
        </code>
      </pre>

      {floatingCopyButton}

      {resolvedShowCopyButton && (
        <span className="sr-only" role="status" aria-live="polite">
          {copied ? labels.copied : ""}
        </span>
      )}
    </div>
  );
}

CodeBlock.displayName = "CodeBlock";
