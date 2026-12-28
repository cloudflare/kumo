---
"@cloudflare/kumo": patch
---

The Artifacts block resolves its links through `LinkProvider` like every other Kumo link: `ResolvedLink` replaces `useLinkComponent`, and the routed primary action is a `Button` with `href` instead of `LinkButton`. Links that open in a new tab, such as Markdown links in file previews, get the new-tab icon and announcement.
