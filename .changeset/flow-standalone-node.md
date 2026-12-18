---
"@cloudflare/kumo": patch
---

Flow: `Flow.Node` can now be rendered outside of `<Flow>`. Instead of throwing, it renders its default node styling (or `render` element) in normal document flow, without connectors or layout registration.
