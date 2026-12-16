---
"@cloudflare/kumo": minor
---

Formalize existing Kumo design values into Tailwind v4 `@theme` CSS tokens generated in `theme-kumo.css`:

- Control size scale (`--spacing-kumo-control-{xs,sm,base,lg}`)
- Border radius (`--radius-kumo-{control-xs,control-sm,control,card,dialog}`)
- Ring widths (`--kumo-ring-width-{focus,input,hairline}`)
- Motion (`--kumo-duration-{fast,base,drawer}`, `--ease-kumo-drawer`)
- Shadows (`--shadow-kumo-{control,elevated,popover,overlay}`)
- Font weights (`--font-weight-kumo-{emphasis,heading}`)
- Local stacking (`--kumo-z-{sticky,raised}`)

Update Kumo components to reference these tokens with zero visual change, and document them on `/tokens` and in the Kumo design skill.
