import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { AstNode, OxlintRule } from "../types";
import { createKumoImportTracker } from "../utils/kumo-imports";

const currentDir = dirname(fileURLToPath(import.meta.url));
const RULE_NAME = "no-deprecated-props";

type DeprecatedPropsMap = Record<string, Record<string, string>>;

interface RegistryComponent {
  props?: Record<string, { deprecated?: boolean | string }>;
  subComponents?: Record<
    string,
    { props?: Record<string, { deprecated?: boolean | string }> }
  >;
}

interface RegistryFile {
  components?: Record<string, RegistryComponent>;
}

function resolveRegistryPath(): string | null {
  const candidates = [
    // Published bundle: dist/oxlint.js -> ai/component-registry.json
    resolve(currentDir, "../ai/component-registry.json"),
    // Source / unit tests: src/oxlint/rules/ -> ai/component-registry.json
    resolve(currentDir, "../../../ai/component-registry.json"),
    // Fallback if chunked into dist/chunks/
    resolve(currentDir, "../../ai/component-registry.json"),
  ];

  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

function collectDeprecated(
  target: DeprecatedPropsMap,
  componentName: string,
  props?: Record<string, { deprecated?: boolean | string }>,
) {
  if (!props) return;

  for (const [propName, propDef] of Object.entries(props)) {
    if (!propDef.deprecated) continue;
    if (!target[componentName]) {
      target[componentName] = {};
    }
    target[componentName][propName] =
      typeof propDef.deprecated === "string"
        ? propDef.deprecated
        : "This prop is deprecated.";
  }
}

/**
 * Known deprecated props across Kumo components, verified from `@deprecated`
 * JSDoc annotations in `packages/kumo/src/components/`. Merged with any
 * `deprecated` entries emitted by `ai/component-registry.json`.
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

function loadDeprecatedProps(): DeprecatedPropsMap {
  const deprecatedMap: DeprecatedPropsMap = {};
  for (const [componentName, props] of Object.entries(KNOWN_DEPRECATED_PROPS)) {
    deprecatedMap[componentName] = { ...props };
  }

  const registryPath = resolveRegistryPath();
  if (!registryPath) return deprecatedMap;

  try {
    const registry = JSON.parse(
      readFileSync(registryPath, "utf-8"),
    ) as RegistryFile;

    for (const [componentName, schema] of Object.entries(
      registry.components ?? {},
    )) {
      collectDeprecated(deprecatedMap, componentName, schema.props);

      if (schema.subComponents) {
        for (const [subName, subSchema] of Object.entries(
          schema.subComponents,
        )) {
          collectDeprecated(
            deprecatedMap,
            `${componentName}.${subName}`,
            subSchema.props,
          );
        }
      }
    }

    return deprecatedMap;
  } catch {
    return deprecatedMap;
  }
}

const DEPRECATED_PROPS = loadDeprecatedProps();

export const noDeprecatedPropsRule: OxlintRule = {
  meta: {
    type: "problem",
    docs: {
      description: "Disallow deprecated props on Kumo components.",
    },
    messages: {
      [RULE_NAME]:
        "The `{{prop}}` prop on `<{{component}}>` is deprecated. {{hint}}",
    },
    schema: [],
  },
  create(context) {
    const imports = createKumoImportTracker();

    return {
      ImportDeclaration(node) {
        imports.visitImportDeclaration(node);
      },
      JSXOpeningElement(node) {
        const resolved = imports.resolveJsxName(
          node.name as AstNode | undefined,
        );
        if (!resolved || resolved.kind !== "component") return;

        const deprecatedMap = DEPRECATED_PROPS[resolved.name];
        if (!deprecatedMap) return;

        const attributes = node.attributes as AstNode[] | undefined;
        if (!attributes) return;

        for (const attr of attributes) {
          if (attr.type !== "JSXAttribute") continue;
          const attrName = attr.name as AstNode | undefined;
          if (
            attrName?.type === "JSXIdentifier" &&
            typeof attrName.name === "string" &&
            deprecatedMap[attrName.name]
          ) {
            context.report({
              node: attr,
              messageId: RULE_NAME,
              data: {
                prop: attrName.name,
                component: resolved.name,
                hint: deprecatedMap[attrName.name],
              },
            });
          }
        }
      },
    };
  },
};
