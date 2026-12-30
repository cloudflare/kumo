import type { AstNode, OxlintRule } from "../types";
import { extractStrings } from "../utils/extract-strings";

const RULE_NAME = "no-tailwind-dark-variant";

function hasDarkVariant(str: string): boolean {
  // Match dark: followed by a Tailwind utility pattern (e.g., dark:bg-blue-500, dark:text-white)
  // Avoids false positives for object keys like { dark: "vesper" }.
  return /\bdark:[a-z]+[-\w]*/.test(str);
}

function isClassNameAttribute(node: AstNode): boolean {
  const attrName = node.name as AstNode | undefined;
  if (attrName?.type !== "JSXIdentifier") return false;
  return attrName.name === "className" || attrName.name === "class";
}

/** Strings under `className`/`class` are reported by the attribute visitor. */
function isInsideClassNameAttribute(node: AstNode): boolean {
  let current = node.parent;
  while (current) {
    if (current.type === "JSXAttribute") return isClassNameAttribute(current);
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
        if (!isClassNameAttribute(node)) return;

        if (node.value) {
          const strings = extractStrings(node.value as AstNode);
          reportIfDark(node, strings);
        }
      },
      Literal(node) {
        if (
          typeof node.value !== "string" ||
          !hasDarkVariant(node.value) ||
          isInsideClassNameAttribute(node)
        ) {
          return;
        }

        context.report({ node, messageId: RULE_NAME });
      },
      TemplateLiteral(node) {
        if (isInsideClassNameAttribute(node)) {
          return;
        }

        // Only the static parts: strings inside `${...}` get their own visit.
        const quasis = node.quasis as Array<{ value: { raw: string } }>;
        if (quasis.some((quasi) => hasDarkVariant(quasi.value.raw))) {
          context.report({ node, messageId: RULE_NAME });
        }
      },
    };
  },
};
