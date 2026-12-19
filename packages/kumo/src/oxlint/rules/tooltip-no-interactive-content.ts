import type { AstNode, OxlintRule } from "../types";
import { createKumoImportTracker } from "../utils/kumo-imports";

const RULE_NAME = "tooltip-no-interactive-content";

const INTERACTIVE_HTML_TAGS = new Set([
  "a",
  "button",
  "input",
  "select",
  "textarea",
  "details",
  "summary",
]);

const INTERACTIVE_COMPONENTS = new Set([
  "Button",
  "LinkButton",
  "Link",
  "Checkbox",
  "Switch",
  "Input",
  "Select",
  "Combobox",
  "Autocomplete",
  "Radio",
  "Slider",
  "Tabs",
  "DropdownMenu",
  "Popover",
  "Dialog",
  "LayerDialog",
  "ClipboardText",
  "InlineCopyText",
]);

const INTERACTIVE_EVENT_PROPS = new Set([
  "onClick",
  "onDoubleClick",
  "onMouseDown",
  "onPointerDown",
  "onKeyDown",
  "onKeyUp",
  "onChange",
  "onInput",
  "onSubmit",
]);

const INTERACTIVE_ROLES = new Set([
  "button",
  "link",
  "checkbox",
  "radio",
  "switch",
  "textbox",
  "combobox",
  "listbox",
  "menuitem",
  "option",
  "slider",
  "tab",
]);

function getJsxTagName(nameNode: AstNode | undefined): string | null {
  if (!nameNode) return null;
  if (nameNode.type === "JSXIdentifier" && typeof nameNode.name === "string") {
    return nameNode.name;
  }
  if (nameNode.type === "JSXMemberExpression") {
    const obj = getJsxTagName(nameNode.object as AstNode | undefined);
    const prop = nameNode.property as AstNode | undefined;
    if (
      obj &&
      prop?.type === "JSXIdentifier" &&
      typeof prop.name === "string"
    ) {
      return `${obj}.${prop.name}`;
    }
  }
  return null;
}

function hasFocusableTabIndex(attr: AstNode): boolean {
  const val = attr.value as AstNode | undefined;
  if (!val) return false;
  if (val.type === "Literal" && typeof val.value === "string") {
    const parsed = Number(val.value);
    return !Number.isNaN(parsed) && parsed >= 0;
  }
  if (val.type === "JSXExpressionContainer") {
    const expr = val.expression as AstNode | undefined;
    if (expr?.type === "Literal") {
      const parsed = Number(expr.value);
      return !Number.isNaN(parsed) && parsed >= 0;
    }
  }
  return false;
}

function hasInteractiveRole(attr: AstNode): boolean {
  const val = attr.value as AstNode | undefined;
  if (!val) return false;
  if (val.type === "Literal" && typeof val.value === "string") {
    return INTERACTIVE_ROLES.has(val.value);
  }
  if (val.type === "JSXExpressionContainer") {
    const expr = val.expression as AstNode | undefined;
    if (expr?.type === "Literal" && typeof expr.value === "string") {
      return INTERACTIVE_ROLES.has(expr.value);
    }
  }
  return false;
}

function isInteractiveJsxElement(node: AstNode): string | null {
  const opening = node.openingElement as AstNode | undefined;
  if (!opening) return null;

  const tagName = getJsxTagName(opening.name as AstNode | undefined);
  if (!tagName) return null;

  const rootName = tagName.split(".")[0];
  if (
    INTERACTIVE_HTML_TAGS.has(tagName) ||
    INTERACTIVE_COMPONENTS.has(tagName) ||
    INTERACTIVE_COMPONENTS.has(rootName)
  ) {
    return tagName;
  }

  const attributes = opening.attributes as AstNode[] | undefined;
  if (attributes) {
    for (const attr of attributes) {
      if (attr.type !== "JSXAttribute") continue;
      const attrName = attr.name as AstNode | undefined;
      if (
        attrName?.type !== "JSXIdentifier" ||
        typeof attrName.name !== "string"
      ) {
        continue;
      }

      if (INTERACTIVE_EVENT_PROPS.has(attrName.name)) {
        return tagName;
      }
      if (attrName.name === "tabIndex" && hasFocusableTabIndex(attr)) {
        return tagName;
      }
      if (attrName.name === "role" && hasInteractiveRole(attr)) {
        return tagName;
      }
    }
  }

  return null;
}

function findInteractiveElements(
  node: AstNode | null | undefined,
  found: Array<{ node: AstNode; element: string }>,
): void {
  if (!node) return;

  switch (node.type) {
    case "JSXElement": {
      const interactiveTag = isInteractiveJsxElement(node);
      if (interactiveTag) {
        found.push({ node, element: interactiveTag });
        return;
      }
      const children = node.children as AstNode[] | undefined;
      if (children) {
        for (const child of children) {
          findInteractiveElements(child, found);
        }
      }
      break;
    }
    case "JSXFragment": {
      const children = node.children as AstNode[] | undefined;
      if (children) {
        for (const child of children) {
          findInteractiveElements(child, found);
        }
      }
      break;
    }
    case "JSXExpressionContainer": {
      findInteractiveElements(node.expression as AstNode | undefined, found);
      break;
    }
    case "ConditionalExpression": {
      findInteractiveElements(node.consequent as AstNode | undefined, found);
      findInteractiveElements(node.alternate as AstNode | undefined, found);
      break;
    }
    case "LogicalExpression": {
      findInteractiveElements(node.left as AstNode | undefined, found);
      findInteractiveElements(node.right as AstNode | undefined, found);
      break;
    }
    case "ArrayExpression": {
      const elements = node.elements as Array<AstNode | null> | undefined;
      if (elements) {
        for (const el of elements) {
          findInteractiveElements(el, found);
        }
      }
      break;
    }
    case "ParenthesizedExpression": {
      findInteractiveElements(node.expression as AstNode | undefined, found);
      break;
    }
    case "CallExpression": {
      const args = node.arguments as AstNode[] | undefined;
      if (args) {
        for (const arg of args) {
          if (
            arg.type === "ArrowFunctionExpression" ||
            arg.type === "FunctionExpression"
          ) {
            findInteractiveElements(arg.body as AstNode | undefined, found);
          }
        }
      }
      break;
    }
    case "BlockStatement": {
      const body = node.body as AstNode[] | undefined;
      if (body) {
        for (const stmt of body) {
          if (stmt.type === "ReturnStatement") {
            findInteractiveElements(
              stmt.argument as AstNode | undefined,
              found,
            );
          }
        }
      }
      break;
    }
  }
}

export const tooltipNoInteractiveContentRule: OxlintRule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow interactive elements inside Kumo Tooltip content or Tooltip.Popup.",
    },
    messages: {
      [RULE_NAME]:
        "Tooltips cannot contain interactive elements (`<{{element}}>`). Keyboard and touch users cannot reach controls inside a tooltip — use `<Popover>` instead.",
    },
    schema: [],
  },
  create(context) {
    const imports = createKumoImportTracker();

    function reportFound(found: Array<{ node: AstNode; element: string }>) {
      for (const item of found) {
        context.report({
          node: item.node,
          messageId: RULE_NAME,
          data: { element: item.element },
        });
      }
    }

    return {
      ImportDeclaration(node) {
        imports.visitImportDeclaration(node);
      },
      JSXOpeningElement(node) {
        const resolved = imports.resolveJsxName(
          node.name as AstNode | undefined,
        );
        if (!resolved || resolved.kind !== "component") return;
        if (resolved.name !== "Tooltip") return;

        const attributes = node.attributes as AstNode[] | undefined;
        if (!attributes) return;

        for (const attr of attributes) {
          if (attr.type !== "JSXAttribute") continue;
          const attrName = attr.name as AstNode | undefined;
          if (
            attrName?.type !== "JSXIdentifier" ||
            attrName.name !== "content"
          ) {
            continue;
          }

          const found: Array<{ node: AstNode; element: string }> = [];
          findInteractiveElements(attr.value as AstNode | undefined, found);
          reportFound(found);
        }
      },
      JSXElement(node) {
        const opening = node.openingElement as AstNode | undefined;
        if (!opening) return;

        const resolved = imports.resolveJsxName(
          opening.name as AstNode | undefined,
        );
        if (!resolved || resolved.kind !== "primitive") return;
        if (resolved.name !== "Tooltip.Popup") return;

        const found: Array<{ node: AstNode; element: string }> = [];
        const children = node.children as AstNode[] | undefined;
        if (children) {
          for (const child of children) {
            findInteractiveElements(child, found);
          }
        }
        reportFound(found);
      },
    };
  },
};
