import { parseSync } from "vite-plus";
import type { AstNode, OxlintRule, RuleReport } from "../types";

function walkAst(
  node: AstNode,
  parent: AstNode | null,
  enter: (n: AstNode) => void,
  exit: (n: AstNode) => void,
) {
  node.parent = parent;
  enter(node);

  for (const [key, value] of Object.entries(node)) {
    if (key === "parent" || key === "loc" || key === "range") continue;
    if (!value || typeof value !== "object") continue;

    if (Array.isArray(value)) {
      for (const item of value) {
        if (item && typeof item === "object" && typeof item.type === "string") {
          walkAst(item as AstNode, node, enter, exit);
        }
      }
    } else if (typeof (value as AstNode).type === "string") {
      walkAst(value as AstNode, node, enter, exit);
    }
  }

  exit(node);
}

/**
 * Parse TSX source with Oxc (`vite-plus`'s `parseSync`) and run an Oxlint rule
 * over the resulting ESTree AST.
 */
export function runOxlintRule(
  rule: OxlintRule,
  code: string,
  filename = "test.tsx",
): RuleReport[] {
  const parsed = parseSync(filename, code);
  if (parsed.errors.length > 0) {
    throw new Error(
      `Parse failed in test fixture: ${parsed.errors.map((e) => e.message).join("; ")}`,
    );
  }

  const reports: RuleReport[] = [];
  const visitor = rule.create({
    filename,
    report(descriptor) {
      reports.push(descriptor);
    },
  });

  walkAst(
    parsed.program as unknown as AstNode,
    null,
    (node) => {
      visitor[node.type]?.(node);
    },
    (node) => {
      visitor[`${node.type}:exit`]?.(node);
    },
  );

  return reports;
}
