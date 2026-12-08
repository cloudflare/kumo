---
"@cloudflare/kumo": minor
---

`Toast`: `primary` and `secondary` actions now use the toast variant's accent color, matching `Banner.Action`. Info toasts use info colors, error toasts use danger colors, warning toasts use warning colors, and success toasts use success colors. Default toasts keep standard button colors. Toast actions now default to `size="sm"`; pass `size` on an action to override it. The `actions` API is unchanged.

Toast titles now use `<Text variant="heading">` styling (16px semibold), and descriptions use `<Text variant="secondary">` styling (14px muted). On success, error, warning, and info toasts, the title and description use the variant's text color.

Toasts now use 12px top and bottom padding (`px-4 py-3`, was `p-4`). Toasts with actions keep 16px of space below the action buttons.
