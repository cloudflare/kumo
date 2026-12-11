import type { AstNode, OxlintRule } from "../types";
import { loadDeprecations } from "../utils/deprecations";
import { createKumoImportTracker } from "../utils/kumo-imports";

const RULE_NAME = "no-deprecated-props";

const { props: DEPRECATED_PROPS } = loadDeprecations();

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
