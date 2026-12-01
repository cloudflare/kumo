---
"@cloudflare/kumo": patch
---

fix(tooltip): truncating children (e.g. `<Text truncate>`) now truncate inside a Tooltip trigger instead of overflowing their container, including when the trigger sits in a flex row
