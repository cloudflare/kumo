import { dirname } from "node:path";
import ts from "typescript";
import type { PropSchema } from "./types.js";

/**
 * Follow the public export through Object.assign, imported functions and
 * inherited props. A single-file AST walk cannot see a split block's parts.
 */
export function readBlockApi(entry: string, name: string) {
  const program = ts.createProgram([entry], {
    target: ts.ScriptTarget.ESNext,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    jsx: ts.JsxEmit.ReactJSX,
    strict: true,
    skipLibCheck: true,
  });
  const checker = program.getTypeChecker();
  const source = program.getSourceFile(entry)!;
  const module = checker.getSymbolAtLocation(source);
  const block =
    module && checker.getExportsOfModule(module).find((s) => s.name === name);
  if (!block) throw new Error(`Missing export ${name} in ${entry}`);
  const root = checker.getTypeOfSymbolAtLocation(block, source);

  return (part?: string) => {
    const member = part && root.getProperty(part);
    if (part && !member) return undefined;
    const component = member
      ? checker.getTypeOfSymbolAtLocation(member, source)
      : root;
    const signature = component.getCallSignatures()[0];
    if (!signature) return undefined;
    const parameter = signature.getParameters()[0];
    const props: Record<string, PropSchema> = {};
    if (parameter) {
      const type = checker.getNonNullableType(
        checker.getTypeOfSymbolAtLocation(parameter, source),
      );
      for (const prop of type.getProperties()) {
        // Keep explicit Pick<ButtonProps, ...> options, skip inherited DOM attributes.
        const declaration = prop.valueDeclaration ?? prop.declarations?.[0];
        if (
          declaration &&
          dirname(declaration.getSourceFile().fileName) !== dirname(entry) &&
          !["className", "variant", "size", "children", "render"].includes(
            prop.name,
          )
        )
          continue;
        const optional = Boolean(prop.flags & ts.SymbolFlags.Optional);
        const resolved = checker.getTypeOfSymbolAtLocation(prop, source);
        const display = checker.typeToString(
          resolved,
          undefined,
          ts.TypeFormatFlags.NoTruncation,
        );
        const description = ts.displayPartsToString(
          prop.getDocumentationComment(checker),
        );
        props[prop.name] = {
          type: optional
            ? display
                .replace(/ \| undefined$/, "")
                .replace(/^\((.*=>.*)\)$/, "$1")
            : display,
          required: !optional,
          optional,
          ...(description && { description }),
        };
      }
    }
    return {
      props,
      description: ts.displayPartsToString(
        signature.getDocumentationComment(checker),
      ),
    };
  };
}
