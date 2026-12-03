---
"@cloudflare/kumo": patch
---

Forward focus props that Base UI supports but Kumo dropped. They pass straight through to the Base UI popup, and the default focus behaviour is unchanged:

- `Dialog`: `initialFocus` and `finalFocus`, to choose which element gets focus when the dialog opens and closes.
- `Combobox.Content`: `initialFocus` and `finalFocus`.
- `CommandPalette.Root` and `CommandPalette.Dialog`: `finalFocus`, to move focus somewhere other than the previous element after a command runs, and `onOpenChangeComplete`, to reset state once the close animation ends.
