---
"@cloudflare/kumo": patch
---

The Artifacts block's dialogs use the `LayerDialog.Content` and `LayerDialog.AlertContent` props instead of the deprecated slot components.

- The Fork and Clone titles are now "Fork repository" and "Clone repository". The repository's name moved to the description, where it wraps in full.
- The dialog for text that couldn't be copied has a shorter title, with the instructions in its description.
- The phone sheet's **Revoke token** button is described by the token's ID instead of including it in its name.

If you override the block's labels, `forkTitle` is now `forkDescription`, `cloneTitle` is now `cloneRepository`, `cloneDescription` also receives the repository's name, and `copyFailed` is split into `copyFailed`, `copyFailedDescription`, and `textToCopy`.
