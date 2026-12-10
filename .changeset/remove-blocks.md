---
"@cloudflare/kumo": major
---

Remove Blocks support.

- Removes the `PageHeader`, `ResourceListPage`, and `DeleteResource` blocks.
- Removes the `DeleteResource` export from the package entry point.
- Removes the block-related CLI commands (`init`, `blocks`, `add`) and the `kumo.json` config.
- Removes block metadata from the component registry.
