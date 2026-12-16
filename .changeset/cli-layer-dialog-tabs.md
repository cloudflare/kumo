---
"@cloudflare/kumo": minor
---

- Support zero-config, multi-file `kumo add <block>`: installs into `src/components/kumo` when `kumo.json` is absent (existing `kumo.json` still applies), copies all files in multi-file blocks, matches block names case-insensitively, and prints imports relative to `src/App.tsx`.
- Improve `LayerDialog` mobile sheets with a touch-sized close button, safe-area padding, and an `85dvh` maximum height cap.
- Fix `Tabs` hook ordering when `tabs` changes between empty and non-empty, and scroll clicked tabs horizontally inside the tab list instead of calling `scrollIntoView` on the page.
