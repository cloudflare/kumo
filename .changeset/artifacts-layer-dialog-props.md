---
"@cloudflare/kumo": patch
---

The Artifacts block's dialogs use the `LayerDialog.Content` and `LayerDialog.AlertContent` props instead of the deprecated slot components. The Fork dialog's title now wraps in full instead of being cut off after two lines, and the phone sheet's **Revoke token** button is described by the token's ID instead of including it in its name.
