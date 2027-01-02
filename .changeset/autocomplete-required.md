---
"@cloudflare/kumo": patch
---

Fix `Autocomplete` dropping `required`. It only affected the label, so a form could be submitted with an empty required field. It now reaches the form input, like `Combobox` and `Select`.
