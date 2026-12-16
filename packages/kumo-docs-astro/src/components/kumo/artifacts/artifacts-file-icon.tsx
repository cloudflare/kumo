import { FileIcon } from "@phosphor-icons/react";
import { createContext, useContext, type ReactNode } from "react";
import { cn } from "@cloudflare/kumo";
import { fileExtensions, fileGlyphs, fileNames } from "./artifacts-file-glyphs";
import { findPreviewIcon, usePreviews } from "./artifacts-previews";
import { baseName } from "./artifacts-utils";

/** Override file icons locally across the block without threading a prop. */
export const FileIconView = createContext<
  ((path: string) => ReactNode) | undefined
>(undefined);

function hasIcon(icon: ReactNode): boolean {
  return icon !== null && icon !== undefined && icon !== false;
}

// A named file (vite.config.ts) wins over a compound suffix (test.ts),
// which in turn wins over a single extension (ts).
export function fileKind(path: string) {
  const name = baseName(path).toLowerCase();
  const exact = fileNames.get(name);
  if (exact) return exact;
  for (
    let dot = name.indexOf(".");
    dot >= 0;
    dot = name.indexOf(".", dot + 1)
  ) {
    const kind = fileExtensions.get(name.slice(dot + 1));
    if (kind) return kind;
  }
  return undefined;
}

export function ArtifactsFileIcon({
  path,
  className,
}: {
  path: string;
  className?: string;
}) {
  const renderFileIcon = useContext(FileIconView);
  const previews = usePreviews();
  const override = renderFileIcon?.(path);
  const custom = hasIcon(override) ? override : findPreviewIcon(previews, path);
  if (hasIcon(custom)) {
    return (
      <span
        aria-hidden="true"
        data-artifacts-file-icon="custom"
        className={cn(
          "inline-flex size-4 shrink-0 items-center justify-center text-kumo-subtle [&>svg]:size-full",
          className,
        )}
      >
        {custom}
      </span>
    );
  }
  const kind = fileKind(path);
  if (!kind) {
    return (
      <FileIcon
        aria-hidden
        className={cn("shrink-0 text-kumo-subtle", className)}
      />
    );
  }
  const glyph = fileGlyphs[kind];
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-artifacts-file-icon={kind}
      viewBox={glyph.viewBox}
      width="16"
      height="16"
      className={cn("shrink-0 text-kumo-subtle", className)}
    >
      {glyph.paths}
    </svg>
  );
}
