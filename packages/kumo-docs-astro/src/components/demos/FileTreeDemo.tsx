import { FileTree } from "@cloudflare/kumo";

/** Select files and explore compact folders with a keyboard or pointer. */
export function FileTreeDemo() {
  return (
    <FileTree
      aria-label="Project files"
      className="h-56 w-full max-w-sm"
      paths={[
        "src/components/forms/input.tsx",
        "src/components/forms/label.tsx",
        "src/index.ts",
        "tests/forms.test.ts",
        "README.md",
        "package.json",
      ]}
      defaultExpandAll
      compactFolders
      stickyFolders
    />
  );
}

/** Scroll through a large folder without mounting every file. */
export function FileTreeLargeDemo() {
  return (
    <FileTree
      aria-label="Generated reports"
      className="h-64 w-full max-w-sm"
      paths={Array.from(
        { length: 10000 },
        (_, i) => `reports/archive/report-${i + 1}.csv`,
      )}
      defaultExpandAll
      stickyFolders
      density="compact"
    />
  );
}
