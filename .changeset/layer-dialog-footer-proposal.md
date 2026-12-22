---
"@cloudflare/kumo": minor
---

LayerDialog proposal (for discussion): `LayerDialog.Content` accepts `title`, `description`, `primaryAction`, and `secondaryAction` props and shows the header X whenever neither footer slot has `type: "close"`; `LayerDialog.AlertContent` hides the X, requires a non-closing `primaryAction`, and defaults `secondaryAction` to a `"Cancel"` close button whose label can be customized. The body is optional when there is a description. The current slot API keeps working.
