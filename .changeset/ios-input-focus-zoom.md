---
"@cloudflare/kumo": patch
---

Stop iOS from zooming in when a Kumo text field gets focus. While a text field is mounted on iOS, Kumo adds `maximum-scale=1` to the page's viewport tag, and removes it once no text fields are left. Pinch-zoom still works on iOS. Other platforms, pages without a viewport tag, and pages that set their own `maximum-scale` are unchanged.
