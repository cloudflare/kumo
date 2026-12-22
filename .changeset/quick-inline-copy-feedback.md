---
"@cloudflare/kumo": major
---

Add `InlineCopyText presentation="tooltip"` for icon-free text with hover/focus instructions and persistent success/failure feedback. Keep `variant` independent for typography and preserve the default icon presentation.

Coordinate pointer feedback with 150ms label/icon slides and measured tooltip resizing. Preserve the native tooltip surface and tail, instant keyboard feedback, reduced motion, interruption/reopening, and shared tooltip delay groups. Keep triggers content-sized and copy/check icons aligned with the text's size and current color.

Make clipboard failures retryable, ignore stale writes, and reset feedback when the copied value changes. Preserve full-value copying, refs, callbacks, and consumer click cancellation.

The default success label changes from `Copied` to `Copied!`. Set `labels={{ copied: "Copied" }}` to retain the previous wording.
