---
"@cloudflare/kumo": patch
---

`Tabs`: keep the segmented active indicator on the active tab when the tab list starts or stops overflowing after mount. The list now keeps the same inner padding in both states, so the tabs no longer shift 2px / 4px inside it while the indicator keeps its old offsets.
