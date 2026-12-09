---
"@cloudflare/kumo": minor
---

Migrate `@cloudflare/kumo/code` and `@cloudflare/kumo/code/server` from Shiki 4 to `@pierre/highlights` (internal, pinned `0.6.0`) and add the unified `<CodeBlock>` and `<CodeProvider>` API:

- Add `<CodeProvider>` (lazy per-language `@pierre/highlights/core` by default, or `languages="all"`), `<CodeBlock>`, and `useCodeHighlighter()` in `@cloudflare/kumo/code`.
- Render `<CodeBlock>` from structured `codeToTokens()` output with native CSS `light-dark()` colors, line numbers (`aria-hidden`, excluded from copy), line highlight ranges, diff lines (`+`/`-` gutter markers + screen-reader cues + semantic tints), focus lines, optional title header, and soft-wrapping.
- Improve keyboard accessibility: scrollable `<pre>` regions have `tabIndex={0}`, `role="region"`, and `aria-label`; floating copy buttons reveal on `focus-within`.
- Add `tokenizeCode()` and `highlighter.tokenize()` to `@cloudflare/kumo/code/server` with `workerd` conditional-export support for Cloudflare Workers.
- Keep `ShikiProvider`, `CodeHighlighted`, and `useShikiHighlighter` as deprecated backwards-compatible wrappers and remove the `[data-mode="dark"] .kumo-shiki span` override.
