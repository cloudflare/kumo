---
"@cloudflare/kumo": minor
---

Add the installable `Artifacts` repository browser block (`kumo add Artifacts`) for Cloudflare Artifacts (`@cloudflare/artifacts`).

- Browse repositories, branches, tags, folders, files, commits, and tokens in a responsive layout with a collapsible block-local `FileTree` sidebar, fuzzy path finder, mobile file picker, and offline or custom file icons.
- Built-in previews for Markdown, CSV/TSV tables, JSON, images, PDFs (up to 50 MiB), `.diff`/`.patch`, and syntax-highlighted code in light and dark mode, plus optional create, fork, delete, import, and clone actions.
- Zero-dependency diff viewer (`ArtifactsDiff`, `ArtifactsDiffList`, `DiffView`, `renderDiff`) with unified and split layouts, word-level highlights, deferred syntax highlighting, context expansion, jump-to-file sidebar, virtualized rendering for large commits, and a `Compare` tab powered by the optional `commitDiff` and `compare` loaders.
