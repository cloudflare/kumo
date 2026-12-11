---
"@cloudflare/kumo": patch
---

`Button`: keep loading buttons focusable with `aria-disabled="true"` and `aria-busy="true"` instead of setting the native `disabled` attribute, even without a `title` or when `disabled` is also passed. Clicks, key presses, and form submission are still blocked, so keyboard focus stays on the button during async actions instead of dropping to `document.body`. Plain `disabled` buttons without a `title` are unchanged.
