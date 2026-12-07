---
"@cloudflare/kumo": patch
---

`CommandPalette.Input` no longer closes the dialog when Escape is pressed while an IME is composing (Japanese, Chinese, Korean), so cancelling a conversion keeps the palette and the typed text. A consumer `onKeyDown` passed to `CommandPalette.Input` is also no longer called for keys pressed while an IME is composing.
