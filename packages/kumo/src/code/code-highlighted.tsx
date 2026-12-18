"use client";

import React from "react";
import { CodeBlock } from "./code-block";
import type { CodeHighlightedProps } from "./types";

/**
 * @deprecated Use `CodeBlock` from `@cloudflare/kumo/code` instead.
 *
 * Thin wrapper around `<CodeBlock>` that preserves `showCopyButton={false}` as
 * the default for backwards compatibility.
 */
export function CodeHighlighted({
  showCopyButton = false,
  ...props
}: CodeHighlightedProps): React.JSX.Element {
  return <CodeBlock showCopyButton={showCopyButton} {...props} />;
}

CodeHighlighted.displayName = "CodeHighlighted";
