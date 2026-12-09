import { useMemo, useState } from "react";
import {
  Button,
  Checkbox,
  Combobox,
  Dialog,
  Input,
  LayerCard,
  Select,
  Switch,
  Table,
  Tabs,
  Toasty,
  useKumoToastManager,
  type ButtonProps,
  type DialogProps,
  type InputProps,
  type TabsProps,
} from "@cloudflare/kumo";
import {
  KUMO_CHECKBOX_DEFAULT_VARIANTS,
  KUMO_CHECKBOX_VARIANTS,
} from "@cloudflare/kumo/components/checkbox";
import {
  KUMO_SWITCH_DEFAULT_VARIANTS,
  KUMO_SWITCH_VARIANTS,
} from "@cloudflare/kumo/components/switch";
import {
  KUMO_TABLE_DEFAULT_VARIANTS,
  KUMO_TABLE_VARIANTS,
  type KumoTableLayout,
  type KumoTableRowVariant,
} from "@cloudflare/kumo/components/table";
import { PlusIcon } from "@phosphor-icons/react";
import { ComponentPlayground } from "./ComponentPlayground";
import {
  extractVariantControls,
  formatJsxProps,
  type PlaygroundControl,
  type PlaygroundEnumControl,
} from "~/lib/playground-variants";

interface RegistryDrivenProps {
  variantControls: PlaygroundEnumControl[];
}

// ---------------------------------------------------------------------------
// Button
// ---------------------------------------------------------------------------

export function ButtonPlayground({ variantControls }: RegistryDrivenProps) {
  const controls = useMemo<PlaygroundControl[]>(
    () => [
      ...variantControls,
      { name: "icon", type: "boolean", defaultValue: false },
      { name: "loading", type: "boolean", defaultValue: false },
      { name: "disabled", type: "boolean", defaultValue: false },
    ],
    [variantControls],
  );

  return (
    <ComponentPlayground
      controls={controls}
      renderPreview={(values) => {
        const variant = values.variant as ButtonProps["variant"];
        const size = values.size as ButtonProps["size"];
        const shape = values.shape as ButtonProps["shape"];
        const isIconOnly = shape === "square" || shape === "circle";
        const showIcon = Boolean(values.icon) || isIconOnly;
        const loading = Boolean(values.loading);
        const disabled = Boolean(values.disabled);

        if (isIconOnly) {
          return (
            <Button
              variant={variant}
              size={size}
              shape={shape}
              icon={PlusIcon}
              loading={loading}
              disabled={disabled}
              aria-label="New item"
            />
          );
        }

        return (
          <Button
            variant={variant}
            size={size}
            shape={shape}
            icon={showIcon ? PlusIcon : undefined}
            loading={loading}
            disabled={disabled}
          >
            New item
          </Button>
        );
      }}
      renderCode={(values, defaults) => {
        const shape = String(values.shape ?? "base");
        const isIconOnly = shape === "square" || shape === "circle";
        const showIcon = Boolean(values.icon) || isIconOnly;
        const baseAttrs = formatJsxProps(values, defaults, {
          alwaysInclude: ["variant"],
          exclude: ["icon"],
        });
        const iconAttr = showIcon ? " icon={PlusIcon}" : "";
        const importLine = showIcon
          ? `import { Button } from "@cloudflare/kumo";\nimport { PlusIcon } from "@phosphor-icons/react";\n\n`
          : `import { Button } from "@cloudflare/kumo";\n\n`;

        if (isIconOnly) {
          return `${importLine}<Button ${baseAttrs}${iconAttr} aria-label="New item" />`;
        }
        return `${importLine}<Button ${baseAttrs}${iconAttr}>New item</Button>`;
      }}
    />
  );
}

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------

export function InputPlayground({ variantControls }: RegistryDrivenProps) {
  const controls = useMemo<PlaygroundControl[]>(
    () => [
      ...variantControls,
      { name: "disabled", type: "boolean", defaultValue: false },
      { name: "description", type: "boolean", defaultValue: true },
    ],
    [variantControls],
  );

  return (
    <ComponentPlayground
      controls={controls}
      renderPreview={(values) => {
        const size = values.size as InputProps["size"];
        const variant = values.variant as InputProps["variant"];
        const disabled = Boolean(values.disabled);
        const showDescription = Boolean(values.description);

        return (
          <div className="w-full max-w-xs">
            <Input
              label="Email"
              placeholder="you@example.com"
              size={size}
              variant={variant}
              disabled={disabled}
              description={
                showDescription ? "Used for account alerts." : undefined
              }
              error={
                variant === "error" ? "Enter a valid email address." : undefined
              }
            />
          </div>
        );
      }}
      renderCode={(values, defaults) => {
        const variant = String(values.variant ?? "default");
        const showDescription = Boolean(values.description);
        const extraAttrs = formatJsxProps(values, defaults, {
          exclude: ["description"],
        });
        const lines = [
          `import { Input } from "@cloudflare/kumo";`,
          "",
          `<Input`,
          `  label="Email"`,
          `  placeholder="you@example.com"`,
        ];
        if (extraAttrs) {
          for (const attr of extraAttrs.split(" ")) {
            lines.push(`  ${attr}`);
          }
        }
        if (showDescription) {
          lines.push(`  description="Used for account alerts."`);
        }
        if (variant === "error") {
          lines.push(`  error="Enter a valid email address."`);
        }
        lines.push(`/>`);
        return lines.join("\n");
      }}
    />
  );
}

// ---------------------------------------------------------------------------
// Select
// ---------------------------------------------------------------------------

const SELECT_ITEMS = {
  workers: "Cloudflare Workers",
  pages: "Cloudflare Pages",
  r2: "R2 Storage",
  d1: "D1 Database",
};

export function SelectPlayground({ variantControls }: RegistryDrivenProps) {
  const [selected, setSelected] = useState<string>("workers");

  const controls = useMemo<PlaygroundControl[]>(
    () => [
      ...variantControls,
      { name: "loading", type: "boolean", defaultValue: false },
      { name: "disabled", type: "boolean", defaultValue: false },
      { name: "error", type: "boolean", defaultValue: false },
    ],
    [variantControls],
  );

  return (
    <ComponentPlayground
      controls={controls}
      renderPreview={(values) => {
        const size = values.size as "xs" | "sm" | "base" | "lg";
        const loading = Boolean(values.loading);
        const disabled = Boolean(values.disabled);
        const hasError = Boolean(values.error);

        return (
          <div className="w-full max-w-xs">
            <Select
              label="Product"
              size={size}
              loading={loading}
              disabled={disabled}
              error={hasError ? "Please pick a product." : undefined}
              value={selected}
              onValueChange={(next) => {
                if (typeof next === "string") setSelected(next);
              }}
              items={SELECT_ITEMS}
            />
          </div>
        );
      }}
      renderCode={(values, defaults) => {
        const hasError = Boolean(values.error);
        const attrs = formatJsxProps(values, defaults, { exclude: ["error"] });
        const lines = [
          `import { Select } from "@cloudflare/kumo";`,
          "",
          `<Select`,
          `  label="Product"`,
        ];
        if (attrs) {
          for (const attr of attrs.split(" ")) {
            lines.push(`  ${attr}`);
          }
        }
        if (hasError) {
          lines.push(`  error="Please pick a product."`);
        }
        lines.push(
          `  value={value}`,
          `  onValueChange={setValue}`,
          `  items={{ workers: "Cloudflare Workers", pages: "Cloudflare Pages", r2: "R2 Storage", d1: "D1 Database" }}`,
          `/>`,
        );
        return lines.join("\n");
      }}
    />
  );
}

// ---------------------------------------------------------------------------
// Combobox
// ---------------------------------------------------------------------------

const COMBOBOX_ITEMS = [
  "Amsterdam",
  "Frankfurt",
  "London",
  "New York",
  "San Francisco",
  "Singapore",
  "Tokyo",
];

export function ComboboxPlayground({ variantControls }: RegistryDrivenProps) {
  const [value, setValue] = useState<string | null>("San Francisco");

  const controls = useMemo<PlaygroundControl[]>(
    () => [
      ...variantControls,
      { name: "disabled", type: "boolean", defaultValue: false },
      { name: "error", type: "boolean", defaultValue: false },
    ],
    [variantControls],
  );

  return (
    <ComponentPlayground
      controls={controls}
      renderPreview={(values) => {
        const size = values.size as "xs" | "sm" | "base" | "lg";
        const disabled = Boolean(values.disabled);
        const hasError = Boolean(values.error);

        return (
          <div className="w-full max-w-xs">
            <Combobox
              label="Primary region"
              size={size}
              disabled={disabled}
              error={hasError ? "Choose a supported region." : undefined}
              value={value}
              onValueChange={(next) => setValue(next as string | null)}
              items={COMBOBOX_ITEMS}
            >
              <Combobox.TriggerInput placeholder="Search regions..." />
              <Combobox.Content>
                <Combobox.Empty />
                <Combobox.List>
                  {(item: string) => (
                    <Combobox.Item key={item} value={item}>
                      {item}
                    </Combobox.Item>
                  )}
                </Combobox.List>
              </Combobox.Content>
            </Combobox>
          </div>
        );
      }}
      renderCode={(values, defaults) => {
        const hasError = Boolean(values.error);
        const attrs = formatJsxProps(values, defaults, { exclude: ["error"] });
        const lines = [
          `import { Combobox } from "@cloudflare/kumo";`,
          "",
          `<Combobox`,
          `  label="Primary region"`,
        ];
        if (attrs) {
          for (const attr of attrs.split(" ")) {
            lines.push(`  ${attr}`);
          }
        }
        if (hasError) {
          lines.push(`  error="Choose a supported region."`);
        }
        lines.push(
          `  value={value}`,
          `  onValueChange={setValue}`,
          `  items={regions}`,
          `>`,
          `  <Combobox.TriggerInput placeholder="Search regions..." />`,
          `  <Combobox.Content>`,
          `    <Combobox.Empty />`,
          `    <Combobox.List>`,
          `      {(item) => <Combobox.Item key={item} value={item}>{item}</Combobox.Item>}`,
          `    </Combobox.List>`,
          `  </Combobox.Content>`,
          `</Combobox>`,
        );
        return lines.join("\n");
      }}
    />
  );
}

// ---------------------------------------------------------------------------
// Dialog
// ---------------------------------------------------------------------------

export function DialogPlayground({ variantControls }: RegistryDrivenProps) {
  return (
    <ComponentPlayground
      controls={variantControls}
      renderPreview={(values) => {
        const size = values.size as DialogProps["size"];
        const role = values.role as "dialog" | "alertdialog";
        const isAlert = role === "alertdialog";

        return (
          <Dialog.Root role={role}>
            <Dialog.Trigger
              render={(p) => (
                <Button variant={isAlert ? "destructive" : "secondary"} {...p}>
                  {isAlert ? "Delete zone" : "Open dialog"}
                </Button>
              )}
            />
            <Dialog size={size} className="p-6">
              <Dialog.Title className="mb-2 text-lg font-semibold text-kumo-strong">
                {isAlert ? "Delete zone?" : "Edit settings"}
              </Dialog.Title>
              <Dialog.Description className="text-sm text-kumo-subtle">
                {isAlert
                  ? "This removes DNS records and routing rules immediately. This action cannot be undone."
                  : "Update your project configuration. Changes take effect on the next deploy."}
              </Dialog.Description>
              <div className="mt-6 flex justify-end gap-2">
                <Dialog.Close
                  render={(p) => (
                    <Button variant="secondary" {...p}>
                      Cancel
                    </Button>
                  )}
                />
                <Dialog.Close
                  render={(p) => (
                    <Button
                      variant={isAlert ? "destructive" : "primary"}
                      {...p}
                    >
                      {isAlert ? "Delete" : "Save"}
                    </Button>
                  )}
                />
              </div>
            </Dialog>
          </Dialog.Root>
        );
      }}
      renderCode={(values, defaults) => {
        const role = String(values.role ?? "dialog");
        const size = String(values.size ?? "base");
        const rootProp = role !== defaults.role ? ` role="${role}"` : "";
        const dialogProp = size !== defaults.size ? ` size="${size}"` : "";
        const isAlert = role === "alertdialog";

        return [
          `import { Dialog, Button } from "@cloudflare/kumo";`,
          "",
          `<Dialog.Root${rootProp}>`,
          `  <Dialog.Trigger render={(p) => <Button${isAlert ? ' variant="destructive"' : ""} {...p}>${isAlert ? "Delete zone" : "Open dialog"}</Button>} />`,
          `  <Dialog${dialogProp} className="p-6">`,
          `    <Dialog.Title>${isAlert ? "Delete zone?" : "Edit settings"}</Dialog.Title>`,
          `    <Dialog.Description>...</Dialog.Description>`,
          `    <Dialog.Close render={(p) => <Button variant="secondary" {...p}>Cancel</Button>} />`,
          `  </Dialog>`,
          `</Dialog.Root>`,
        ].join("\n");
      }}
    />
  );
}

// ---------------------------------------------------------------------------
// Tabs
// ---------------------------------------------------------------------------

const DEMO_TABS = [
  { value: "overview", label: "Overview" },
  { value: "analytics", label: "Analytics" },
  { value: "settings", label: "Settings" },
];

export function TabsPlayground({ variantControls }: RegistryDrivenProps) {
  const [selected, setSelected] = useState("overview");

  return (
    <ComponentPlayground
      controls={variantControls}
      renderPreview={(values) => {
        const variant = values.variant as TabsProps["variant"];
        const size = values.size as TabsProps["size"];

        return (
          <Tabs
            variant={variant}
            size={size}
            tabs={DEMO_TABS}
            value={selected}
            onValueChange={setSelected}
          />
        );
      }}
      renderCode={(values, defaults) => {
        const attrs = formatJsxProps(values, defaults, {
          alwaysInclude: ["variant"],
        });
        return [
          `import { Tabs } from "@cloudflare/kumo";`,
          "",
          `<Tabs`,
          `  ${attrs}`,
          `  tabs={[`,
          `    { value: "overview", label: "Overview" },`,
          `    { value: "analytics", label: "Analytics" },`,
          `    { value: "settings", label: "Settings" },`,
          `  ]}`,
          `  value={value}`,
          `  onValueChange={setValue}`,
          `/>`,
        ].join("\n");
      }}
    />
  );
}

// ---------------------------------------------------------------------------
// Checkbox (directly driven by KUMO_CHECKBOX_VARIANTS)
// ---------------------------------------------------------------------------

const CHECKBOX_VARIANT_CONTROLS = extractVariantControls(
  KUMO_CHECKBOX_VARIANTS,
  KUMO_CHECKBOX_DEFAULT_VARIANTS,
);

export function CheckboxPlayground() {
  const [checked, setChecked] = useState(true);
  const [groupValue, setGroupValue] = useState<string[]>(["email"]);

  const controls = useMemo<PlaygroundControl[]>(
    () => [
      ...CHECKBOX_VARIANT_CONTROLS,
      { name: "indeterminate", type: "boolean", defaultValue: false },
      { name: "disabled", type: "boolean", defaultValue: false },
    ],
    [],
  );

  return (
    <ComponentPlayground
      controls={controls}
      renderPreview={(values) => {
        const variant = values.variant as "default" | "error";
        const appearance = values.appearance as "default" | "card";
        const indeterminate = Boolean(values.indeterminate);
        const disabled = Boolean(values.disabled);

        if (appearance === "card") {
          return (
            <div className="w-full max-w-sm">
              <Checkbox.Group
                legend="Notification channels"
                appearance="card"
                value={groupValue}
                onValueChange={setGroupValue}
                error={
                  variant === "error"
                    ? "Select at least one channel."
                    : undefined
                }
              >
                <Checkbox.Item
                  value="email"
                  label="Email alerts"
                  description="Receive incident updates by email."
                  disabled={disabled}
                />
                <Checkbox.Item
                  value="webhook"
                  label="Webhook"
                  description="Send events to your HTTP endpoint."
                  disabled={disabled}
                />
              </Checkbox.Group>
            </div>
          );
        }

        return (
          <Checkbox
            label="Email alerts"
            variant={variant}
            checked={checked}
            indeterminate={indeterminate}
            disabled={disabled}
            onCheckedChange={setChecked}
          />
        );
      }}
      renderCode={(values, defaults) => {
        const appearance = String(values.appearance ?? "default");
        const variant = String(values.variant ?? "default");
        const disabled = Boolean(values.disabled);

        if (appearance === "card") {
          return [
            `import { Checkbox } from "@cloudflare/kumo";`,
            "",
            `<Checkbox.Group`,
            `  legend="Notification channels"`,
            `  appearance="card"`,
            ...(variant === "error"
              ? [`  error="Select at least one channel."`]
              : []),
            `  value={value}`,
            `  onValueChange={setValue}`,
            `>`,
            `  <Checkbox.Item value="email" label="Email alerts" description="Receive incident updates by email."${disabled ? " disabled" : ""} />`,
            `  <Checkbox.Item value="webhook" label="Webhook" description="Send events to your HTTP endpoint."${disabled ? " disabled" : ""} />`,
            `</Checkbox.Group>`,
          ].join("\n");
        }

        const attrs = formatJsxProps(values, defaults, {
          exclude: ["appearance"],
        });
        return [
          `import { Checkbox } from "@cloudflare/kumo";`,
          "",
          `<Checkbox label="Email alerts"${attrs ? ` ${attrs}` : ""} checked={checked} onCheckedChange={setChecked} />`,
        ].join("\n");
      }}
    />
  );
}

// ---------------------------------------------------------------------------
// Switch (directly driven by KUMO_SWITCH_VARIANTS)
// ---------------------------------------------------------------------------

const SWITCH_VARIANT_CONTROLS = extractVariantControls(
  KUMO_SWITCH_VARIANTS,
  KUMO_SWITCH_DEFAULT_VARIANTS,
);

export function SwitchPlayground() {
  const [checked, setChecked] = useState(true);

  const controls = useMemo<PlaygroundControl[]>(
    () => [
      ...SWITCH_VARIANT_CONTROLS,
      { name: "disabled", type: "boolean", defaultValue: false },
    ],
    [],
  );

  return (
    <ComponentPlayground
      controls={controls}
      renderPreview={(values) => {
        const size = values.size as "sm" | "base" | "lg";
        const variant = values.variant as "default" | "neutral";
        const disabled = Boolean(values.disabled);

        return (
          <Switch
            label="Automatic HTTPS rewrites"
            size={size}
            variant={variant}
            disabled={disabled}
            checked={checked}
            onCheckedChange={setChecked}
          />
        );
      }}
      renderCode={(values, defaults) => {
        const attrs = formatJsxProps(values, defaults);
        return [
          `import { Switch } from "@cloudflare/kumo";`,
          "",
          `<Switch`,
          `  label="Automatic HTTPS rewrites"`,
          ...(attrs ? [`  ${attrs}`] : []),
          `  checked={checked}`,
          `  onCheckedChange={setChecked}`,
          `/>`,
        ].join("\n");
      }}
    />
  );
}

// ---------------------------------------------------------------------------
// Table (directly driven by KUMO_TABLE_VARIANTS)
// ---------------------------------------------------------------------------

const TABLE_VARIANT_CONTROLS = extractVariantControls(
  KUMO_TABLE_VARIANTS,
  KUMO_TABLE_DEFAULT_VARIANTS,
);

export function TablePlayground() {
  const controls = useMemo<PlaygroundControl[]>(
    () => [
      ...TABLE_VARIANT_CONTROLS,
      { name: "compactHeader", type: "boolean", defaultValue: false },
    ],
    [],
  );

  return (
    <ComponentPlayground
      controls={controls}
      renderPreview={(values) => {
        const layout = values.layout as KumoTableLayout;
        const rowVariant = values.variant as KumoTableRowVariant;
        const compactHeader = Boolean(values.compactHeader);

        return (
          <div className="w-full max-w-lg">
            <LayerCard className="overflow-hidden p-0">
              <Table layout={layout}>
                <Table.Header variant={compactHeader ? "compact" : "default"}>
                  <Table.Row>
                    <Table.Head>Worker</Table.Head>
                    <Table.Head>Route</Table.Head>
                    <Table.Head>Status</Table.Head>
                  </Table.Row>
                </Table.Header>
                <Table.Body>
                  <Table.Row variant={rowVariant}>
                    <Table.Cell>api-gateway</Table.Cell>
                    <Table.Cell>api.example.com/*</Table.Cell>
                    <Table.Cell>Active</Table.Cell>
                  </Table.Row>
                  <Table.Row>
                    <Table.Cell>image-proxy</Table.Cell>
                    <Table.Cell>cdn.example.com/*</Table.Cell>
                    <Table.Cell>Active</Table.Cell>
                  </Table.Row>
                </Table.Body>
              </Table>
            </LayerCard>
          </div>
        );
      }}
      renderCode={(values, defaults) => {
        const layout = String(values.layout ?? "auto");
        const rowVariant = String(values.variant ?? "default");
        const compactHeader = Boolean(values.compactHeader);

        return [
          `import { Table } from "@cloudflare/kumo";`,
          "",
          `<Table${layout !== defaults.layout ? ` layout="${layout}"` : ""}>`,
          `  <Table.Header${compactHeader ? ' variant="compact"' : ""}>`,
          `    <Table.Row>`,
          `      <Table.Head>Worker</Table.Head>`,
          `      <Table.Head>Route</Table.Head>`,
          `      <Table.Head>Status</Table.Head>`,
          `    </Table.Row>`,
          `  </Table.Header>`,
          `  <Table.Body>`,
          `    <Table.Row${rowVariant !== defaults.variant ? ` variant="${rowVariant}"` : ""}>`,
          `      <Table.Cell>api-gateway</Table.Cell>`,
          `      <Table.Cell>api.example.com/*</Table.Cell>`,
          `      <Table.Cell>Active</Table.Cell>`,
          `    </Table.Row>`,
          `  </Table.Body>`,
          `</Table>`,
        ].join("\n");
      }}
    />
  );
}

// ---------------------------------------------------------------------------
// Toast
// ---------------------------------------------------------------------------

function ToastTriggerPreview({
  variant,
  withDescription,
  withAction,
}: {
  variant: "default" | "success" | "error" | "warning" | "info";
  withDescription: boolean;
  withAction: boolean;
}) {
  const toastManager = useKumoToastManager();

  const titles: Record<typeof variant, string> = {
    default: "Changes saved",
    success: "Deployment succeeded",
    error: "Deployment failed",
    warning: "Approaching rate limit",
    info: "New CLI version available",
  };

  return (
    <Button
      variant="secondary"
      onClick={() =>
        toastManager.add({
          title: titles[variant],
          description: withDescription
            ? "Your Worker is live on all edge locations."
            : undefined,
          variant,
          actions: withAction
            ? [{ children: "View logs", variant: "secondary" }]
            : undefined,
        })
      }
    >
      Show {variant} toast
    </Button>
  );
}

export function ToastPlayground({ variantControls }: RegistryDrivenProps) {
  const controls = useMemo<PlaygroundControl[]>(
    () => [
      ...variantControls,
      { name: "description", type: "boolean", defaultValue: true },
      { name: "action", type: "boolean", defaultValue: false },
    ],
    [variantControls],
  );

  return (
    <Toasty>
      <ComponentPlayground
        controls={controls}
        renderPreview={(values) => (
          <ToastTriggerPreview
            variant={
              values.variant as
                | "default"
                | "success"
                | "error"
                | "warning"
                | "info"
            }
            withDescription={Boolean(values.description)}
            withAction={Boolean(values.action)}
          />
        )}
        renderCode={(values) => {
          const variant = String(values.variant ?? "default");
          const withDescription = Boolean(values.description);
          const withAction = Boolean(values.action);
          const lines = [
            `import { useKumoToastManager } from "@cloudflare/kumo";`,
            "",
            `const toastManager = useKumoToastManager();`,
            `toastManager.add({`,
            `  title: "Deployment succeeded",`,
          ];
          if (withDescription) {
            lines.push(
              `  description: "Your Worker is live on all edge locations.",`,
            );
          }
          if (variant !== "default") {
            lines.push(`  variant: "${variant}",`);
          }
          if (withAction) {
            lines.push(
              `  actions: [{ children: "View logs", variant: "secondary" }],`,
            );
          }
          lines.push(`});`);
          return lines.join("\n");
        }}
      />
    </Toasty>
  );
}
