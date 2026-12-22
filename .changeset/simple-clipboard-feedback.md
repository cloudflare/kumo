---
"@cloudflare/kumo": major
---

Add `ClipboardText variant="simple"` for a selectable input with ghost copy/reveal controls and caller-owned trailing actions. Preserve the default divided aesthetic and support `tooltip={{}}` independently in either variant.

Replace the previous hover popup and copied toast with coordinated 150ms tooltip feedback. Preserve custom `tooltip.text`, `tooltip.copiedText`, and `tooltip.side`, native tooltip rendering, instant keyboard feedback, reduced motion, interrupted dismissal/reopening, and shared tooltip delay groups.

Keep simple action buttons square, padding-free, and non-shrinking at 20px/26px/30px across sm/base/lg. Make built-in hints consistently opt-in, preserve masking and full-value copying, and expose `ClipboardTextProps` through both entry points. Handle failed and stale clipboard writes without reporting success.

Default tooltip instructions change from `Copy` to `Copy to clipboard`, and success changes from `Copied` to `Copied!`. Use `tooltip={{ text: "Copy", copiedText: "Copied" }}` to retain the previous wording. Copied feedback now uses a tooltip instead of an anchored toast.
