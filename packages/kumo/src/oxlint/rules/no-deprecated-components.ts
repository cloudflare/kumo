import type { AstNode, OxlintRule } from "../types";
import { loadDeprecations } from "../utils/deprecations";
import { createKumoImportTracker } from "../utils/kumo-imports";

const RULE_NAME = "no-deprecated-components";

const { components: DEPRECATED_COMPONENTS } = loadDeprecations();

function isKumoComponentImportSource(source: string): boolean {
  return (
    source === "@cloudflare/kumo" ||
    source.startsWith("@cloudflare/kumo/components/")
  );
}

export const noDeprecatedComponentsRule: OxlintRule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow importing or rendering deprecated Kumo components (such as Code, CodeBlock, DateRangePicker, Dialog, MenuBar, and Surface).",
    },
    messages: {
      [RULE_NAME]:
        "`{{component}}` from `@cloudflare/kumo` is deprecated. {{hint}}",
    },
    schema: [],
  },
  create(context) {
    const imports = createKumoImportTracker();

    return {
      ImportDeclaration(node) {
        imports.visitImportDeclaration(node);

        if (node.importKind === "type") return;
        const sourceNode = node.source as AstNode | undefined;
        if (
          !sourceNode ||
          typeof sourceNode.value !== "string" ||
          !isKumoComponentImportSource(sourceNode.value)
        ) {
          return;
        }

        const specifiers = node.specifiers as AstNode[] | undefined;
        if (!specifiers) return;

        for (const spec of specifiers) {
          if (spec.type !== "ImportSpecifier" || spec.importKind === "type") {
            continue;
          }
          const imported = spec.imported as AstNode | undefined;
          const importedName =
            imported?.type === "Identifier" && typeof imported.name === "string"
              ? imported.name
              : imported?.type === "Literal" &&
                  typeof imported.value === "string"
                ? imported.value
                : null;

          if (importedName && DEPRECATED_COMPONENTS[importedName]) {
            context.report({
              node: spec,
              messageId: RULE_NAME,
              data: {
                component: importedName,
                hint: DEPRECATED_COMPONENTS[importedName],
              },
            });
          }
        }
      },
      JSXOpeningElement(node) {
        const resolved = imports.resolveJsxName(
          node.name as AstNode | undefined,
        );
        if (!resolved || resolved.kind !== "component") return;

        const hint = DEPRECATED_COMPONENTS[resolved.name];
        if (!hint) return;

        context.report({
          node,
          messageId: RULE_NAME,
          data: {
            component: resolved.name,
            hint,
          },
        });
      },
    };
  },
};
