---
"@cloudflare/kumo": patch
---

Forward props that Autocomplete dropped:

- `Autocomplete.InputGroup` now passes every Base UI input prop (`aria-label`, `id`, `name`, `disabled`, `autoFocus` and so on) to the input. Before, it kept only `className`, `size` and `placeholder`, so an autocomplete without a visible label had no accessible name.
- `Autocomplete.Content` accepts the same positioning props as `Combobox.Content`: `anchor`, `positionMethod`, `collisionAvoidance`, `collisionBoundary`, `collisionPadding`, `sticky` and `disableAnchorTracking`.
