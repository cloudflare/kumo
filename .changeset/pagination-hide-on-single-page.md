---
"@cloudflare/kumo": minor
---

Add an opt-in `hideOnSinglePage` prop to `Pagination` that renders nothing when `totalCount` is known and every item fits on one page. With a `Pagination.PageSize` selector it only hides when everything fits at the smallest selectable page size, so raising the page size on a short list never removes the selector. Off by default; pagination is never hidden when the total is unknown (`hasNextPage`) or while `page` is past the first page.
