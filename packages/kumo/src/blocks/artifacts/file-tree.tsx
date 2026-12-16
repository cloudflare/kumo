import { CaretRightIcon, FileIcon, FolderIcon } from "@phosphor-icons/react";
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { cn } from "../../utils/cn";
import { useLinkComponent } from "../../utils/link-provider";
import {
  indexFileTree,
  parents,
  sortDirectories,
  visibleRows,
  type FileTreeIndex,
} from "./file-tree-model";

export { indexFileTree, type FileTreeIndex } from "./file-tree-model";

export const KUMO_FILE_TREE_VARIANTS = {
  density: {
    compact: {
      classes: "text-xs",
      height: 24,
      description: "Compact rows for dense navigation.",
    },
    default: {
      classes: "text-sm",
      height: 28,
      description: "Standard repository rows.",
    },
    relaxed: {
      classes: "text-sm",
      height: 36,
      description: "Larger pointer targets.",
    },
  },
} as const;
export const KUMO_FILE_TREE_DEFAULT_VARIANTS = { density: "default" } as const;

export interface FileTreeItem {
  /** Full slash-separated path, even for a compacted row. */
  path: string;
  label: string;
  directory: boolean;
  expanded: boolean;
}

export interface FileTreeHandle {
  /** Expand ancestors, scroll into view and focus the row without selecting it. */
  reveal: (path: string) => void;
}

export interface FileTreeProps {
  /** Repository-relative paths. Append a slash for an empty directory. Accepts a shared index for lazy folders. */
  paths: readonly string[] | FileTreeIndex;
  /** Active file. Pass null for no selection. */
  selectedPath?: string | null;
  /** Folder to open when navigating to a directory without a selected file. */
  directoryPath?: string | undefined;
  /** Called on activation, never just for moving focus. */
  onSelect?: ((path: string) => void) | undefined;
  /** Return a URL to render native links through LinkProvider. Modified clicks use the browser. */
  getHref?: (path: string) => string | undefined;
  /** Called with the visible expanded folders, including ancestors opened during reveal. */
  onExpandedChange?: ((paths: readonly string[]) => void) | undefined;
  /** Start with every known folder expanded. */
  defaultExpandAll?: boolean;
  /** Combine chains of folders as space allows. */
  compactFolders?: boolean;
  /** Keep up to two ancestor folders visible as the user scrolls. */
  stickyFolders?: boolean;
  density?: keyof typeof KUMO_FILE_TREE_VARIANTS.density;
  /** Override the default file and folder icons. */
  renderIcon?: (item: FileTreeItem) => ReactNode;
  /** Override the label, e.g. to preserve a long filename's extension. */
  renderLabel?: (item: FileTreeItem) => ReactNode;
  /** Render trailing content at the right end of a row, such as diff stats or status indicators. */
  renderTrailing?: (item: FileTreeItem) => ReactNode;
  /** Accessible tree name. */
  "aria-label"?: string;
  className?: string;
}

const OVERSCAN = 6;
const INSET = 6;
function isIndex(value: FileTreeProps["paths"]): value is FileTreeIndex {
  return !Array.isArray(value);
}

function useTreeViewport(density: FileTreeProps["density"]) {
  const root = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({
    width: 256,
    height: 320,
    font: "",
    hidden: false,
  });
  useLayoutEffect(() => {
    const el = root.current!;
    const sync = () => {
      if (!el.clientHeight || !el.clientWidth) {
        if (el.closest("[hidden]"))
          setBox((prev) => (prev.hidden ? prev : { ...prev, hidden: true }));
        return;
      }
      const { fontSize, fontFamily, fontWeight } = getComputedStyle(el);
      const font = fontWeight + " " + fontSize + " " + fontFamily;
      const width = el.clientWidth,
        height = el.clientHeight;
      setBox((prev) =>
        !prev.hidden &&
        prev.width === width &&
        prev.height === height &&
        prev.font === font
          ? prev
          : { width, height, font, hidden: false },
      );
    };
    sync();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    return () => observer.disconnect();
  }, [density]);
  const measure = useMemo(() => {
    const ctx = box.font
      ? document.createElement("canvas").getContext("2d")
      : null;
    if (ctx) ctx.font = box.font;
    return (label: string) => ctx?.measureText(label).width ?? label.length * 7;
  }, [box.font]);
  return { root, measure, ...box };
}

/**
 * A virtualized, single-selection file browser. Constrain its height to make it scroll.
 * @example
 * <FileTree paths={["README.md", "src/app.ts"]} compactFolders stickyFolders className="h-64" />
 */
export const FileTree = forwardRef<FileTreeHandle, FileTreeProps>(
  function FileTree(
    {
      paths,
      selectedPath,
      directoryPath,
      onSelect,
      getHref,
      onExpandedChange,
      defaultExpandAll = false,
      compactFolders = false,
      stickyFolders = false,
      density = KUMO_FILE_TREE_DEFAULT_VARIANTS.density,
      renderIcon,
      renderLabel,
      renderTrailing,
      "aria-label": label = "Files",
      className,
      ...rest
    },
    ref,
  ) {
    const Link = useLinkComponent();
    const [ownSelection, setOwnSelection] = useState<string | null>(null);
    const selected = selectedPath === undefined ? ownSelection : selectedPath;
    const target = selected || (directoryPath ? directoryPath + "/" : "");
    const source = useMemo(
      () => sortDirectories(isIndex(paths) ? paths : indexFileTree(paths)),
      [paths],
    );
    const [open, setOpen] = useState(
      () => new Set(defaultExpandAll ? source.keys() : parents(target)),
    );
    const { root, width, height, measure, hidden } = useTreeViewport(density);
    const variant = KUMO_FILE_TREE_VARIANTS.density[density];
    const size = variant.height;
    const [scroll, setScroll] = useState(0);
    const [cursor, setCursor] = useState<string | null>(null);
    const [request, setRequest] = useState<{
      path: string;
      focus: boolean;
    } | null>(null);
    const { rows, positions } = useMemo(
      () => visibleRows(source, open, compactFolders, width, measure),
      [source, open, compactFolders, width, measure],
    );
    const previousExpansion = useRef<readonly string[] | null>(null);
    useEffect(() => {
      if (!onExpandedChange) return;
      const expanded = rows
        .filter((row) => row.expanded)
        .map((row) => row.path);
      const prev = previousExpansion.current;
      if (
        prev &&
        prev.length === expanded.length &&
        prev.every((p, i) => p === expanded[i])
      )
        return;
      previousExpansion.current = expanded;
      onExpandedChange(expanded);
    }, [rows, onExpandedChange]);

    function reveal(path: string, focus: boolean) {
      const ancestors = parents(path);
      setOpen((prev) =>
        ancestors.every((p) => prev.has(p))
          ? prev
          : new Set([...prev, ...ancestors]),
      );
      setRequest({ path: path.replace(/\/$/, ""), focus });
    }
    useImperativeHandle(
      ref,
      () => ({ reveal: (path) => reveal(path, true) }),
      [],
    );
    useLayoutEffect(() => {
      if (target) reveal(target, false);
      else setRequest(null);
    }, [target]);
    const tabIndex = cursor === null ? undefined : positions.get(cursor);
    const active =
      typeof tabIndex === "number"
        ? tabIndex
        : (positions.get(selected ?? "") ?? 0);
    const total = rows.length * size + INSET * 2;
    const top = Math.min(scroll, Math.max(0, total - height));
    const first = Math.max(0, Math.floor((top - INSET) / size));
    const start = Math.max(0, first - OVERSCAN);
    const stop = Math.min(
      rows.length,
      first + Math.ceil(height / size) + OVERSCAN + 1,
    );
    const visible = new Set<number>();
    for (let i = start; i < stop; i++) visible.add(i);
    // Retain the tab stop even when scrolling with a pointer.
    if (rows[active]) visible.add(active);
    const pinned = new Map<number, number>();
    if (stickyFolders && height >= size * 3) {
      let parent = rows[first]?.parent ?? -1;
      const stack: number[] = [];
      while (parent >= 0 && stack.length < 2) {
        stack.unshift(parent);
        parent = rows[parent]!.parent;
      }
      stack.forEach((i, slot) => {
        const limit = INSET + (rows[i]!.end - 1) * size;
        const offset = Math.min(top + slot * size, limit);
        if (offset > INSET + i * size) {
          pinned.set(i, offset);
          visible.add(i);
        }
      });
    }
    // Scroll by row index before focusing. The target may not exist in the
    // current DOM window yet, or its parent may still be loading.
    useLayoutEffect(() => {
      if (
        !request ||
        hidden ||
        !root.current ||
        root.current.closest("[hidden]")
      )
        return;
      const i = positions.get(request.path);
      if (i === undefined) return;
      const el = root.current;
      const y = INSET + i * size;
      const pad = stickyFolders ? Math.min(2, rows[i]!.depth) * size : 0;
      if (y < top + pad || y + size > top + height) {
        el.scrollTop = Math.max(
          0,
          Math.min(total - height, y - Math.max(pad, height / 3)),
        );
        setScroll(el.scrollTop);
      }
      const node = el.querySelector<HTMLElement>(
        '[data-tree-index="' + i + '"]',
      );
      if (request.focus && !node) return;
      if (request.focus || !el.contains(document.activeElement))
        setCursor(rows[i]!.path);
      if (request.focus) node?.focus({ preventScroll: true });
      setRequest(null);
    }, [
      request,
      hidden,
      positions,
      root,
      rows,
      size,
      top,
      height,
      total,
      stickyFolders,
    ]);

    const typed = useRef({ text: "", at: 0 });
    function toggle(path: string) {
      setOpen((prev) => {
        const next = new Set(prev);
        if (next.has(path)) next.delete(path);
        else for (const part of [...parents(path), path]) next.add(part);
        return next;
      });
    }
    function move(i: number) {
      const row = rows[i];
      if (row) setRequest({ path: row.path, focus: true });
    }
    function keyDown(event: KeyboardEvent<HTMLElement>, i: number) {
      if (
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.nativeEvent.isComposing
      )
        return;
      const row = rows[i]!;
      switch (event.key) {
        case "ArrowDown":
          move(i + 1);
          break;
        case "ArrowUp":
          move(i - 1);
          break;
        case "Home":
          move(0);
          break;
        case "End":
          move(rows.length - 1);
          break;
        case "ArrowRight":
          if (row.directory && !row.expanded) toggle(row.path);
          else if (rows[i + 1]?.parent === i) move(i + 1);
          break;
        case "ArrowLeft":
          if (row.expanded) toggle(row.path);
          else move(row.parent);
          break;
        case " ":
          event.currentTarget.click();
          break;
        default: {
          if (event.key.length !== 1 || event.key === "/") return;
          const now = Date.now();
          const letter = event.key.toLocaleLowerCase();
          const text =
            (now - typed.current.at < 700 && typed.current.text !== letter
              ? typed.current.text
              : "") + letter;
          typed.current = { at: now, text };
          for (let n = text.length > 1 ? 0 : 1; n <= rows.length; n++) {
            const next = (i + n) % rows.length;
            if (
              rows[next]!.label.toLocaleLowerCase()
                .split("/")
                .some((part) => part.startsWith(text))
            ) {
              move(next);
              break;
            }
          }
        }
      }
      event.preventDefault();
    }
    return (
      <div
        {...rest}
        ref={root}
        role="tree"
        aria-label={label}
        className={cn(
          "relative min-h-0 [scrollbar-width:thin] overflow-auto overscroll-contain [overflow-anchor:none]",
          variant.classes,
          className,
        )}
        onScroll={(e) => setScroll(e.currentTarget.scrollTop)}
      >
        <div role="none" style={{ height: total }}>
          {Array.from(visible)
            .sort((a, b) => a - b)
            .map((i) => {
              const row = rows[i]!;
              const { path, directory } = row;
              const isSelected = !directory && path === selected;
              const offset = pinned.get(i);
              const href = directory ? undefined : getHref?.(path);
              const props = {
                role: "treeitem",
                tabIndex: i === active ? 0 : -1,
                title: path,
                "aria-level": row.depth + 1,
                "aria-posinset": row.position,
                "aria-setsize": row.siblings,
                "aria-expanded": directory ? row.expanded : undefined,
                "aria-selected": directory ? undefined : isSelected,
                "aria-current": isSelected ? ("page" as const) : undefined,
                "data-shown": isSelected ? "" : undefined,
                "data-tree-index": i,
                "data-sticky": offset !== undefined ? "" : undefined,
                "data-path": path,
                "aria-label": row.label,
                style: {
                  top: offset ?? INSET + i * size,
                  height: size,
                  paddingLeft: 8 + Math.min(row.depth * 12, 84),
                },
                className: cn(
                  "absolute inset-x-1.5 flex w-[calc(100%-0.75rem)] min-w-0 cursor-pointer items-center gap-1.5 rounded-md pr-2 text-left text-kumo-default no-underline hover:bg-kumo-tint focus-visible:ring-2 focus-visible:ring-kumo-brand focus-visible:outline-none focus-visible:ring-inset",
                  offset !== undefined && "z-1 bg-kumo-base",
                  isSelected && "bg-kumo-tint font-medium",
                ),
                onFocus: () => setCursor(path),
                onKeyDown: (event: KeyboardEvent<HTMLElement>) =>
                  keyDown(event, i),
              };
              const customLabel = renderLabel?.(row);
              const trailing = renderTrailing?.(row);
              const contents = (
                <>
                  {directory ? (
                    <CaretRightIcon
                      aria-hidden
                      className={cn(
                        "size-3 shrink-0 text-kumo-subtle transition-transform motion-reduce:transition-none",
                        row.expanded && "rotate-90",
                      )}
                    />
                  ) : (
                    <span className="size-3 shrink-0" />
                  )}
                  {renderIcon?.(row) ??
                    (directory ? (
                      <FolderIcon
                        aria-hidden
                        weight="fill"
                        className="size-4 shrink-0 text-kumo-brand"
                      />
                    ) : (
                      <FileIcon
                        aria-hidden
                        className="size-4 shrink-0 text-kumo-subtle"
                      />
                    ))}
                  {customLabel !== undefined ? (
                    <span className="min-w-0 flex-1">{customLabel}</span>
                  ) : (
                    <span className="min-w-0 flex-1 truncate">{row.label}</span>
                  )}
                  {trailing != null && trailing !== false && (
                    <span className="ml-auto flex shrink-0 items-center gap-1">
                      {trailing}
                    </span>
                  )}
                </>
              );
              const activate = () => {
                if (directory) {
                  toggle(path);
                  if (offset !== undefined) move(i);
                } else {
                  if (selectedPath === undefined) setOwnSelection(path);
                  onSelect?.(path);
                }
              };
              return href === undefined ? (
                <button key={path} type="button" {...props} onClick={activate}>
                  {contents}
                </button>
              ) : (
                <Link
                  key={path}
                  {...props}
                  href={href}
                  onClick={(event) => {
                    if (
                      event.defaultPrevented ||
                      event.button !== 0 ||
                      event.metaKey ||
                      event.ctrlKey ||
                      event.altKey ||
                      event.shiftKey
                    )
                      return;
                    if (onSelect) event.preventDefault();
                    activate();
                  }}
                >
                  {contents}
                </Link>
              );
            })}
        </div>
      </div>
    );
  },
);
FileTree.displayName = "FileTree";
