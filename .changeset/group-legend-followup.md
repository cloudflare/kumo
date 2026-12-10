---
"@cloudflare/kumo": patch
---

Place `Checkbox.Legend` and `Switch.Legend` above the items container in `Checkbox.Group` and `Switch.Group`, matching `Radio.Group`:

- `Checkbox.Group` now lifts `<Checkbox.Legend>` out of the items container, so it sits above a `card` group's border and gets the same fieldset spacing as the `legend` prop.
- `Switch.Group` now lifts `<Switch.Legend>` out of the items container, giving it the same fieldset spacing (`gap-4`) as the `legend` prop.
- `Switch.Item` now accepts `defaultChecked` and `required` and forwards them to Base UI's `Switch.Root`.
