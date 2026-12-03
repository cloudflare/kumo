---
"@cloudflare/kumo": patch
---

Add `initialFocus` and `finalFocus` to `LayerDialog.Content`. They pass through to Base UI's `Drawer.Popup`, so a dialog can focus its field when it opens or send focus somewhere other than the trigger when it closes. The default is unchanged: the popup takes focus.
