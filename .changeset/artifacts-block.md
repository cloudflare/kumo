---
"@cloudflare/kumo": minor
---

Install the Artifacts repository browser with `kumo add Artifacts`. Provide the eight read operations together for repository and file search, previews, branch navigation and commit history with direct links. Supply action callbacks to allow writes. The file loader also handles READMEs. Navigation works with any router. `kumo add` now installs every source file of a block with more than one file, accepts case-insensitive block names, and prints imports relative to `src/App.tsx`.

Browse repositories, branches, tags, folders, files, commits and tokens in a responsive layout. Users can collapse the file sidebar, view offline file-type icons across the tree and lists, and preview Markdown, tables, JSON, images, PDFs (up to 50 MiB) and syntax-highlighted code in light and dark mode. Large source files show size and line counts with View raw and Download actions.

The sidebar, mobile file picker and finder share the full path index. When the index is unavailable, folder navigation stays quiet and usable while Find searches folders in batches with an inline retry. Commit details list all changed files and exact counts, or offer a browse-files fallback when a commit has too many changed files to enumerate.

Configure the namespace in code so requests, downloads and actions keep their full scope while the UI shows repository names. Commit history and details show rounded-square avatars with a visible “· Agent” label for agents.
