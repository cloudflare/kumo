import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const currentDir = dirname(fileURLToPath(import.meta.url));

export type DeprecatedPropsMap = Record<string, Record<string, string>>;
export type DeprecatedComponentsMap = Record<string, string>;

interface RegistryProp {
  deprecated?: boolean | string;
}

interface RegistryComponent {
  deprecated?: boolean | string;
  props?: Record<string, RegistryProp>;
  subComponents?: Record<
    string,
    {
      deprecated?: boolean | string;
      props?: Record<string, RegistryProp>;
    }
  >;
}

interface RegistryFile {
  components?: Record<string, RegistryComponent>;
}

const CODE_DEPRECATION_HINT =
  'Use `CodeHighlighted` from `@cloudflare/kumo/code` (e.g. `import { ShikiProvider, CodeHighlighted } from "@cloudflare/kumo/code"; <CodeHighlighted code={...} lang="tsx" />`), or for SSR/RSC use `CodeBlock` with `highlightCode` from `@cloudflare/kumo/code/server` (e.g. `const html = await highlightCode(code, "tsx"); <CodeBlock html={html} />`). Docs: https://kumo-ui.com/components/code-highlighted';

/**
 * Known deprecated components in `@cloudflare/kumo`, verified from `@deprecated`
 * JSDoc annotations in `packages/kumo/src/components/`. Merged with any
 * component-level `deprecated` entries emitted by `ai/component-registry.json`.
 */
const KNOWN_DEPRECATED_COMPONENTS: DeprecatedComponentsMap = {
  Code: CODE_DEPRECATION_HINT,
  CodeBlock: CODE_DEPRECATION_HINT,
  "Code.Block": CODE_DEPRECATION_HINT,
  DateRangePicker:
    'Use `DatePicker` from `@cloudflare/kumo` with `mode="range"` (e.g. `import { DatePicker } from "@cloudflare/kumo"; <DatePicker mode="range" ... />`). Docs: https://kumo-ui.com/components/date-picker',
  Dialog:
    'Use `LayerDialog` from `@cloudflare/kumo` (e.g. `import { LayerDialog } from "@cloudflare/kumo"; <LayerDialog.Root>...</LayerDialog.Root>`). Docs: https://kumo-ui.com/components/layer-dialog',
  MenuBar:
    'Use `Tabs` from `@cloudflare/kumo` with `variant="segmented"` (e.g. `import { Tabs } from "@cloudflare/kumo"; <Tabs variant="segmented" ... />`). Docs: https://kumo-ui.com/components/tabs',
  Surface:
    'Use `LayerCard` from `@cloudflare/kumo` (e.g. `import { LayerCard } from "@cloudflare/kumo"; <LayerCard>...</LayerCard>`). Docs: https://kumo-ui.com/components/layer-card',
};

/**
 * Known deprecated props across Kumo components, verified from `@deprecated`
 * JSDoc annotations in `packages/kumo/src/components/`. Merged with any
 * prop-level `deprecated` entries emitted by `ai/component-registry.json`.
 */
const KNOWN_DEPRECATED_PROPS: DeprecatedPropsMap = {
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
    asChild: "Use the `render` prop instead.",
  },
  "Table.CheckCell": {
    onChange: "Use `onCheckedChange` instead.",
  },
  "Table.CheckHead": {
    onChange: "Use `onCheckedChange` instead.",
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

function resolveRegistryPath(): string | null {
  const candidates = [
    // Published bundle: dist/oxlint.js -> ai/component-registry.json
    resolve(currentDir, "../ai/component-registry.json"),
    // Source / unit tests: src/oxlint/utils/ -> ai/component-registry.json
    resolve(currentDir, "../../../ai/component-registry.json"),
    // Fallback if chunked into dist/chunks/
    resolve(currentDir, "../../ai/component-registry.json"),
  ];

  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

function readRegistry(): RegistryFile | null {
  const registryPath = resolveRegistryPath();
  if (!registryPath) return null;

  try {
    return JSON.parse(readFileSync(registryPath, "utf-8")) as RegistryFile;
  } catch {
    return null;
  }
}

function collectDeprecatedProps(
  target: DeprecatedPropsMap,
  componentName: string,
  props?: Record<string, RegistryProp>,
) {
  if (!props) return;

  for (const [propName, propDef] of Object.entries(props)) {
    if (!propDef.deprecated) continue;
    if (!target[componentName]) {
      target[componentName] = {};
    }
    if (!target[componentName][propName]) {
      target[componentName][propName] =
        typeof propDef.deprecated === "string"
          ? propDef.deprecated
          : "This prop is deprecated.";
    }
  }
}

let cachedDeprecations: {
  components: DeprecatedComponentsMap;
  props: DeprecatedPropsMap;
} | null = null;

export function loadDeprecations(): {
  components: DeprecatedComponentsMap;
  props: DeprecatedPropsMap;
} {
  if (cachedDeprecations) return cachedDeprecations;

  const components: DeprecatedComponentsMap = {
    ...KNOWN_DEPRECATED_COMPONENTS,
  };
  const props: DeprecatedPropsMap = {};
  for (const [componentName, propMap] of Object.entries(
    KNOWN_DEPRECATED_PROPS,
  )) {
    props[componentName] = { ...propMap };
  }

  const registry = readRegistry();
  if (registry?.components) {
    for (const [componentName, schema] of Object.entries(registry.components)) {
      if (schema.deprecated && !components[componentName]) {
        components[componentName] =
          typeof schema.deprecated === "string"
            ? schema.deprecated
            : "This component is deprecated. Check https://kumo-ui.com for its replacement.";
      }

      collectDeprecatedProps(props, componentName, schema.props);

      if (schema.subComponents) {
        for (const [subName, subSchema] of Object.entries(
          schema.subComponents,
        )) {
          const fullName = `${componentName}.${subName}`;
          if (subSchema.deprecated && !components[fullName]) {
            components[fullName] =
              typeof subSchema.deprecated === "string"
                ? subSchema.deprecated
                : "This component is deprecated. Check https://kumo-ui.com for its replacement.";
          }
          collectDeprecatedProps(props, fullName, subSchema.props);
        }
      }
    }
  }

  cachedDeprecations = { components, props };
  return cachedDeprecations;
}
