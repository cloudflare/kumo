import {
  ArrowSquareOutIcon,
  CheckIcon,
  CodeIcon,
  DotsThreeVerticalIcon,
  EyeIcon,
  CopyIcon,
  DownloadSimpleIcon,
  FolderIcon,
  TerminalIcon,
  TreeStructureIcon,
} from "@phosphor-icons/react";
import {
  memo,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Badge } from "../../components/badge";
import { Button } from "../../components/button";
import { DropdownMenu } from "../../components/dropdown";
import { Tabs } from "../../components/tabs";
import { cn } from "../../utils/cn";
import { ArtifactsFileIcon } from "./artifacts-file-icon";
import { CodeView, MAX_LINES } from "./artifacts-code";
import {
  ArtifactsLink,
  useArrivalFocus,
  useArtifactsView,
  useFileSearch,
  useArtifacts,
} from "./artifacts-context";
import { useLabels } from "./artifacts-labels";
import {
  ArtifactsMarkdown,
  findPreview,
  MAX_PREVIEW_BYTES,
  previewByteLimit,
  PreviewSlot,
  usePreviews,
} from "./artifacts-previews";
import {
  ArtifactsEmpty,
  ArtifactsErrorState,
  ArtifactsFileListRetry,
  ArtifactsMatches,
  DirectoryRows,
  MatchedText,
  ArtifactsFileLabel,
  ArtifactsSkeleton,
  ArtifactsSkeletonRows,
  ArtifactsSkeletonShape,
  ArtifactsSkeletonText,
  FOOTER_CLASSES,
  INTERACTIVE_ROW_CLASSES,
  LIST_CLASSES,
  onRowKeyDown,
  resourceState,
  ROW_CLASSES,
  SKELETON_WIDTHS,
  staleError,
  STATIC_BADGE_CLASSES,
  statusOf,
  useCopyText,
} from "./artifacts-shared";
import type { ArtifactsFile, ArtifactsTreeEntry } from "./artifacts-types";
import {
  baseName,
  downloadFile,
  plainTextUrl,
  countLines,
  formatBytes,
  joinPath,
  parentPath,
  splitLines,
} from "./artifacts-utils";

/** A section heading inside the card, after the reference's `.cfa-section-title`. */
const SECTION_TITLE_CLASSES =
  "flex min-h-10 items-center gap-2 border-b border-kumo-hairline bg-kumo-elevated px-4 py-1.5 text-xs font-semibold text-kumo-default";

// =============================================================================
// Files: the open folder
// =============================================================================

export interface ArtifactsFilesProps {
  className?: string;
  /** Optional actions shown under the empty repository's text. */
  emptyActions?: ReactNode;
}

/**
 * The entries in the open folder, followed by its README when present.
 */
export function ArtifactsFiles({
  emptyActions,
  className,
}: ArtifactsFilesProps) {
  const { queries, location, props, labels, repoState, canClone } =
    useArtifactsView();
  const { tree } = queries;
  const focus = useArrivalFocus(statusOf(tree) !== "loading" || !tree);
  if (!location) return null;
  const path = location.path;
  const { isEmptyRepo } = repoState;
  const status = isEmptyRepo
    ? "empty"
    : statusOf(tree, (entries) => entries.length === 0);

  let body: ReactNode;
  if (isEmptyRepo) {
    body = (
      <ArtifactsEmpty
        icon={<TerminalIcon size={32} />}
        title={labels.emptyRepository}
        description={
          canClone
            ? props.allowWriteTokens
              ? labels.emptyRepositoryHint
              : labels.cloneHint
            : undefined
        }
        contents={emptyActions}
      />
    );
  } else {
    const title = path ? labels.openFolderFailed(path) : labels.listFilesFailed;
    const entries = tree?.data ?? [];
    body = resourceState(tree, {
      title,
      skeleton: <FilesSkeleton />,
    }) ?? (
      <>
        {staleError(tree, title)}
        {entries.length === 0 ? (
          <ArtifactsEmpty
            icon={<FolderIcon size={32} />}
            title={labels.emptyFolder}
          />
        ) : (
          <DirectoryRows
            key={path}
            entries={entries}
            className={LIST_CLASSES}
            render={(entry) => <EntryRow entry={entry} folder={path} />}
          />
        )}
        <ReadmeSection />
      </>
    );
  }

  return (
    <div
      {...focus}
      data-directory-scroll=""
      data-artifacts-part="files"
      data-status={status}
      className={cn("relative outline-none [overflow-anchor:none]", className)}
    >
      {body}
    </div>
  );
}

/** The open folder's README: its title bar and rendered contents, or its loading and error states. */
function ReadmeSection() {
  const { queries, location, labels, repoState } = useArtifactsView();
  const readme = queries.file;
  const { readme: readmeEntry, readmePath } = repoState;
  const {
    data: readmeFile,
    preview,
    size,
    largeText,
  } = useFileView(readmePath);
  if (!location || !readmeEntry || !readmePath) return null;
  const titleClasses = cn(SECTION_TITLE_CLASSES, "border-t");
  if (readme?.error && !readmeFile) {
    return (
      <ArtifactsErrorState
        title={labels.readmeFailed(readmeEntry.name)}
        error={readme.error}
        onRetry={readme.refetch}
        retrying={readme.isFetching}
      />
    );
  }
  if (!readmeFile) {
    return (
      <ArtifactsSkeleton>
        <div className={titleClasses}>
          <ArtifactsFileIcon path={readmePath} className="size-3.5" />
          <ArtifactsFileLabel name={readmeEntry.name} />
        </div>
        <div className="grid gap-2 px-6 py-5 text-sm">
          <ArtifactsSkeletonText size="base" width={40} />
          {SKELETON_WIDTHS.slice(0, 4).map((width, index) => (
            <ArtifactsSkeletonText
              key={index}
              width={width + 25}
              delay={index * 0.08}
            />
          ))}
        </div>
      </ArtifactsSkeleton>
    );
  }
  return (
    <section aria-label={readmeEntry.name}>
      <div className={titleClasses}>
        <ArtifactsFileIcon path={readmePath} className="size-3.5" />
        <ArtifactsFileLabel name={readmeEntry.name} />
      </div>
      {largeText && !preview ? (
        <LargeTextFile file={readmeFile} size={size} />
      ) : (
        <PreviewSlot
          preview={preview}
          file={readmeFile}
          size={size}
          fallback={
            <ArtifactsMarkdown
              source={readmeFile.file.contents}
              path={readmeFile.path}
              // Markdown goes through the previews; without one, plain text.
              plain
            />
          }
        />
      )}
    </section>
  );
}

/** The folder's loading rows. */
function FilesSkeleton() {
  return (
    <ArtifactsSkeletonRows
      count={6}
      row={(index) => (
        <div className={ROW_CLASSES}>
          <ArtifactsSkeletonShape
            className="size-4 rounded-sm"
            delay={index * 0.08}
          />
          <ArtifactsSkeletonText
            width={SKELETON_WIDTHS[index]! / 2.5}
            delay={index * 0.08}
            className="flex-1"
          />
        </div>
      )}
    />
  );
}

/** The file view's loading look: the size bar with Copy path and Download, then code lines. */
function FileViewSkeleton({ toolbar, readme }: ArtifactsFileViewProps) {
  return (
    <>
      {toolbar && (
        <div
          className={cn(
            SECTION_TITLE_CLASSES,
            readme && "@max-[640px]/artifacts:hidden",
          )}
        >
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <ArtifactsSkeletonText size="xs" width={100} className="w-24" />
          </div>
          <div className="flex shrink-0 items-center gap-1 @max-[640px]/artifacts:hidden">
            <ArtifactsSkeletonShape className="size-6.5 rounded-md" />
            <ArtifactsSkeletonShape className="size-6.5 rounded-md" />
          </div>
        </div>
      )}
      <div className="grid py-2.5 font-mono text-xs leading-5">
        {Array.from({ length: 12 }, (_, index) => (
          <div key={index} className="flex h-5 items-center gap-4 px-4">
            <ArtifactsSkeletonShape className="h-2 w-3" delay={index * 0.05} />
            <div className="flex-1">
              {index % 4 !== 3 && (
                <ArtifactsSkeletonShape
                  className="h-2"
                  width={SKELETON_WIDTHS[index % 8]! * 0.8}
                  delay={index * 0.05}
                />
              )}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

function EntryRow({
  entry,
  folder,
}: {
  entry: ArtifactsTreeEntry;
  folder: string;
}) {
  const { location, labels } = useArtifactsView();
  const isFolder = entry.type === "tree";
  const path = joinPath(folder, entry.name);
  const inner = (
    <>
      {isFolder ? (
        <FolderIcon weight="fill" className="size-4 shrink-0 text-kumo-brand" />
      ) : (
        <ArtifactsFileIcon path={path} className="size-4" />
      )}
      {isFolder ? (
        <span className="min-w-0 flex-1 truncate">{entry.name}</span>
      ) : (
        <ArtifactsFileLabel name={entry.name} className="flex-1" />
      )}
      {entry.type === "gitlink" && (
        <Badge variant="outline" className={STATIC_BADGE_CLASSES}>
          {labels.submodule}
        </Badge>
      )}
      {entry.type === "symlink" && (
        <Badge variant="outline" className={STATIC_BADGE_CLASSES}>
          {labels.symlink}
        </Badge>
      )}
    </>
  );
  if (entry.type === "gitlink" || !location) {
    return (
      <div className={ROW_CLASSES} data-type={entry.type}>
        {inner}
      </div>
    );
  }
  return (
    <ArtifactsLink
      to={
        isFolder
          ? { repo: location.repo, ref: location.ref, path }
          : { repo: location.repo, ref: location.ref, file: path }
      }
      data-artifacts-row=""
      onKeyDown={onRowKeyDown}
      data-type={entry.type}
      className={cn(ROW_CLASSES, INTERACTIVE_ROW_CLASSES)}
    >
      {inner}
    </ArtifactsLink>
  );
}

// =============================================================================
// FileView: one file
// =============================================================================

export interface ArtifactsFileViewProps {
  /** Keep the inline controls in standalone layouts. Set to false when using PathBar. */
  toolbar?: boolean;
  className?: string;
  /**
   * Show the open folder's README instead of `location.file`, as if it were
   * open: for layouts that put the tree beside a folder. Reads `file`.
   */
  readme?: boolean;
}

/** A file can be downloaded from its raw URL, or as its text. Binary text is empty, so not then. */
export const canDownload = (data: ArtifactsFile) =>
  Boolean(data.url) || !data.isBinary;

function viewRaw(data: ArtifactsFile) {
  // A remote download URL may serve HTML or SVG as an active document.
  const url = plainTextUrl(data);
  window.open(url, "_blank", "noopener,noreferrer");
  // Let the new tab finish navigating before releasing the object URL.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** The toolbar and phone sheet only act on a file displayed in the viewer.
 * A README below a directory listing is a separate, read-only excerpt. */
export function useDisplayedFilePath() {
  const { location, repoState } = useArtifactsView();
  if (location?.tab !== "files") return undefined;
  // Only offer file actions for the requested path, even when a loader
  // returns another file. openFile also accepts paths with a leading slash.
  if (location.file) return repoState.openFile ? location.file : undefined;
  return repoState.readmePath;
}

/** Share preview matching and route changes across the viewer, toolbar and phone sheet. */
export function useFileView(path: string | null | undefined) {
  const {
    queries,
    fileSize: size,
    location,
    labels,
    navigate,
  } = useArtifactsView();
  const loaded = queries.file?.data;
  const data = useMemo(() => {
    if (!path || !loaded) return undefined;
    return path === loaded.path ? loaded : { ...loaded, path };
  }, [path, loaded]);
  const previews = usePreviews();
  const kind = !data ? undefined : data.isBinary ? "binary" : "text";
  const largeText = kind === "text" && size > MAX_PREVIEW_BYTES;
  const preview = useMemo(() => {
    const match = data && findPreview(previews, data);
    // Keep a higher format-specific limit (e.g. CSV). Otherwise both tabs
    // would lead to the same raw file actions.
    return largeText && size > previewByteLimit(match) ? undefined : match;
  }, [previews, data, largeText, size]);
  const view =
    preview && !(kind === "text" && location?.plain)
      ? "preview"
      : kind === "text"
        ? "code"
        : undefined;
  const showView = (next: string) => {
    if (!location || !path) return;
    navigate(
      {
        repo: location.repo,
        ref: location.ref,
        file: path,
        plain: next === "code" || undefined,
      },
      { focus: false },
    );
  };
  const alternate =
    preview && kind === "text"
      ? view === "preview"
        ? {
            icon: CodeIcon,
            label: labels.showCode,
            onClick: () => showView("code"),
          }
        : {
            icon: EyeIcon,
            label: preview.label ?? labels.showPreview,
            onClick: () => showView("preview"),
          }
      : undefined;
  return { data, kind, size, largeText, preview, view, showView, alternate };
}

/** Sets DOM `inert` imperatively so React 18 and 19 both handle it cleanly. */
function setInert(inert: boolean) {
  return (el: HTMLElement | null) => {
    if (el) el.inert = inert;
  };
}

function FileViewTabs({
  state,
  pendingPath,
  className,
}: {
  state: ReturnType<typeof useFileView>;
  pendingPath?: string | undefined;
  className?: string;
}) {
  const { labels, location } = useArtifactsView();
  const previews = usePreviews();
  const preview = pendingPath
    ? findPreview(previews, pendingPath)
    : state.alternate && state.preview;
  if (!preview) return null;
  return (
    <div
      ref={setInert(Boolean(pendingPath))}
      className={cn("shrink-0", className)}
    >
      <Tabs
        variant="segmented"
        size="sm"
        aria-label={labels.view}
        value={state.view ?? (location?.plain ? "code" : "preview")}
        onValueChange={state.showView}
        tabs={[
          {
            value: "preview",
            label: preview.label ?? labels.preview,
            className: "text-kumo-default",
          },
          { value: "code", label: labels.code, className: "text-kumo-default" },
        ]}
      />
    </div>
  );
}

function useLineCount(file: ArtifactsFile) {
  return useMemo(
    () =>
      file.isBinary
        ? undefined
        : (file.lineCount ?? countLines(file.file.contents)),
    [file],
  );
}

/** The open file's metadata for the toolbar, menu and sheet. */
export function FileDetails({ file }: { file: ArtifactsFile }) {
  const { labels, fileSize } = useArtifactsView();
  const count = useLineCount(file);
  return (
    <>
      {count !== undefined && `${labels.lines(count)} · `}
      {formatBytes(fileSize)}
    </>
  );
}

function LargeTextFile({ file, size }: { file: ArtifactsFile; size: number }) {
  const labels = useLabels();
  const count = useLineCount(file);
  const actionSize = "min-h-10 @min-[640px]/artifacts:min-h-8";
  return (
    <ArtifactsEmpty
      className="gap-5 px-4 py-12 text-center @min-[640px]/artifacts:py-20"
      icon={<ArtifactsFileIcon path={file.path} className="size-9" />}
      title={labels.openAsPlainText}
      description={`${formatBytes(size)} · ${labels.lines(count ?? 0)}`}
      contents={
        <>
          <p className="m-0 -mt-2 max-w-72 text-sm text-kumo-subtle">
            {labels.largeFileHint}
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button
              variant="primary"
              className={actionSize}
              onClick={() => viewRaw(file)}
            >
              {labels.viewRaw}
              <ArrowSquareOutIcon />
            </Button>
            <Button
              variant="secondary"
              className={actionSize}
              icon={<DownloadSimpleIcon />}
              onClick={() => downloadFile(file)}
            >
              {labels.download}
            </Button>
          </div>
        </>
      }
    />
  );
}

function FileActions({
  file,
  alternate,
}: {
  file: ArtifactsFile | undefined;
  alternate: ReturnType<typeof useFileView>["alternate"];
}) {
  const labels = useLabels();
  const { copy, copied, fallback } = useCopyText(file?.path ?? "");
  const trigger = (
    <Button
      size="sm"
      shape="square"
      variant="ghost"
      className={cn(
        "shrink-0 aria-expanded:bg-kumo-tint",
        !file && "text-kumo-default opacity-100",
      )}
      disabled={!file}
      aria-disabled={!file || undefined}
      aria-busy={!file || undefined}
      aria-label={labels.fileActions}
      title={labels.fileActions}
    >
      {file && copied ? (
        <CheckIcon className="size-3.5" />
      ) : (
        <DotsThreeVerticalIcon weight="bold" className="size-3.5" />
      )}
    </Button>
  );
  // Keep the button in the layout, but unmount the previous file's menu.
  if (!file) return trigger;
  return (
    <>
      <DropdownMenu>
        <DropdownMenu.Trigger render={trigger} />
        <DropdownMenu.Content align="end" sideOffset={6} className="w-64">
          <DropdownMenu.Group>
            <DropdownMenu.Label className="relative flex flex-col gap-1 px-2 py-2">
              <ArtifactsFileIcon
                path={file.path}
                className="absolute top-[11px] left-2 size-3.5"
              />
              <span className="text-sm leading-5 font-medium [overflow-wrap:anywhere] whitespace-normal text-kumo-default">
                {baseName(file.path)}
              </span>
              <span className="text-xs font-normal text-kumo-subtle">
                <FileDetails file={file} />
              </span>
            </DropdownMenu.Label>
            <DropdownMenu.Separator />
            {alternate && (
              <DropdownMenu.Item
                icon={<alternate.icon className="size-3.5" />}
                onClick={alternate.onClick}
              >
                {alternate.label}
              </DropdownMenu.Item>
            )}
            <DropdownMenu.Item
              icon={<CopyIcon className="size-3.5" />}
              onClick={copy}
            >
              {labels.copyPath}
            </DropdownMenu.Item>
            {canDownload(file) && (
              <DropdownMenu.Item
                icon={<DownloadSimpleIcon className="size-3.5" />}
                onClick={() => downloadFile(file)}
              >
                {labels.download}
              </DropdownMenu.Item>
            )}
          </DropdownMenu.Group>
        </DropdownMenu.Content>
      </DropdownMenu>
      {fallback}
    </>
  );
}

/** @internal Search expands over the path and view tabs, between the
 * branch picker and the file menu. Both ends of the toolbar stay fixed. */
export function ArtifactsFileControls({
  children,
  finder,
}: {
  children: ReactNode;
  finder: ReactNode;
}) {
  const { finderOpen, toolbarMode, queries, location } = useArtifactsView();
  const path = useDisplayedFilePath();
  const state = useFileView(path);
  const file = state.data;
  // Use the new path for layout only. Actions still require matching bytes.
  const pendingPath = queries.file?.isLoading
    ? (location?.file ?? path)
    : undefined;
  return (
    <div className="flex min-w-0 flex-1 items-center gap-1 @max-[640px]/artifacts:hidden">
      <div className="grid min-w-0 flex-1 grid-cols-1 items-center">
        <div
          ref={setInert(finderOpen)}
          aria-hidden={finderOpen}
          className={cn(
            "col-start-1 row-start-1 flex min-w-0 items-center gap-2",
            // Reserve the closed search button and the 8px gutter.
            finder && "mr-8.5",
            finderOpen
              ? "invisible opacity-0"
              : "motion-safe:transition-[opacity,visibility] motion-safe:delay-150 motion-safe:duration-75",
          )}
        >
          {children}
          {toolbarMode === "wide" && (
            <FileViewTabs
              state={state}
              pendingPath={pendingPath}
              className="mr-1 ml-auto @max-[768px]/artifacts:hidden"
            />
          )}
        </div>
        {finder}
      </div>
      {(file || pendingPath) && (
        <FileActions
          key={file?.path ?? pendingPath}
          file={file}
          alternate={toolbarMode === "narrow" ? state.alternate : undefined}
        />
      )}
    </div>
  );
}

function CopyPathButton({
  path,
  className,
}: {
  path: string;
  className?: string;
}) {
  const labels = useLabels();
  const { copy, copied, fallback } = useCopyText(path);
  const label = copied ? labels.copied : labels.copyPath;
  return (
    <>
      <Button
        size="sm"
        shape="square"
        variant="ghost"
        className={cn(className)}
        icon={copied ? <CheckIcon /> : <CopyIcon />}
        aria-label={label}
        title={label}
        onClick={copy}
      />
      {fallback}
    </>
  );
}

/**
 * The open file: its size, a Preview / Code switch when a preview matches
 * (see `previews`), Copy path and Download, then the contents. Reads `file`.
 */
export function ArtifactsFileView(props: ArtifactsFileViewProps) {
  const { location, repoState } = useArtifactsView();
  const file = props.readme ? repoState.readmePath : location?.file;
  // The provider is scoped to the repository. Preserve README → Code for this
  // revision only, so downloads and size consent cannot cross revisions.
  return (
    <FileViewInner key={JSON.stringify([location?.ref, file])} {...props} />
  );
}

// Splitting and rendering thousands of lines is independent of the toolbar.
const FileCode = memo(function FileCode({
  path,
  contents,
  lines,
  truncated,
}: {
  path: string;
  contents: string;
  lines: string[];
  truncated: boolean;
}) {
  const Code = useContext(CodeView);
  const shown = truncated ? lines.slice(0, MAX_LINES) : lines;
  return (
    <Code
      path={path}
      contents={truncated ? shown.join("\n") : contents}
      lines={shown}
      truncated={truncated}
    />
  );
});

function FileViewInner({
  toolbar = true,
  readme: asReadme = false,
  className,
}: ArtifactsFileViewProps) {
  const { queries, location, labels, navigate, repoState } = useArtifactsView();
  const codeRef = useRef<HTMLElement>(null);
  const [showAllLines, setShowAllLines] = useState(false);
  const file = asReadme ? repoState.readmePath : location?.file;
  const resource = queries.file;
  const state = useFileView(file);
  const { data, kind, size, largeText, preview, view, showView } = state;
  const lines = useMemo(
    () =>
      data && view === "code" && !largeText
        ? splitLines(data.file.contents)
        : [],
    [data, view, largeText],
  );
  const status = statusOf(resource);
  const focus = useArrivalFocus(status !== "loading");

  // A path that turns out to be a folder (a Markdown link without a
  // trailing slash) opens the folder instead, replacing the history entry.
  const isFolder =
    !asReadme &&
    Boolean(file && resource?.error && !data) &&
    (resource?.error?.code === "IS_DIRECTORY" ||
      Boolean(queries.paths?.data?.some((p) => p.startsWith(`${file}/`))));
  useEffect(() => {
    if (isFolder && location && file) {
      navigate(
        { repo: location.repo, ref: location.ref, path: file },
        { replace: true },
      );
    }
  }, [isFolder, location, file, navigate]);

  if (!file) {
    // Until the folder lists, its README is not known yet.
    return asReadme &&
      queries.tree &&
      !queries.tree.data &&
      !queries.tree.error ? (
      <FileViewSkeleton readme toolbar={toolbar} />
    ) : null;
  }
  if (!location) return null;
  const path = file;
  const name = baseName(path);
  const truncated = lines.length > MAX_LINES && !showAllLines;

  const body =
    resourceState(resource, {
      title: labels.openFileFailed(name),
      skeleton: <FileViewSkeleton readme={asReadme} toolbar={toolbar} />,
    }) ??
    (data && (
      <>
        {staleError(resource, labels.openFileFailed(name))}
        {toolbar && (
          <div
            className={cn(
              SECTION_TITLE_CLASSES,
              asReadme && "@max-[640px]/artifacts:hidden",
            )}
          >
            <div className="flex min-w-0 flex-1 items-center gap-2">
              {asReadme && (
                // Nothing else names it: the path bar shows the folder.
                <span className="flex min-w-0 items-center gap-1.5">
                  <ArtifactsFileIcon path={path} className="size-3.5" />
                  <ArtifactsFileLabel name={name} />
                </span>
              )}
              <span className="min-w-0 truncate font-normal whitespace-nowrap">
                <FileDetails file={data} />
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <FileViewTabs state={state} />
              {/* Phones have them in the header's action sheet. */}
              <CopyPathButton
                path={path}
                className="shrink-0 @max-[640px]/artifacts:hidden"
              />
              {canDownload(data) && (
                <Button
                  size="sm"
                  shape="square"
                  variant="ghost"
                  className="shrink-0 @max-[640px]/artifacts:hidden"
                  icon={<DownloadSimpleIcon />}
                  aria-label={labels.download}
                  title={labels.download}
                  onClick={() => downloadFile(data)}
                />
              )}
            </div>
          </div>
        )}
        {view === "preview" && preview ? (
          <PreviewSlot
            preview={preview}
            file={data}
            size={size}
            onShowCode={kind === "text" ? () => showView("code") : undefined}
          />
        ) : largeText ? (
          <LargeTextFile file={data} size={size} />
        ) : view === undefined ? (
          <ArtifactsEmpty
            icon={<ArtifactsFileIcon path={data.path} className="size-8" />}
            title={labels.binaryFile}
            description={
              canDownload(data)
                ? labels.binaryFileHint
                : labels.binaryNoDownload
            }
          />
        ) : (
          <>
            <section
              ref={codeRef}
              // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrolling region must take focus so keyboard users can scroll it
              tabIndex={0}
              data-artifacts-focus=""
              aria-label={labels.contentsOf(name)}
              className="min-h-0 flex-1 overflow-auto overscroll-contain py-2.5 focus-visible:ring-2 focus-visible:ring-kumo-brand focus-visible:outline-none focus-visible:ring-inset"
            >
              <FileCode
                path={path}
                contents={data.file.contents}
                lines={lines}
                truncated={truncated}
              />
            </section>
            {truncated && (
              <div
                className={cn(
                  FOOTER_CLASSES,
                  "shrink-0 flex-wrap items-center gap-x-2 gap-y-1 text-center text-xs",
                )}
              >
                <span className="text-kumo-subtle">
                  {labels.showingLines(MAX_LINES, lines.length)}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    onClick={() => {
                      codeRef.current?.focus({ preventScroll: true });
                      setShowAllLines(true);
                    }}
                  >
                    {labels.showAllLines(lines.length)}
                  </Button>
                  {canDownload(data) && (
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={<DownloadSimpleIcon />}
                      onClick={() => downloadFile(data)}
                    >
                      {labels.download}
                    </Button>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </>
    ));

  return (
    <div
      {...focus}
      {...(view === "preview" && {
        role: "region",
        "aria-label": labels.contentsOf(name),
        tabIndex: 0,
      })}
      data-artifacts-part="file-view"
      data-status={status}
      data-kind={kind}
      data-preview={preview?.id}
      data-view={view}
      className={cn(
        "overflow-auto overscroll-contain outline-none focus-visible:ring-2 focus-visible:ring-kumo-brand focus-visible:ring-inset",
        view === "code" && !largeText && "flex flex-col",
        className,
      )}
    >
      {body}
    </div>
  );
}

// =============================================================================
// Finder: find a file by name
// =============================================================================

export type ArtifactsFinderProps = { className?: string };

/**
 * Find a file by name: a search box over every path at the current ref.
 * Before anything is typed it lists the files opened lately. Enter opens
 * the best match, Arrow Down moves into the results, Escape closes.
 */
export function ArtifactsFinder({ className }: ArtifactsFinderProps) {
  const {
    location,
    labels,
    setFinderOpen,
    recentFiles,
    finderQuery: query,
    revealInTree,
    hasFileSidebar,
  } = useArtifacts();
  const list = useRef<HTMLUListElement>(null);
  const search = useFileSearch(query);
  const idle = !search && !query.trim();
  const known = useMemo(() => new Set(search?.data), [search?.data]);
  if (!location) return null;
  const status = idle ? "ready" : statusOf(search, (all) => all.length === 0);
  const count = search?.data?.length ?? 0;
  const recent = recentFiles
    .filter(
      (path) =>
        path !== location.file && (!search?.complete || known.has(path)),
    )
    .slice(0, 5);
  const row = (path: string) => {
    const folder = parentPath(path);
    return (
      <li
        key={path}
        className="group flex items-center gap-1 pr-2 focus-within:bg-kumo-tint hover:bg-kumo-tint"
      >
        <ArtifactsLink
          to={{ repo: location.repo, ref: location.ref, file: path }}
          aria-label={path}
          data-artifacts-row=""
          onKeyDown={(event: KeyboardEvent<HTMLElement>) => {
            const field = event.currentTarget
              .closest("[data-artifacts-root]")
              ?.querySelector<HTMLElement>("[data-artifacts-finder-input]");
            if (event.key === "Escape") {
              event.preventDefault();
              setFinderOpen(false);
              event.currentTarget
                .closest("[data-artifacts-root]")
                ?.querySelector<HTMLElement>("[data-artifacts-finder-trigger]")
                ?.focus();
            }
            // Up from the first result goes back to the search field.
            if (
              event.key === "ArrowUp" &&
              event.target ===
                list.current?.querySelector("[data-artifacts-row]")
            ) {
              event.preventDefault();
              field?.focus();
              return;
            }
            onRowKeyDown(event);
          }}
          className={cn(
            ROW_CLASSES,
            INTERACTIVE_ROW_CLASSES,
            "min-w-0 flex-1 pr-1",
          )}
        >
          <ArtifactsFileIcon path={path} className="size-4" />
          <span className="flex min-w-0">
            {folder && (
              <span className="min-w-0 truncate text-kumo-subtle">
                <MatchedText text={folder} query={query} />/
              </span>
            )}
            <ArtifactsFileLabel
              name={baseName(path)}
              query={query}
              className="max-w-full shrink-0"
            />
          </span>
        </ArtifactsLink>
        {hasFileSidebar && (
          <Button
            size="sm"
            shape="square"
            variant="ghost"
            icon={<TreeStructureIcon />}
            className="shrink-0 group-focus-within:opacity-100 group-hover:opacity-100 pointer-fine:opacity-0"
            title={labels.revealInTree(path)}
            aria-label={labels.revealInTree(path)}
            onClick={() => revealInTree(path)}
          />
        )}
      </li>
    );
  };

  const body =
    (search?.isLoading
      ? resourceState(search, {
          title: labels.readFileListFailed,
          loadingLabel: labels.readingFileList,
          skeleton: (
            <div className="flex justify-center px-4 py-6 text-sm">
              <ArtifactsSkeletonText width={100} className="w-48" />
            </div>
          ),
        })
      : null) ??
    (query.trim() === "" ? (
      <>
        {/* Before anything is typed: the files opened lately, then the count. */}
        {recent.length > 0 && (
          <>
            <p className="m-0 px-4 pt-3 pb-1 text-xs font-medium text-kumo-subtle">
              {labels.recentFiles}
            </p>
            <ul ref={list} className={LIST_CLASSES} data-artifacts-rows="">
              {recent.map(row)}
            </ul>
          </>
        )}
        <p className="m-0 px-4 py-6 text-center text-sm text-pretty text-kumo-subtle">
          {search?.complete ? labels.fileCount(count) : labels.findFileByName}
        </p>
        {search?.inlineError && (
          <ArtifactsFileListRetry
            onRetry={search.retryInline}
            retrying={search.retrying}
          />
        )}
      </>
    ) : (
      <>
        <ArtifactsMatches
          key={query}
          query={query}
          paths={search?.data}
          recent={recentFiles}
          complete={search?.complete}
          foldersRead={search?.foldersRead}
          walking={search?.walking}
          onKeepSearching={search?.keepSearching}
          row={row}
          listRef={list}
        />
        {search?.inlineError && (
          <ArtifactsFileListRetry
            onRetry={search.retryInline}
            retrying={search.retrying}
          />
        )}
      </>
    ));

  return (
    <div
      data-artifacts-part="finder"
      data-status={status}
      className={className}
    >
      {body}
    </div>
  );
}
