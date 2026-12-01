---
"@cloudflare/kumo": patch
---

Register Base UI's `--scroll-area-overflow-{x,y}-{start,end}` CSS custom properties with `inherits: false` in Kumo's global CSS so Safari and iOS browsers do not restyle the entire `ScrollArea.Viewport` subtree on every scroll event.
