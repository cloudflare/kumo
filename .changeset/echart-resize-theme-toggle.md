---
"@cloudflare/kumo": patch
---

Fix `Chart` ResizeObserver resizing the disposed ECharts instance instead of the newly initialized instance after `isDarkMode` changes.
