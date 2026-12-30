import type { AstNode, OxlintRule } from "../types";
import { createKumoImportTracker } from "../utils/kumo-imports";

const RULE_NAME = "no-onclick-navigation";

const ROUTER_OBJECTS = new Set(["router", "history", "navigate"]);
const ROUTER_NAV_METHODS = new Set(["push", "replace"]);
const LOCATION_NAV_METHODS = new Set(["assign", "replace"]);

function unwrapExpression(node: AstNode | null | undefined): AstNode | null {
  let current = node ?? null;
  while (current) {
    if (
      current.type === "AwaitExpression" ||
      current.type === "ParenthesizedExpression"
    ) {
      current = (current.argument ?? current.expression) as AstNode | null;
      continue;
    }
    if (current.type === "ChainExpression") {
      current = current.expression as AstNode | null;
      continue;
    }
    break;
  }
  return current;
}

function getSingleHandlerExpression(fnNode: AstNode): AstNode | null {
  if (
    fnNode.type !== "ArrowFunctionExpression" &&
    fnNode.type !== "FunctionExpression"
  ) {
    return null;
  }

  const body = fnNode.body as AstNode | undefined;
  if (!body) return null;

  if (body.type !== "BlockStatement") {
    return unwrapExpression(body);
  }

  const statements = body.body as AstNode[] | undefined;
  if (!statements || statements.length !== 1) return null;

  const only = statements[0];
  if (only.type === "ExpressionStatement") {
    return unwrapExpression(only.expression as AstNode | undefined);
  }
  if (only.type === "ReturnStatement" && only.argument) {
    return unwrapExpression(only.argument as AstNode | undefined);
  }
  return null;
}

function isNumericDelta(node: AstNode | undefined): boolean {
  if (!node) return false;
  if (node.type === "Literal" && typeof node.value === "number") {
    return true;
  }
  if (
    node.type === "UnaryExpression" &&
    (node.operator === "-" || node.operator === "+")
  ) {
    const arg = node.argument as AstNode | undefined;
    return arg?.type === "Literal" && typeof arg.value === "number";
  }
  return false;
}

function isMemberPath(node: AstNode | undefined, parts: string[]): boolean {
  if (!node) return false;
  const collected: string[] = [];
  let current: AstNode | undefined = node;

  while (current?.type === "MemberExpression" && !current.computed) {
    const prop = current.property as AstNode | undefined;
    if (prop?.type !== "Identifier" || typeof prop.name !== "string") {
      return false;
    }
    collected.unshift(prop.name);
    current = current.object as AstNode | undefined;
  }

  if (current?.type === "Identifier" && typeof current.name === "string") {
    collected.unshift(current.name);
  } else {
    return false;
  }

  if (collected.length !== parts.length) return false;
  return parts.every((part, i) => collected[i] === part);
}

function isNavigationExpression(expr: AstNode | null): boolean {
  if (!expr) return false;

  if (expr.type === "CallExpression") {
    const callee = expr.callee as AstNode | undefined;
    const args = (expr.arguments as AstNode[] | undefined) ?? [];

    // navigate("/path") — exclude numeric history deltas like navigate(-1)
    if (callee?.type === "Identifier" && callee.name === "navigate") {
      if (args.length === 0) return false;
      return !isNumericDelta(args[0]);
    }

    // router.push(...), history.push(...), router.replace(...), etc.
    if (callee?.type === "MemberExpression" && !callee.computed) {
      const obj = callee.object as AstNode | undefined;
      const prop = callee.property as AstNode | undefined;

      if (
        obj?.type === "Identifier" &&
        typeof obj.name === "string" &&
        prop?.type === "Identifier" &&
        typeof prop.name === "string"
      ) {
        if (ROUTER_OBJECTS.has(obj.name) && ROUTER_NAV_METHODS.has(prop.name)) {
          return true;
        }
        if (obj.name === "window" && prop.name === "open") {
          return true;
        }
        if (obj.name === "location" && LOCATION_NAV_METHODS.has(prop.name)) {
          return true;
        }
      }

      // window.location.assign(...), window.location.replace(...)
      if (
        prop?.type === "Identifier" &&
        typeof prop.name === "string" &&
        LOCATION_NAV_METHODS.has(prop.name) &&
        isMemberPath(obj, ["window", "location"])
      ) {
        return true;
      }
    }
  }

  // window.location.href = ..., location.href = ..., window.location = ...
  if (expr.type === "AssignmentExpression" && expr.operator === "=") {
    const left = expr.left as AstNode | undefined;
    if (
      isMemberPath(left, ["window", "location", "href"]) ||
      isMemberPath(left, ["location", "href"]) ||
      isMemberPath(left, ["window", "location"])
    ) {
      return true;
    }
  }

  return false;
}

export const noOnclickNavigationRule: OxlintRule = {
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Disallow Kumo Button elements whose onClick handler only navigates; use LinkButton or Link instead.",
    },
    messages: {
      [RULE_NAME]:
        "This `<Button>` only navigates in `onClick`. Use `<LinkButton href={...}>` (or `<Link href={...}>`) so users get native link behavior (middle-click, open in new tab, copy URL, and link semantics).",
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
        if (resolved.name !== "Button") return;

        const attributes = node.attributes as AstNode[] | undefined;
        if (!attributes) return;

        for (const attr of attributes) {
          if (attr.type !== "JSXAttribute") continue;
          const attrName = attr.name as AstNode | undefined;
          if (
            attrName?.type !== "JSXIdentifier" ||
            attrName.name !== "onClick"
          ) {
            continue;
          }

          const value = attr.value as AstNode | undefined;
          if (value?.type !== "JSXExpressionContainer") continue;

          const expr = getSingleHandlerExpression(value.expression as AstNode);
          if (isNavigationExpression(expr)) {
            context.report({
              node: attr,
              messageId: RULE_NAME,
            });
          }
        }
      },
    };
  },
};
