import type { AstNode } from "../types";

export type KumoImportKind = "component" | "primitive";

interface TrackedImport {
  importedName: string;
  kind: KumoImportKind;
}

/**
 * Tracks imports from `@cloudflare/kumo`, `@cloudflare/kumo/components/*`,
 * and `@cloudflare/kumo/primitives/*` within a single file so component rules
 * only fire on Kumo components (and respect aliases and namespace imports).
 */
export interface KumoImportTracker {
  visitImportDeclaration(node: AstNode): void;
  /**
   * Resolve a JSX element name node (JSXIdentifier or JSXMemberExpression)
   * to `{ name, kind }` if it refers to an imported Kumo component/primitive,
   * or `null` otherwise.
   *
   * Examples:
   * - `<Button>` (imported from `@cloudflare/kumo`) -> `{ name: "Button", kind: "component" }`
   * - `<DropdownMenu.Item>` -> `{ name: "DropdownMenu.Item", kind: "component" }`
   * - `<Kumo.Button>` (namespace import) -> `{ name: "Button", kind: "component" }`
   * - `<Tooltip.Popup>` (from `@cloudflare/kumo/primitives/tooltip`) -> `{ name: "Tooltip.Popup", kind: "primitive" }`
   */
  resolveJsxName(
    nameNode: AstNode | null | undefined,
  ): { name: string; kind: KumoImportKind } | null;
}

function getImportKind(source: string): KumoImportKind | null {
  if (
    source === "@cloudflare/kumo" ||
    source.startsWith("@cloudflare/kumo/components/")
  ) {
    return "component";
  }
  if (
    source === "@cloudflare/kumo/primitives" ||
    source.startsWith("@cloudflare/kumo/primitives/")
  ) {
    return "primitive";
  }
  return null;
}

function flattenJsxName(nameNode: AstNode | null | undefined): string[] | null {
  if (!nameNode) return null;
  if (nameNode.type === "JSXIdentifier" && typeof nameNode.name === "string") {
    return [nameNode.name];
  }
  if (nameNode.type === "JSXMemberExpression") {
    const left = flattenJsxName(nameNode.object as AstNode | undefined);
    const prop = nameNode.property as AstNode | undefined;
    if (
      left &&
      prop?.type === "JSXIdentifier" &&
      typeof prop.name === "string"
    ) {
      return [...left, prop.name];
    }
  }
  return null;
}

export function createKumoImportTracker(): KumoImportTracker {
  const namedImports = new Map<string, TrackedImport>();
  const namespaceImports = new Map<string, KumoImportKind>();

  return {
    visitImportDeclaration(node: AstNode) {
      if (node.importKind === "type") return;
      const sourceNode = node.source as AstNode | undefined;
      if (!sourceNode || typeof sourceNode.value !== "string") return;

      const kind = getImportKind(sourceNode.value);
      if (!kind) return;

      const specifiers = node.specifiers as AstNode[] | undefined;
      if (!specifiers) return;

      for (const spec of specifiers) {
        if (spec.importKind === "type") continue;

        if (spec.type === "ImportSpecifier") {
          const imported = spec.imported as AstNode | undefined;
          const local = spec.local as AstNode | undefined;
          const importedName =
            imported?.type === "Identifier" && typeof imported.name === "string"
              ? imported.name
              : imported?.type === "Literal" &&
                  typeof imported.value === "string"
                ? imported.value
                : null;
          const localName =
            local?.type === "Identifier" && typeof local.name === "string"
              ? local.name
              : null;

          if (importedName && localName) {
            namedImports.set(localName, { importedName, kind });
          }
        } else if (spec.type === "ImportNamespaceSpecifier") {
          const local = spec.local as AstNode | undefined;
          if (local?.type === "Identifier" && typeof local.name === "string") {
            namespaceImports.set(local.name, kind);
          }
        }
      }
    },

    resolveJsxName(nameNode: AstNode | null | undefined) {
      const parts = flattenJsxName(nameNode);
      if (!parts || parts.length === 0) return null;

      const [root, ...rest] = parts;

      const named = namedImports.get(root);
      if (named) {
        const canonical =
          rest.length > 0
            ? `${named.importedName}.${rest.join(".")}`
            : named.importedName;
        return { name: canonical, kind: named.kind };
      }

      const nsKind = namespaceImports.get(root);
      if (nsKind && rest.length > 0) {
        return { name: rest.join("."), kind: nsKind };
      }

      return null;
    },
  };
}
