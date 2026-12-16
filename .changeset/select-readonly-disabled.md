---
"@cloudflare/kumo": patch
---

Select: keep the value legible when disabled, and add a read-only style.

- **Disabled** no longer fades the whole trigger to 50% opacity (which stacked with the button's 70% text to ~35%). It now uses a recessed surface with `text-kumo-subtle` text and caret.
- **Read-only** (`readOnly`) gets a recessed surface with full-strength text, no caret, no hover state and a default cursor. The popup no longer opens, so users can't browse options they can't pick. The trigger stays focusable and announces `aria-readonly`.
