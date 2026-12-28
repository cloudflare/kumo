/** Directory paths have no trailing slash. The root is the empty string. */
export type FileTreeIndex = ReadonlyMap<
  string,
  readonly {
    name: string;
    type: "tree" | "blob" | "symlink" | "exec" | "gitlink";
  }[]
>;

/** Build once per revision. A trailing slash represents an empty directory. */
export function indexFileTree(paths: readonly string[]) {
  const folders = new Map<string, { name: string; type: "tree" | "blob" }[]>([
    ["", []],
  ]);
  for (const path of new Set(paths)) {
    const parts = path.split("/");
    const name = parts.pop();
    let base = "";
    for (const part of parts) {
      if (!part) continue;
      const next = base ? base + "/" + part : part;
      if (!folders.has(next)) {
        folders.get(base)!.push({ name: part, type: "tree" });
        folders.set(next, []);
      }
      base = next;
    }
    if (name) folders.get(base)!.push({ name, type: "blob" });
  }
  return folders;
}

export function parents(path: string) {
  const result: string[] = [];
  for (let i = path.indexOf("/"); i >= 0; i = path.indexOf("/", i + 1)) {
    result.push(path.slice(0, i));
  }
  return result;
}

const collator = new Intl.Collator(undefined, { numeric: true });
export function sortDirectories(source: FileTreeIndex) {
  // Copy the provider's arrays. Expansion and viewport changes reuse this order.
  const index = new Map<string, { name: string; directory: boolean }[]>();
  for (const [path, entries] of source) {
    index.set(
      path,
      entries
        .filter((e) => e.type !== "gitlink")
        .map(({ name, type }) => ({ name, directory: type === "tree" }))
        .sort(
          (a, b) =>
            Number(b.directory) - Number(a.directory) ||
            collator.compare(a.name, b.name),
        ),
    );
  }
  return index;
}

export interface TreeRow {
  path: string;
  label: string;
  directory: boolean;
  depth: number;
  parent: number;
  position: number;
  siblings: number;
  expanded: boolean;
  /** First row outside this subtree. */
  end: number;
}

export function visibleRows(
  index: ReturnType<typeof sortDirectories>,
  open: ReadonlySet<string>,
  compact: boolean,
  width: number,
  measure: (label: string) => number,
) {
  const rows: TreeRow[] = [];
  const positions = new Map<string, number>();
  const visit = (base: string, depth: number, parent: number) => {
    const children = index.get(base);
    if (!children) return;
    for (const [i, entry] of children.entries()) {
      let path = base ? base + "/" + entry.name : entry.name;
      let label = entry.name;
      const position = rows.length;
      positions.set(path, position);
      // Only compact known single-directory chains. Unloaded folders can
      // still have siblings. A width break gives the next segment its own row.
      if (compact && entry.directory) {
        const available = width - 68 - Math.min(depth * 12, 84);
        for (;;) {
          const next = index.get(path);
          if (next?.length !== 1 || !next[0]!.directory) break;
          const combined = label + "/" + next[0]!.name;
          if (measure(combined) > available) break;
          label = combined;
          path += "/" + next[0]!.name;
          positions.set(path, position);
        }
      }
      const expanded = entry.directory && open.has(path);
      const row = {
        path,
        label,
        directory: entry.directory,
        depth,
        parent,
        position: i + 1,
        siblings: children.length,
        expanded,
        end: position + 1,
      };
      rows.push(row);
      if (expanded) visit(path, depth + 1, position);
      row.end = rows.length;
    }
  };
  visit("", 0, -1);
  return { rows, positions };
}
