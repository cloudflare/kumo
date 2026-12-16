---
"@cloudflare/kumo": minor
---

Artifacts: with the new `commitDiff` loader, a commit shows its changes as diffs (Unified or Split, Collapse all, and a list of changed files to jump to on wide screens). With `compare`, a Compare tab picks a base and a branch, tag or commit to compare and shows the changed files and commits ahead; an empty repository shows "Nothing to compare" instead of an error. `.diff` and `.patch` files preview with the same viewer. A commit whose file list was cut short by limits now says how many files are missing instead of showing the short list, or "0 files changed", as the whole change. Unchanged lines after the last change in a diff now show the right line numbers.
