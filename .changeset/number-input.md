---
"@cloudflare/kumo": minor
---

Add `NumberInput`, a styled wrapper around Base UI's `NumberField`:

- Matches Kumo `Input` sizes (`xs`, `sm`, `base`, `lg`), error and disabled states, and `Field` wiring (`label`, `labelTooltip`, `description`, `error`, `required`).
- Includes increment and decrement stepper buttons (with `hideSteppers` to omit them) that disable automatically at `min`/`max` bounds.
- Supports `min`, `max`, `step`, `smallStep`, `largeStep`, `snapOnStep`, `allowWheelScrub`, `format`, `locale`, and drag-to-scrub (`scrub`, `scrubDirection`, `scrubPixelSensitivity`).
