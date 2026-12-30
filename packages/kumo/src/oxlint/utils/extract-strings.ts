import type { AstNode } from "../types";

/**
 * Recursively extract static string values from an AST expression
 * (string literals, template literals, cn()/clsx() calls, conditionals,
 * arrays, object keys/values, binary `+`, etc.).
 */
export function extractStrings(node: AstNode | null | undefined): string[] {
  if (!node) return [];
  const out: string[] = [];

  switch (node.type) {
    case "Literal": {
      if (typeof node.value === "string") out.push(node.value);
      break;
    }
    case "TemplateLiteral": {
      const quasis = node.quasis as
        | Array<{ value?: { cooked?: string | null } }>
        | undefined;
      if (quasis) {
        for (const q of quasis) {
          if (typeof q.value?.cooked === "string") out.push(q.value.cooked);
        }
      }
      const expressions = node.expressions as AstNode[] | undefined;
      for (const expression of expressions ?? []) {
        out.push(...extractStrings(expression));
      }
      break;
    }
    case "BinaryExpression": {
      if (node.operator === "+") {
        out.push(...extractStrings(node.left as AstNode | undefined));
        out.push(...extractStrings(node.right as AstNode | undefined));
      }
      break;
    }
    case "ArrayExpression": {
      const elements = node.elements as Array<AstNode | null> | undefined;
      if (elements) {
        for (const el of elements) {
          if (el) out.push(...extractStrings(el));
        }
      }
      break;
    }
    case "ObjectExpression": {
      const properties = node.properties as AstNode[] | undefined;
      if (properties) {
        for (const prop of properties) {
          if (prop.type === "Property") {
            out.push(...extractStrings(prop.key as AstNode | undefined));
            out.push(...extractStrings(prop.value as AstNode | undefined));
          }
        }
      }
      break;
    }
    case "CallExpression": {
      const args = node.arguments as AstNode[] | undefined;
      if (args) {
        for (const arg of args) {
          if (arg.type === "SpreadElement") continue;
          out.push(...extractStrings(arg));
        }
      }
      break;
    }
    case "ConditionalExpression": {
      out.push(...extractStrings(node.consequent as AstNode | undefined));
      out.push(...extractStrings(node.alternate as AstNode | undefined));
      out.push(...extractStrings(node.test as AstNode | undefined));
      break;
    }
    case "UnaryExpression": {
      out.push(...extractStrings(node.argument as AstNode | undefined));
      break;
    }
    case "LogicalExpression": {
      out.push(...extractStrings(node.left as AstNode | undefined));
      out.push(...extractStrings(node.right as AstNode | undefined));
      break;
    }
    case "JSXText": {
      if (typeof node.value === "string") out.push(node.value);
      break;
    }
    case "JSXExpressionContainer": {
      out.push(...extractStrings(node.expression as AstNode | undefined));
      break;
    }
  }

  return out;
}
