export type DeprecatedPropsMap = Record<string, Record<string, string>>;
export type DeprecatedComponentsMap = Record<string, string>;

const CODE_DEPRECATION_HINT =
  'Use `CodeHighlighted` from `@cloudflare/kumo/code` (e.g. `import { ShikiProvider, CodeHighlighted } from "@cloudflare/kumo/code"; <CodeHighlighted code={...} lang="tsx" />`), or for SSR/RSC use `CodeBlock` with `highlightCode` from `@cloudflare/kumo/code/server` (e.g. `const html = await highlightCode(code, "tsx"); <CodeBlock html={html} />`). Docs: https://kumo-ui.com/components/code-highlighted';

/**
 * Known deprecated components in `@cloudflare/kumo`, verified from `@deprecated`
 * JSDoc annotations in `packages/kumo/src/components/`. Kept by hand:
 * `deprecation-coverage.test.ts` fails when the number of annotations in a
 * component file changes. It does not check the names listed here.
 */
export const DEPRECATED_COMPONENTS: DeprecatedComponentsMap = {
  Code: CODE_DEPRECATION_HINT,
  CodeBlock: CODE_DEPRECATION_HINT,
  "Code.Block": CODE_DEPRECATION_HINT,
  DateRangePicker:
    'Use `DatePicker` from `@cloudflare/kumo` with `mode="range"` (e.g. `import { DatePicker } from "@cloudflare/kumo"; <DatePicker mode="range" ... />`). Docs: https://kumo-ui.com/components/date-picker',
  Dialog:
    'Use `LayerDialog` from `@cloudflare/kumo` (e.g. `import { LayerDialog } from "@cloudflare/kumo"; <LayerDialog.Root>...</LayerDialog.Root>`). Docs: https://kumo-ui.com/components/layer-dialog',
  DialogRoot:
    "Use `LayerDialog.Root`, or `LayerDialog.Alert` for an alert dialog. Docs: https://kumo-ui.com/components/layer-dialog",
  DialogTrigger:
    "Use `LayerDialog.Trigger`. Docs: https://kumo-ui.com/components/layer-dialog",
  DialogTitle:
    "Use `LayerDialog.Title`. Docs: https://kumo-ui.com/components/layer-dialog",
  DialogDescription:
    "Use `LayerDialog.Description`. Docs: https://kumo-ui.com/components/layer-dialog",
  DialogClose:
    "Use `LayerDialog.Actions`, which renders the Close or Cancel button. Docs: https://kumo-ui.com/components/layer-dialog",
  "InputGroup.Label":
    "Use `InputGroup.Addon` (e.g. `<InputGroup.Addon>https://</InputGroup.Addon>`). Docs: https://kumo-ui.com/components/input-group",
  "InputGroup.Description":
    "Use `InputGroup.Suffix` (e.g. `<InputGroup.Suffix>.example.com</InputGroup.Suffix>`). Docs: https://kumo-ui.com/components/input-group",
  "LayerDialog.Actions.Primary":
    "Use `LayerDialog.Action` inside `LayerDialog.Actions` (e.g. `<LayerDialog.Actions><LayerDialog.Action>Save</LayerDialog.Action></LayerDialog.Actions>`). Docs: https://kumo-ui.com/components/layer-dialog",
  MenuBar:
    'Use `Tabs` from `@cloudflare/kumo` with `variant="segmented"` (e.g. `import { Tabs } from "@cloudflare/kumo"; <Tabs variant="segmented" ... />`). Docs: https://kumo-ui.com/components/tabs',
  Surface:
    'Use `LayerCard` from `@cloudflare/kumo` (e.g. `import { LayerCard } from "@cloudflare/kumo"; <LayerCard>...</LayerCard>`). Docs: https://kumo-ui.com/components/layer-card',
};

/**
 * Known deprecated props across Kumo components, verified from `@deprecated`
 * JSDoc annotations in `packages/kumo/src/components/`.
 */
export const DEPRECATED_PROPS: DeprecatedPropsMap = {
  Banner: {
    text: "Use `title` and `description` instead.",
    children: "Use `title` and `description` instead.",
  },
  Select: {
    hideLabel:
      "Use `aria-label` for hidden labels instead of `label` + `hideLabel={true}`.",
  },
  "DropdownMenu.Item": {
    href: "Use `DropdownMenu.LinkItem` instead for navigation links.",
  },
  Tooltip: {
    asChild: "Use the `render` prop instead.",
  },
  "Popover.Trigger": {
    asChild: "Use the `render` prop instead.",
  },
  "Popover.Close": {
    asChild: "Use the `render` prop instead.",
  },
  Surface: {
    as: "Use the `render` prop instead.",
  },
  "Table.CheckCell": {
    onValueChange: "Use `onCheckedChange` instead.",
  },
  "Table.CheckHead": {
    onValueChange: "Use `onCheckedChange` instead.",
  },
  Toolbar: {
    size: "Omit `size` to use the default base size.",
  },
  Pagination: {
    text: "Use `Pagination.Info` with `children` instead.",
  },
  TimeseriesChart: {
    yAxisTickLabelFormat: "Use `tooltipValueFormat` instead.",
  },
};
