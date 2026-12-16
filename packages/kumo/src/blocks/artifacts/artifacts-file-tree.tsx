import {
  CaretDownIcon,
  CaretRightIcon,
  FolderIcon,
} from "@phosphor-icons/react";
import {
  startTransition,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useCallback,
  useLayoutEffect,
} from "react";
import { FileTree, indexFileTree, type FileTreeHandle } from "./file-tree";
import { Button } from "../../components/button";
import { LayerDialog } from "../../components/layer-dialog";
import { Toast, useKumoToastManager } from "../../components/toast";
import { cn } from "../../utils/cn";
import { ArtifactsFileIcon } from "./artifacts-file-icon";
import {
  ArtifactsLink,
  useArtifactsView,
  useArtifacts,
  useFileIndex,
  useDirectory,
  useFileSearch,
} from "./artifacts-context";
import type { ArtifactsTreeEntry } from "./artifacts-types";
import type { ArtifactsResource } from "./artifacts-data";
import { useCurrentRef } from "./artifacts-refs";
import {
  ArtifactsFileLabel,
  ArtifactsFileListRetry,
  ArtifactsMatches,
  DirectoryRows,
  MatchedText,
  ArtifactsSheetGroup,
  ArtifactsSheetSearch,
  ArtifactsSkeletonText,
  onRowKeyDown,
  resourceState,
  SHEET_ROW_CLASSES,
  SKELETON_WIDTHS,
} from "./artifacts-shared";
import {
  baseName,
  findPaths,
  isSizeLimitError,
  joinPath,
  parentPath,
  refLabel,
} from "./artifacts-utils";

const byName = new Intl.Collator(undefined, { numeric: true });
function folderEntries(entries: readonly ArtifactsTreeEntry[] = []) {
  return entries
    .filter((e) => e.type !== "gitlink")
    .sort(
      (a, b) =>
        Number(b.type === "tree") - Number(a.type === "tree") ||
        byName.compare(a.name, b.name),
    );
}

// A failed index and any failed folders share a single local viewport.
// Register once per failure so dismissing it survives unrelated tree updates.
function FileListError({
  title,
  resource,
}: {
  title: string;
  resource: ArtifactsResource<unknown>;
}) {
  const id = useId();
  const { add, close, update } =
    Toast.useToastManager<ArtifactsResource<unknown>>();
  useEffect(() => {
    const notification = {
      id,
      title,
      variant: "error",
    } as const;
    add(notification);
    return () => close(id);
  }, [add, close, id, title]);
  useEffect(() => {
    update(id, { data: resource });
  }, [id, resource, update]);
  return null;
}

// Toasty's global viewport floats over the page. Compose Kumo's Toast parts
// here so the actions stay below the scrollable rows.
function FileTreeToasts() {
  const { labels } = useArtifactsView();
  const { toasts } = useKumoToastManager();
  return (
    <Toast.Viewport
      aria-label={labels.fileNotifications}
      hidden={!toasts.length}
      className="relative isolate shrink-0 px-2.5 pt-2 pb-2.5 outline-none"
    >
      {toasts.map((toast) => {
        const resource: ArtifactsResource<unknown> | undefined = toast.data;
        const busy = resource?.isFetching;
        return (
          <Toast.Root
            key={toast.id}
            toast={toast}
            swipeDirection={["right", "left"]}
            data-artifacts-part="tree-toast"
            className={cn(
              "relative rounded-xl bg-kumo-base bg-clip-padding p-3 shadow-lg ring-[0.3px] outline-none select-none",
              "[transform:translate3d(var(--toast-swipe-movement-x,0px),0,0)] [transition:opacity_170ms_ease-out,transform_230ms_cubic-bezier(.22,1,.36,1)] data-[ending-style]:[transform:translateY(12px)] data-[ending-style]:opacity-0 data-[starting-style]:[transform:translateY(12px)] data-[starting-style]:opacity-0 data-[swiping]:transition-none motion-reduce:transition-none",
              "data-[ending-style]:data-[swipe-direction=left]:[transform:translateX(-105%)] data-[ending-style]:data-[swipe-direction=right]:[transform:translateX(105%)]",
              toast.limited && "hidden",
              toast.variant === "error" && "ring-kumo-danger",
            )}
          >
            <div className="absolute inset-0 rounded-xl bg-kumo-danger-tint/50" />
            <Toast.Content className="isolate flex flex-col gap-2.5">
              <Toast.Title className="min-w-0 text-base leading-[19px] font-[520] tracking-[-0.012em] wrap-anywhere text-kumo-danger" />
              <div className="flex shrink-0 items-center justify-end gap-1.5">
                <Toast.Close
                  aria-hidden={false}
                  render={
                    <Button
                      variant="ghost"
                      size="sm"
                      className="pb-px text-kumo-subtle"
                    />
                  }
                >
                  {labels.dismiss}
                </Toast.Close>
                {!isSizeLimitError(resource?.error) && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="min-w-[74px] justify-center fill-kumo-danger pb-px text-kumo-danger ring-kumo-danger/50 hover:bg-kumo-danger/10 hover:text-kumo-danger! hover:ring-kumo-danger/50! disabled:opacity-70"
                    onClick={() => void resource?.refetch?.()}
                    aria-busy={busy || undefined}
                    disabled={busy || !resource?.refetch}
                  >
                    {busy ? labels.retrying : labels.tryAgain}
                  </Button>
                )}
              </div>
            </Toast.Content>
          </Toast.Root>
        );
      })}
    </Toast.Viewport>
  );
}

export interface ArtifactsFileTreeProps {
  className?: string;
  /**
   * The file to mark as showing. Default `location.file`; a layout that
   * shows a folder's README beside the tree passes the README's path.
   */
  current?: string | undefined;
}

/** The desktop tree shares its index, loading and retry state with the phone sheet. */
export function ArtifactsFileTree({
  current,
  className,
}: ArtifactsFileTreeProps) {
  const { location, labels, sidebarOpen, props } = useArtifactsView();
  const paths = useFileIndex(sidebarOpen);
  if (!location) return null;
  return (
    <nav
      aria-label={labels.files}
      data-artifacts-part="file-tree"
      aria-busy={(!paths?.data && !paths?.error) || undefined}
      className={cn(
        "relative flex min-h-0 flex-col overflow-hidden",
        className,
      )}
    >
      <Toast.Provider timeout={0} limit={1}>
        {props.filterTreeOnSearch && paths?.data ? (
          <FilteredTree current={current} paths={paths.data} />
        ) : (
          <RepositoryTree key={location.ref} current={current} />
        )}
        <FileTreeToasts />
      </Toast.Provider>
    </nav>
  );
}

// Only opt-in trees subscribe to keystrokes. Keep the original tree mounted
// so closing the filter restores its expansion and scroll position.
function FilteredTree({
  paths,
  current,
}: {
  paths: readonly string[];
  current: string | undefined;
}) {
  const { finderQuery, location } = useArtifacts();
  const query = finderQuery.trim();
  const matches = useMemo(
    () => (query ? indexFileTree(findPaths(paths, query)) : null),
    [paths, query],
  );
  return (
    <>
      <div hidden={!!matches} className="min-h-0 flex-1">
        <RepositoryTree
          key={location?.ref}
          current={current}
          hidden={!!matches}
        />
      </div>
      {matches && (
        <RepositoryTree key={query} current={current} matches={matches} />
      )}
    </>
  );
}

type Entries = readonly ArtifactsTreeEntry[];

// Without a complete index, mount one reader per visible expanded folder.
// Requests stay shared with the main pane and are cancelled on collapse.
function DirectoryRequest({
  path,
  report,
}: {
  path: string;
  report: (path: string, data: Entries | undefined) => void;
}) {
  const { sidebarOpen, queries, labels } = useArtifactsView();
  const resource: ArtifactsResource<Entries> | undefined = useDirectory(
    path,
    sidebarOpen,
  );
  const data = resource?.data;
  useLayoutEffect(() => {
    report(path, data);
    return () => report(path, undefined);
  }, [path, data, report]);
  return resource?.error && resource !== queries.tree ? (
    <FileListError
      title={path ? labels.openFolderFailed(path) : labels.listFilesFailed}
      resource={resource}
    />
  ) : null;
}

function RepositoryTree({
  current,
  matches,
  hidden = false,
}: {
  current: string | undefined;
  matches?: ReturnType<typeof indexFileTree>;
  hidden?: boolean;
}) {
  const {
    location,
    labels,
    index,
    queries,
    navigate,
    hrefFor,
    props,
    treeRequest,
    setTreeRequest,
    sidebarOpen,
  } = useArtifactsView();
  const handle = useRef<FileTreeHandle>(null);
  const [loaded, setLoaded] = useState(() => new Map<string, Entries>());
  const [expanded, setExpanded] = useState<readonly string[]>([]);
  const report = useCallback((path: string, data: Entries | undefined) => {
    setLoaded((prev) => {
      if (prev.get(path) === data) return prev;
      const next = new Map(prev);
      if (data) next.set(path, data);
      else next.delete(path);
      return next;
    });
  }, []);
  const fallback = !index && !!queries.paths?.error;
  const ready = !!index || loaded.has("");
  useLayoutEffect(() => {
    if (!hidden && ready && sidebarOpen && treeRequest && handle.current) {
      handle.current.reveal(treeRequest.path);
      setTreeRequest(null);
    }
  }, [treeRequest, setTreeRequest, ready, sidebarOpen, hidden]);
  if (!location) return null;
  const target = (path: string) => ({
    repo: location.repo,
    ref: location.ref,
    file: path,
  });
  const native =
    props.getHref && props.location !== undefined && !props.onLocationChange;
  return (
    <>
      {fallback &&
        ["", ...expanded].map((path) => (
          <DirectoryRequest key={path} path={path} report={report} />
        ))}
      {ready ? (
        <FileTree
          ref={handle}
          aria-label={labels.files}
          data-artifacts-rows=""
          className="h-full min-h-0 flex-1"
          paths={matches ?? index ?? loaded}
          selectedPath={current ?? location.file}
          directoryPath={location.path}
          compactFolders={!fallback}
          stickyFolders
          defaultExpandAll={!!matches}
          onExpandedChange={fallback ? setExpanded : undefined}
          getHref={(path) => hrefFor(target(path))}
          onSelect={
            native
              ? undefined
              : (path) => navigate(target(path), { focus: false })
          }
          renderIcon={({ directory, path }) =>
            directory ? undefined : (
              <ArtifactsFileIcon path={path} className="size-4" />
            )
          }
          renderLabel={({ directory, label }) =>
            directory ? undefined : <ArtifactsFileLabel name={label} />
          }
        />
      ) : !fallback || sidebarOpen ? (
        <div aria-hidden className="grid gap-2 p-3">
          {SKELETON_WIDTHS.slice(0, 8).map((width, i) => (
            <ArtifactsSkeletonText key={i} width={width} delay={i * 0.08} />
          ))}
        </div>
      ) : null}
    </>
  );
}

/**
 * Below 640px, in place of the breadcrumbs, the tree and Find a file: one
 * button showing only the current file or folder name that opens a
 * Kumo `LayerDialog` sheet. The sheet has Find a file on top, the files
 * opened recently, then the open folder's entries; folders drill in, and
 * picking a file closes it.
 */
export function ArtifactsFileSheet({ className }: { className?: string }) {
  const { queries, location, labels, repoState } = useArtifactsView();
  const [open, setOpen] = useState(false);
  const [rowsReady, setRowsReady] = useState(false);
  // Picking a file sends focus into it, so closing must not pull it back.
  const picked = useRef(false);
  const place = location
    ? `${location.ref}\n${location.file ?? location.path}`
    : "";
  const [shown, setShown] = useState(place);
  const ref = useCurrentRef();
  if (place !== shown) {
    setShown(place);
    setOpen(false);
    setRowsReady(false);
  }
  if (!location) return null;
  // A folder shows its README as the open file, so the button names that.
  const file = location.file ?? repoState.readmePath;
  const path = file ?? location.path;
  const name = baseName(path) || location.repo;
  const count = queries.paths?.data?.length;

  return (
    <>
      <Button
        variant="secondary"
        size="lg"
        icon={
          file ? (
            <ArtifactsFileIcon path={file} className="size-5" />
          ) : (
            <FolderIcon />
          )
        }
        data-artifacts-file-sheet=""
        aria-keyshortcuts="/"
        className={cn("min-w-0 justify-start px-3", className)}
        aria-label={labels.filesButton(path || location.repo)}
        aria-haspopup="dialog"
        onClick={() => {
          picked.current = false;
          setOpen(true);
          startTransition(() => setRowsReady(true));
        }}
      >
        <ArtifactsFileLabel
          key={name}
          name={name}
          className="flex-1 font-medium"
        />
        <CaretDownIcon className="size-4 shrink-0 text-kumo-subtle" />
      </Button>
      <LayerDialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setRowsReady(false);
        }}
      >
        <LayerDialog.Content finalFocus={() => !picked.current}>
          <LayerDialog.Title>{labels.files}</LayerDialog.Title>
          <LayerDialog.Description>
            <span className="block text-pretty">
              {count === undefined
                ? refLabel(ref)
                : labels.fileSheetDescription(refLabel(ref), count)}
            </span>
          </LayerDialog.Description>
          <LayerDialog.Body>
            <FileSheetBody
              start={location.file ? parentPath(location.file) : location.path}
              current={file}
              ready={rowsReady}
              onPick={() => {
                picked.current = true;
                setOpen(false);
                setRowsReady(false);
              }}
            />
          </LayerDialog.Body>
        </LayerDialog.Content>
      </LayerDialog>
    </>
  );
}

function SheetPath({ base, go }: { base: string; go: (path: string) => void }) {
  const { location, labels } = useArtifactsView();
  if (!location) return null;
  const crumbs = base ? base.split("/") : [];
  return (
    <nav
      aria-label={labels.path}
      className="flex flex-wrap items-center gap-x-1 pt-3 pb-1 text-xs font-medium text-kumo-subtle"
    >
      {[location.repo, ...crumbs].map((part, index) => {
        const target = crumbs.slice(0, index).join("/");
        const last = index === crumbs.length;
        return (
          <span
            key={target}
            className="flex min-w-0 items-center gap-x-1 wrap-anywhere"
          >
            {index > 0 && <span aria-hidden>/</span>}
            {last ? (
              <span aria-current="location" className="text-kumo-default">
                {part}
              </span>
            ) : (
              <button
                type="button"
                className="-my-1.5 cursor-pointer py-1.5 text-kumo-link hover:underline focus-visible:underline focus-visible:outline-none"
                onClick={() => go(target)}
              >
                {part}
              </button>
            )}
          </span>
        );
      })}
    </nav>
  );
}

/** Mounted while the sheet is open, so `paths` loads on first open and the sheet starts fresh each time. */
function FileSheetBody({
  start,
  current,
  ready,
  onPick,
}: {
  /** The folder to list first: the open file's. */
  start: string;
  current: string | undefined;
  ready: boolean;
  onPick: () => void;
}) {
  const { location, labels } = useArtifactsView();
  const [query, setQuery] = useState("");
  const searching = query.trim() !== "";
  const rows = useRef<HTMLDivElement | null>(null);
  if (!location) return null;

  return (
    <div className="flex h-[calc(85dvh-8.5rem-env(safe-area-inset-bottom,0px))] min-h-0 flex-col text-pretty [&>*:first-child]:shrink-0">
      <ArtifactsSheetSearch
        value={query}
        onValueChange={setQuery}
        label={labels.findFileByName}
        placeholder={labels.findFile}
        onKeyDown={(event) => {
          if (event.key === "Enter" && searching) {
            rows.current
              ?.querySelector<HTMLElement>("[data-artifacts-row]")
              ?.click();
          }
        }}
      />
      <div
        data-directory-scroll=""
        className="relative -mx-4 min-h-0 flex-1 [scrollbar-width:none] overflow-auto overscroll-contain px-4 [overflow-anchor:none]"
      >
        {ready && (
          <FileSheetRows
            start={start}
            current={current}
            query={query}
            searching={searching}
            rows={rows}
            onPick={onPick}
          />
        )}
      </div>
    </div>
  );
}

function FileSheetRows({
  start,
  current,
  query,
  searching,
  rows,
  onPick,
}: {
  start: string;
  current: string | undefined;
  query: string;
  searching: boolean;
  rows: { current: HTMLDivElement | null };
  onPick: () => void;
}) {
  const { location, labels, recentFiles } = useArtifactsView();
  useFileIndex();
  const [base, setDir] = useState(start);
  const folder = useDirectory(base, !searching);
  const search = useFileSearch(query);
  const paths = search?.data;
  const known = useMemo(
    () => (recentFiles.length > 0 && search?.complete ? new Set(paths) : null),
    [paths, recentFiles.length, search?.complete],
  );
  const entries = useMemo(() => folderEntries(folder?.data), [folder?.data]);
  const moved = useRef(false);
  useEffect(() => {
    // The folder row tapped is gone: focus the new folder's first row.
    if (!moved.current || !folder?.data) return;
    moved.current = false;
    rows.current?.querySelector<HTMLElement>("[data-artifacts-row]")?.focus();
  }, [base, folder?.data, rows]);
  if (!location) return null;

  const sheetSkeleton = (
    <div className="grid gap-4 py-3">
      {SKELETON_WIDTHS.slice(0, 6).map((width, index) => (
        <ArtifactsSkeletonText
          key={index}
          width={width / 2}
          delay={index * 0.08}
        />
      ))}
    </div>
  );
  const pending = searching
    ? search?.isLoading
      ? resourceState(search, {
          title: labels.readFileListFailed,
          loadingLabel: labels.readingFileList,
          skeleton: sheetSkeleton,
        })
      : null
    : resourceState(folder, {
        title: base ? labels.openFolderFailed(base) : labels.listFilesFailed,
        loadingLabel: labels.readingFileList,
        skeleton: sheetSkeleton,
      });

  const go = (next: string) => {
    const pane = rows.current?.closest<HTMLElement>("[data-directory-scroll]");
    if (pane) pane.scrollTop = 0;
    moved.current = true;
    setDir(next);
  };
  const fileButton = (path: string, folderPath?: string) => (
    <ArtifactsLink
      to={{ repo: location.repo, ref: location.ref, file: path }}
      onClick={onPick}
      aria-label={searching ? path : undefined}
      data-artifacts-row=""
      data-shown={path === current ? "" : undefined}
      onKeyDown={onRowKeyDown}
      className={SHEET_ROW_CLASSES}
    >
      <ArtifactsFileIcon path={path} className="size-5" />
      <span className="grid min-w-0 flex-1">
        <ArtifactsFileLabel name={baseName(path)} query={query} />
        {folderPath && (
          <span className="truncate text-sm font-normal text-kumo-subtle">
            <MatchedText text={folderPath} query={query} />
          </span>
        )}
      </span>
    </ArtifactsLink>
  );
  const fileRow = (path: string, folderPath: string) => (
    <li key={path}>{fileButton(path, folderPath)}</li>
  );

  const recent = recentFiles
    .filter((path) => path !== current && (!known || known.has(path)))
    .slice(0, 3);

  return (
    <>
      {!searching && pending && <SheetPath base={base} go={go} />}
      {pending ?? (
        <div
          ref={(node) => {
            rows.current = node;
          }}
          data-artifacts-rows=""
        >
          {searching ? (
            <>
              <ArtifactsMatches
                key={query}
                query={query}
                paths={paths}
                recent={recentFiles}
                complete={search?.complete}
                foldersRead={search?.foldersRead}
                walking={search?.walking}
                onKeepSearching={search?.keepSearching}
                row={(path) => fileRow(path, parentPath(path))}
              />
              {search?.inlineError && (
                <ArtifactsFileListRetry
                  onRetry={search.retryInline}
                  retrying={search.retrying}
                />
              )}
            </>
          ) : (
            <>
              <ArtifactsSheetGroup title={labels.recentFiles}>
                {recent.map((path) => fileRow(path, parentPath(path)))}
              </ArtifactsSheetGroup>
              <SheetPath base={base} go={go} />
              {folder?.data?.length === 0 && (
                <p className="m-0 py-6 text-center text-sm text-kumo-subtle">
                  {labels.emptyFolder}
                </p>
              )}
              <DirectoryRows
                key={base}
                className="m-0 list-none p-0"
                entries={entries}
                current={
                  current && parentPath(current) === base
                    ? baseName(current)
                    : undefined
                }
                render={({ name: entry, type }) =>
                  type === "tree" ? (
                    <button
                      type="button"
                      data-artifacts-row=""
                      onKeyDown={onRowKeyDown}
                      className={SHEET_ROW_CLASSES}
                      onClick={() => go(joinPath(base, entry))}
                    >
                      <FolderIcon
                        weight="fill"
                        className="size-5 shrink-0 text-kumo-brand"
                      />
                      <span className="min-w-0 flex-1 truncate">{entry}</span>
                      <CaretRightIcon className="size-4 shrink-0 text-kumo-subtle" />
                    </button>
                  ) : (
                    fileButton(joinPath(base, entry))
                  )
                }
              />
            </>
          )}
        </div>
      )}
    </>
  );
}
