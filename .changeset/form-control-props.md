---
"@cloudflare/kumo": patch
---

Fix form props that Checkbox, Switch and Radio dropped or sent to the wrong element:

- `Checkbox`: `required` now reaches the form input, so a required checkbox blocks submission. Also accepts `defaultChecked`, `readOnly`, `value`, `uncheckedValue`, `form`, `id`, `inputRef` and `aria-describedby`.
- `Switch`: `name`, `value` and `form` now go to the hidden form input instead of the visible button, so the switch submits with its form. `required` now blocks submission, and `defaultChecked`, `readOnly`, `uncheckedValue` and `inputRef` are accepted. `Switch.Item` accepts `name` and `value`.
- `Radio.Group`: accepts `required`, `readOnly`, `form` and `inputRef`.
