import type { AstNode, OxlintRule } from "../types";
import { extractStrings } from "../utils/extract-strings";
import { createKumoImportTracker } from "../utils/kumo-imports";

const RULE_NAME = "no-list-child-spacing";

/**
 * Kumo list row components that already space their direct children with `gap-*`.
 * Adding margin utilities on their direct children double-spaces or breaks alignment.
 * `auto` margins are allowed: they push a shortcut or check mark to the row end.
 * `Select.Option`, `Combobox.Item` and `Autocomplete.Item` are not listed: they
 * wrap their children in an element without `gap`, so margins there are needed.
 */
const LIST_ROW_COMPONENTS = new Set([
  "DropdownMenu.Item",
  "DropdownMenu.LinkItem",
  "DropdownMenu.SubTrigger",
  "DropdownMenu.CheckboxItem",
  "DropdownMenu.RadioItem",
  "CommandPalette.Item",
]);

const MARGIN_CLASS_RE =
  /(?:^|\s)((?:[a-z0-9-]+:)*-?m(?:[trblxyse])?-(?!0(?:\.0+)?(?:\s|$))(?:\d+(?:\.\d+)?|px|\[[^\]]+\]))(?=\s|$)/;

function findMarginClass(str: string): string | null {
  const match = MARGIN_CLASS_RE.exec(str);
  return match ? match[1] : null;
}

/**
 * Collect direct JSX element children of a list row, unwrapping fragments and
 * simple inline conditionals (`{show && <Icon />}` or `{a ? <X /> : <Y />}`).
 * Does NOT recurse into nested elements inside a child.
 */
function collectDirectJsxElements(
  node: AstNode | null | undefined,
  out: AstNode[],
): void {
  if (!node) return;

  switch (node.type) {
    case "JSXElement": {
      out.push(node);
      break;
    }
    case "JSXFragment": {
      const children = node.children as AstNode[] | undefined;
      if (children) {
        for (const child of children) {
          collectDirectJsxElements(child, out);
        }
      }
      break;
    }
    case "JSXExpressionContainer": {
      collectDirectJsxElements(node.expression as AstNode | undefined, out);
      break;
    }
    case "ConditionalExpression": {
      collectDirectJsxElements(node.consequent as AstNode | undefined, out);
      collectDirectJsxElements(node.alternate as AstNode | undefined, out);
      break;
    }
    case "LogicalExpression": {
      collectDirectJsxElements(node.left as AstNode | undefined, out);
      collectDirectJsxElements(node.right as AstNode | undefined, out);
      break;
    }
    case "ParenthesizedExpression": {
      collectDirectJsxElements(node.expression as AstNode | undefined, out);
      break;
    }
  }
}

export const noListChildSpacingRule: OxlintRule = {
  meta: {
    type: "layout",
    docs: {
      description:
        "Disallow Tailwind margin utilities on direct children of Kumo list rows, which already space children via gap.",
    },
    messages: {
      [RULE_NAME]:
        "Remove margin class `{{margin}}` on a direct child of `<{{parent}}>`. The list row already spaces its children.",
    },
    schema: [],
  },
  create(context) {
    const imports = createKumoImportTracker();

    return {
      ImportDeclaration(node) {
        imports.visitImportDeclaration(node);
      },
      JSXElement(node) {
        const opening = node.openingElement as AstNode | undefined;
        if (!opening) return;

        const resolved = imports.resolveJsxName(
          opening.name as AstNode | undefined,
        );
        if (!resolved || resolved.kind !== "component") return;
        if (!LIST_ROW_COMPONENTS.has(resolved.name)) return;

        const children = node.children as AstNode[] | undefined;
        if (!children) return;

        const directElements: AstNode[] = [];
        for (const child of children) {
          collectDirectJsxElements(child, directElements);
        }

        for (const childEl of directElements) {
          const childOpening = childEl.openingElement as AstNode | undefined;
          const attributes = childOpening?.attributes as AstNode[] | undefined;
          if (!attributes) continue;

          for (const attr of attributes) {
            if (attr.type !== "JSXAttribute") continue;
            const attrName = attr.name as AstNode | undefined;
            const name =
              attrName?.type === "JSXIdentifier" ? attrName.name : undefined;
            if (name !== "className" && name !== "class") continue;

            const strings = extractStrings(attr.value as AstNode | undefined);
            for (const s of strings) {
              const margin = findMarginClass(s);
              if (margin) {
                context.report({
                  node: attr,
                  messageId: RULE_NAME,
                  data: {
                    margin,
                    parent: resolved.name,
                  },
                });
                break;
              }
            }
          }
        }
      },
    };
  },
};
