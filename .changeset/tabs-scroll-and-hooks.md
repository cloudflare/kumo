---
"@cloudflare/kumo": patch
---

Fix `Tabs` hook ordering when `tabs` changes between empty and non-empty, and scroll clicked tabs horizontally inside the tab list instead of calling `scrollIntoView` on the page.
