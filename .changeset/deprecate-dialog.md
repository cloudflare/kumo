---
"@cloudflare/kumo": patch
---

Deprecate `Dialog` in favor of `LayerDialog`

- Mark `Dialog` and its parts (`Dialog.Root`, `Dialog.Trigger`, `Dialog.Title`, `Dialog.Description`, `Dialog.Close`, and the named `Dialog*` exports) as `@deprecated`. `Dialog` will be removed in a future major release.
- New dialogs should use `LayerDialog`. Use `LayerDialog.Alert` in place of `Dialog.Root role="alertdialog"`.
- `Dialog` behaves the same as before for existing code.
- The Dialog docs page now shows a deprecation notice and a guide for moving to `LayerDialog`.
