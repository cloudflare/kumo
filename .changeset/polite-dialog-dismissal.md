---
"@cloudflare/kumo": minor
---

Support dismiss-only `LayerDialog.Actions` footers with the native dismiss button aligned right and no automatic X. Add a `LayerDialog.Link` compound slot for contextual navigation on the left, with ghost styling, `LinkProvider` routing, and `render` composition; in this mode dismissal uses primary styling while retaining native close behavior. Preserve the existing primary-action layout and reject combining a contextual link with a primary action. Allow long dismiss-only footer labels to wrap.
