---
"@cloudflare/kumo": patch
---

Stop iOS from zooming in when a Kumo text field gets focus. While a Kumo text field has focus on iOS, Kumo adds `maximum-scale=1` to the page's viewport tag and removes it again on blur, so pinch-zoom is only affected while typing (and iOS browsers still allow pinch-zoom). Other platforms, pages without a viewport tag, and pages that set their own `maximum-scale` are unchanged. Kumo text fields mark their `<input>` / `<textarea>` with `data-kumo-prevent-focus-zoom`; pass `data-kumo-prevent-focus-zoom={undefined}` to opt a single field out.
