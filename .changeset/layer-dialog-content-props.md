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

- Each action is a `button`, `submit`, `link`, or `close` action, set by `type`. `secondaryAction` is on the left and `primaryAction` is on the right.
- The header X shows unless a footer action has `type: "close"`.
- `LayerDialog.Alert` takes the new `LayerDialog.AlertContent`. It has no X, requires a `primaryAction` that doesn't close the dialog, and always has a closing `secondaryAction`, labeled "Cancel" by default. Using `LayerDialog.Content` with these props inside an alert, or `LayerDialog.AlertContent` outside one, throws an error.
- Long titles and descriptions wrap instead of overflowing.

Deprecate `LayerDialog.Title`, `Description`, `Body`, `Actions`, and `Action`. They keep working for now:

- `LayerDialog.Title` and `LayerDialog.Description` → the `title` and `description` props
- `LayerDialog.Body` → children of `LayerDialog.Content`
- `LayerDialog.Action` → `primaryAction`
- `LayerDialog.Actions dismissLabel="Cancel"` → `secondaryAction={{ label: "Cancel", type: "close" }}`, or `secondaryAction={{ label: "Keep editing" }}` on `LayerDialog.AlertContent`
