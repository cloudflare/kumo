---
"@cloudflare/kumo": minor
---

`LayerDialog.Content` now takes the dialog's structure as props: `title`, `description`, `primaryAction`, and `secondaryAction`. Children are the body, which is optional when there is a description.

```tsx
<LayerDialog.Content
  title="Rename Worker"
  secondaryAction={{ label: "Cancel", type: "close" }}
  primaryAction={{ label: "Save", onClick: save }}
>
  <Input label="Name" />
</LayerDialog.Content>
```

- Each action is a `button`, `submit`, `link`, or `close` action, set by `type`. `secondaryAction` is on the left and `primaryAction` is on the right. Both take a `data-testid` for existing tests.
- The header X shows unless a footer action has `type: "close"`.
- `LayerDialog.Root` takes `role="alertdialog"` for destructive or critical confirmations. It announces the dialog as an alert, keeps it modal, and blocks backdrop and swipe dismissal.
- Long titles and descriptions wrap instead of overflowing.

Deprecate `LayerDialog.Title`, `Description`, `Body`, `Actions`, `Action`, and `Alert`. They keep working for now:

- `LayerDialog.Title` and `LayerDialog.Description` → the `title` and `description` props
- `LayerDialog.Body` → children of `LayerDialog.Content`
- `LayerDialog.Action` → `primaryAction`
- `LayerDialog.Alert` → `LayerDialog.Root` with `role="alertdialog"`
- `LayerDialog.Actions dismissLabel="Cancel"` → `secondaryAction={{ label: "Cancel", type: "close" }}`, which alerts should always have
- `layerDialog.cancel` on `KumoLocaleProvider` → a translated `label` on the action
