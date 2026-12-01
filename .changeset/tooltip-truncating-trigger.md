---
"@cloudflare/kumo": patch
---

fix(tooltip): truncating children (e.g. `<Text truncate>`) now truncate inside a Tooltip trigger instead of overflowing a fixed-width container. In a flex row, pass `className="min-w-0"` to the Tooltip so the trigger can shrink.
