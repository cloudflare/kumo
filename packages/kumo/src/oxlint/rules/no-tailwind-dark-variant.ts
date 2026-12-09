import type { AstNode, OxlintRule } from "../types";
import { extractStrings } from "../utils/extract-strings";

const RULE_NAME = "no-tailwind-dark-variant";

function hasDarkVariant(str: string): boolean {
  // Match dark: followed by a Tailwind utility pattern (e.g., dark:bg-blue-500, dark:text-white)
  // Avoids false positives for object keys like { dark: "vesper" }.
  return /\bdark:[a-z]+[-\w]*/.test(str);
}

function isInsideJsxAttribute(node: AstNode): boolean {
  let current = node.parent;
  while (current) {
    if (current.type === "JSXAttribute") return true;
    current = current.parent;
  }
  return false;
}

export const noTailwindDarkVariantRule: OxlintRule = {
  meta: {
    type: "problem",
    docs: {
      description: "Disallow Tailwind dark: variant usage in class names.",
    },
    messages: {
      [RULE_NAME]:
        "Avoid using Tailwind's `dark:` variant. Kumo semantic tokens adapt automatically via `light-dark()`.",
    },
    schema: [],
  },
  create(context) {
    function reportIfDark(node: AstNode, collected: string[]) {
      for (const s of collected) {
        if (hasDarkVariant(s)) {
          context.report({ node, messageId: RULE_NAME });
          return;
        }
      }
    }

    return {
      JSXAttribute(node) {
        const attrName = node.name as AstNode | undefined;
        const name =
          attrName?.type === "JSXIdentifier" ? attrName.name : undefined;
        if (name !== "className" && name !== "class") return;

        if (node.value) {
          const strings = extractStrings(node.value as AstNode);
          reportIfDark(node, strings);
        }
      },
      Literal(node) {
        if (
          typeof node.value !== "string" ||
          !hasDarkVariant(node.value) ||
          isInsideJsxAttribute(node)
        ) {
          return;
        }

        context.report({ node, messageId: RULE_NAME });
      },
      TemplateLiteral(node) {
        if (isInsideJsxAttribute(node)) {
          return;
        }

        const strings = extractStrings(node);
        if (strings.some(hasDarkVariant)) {
          context.report({ node, messageId: RULE_NAME });
        }
      },
    };
  },
};
