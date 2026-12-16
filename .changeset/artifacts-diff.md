---
"@cloudflare/kumo": minor
---

Add a diff viewer to the Artifacts block with no new dependencies. `ArtifactsDiff` shows one file's changes in unified or split layout, with word highlights, syntax highlighting after the first paint, and "show more lines" around each change when both full texts are known. `ArtifactsDiffList` shows every changed file with totals, Collapse all / Expand all and jump-to-file, and stays fast for long files and 300-file commits by rendering only what is near the screen. Pass `renderDiff` (or use `DiffView`) to draw diff lines with another library.

The block also accepts optional `commitDiff` and `compare` loaders, a `compare` tab in locations and URLs (`base`, `head`, `compareMode`), and `truncated` / `omittedFiles` on commit details.
