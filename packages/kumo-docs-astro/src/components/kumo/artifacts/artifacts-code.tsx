import { createContext, type ComponentType } from "react";
import {
  CodeHighlighted,
  normalizeLanguage,
  ShikiProvider,
} from "@cloudflare/kumo/code";
import { cn } from "@cloudflare/kumo";
import type { ArtifactsRenderCodeInput } from "./artifacts-types";

/** The viewer initially shows this many lines and highlights at most that many. */
export const MAX_LINES = 5000;

/** The fallback for unknown formats and the full view of very long files. */
export function ArtifactsPlainCode({
  lines,
  className,
}: {
  lines: string[];
  className?: string;
}) {
  return (
    <table
      className={cn(
        "min-w-full border-collapse font-mono text-xs leading-5",
        className,
      )}
    >
      <tbody>
        {lines.map((line, index) => (
          <tr key={index}>
            <td className="w-px py-0 pr-4 pl-4 text-right align-top text-kumo-subtle select-none">
              {index + 1}
            </td>
            <td
              className="py-0 pr-4 align-top whitespace-pre text-kumo-default"
              // Inline too: Kumo's standalone CSS has no `whitespace-pre`.
              style={{ whiteSpace: "pre" }}
            >
              {line}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// Kumo knows canonical language names and common aliases like ts, js and py.
const formats = new Map([
  ["svg", "html"],
  ["htm", "html"],
  ["geojson", "json"],
  ["webmanifest", "json"],
  ["tf", "hcl"],
  ["tfvars", "hcl"],
  ["patch", "diff"],
]);

/** The bundled Shiki language for a path's extension, or `null`. */
export function codeLanguage(path: string) {
  const extension = /\.([^./]+)$/.exec(path)?.[1]?.toLowerCase() ?? "";
  return normalizeLanguage(formats.get(extension) ?? extension);
}

function ArtifactsCode({ path, contents, lines }: ArtifactsRenderCodeInput) {
  const lang = codeLanguage(path);
  if (typeof lang !== "string" || lines.length > MAX_LINES) {
    return <ArtifactsPlainCode lines={lines} />;
  }

  // Only initialize a grammar for a visible code view. Match the file menu's
  // line count by ignoring the final newline when numbering the source.
  return (
    <ShikiProvider key={lang} engine="javascript" languages={[lang]}>
      <CodeHighlighted
        variant="plain"
        lang={lang}
        code={contents.replace(/\r?\n$/, "")}
        showLineNumbers
        className="pl-1 [&_.kumo-line-numbers]:text-xs [&_.kumo-line-numbers]:text-kumo-subtle [&_.kumo-line-numbers]:opacity-100 [&_.kumo-line-numbers>div]:leading-5 [&_pre]:text-xs! [&_pre]:leading-5!"
      />
    </ShikiProvider>
  );
}

/** Override the renderer locally, including opting into plain text for all files. */
export const CodeView =
  createContext<ComponentType<ArtifactsRenderCodeInput>>(ArtifactsCode);
