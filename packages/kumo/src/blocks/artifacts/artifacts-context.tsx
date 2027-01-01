import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type AnchorHTMLAttributes,
  type ButtonHTMLAttributes,
  type Dispatch,
  type SetStateAction,
  type MouseEvent,
  type ReactNode,
} from "react";
import { Button, LinkButton, type ButtonProps } from "../../components/button";
import { cn } from "../../utils/cn";
import { useLinkComponent } from "../../utils/link-provider";
import { Authors } from "./artifacts-authors";
import {
  useArtifactsData,
  useLoader,
  type ArtifactsResource,
  type FolderWalkSnapshot,
} from "./artifacts-data";
import { useLabels } from "./artifacts-labels";
import { LayerCard } from "../../components/layer-card";
import {
  ArtifactsErrorState,
  scrollElementIntoContainer,
} from "./artifacts-shared";
import type {
  ArtifactsError,
  ArtifactsLocation,
  ArtifactsProps,
  ArtifactsRepoLocation,
} from "./artifacts-types";
import {
  fileByteSize,
  httpsRemote,
  formatLocation,
  isCreateLocation,
  isAccessDenied,
  isSizeLimitError,
  resolveLocation,
} from "./artifacts-utils";

type ArtifactsContextValue = ReturnType<typeof useArtifactsState>;
const ArtifactsContext = createContext<ArtifactsContextValue | null>(null);

/**
 * The block's state, for parts you write yourself: the location, `navigate`,
 * `hrefFor` and the root's data. Call it inside `Artifacts`.
 */
export function useArtifacts() {
  const view = useArtifactsView();
  const [finderQuery, setFinderQuery] = useContext(FinderQuery)!;
  return { ...view, finderQuery, setFinderQuery };
}

/** Parts that do not read the query can skip updates for each keystroke. */
export function useArtifactsView(): ArtifactsContextValue {
  const context = useContext(ArtifactsContext);
  if (!context) {
    throw new Error("Artifacts parts must be rendered inside <Artifacts>.");
  }
  return context;
}

// Search keystrokes update the input and results without rebuilding the
// repository header, tree or preview. Closing the finder clears its draft.
type FinderState = [string, Dispatch<SetStateAction<string>>];
const FinderQuery = createContext<FinderState | null>(null);

function FinderDraft({
  open,
  children,
}: {
  open: boolean;
  children: ReactNode;
}) {
  const [query, setQuery] = useState("");
  if (!open && query) setQuery("");
  const value = useMemo<FinderState>(() => [query, setQuery], [query]);
  return <FinderQuery.Provider value={value}>{children}</FinderQuery.Provider>;
}

function useArtifactsState(props: ArtifactsProps) {
  const { onLocationChange, getHref, refreshInterval } = props;
  const [ownLocation, setCurrent] = useState(props.defaultLocation ?? null);
  const controlled = props.location !== undefined;
  const current = controlled ? (props.location ?? null) : ownLocation;
  const [finderAt, setFinderAt] = useState<string | null>(null);
  const sidebarId = useId();
  const [treeRequest, setTreeRequest] = useState<{
    path: string;
    place: string;
  } | null>(null);
  // Resizing a panel should not overwrite the user's choice at either width.
  const [toolbarMode, setToolbarMode] = useState<"wide" | "narrow" | "mobile">(
    "wide",
  );
  const wideSidebar = useState(true);
  const narrowSidebar = useState(false);
  const [sidebarOpen, setSidebarOpen] =
    toolbarMode === "narrow" ? narrowSidebar : wideSidebar;
  const [indexUsers, setIndexUsers] = useState(0);
  const [commitDiffUsers, setCommitDiffUsers] = useState(0);
  const [generation, setGeneration] = useState(0);
  const refresh = useCallback(() => setGeneration((n) => n + 1), []);
  const arrival = useRef<boolean | "repository">(false);
  const [recent, setRecent] = useState({
    repo: "",
    files: [] as string[],
  });

  const namespaceKey = JSON.stringify(props.namespace ?? null);
  const namespaces = useMemo(
    () =>
      typeof props.namespace === "string"
        ? [props.namespace]
        : [...(props.namespace ?? [])],
    // The array is read through its JSON, so an inline one is fine.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [namespaceKey],
  );
  const several = namespaces.length > 1;
  const unavailable =
    props.namespace !== undefined &&
    (namespaces.length === 0 ||
      (current?.namespace !== undefined &&
        !namespaces.includes(current.namespace)));
  // With several, the place says which; a repo link without one is the first's.
  const active: string | null = several
    ? (current?.namespace ??
      (current && !isCreateLocation(current) ? (namespaces[0] ?? null) : null))
    : (namespaces[0] ?? current?.namespace ?? null);
  /** A link inside the current namespace keeps it, with several. */
  const withNamespace = useCallback(
    (next: ArtifactsLocation | null): ArtifactsLocation | null =>
      (several || namespaces.length === 0) &&
      next &&
      next.namespace === undefined &&
      active
        ? { ...next, namespace: active }
        : next,
    [several, namespaces.length, active],
  );
  const place = formatLocation(withNamespace(current));
  const finderOpen = finderAt !== null && finderAt === place;
  if (finderAt !== null && !finderOpen) setFinderAt(null);
  if (treeRequest && (!finderOpen || treeRequest.place !== place))
    setTreeRequest(null);
  const setFinderOpen = useCallback(
    (open: boolean) => {
      setFinderAt(open ? place : null);
    },
    [place],
  );

  const navigate = useCallback(
    (
      next: ArtifactsLocation | null,
      options?: { replace?: boolean | undefined; focus?: boolean | undefined },
    ) => {
      if (finderOpen) setFinderOpen(false);
      const to = withNamespace(next);
      if (formatLocation(to) === place) return;
      const enteringRepo =
        to &&
        !isCreateLocation(to) &&
        (!current ||
          isCreateLocation(current) ||
          current.repo !== to.repo ||
          withNamespace(current)?.namespace !== to.namespace);
      arrival.current =
        options?.focus === false ? false : enteringRepo ? "repository" : true;
      onLocationChange?.(to, { replace: options?.replace ?? false });
      if (!controlled) setCurrent(to);
    },
    [
      onLocationChange,
      current,
      controlled,
      finderOpen,
      setFinderOpen,
      withNamespace,
      place,
    ],
  );

  const hrefFor = useCallback(
    (next: ArtifactsLocation | null) => getHref?.(withNamespace(next)),
    [getHref, withNamespace],
  );

  const creating = isCreateLocation(current);
  const requested =
    current && !isCreateLocation(current)
      ? resolveLocation(withNamespace(current) as ArtifactsRepoLocation)
      : null;
  // A saved Tokens or Compare link may outlive the loader behind it.
  const location =
    (requested?.tab === "tokens" && !props.tokens) ||
    (requested?.tab === "compare" && !props.compare)
      ? resolveLocation({ ...requested, tab: "files" })
      : requested;
  const repoNamespace = location?.namespace ?? active ?? "";
  // Each file opened goes to the front of the repository's recent files.
  const recentRepo = location
    ? JSON.stringify([repoNamespace, location.repo])
    : "";
  const recentRef = JSON.stringify([recentRepo, location?.ref]);
  const file = location?.file;
  if (recentRef !== recent.repo || (file && recent.files[0] !== file)) {
    const kept = recent.repo === recentRef ? recent.files : [];
    setRecent({
      repo: recentRef,
      files: file
        ? [file, ...kept.filter((f) => f !== file)].slice(0, 5)
        : kept,
    });
  }
  const repoArgs = location
    ? { namespace: repoNamespace, repo: location.repo }
    : null;

  const { repoState, folders, index, ...queries } = useArtifactsData(
    props,
    unavailable ? null : repoArgs,
    location,
    finderOpen || indexUsers > 0,
    generation,
    commitDiffUsers > 0,
  );
  if (repoState.isEmptyRepo && finderOpen) setFinderAt(null);
  // The toolbar, action sheet and viewer all need the same byte limit decision.
  // Encode the text just once when the loader doesn't include its size.
  const loadedFile = queries.file?.data;
  const fileSize = useMemo(
    () => (loadedFile ? fileByteSize(loadedFile) : 0),
    [loadedFile],
  );
  useEffect(() => {
    if (!refreshInterval) return undefined;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, refreshInterval);
    return () => clearInterval(timer);
  }, [refreshInterval, refresh]);

  return {
    props,
    queries,
    fileSize,
    canClone: Boolean(
      props.onCreateToken && httpsRemote(queries.repo?.data?.remote),
    ),
    folders,
    index,
    generation,
    setIndexUsers,
    setCommitDiffUsers,
    /** The root has a `commitDiff` loader, so commits can show their diffs. */
    hasCommitDiff: Boolean(props.commitDiff),
    /** The root has a `compare` loader, so the Compare view is available. */
    hasCompare: Boolean(props.compare),
    /** The root's diff renderer, if it replaces the built-in one. */
    renderDiff: props.renderDiff,
    unavailable,
    current,
    place,
    scopeKey: recentRepo || namespaceKey,
    labels: useLabels(),
    location,
    navigate,
    hrefFor,
    withNamespace,
    namespaces,
    namespace: location ? repoNamespace || null : active,
    target: repoArgs,
    creating,
    createLocation: creating ? current : null,
    setCreating: (mode: "import" | "empty" | null) =>
      navigate(mode ? { view: "create", mode } : null),
    finderOpen,
    setFinderOpen,
    sidebarId,
    treeRequest,
    setTreeRequest,
    revealInTree: (path: string) => {
      setSidebarOpen(true);
      setTreeRequest({ path, place });
    },
    toolbarMode,
    setToolbarMode,
    sidebarOpen,
    setSidebarOpen,
    hasFileSidebar: Boolean(
      location?.tab === "files" && (location.file || !repoState.isEmptyRepo),
    ),
    refresh,
    arrival,
    recentFiles: recent.files,
    repoState,
  };
}

export function ArtifactsProvider({
  props,
  children,
}: {
  props: ArtifactsProps;
  children: ReactNode;
}) {
  const value = useArtifactsState(props);
  const { unavailable, current, labels, scopeKey, queries } = value;
  const denied = isAccessDenied(queries.repo?.error);
  return (
    <Authors>
      <ArtifactsContext.Provider key={scopeKey} value={value}>
        <FinderDraft open={value.finderOpen}>
          {unavailable || denied ? (
            <LayerCard className="overflow-clip">
              <ArtifactsErrorState
                error={
                  unavailable
                    ? { code: "FORBIDDEN", message: labels.permissionDenied }
                    : queries.repo?.error
                }
                actions={
                  current && (
                    <ArtifactsLink
                      to={null}
                      button={{ variant: "secondary", size: "sm" }}
                    >
                      {labels.backToRepositories}
                    </ArtifactsLink>
                  )
                }
              />
            </LayerCard>
          ) : (
            children
          )}
        </FinderDraft>
      </ArtifactsContext.Provider>
    </Authors>
  );
}

/** A completed mutation may only update the part that started it. */
export function useActionLifetime() {
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  return active;
}

/** The sidebar and phone sheet share an index and only request it while visible. */
export function useFileIndex(active = true) {
  const { setIndexUsers, queries } = useArtifactsView();
  useEffect(() => {
    if (!active) return undefined;
    setIndexUsers((n) => n + 1);
    return () => setIndexUsers((n) => n - 1);
  }, [active, setIndexUsers]);
  return queries.paths;
}

/**
 * The open commit's full diff, from the root's `commitDiff` loader. It loads
 * only while a part calling this is mounted with `active`. `undefined`
 * without the loader or an open commit.
 */
export function useArtifactsCommitDiff(active = true) {
  const { setCommitDiffUsers, queries } = useArtifactsView();
  useEffect(() => {
    if (!active) return undefined;
    setCommitDiffUsers((n) => n + 1);
    return () => setCommitDiffUsers((n) => n - 1);
  }, [active, setCommitDiffUsers]);
  return queries.commitDiff;
}

/**
 * The compare tab's diff between `base` and `head`, from the root's
 * `compare` loader. `undefined` off the compare tab, without the loader, or
 * when both sides name the same revision.
 */
export function useArtifactsCompare() {
  return useArtifactsView().queries.compare;
}

/** The same directory model drives both the expandable tree and the phone sheet. */
export function useDirectory(path: string, active = true) {
  const { target, location, queries, index, folders, generation } =
    useArtifactsView();
  const current = !location?.file && path === location?.path;
  const waiting = !index && !queries.paths?.error;
  const listing = useLoader(
    !index && !waiting && !current ? folders.read : undefined,
    target && location ? { ...target, ref: location.ref, path } : null,
    generation,
    { paused: !active },
  );
  if (index) return { data: index.get(path) ?? [] };
  if (waiting) return undefined;
  const result = current ? queries.tree : listing;
  if (result?.data || result?.error) return result;
  const cached = folders.peek(path);
  return cached ? { data: cached } : result;
}

export interface ArtifactsFileSearchResult extends ArtifactsResource<
  readonly string[]
> {
  /** True once every file path at this revision is known. */
  complete: boolean;
  /** Number of folders read so far when walking folders incrementally. */
  foldersRead: number;
  /** True while a background folder-walk batch is in flight. */
  walking: boolean;
  /** Walk another batch of folders when the walk paused incomplete. */
  keepSearching?: (() => void) | undefined;
  /** Transient error (non-413) from `paths` or folder walking, for inline retry. */
  inlineError?: ArtifactsError | undefined;
  /** Retry the failed `paths` index and/or failed folder walk. */
  retryInline?: (() => void) | undefined;
  /** True while an inline retry is in progress. */
  retrying?: boolean | undefined;
}

/** A failed index degrades quietly to searching cached folders and walking in batches. */
export function useFileSearch(
  query: string,
): ArtifactsFileSearchResult | undefined {
  const { target, location, queries, folders } = useArtifactsView();
  const paths = queries.paths;
  const fallback = Boolean(paths?.error && !paths.data);
  const hasQuery = query.trim() !== "";
  const [walkSource, setWalkSource] = useState(folders);
  const [walk, setWalk] = useState<FolderWalkSnapshot>(() =>
    folders.peekWalk(),
  );
  const [walkGen, setWalkGen] = useState(0);
  if (walkSource !== folders) {
    setWalkSource(folders);
    setWalk(folders.peekWalk());
  }

  const active = Boolean(fallback && target && location && hasQuery);
  const revision = target && location ? { ...target, ref: location.ref } : null;
  const revisionKey = revision ? JSON.stringify(revision) : null;

  useEffect(() => {
    if (!active || !revision) return undefined;
    const controller = new AbortController();
    void folders.walk(revision, controller.signal, (next) => {
      if (!controller.signal.aborted) setWalk(next);
    });
    return () => {
      controller.abort();
    };
    // revisionKey captures target + ref stably without restarting on object identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, folders, revisionKey, walkGen]);

  if (!fallback) {
    if (!paths) return undefined;
    return {
      ...paths,
      complete: paths.data !== undefined,
      foldersRead: 0,
      walking: false,
    };
  }

  const pathsTransientError =
    paths?.error && !isSizeLimitError(paths.error) ? paths.error : undefined;
  const walkTransientError =
    walk.error && !isSizeLimitError(walk.error) ? walk.error : undefined;
  const inlineError =
    walkTransientError ?? (!walk.complete ? pathsTransientError : undefined);
  const retryInline = inlineError
    ? () => {
        if (pathsTransientError) void paths?.refetch?.();
        if (walkTransientError || hasQuery) setWalkGen((n) => n + 1);
      }
    : undefined;
  const keepSearching =
    !walk.complete && !walkTransientError
      ? () => setWalkGen((n) => n + 1)
      : undefined;

  return {
    data: walk.paths,
    complete: walk.complete,
    foldersRead: walk.foldersRead,
    walking: walk.walking,
    isLoading: false,
    isFetching: walk.walking || Boolean(paths?.isFetching),
    keepSearching,
    inlineError,
    retryInline,
    retrying:
      Boolean(paths?.isFetching) ||
      (Boolean(walkTransientError) && walk.walking),
  };
}

/**
 * Moves focus into a view once it is ready, when the user got there through
 * the block (a row, a link, a breadcrumb). Spread the result on the view's
 * element. Focus goes to `[data-artifacts-focus]` inside it, else its first
 * row, else the element.
 */
export function useArrivalFocus(ready: boolean) {
  const { arrival, location, creating } = useArtifactsView();
  const id = useId();
  const place = creating ? "create" : formatLocation(location);
  useEffect(() => {
    if (!ready || !arrival.current) return;
    const view = document.querySelector<HTMLElement>(
      `[data-artifacts-view="${CSS.escape(id)}"]`,
    );
    if (!view) return;
    arrival.current = false;
    const target =
      view.querySelector<HTMLElement>("[data-artifacts-focus]") ??
      view.querySelector<HTMLElement>("[data-artifacts-row]") ??
      view;
    target.focus({ preventScroll: true });
    scrollElementIntoContainer(target, { block: "nearest" });
  }, [ready, arrival, id, place]);
  return { "data-artifacts-view": id, tabIndex: -1 } as const;
}

// =============================================================================
// Link
// =============================================================================

export interface ArtifactsLinkProps extends Omit<
  AnchorHTMLAttributes<HTMLAnchorElement>,
  "href"
> {
  /** Where the link goes: a location, or `null` for the repository list. */
  to: ArtifactsLocation | null;
  /** Replace the history entry instead of adding one. */
  replace?: boolean | undefined;
  /** Move focus into the view it opens. Default `true`; a file tree keeps focus with `false`. */
  focus?: boolean;
  /** Render a Kumo action while retaining the same routing behavior. */
  button?: Pick<ButtonProps, "variant" | "size" | "icon">;
  children?: ReactNode;
}

/** True when a click should be left to the browser (new tab, new window, download). */
export function isModifiedClick(event: MouseEvent) {
  return (
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  );
}

/**
 * A link to a place in the block. With `getHref` on the root it renders a
 * real link through Kumo's `LinkProvider`; otherwise a button. A plain click
 * calls `navigate`; a modified click (new tab) is left to the browser.
 */
export function ArtifactsLink({
  to,
  replace,
  focus,
  button,
  onClick,
  className,
  children,
  ...rest
}: ArtifactsLinkProps) {
  const {
    navigate,
    hrefFor,
    withNamespace,
    place,
    props: root,
  } = useArtifactsView();
  const LinkComponent = useLinkComponent();
  const href = hrefFor(to);
  const current = place === formatLocation(withNamespace(to));
  // A controlled root with no `onLocationChange` leaves links to the router.
  const routerOwnsClicks =
    href !== undefined &&
    root.location !== undefined &&
    root.onLocationChange === undefined;

  const handleClick = (event: MouseEvent<HTMLElement>) => {
    onClick?.(event as MouseEvent<HTMLAnchorElement>);
    if (event.defaultPrevented) return;
    if (
      href !== undefined &&
      (isModifiedClick(event) ||
        (rest.download !== undefined && rest.download !== false) ||
        (rest.target && rest.target !== "_self"))
    )
      return;
    if (routerOwnsClicks && !current) return;
    event.preventDefault();
    navigate(to, { replace, focus });
  };

  const common = {
    onClick: handleClick,
    "data-current": current ? "" : undefined,
    "aria-current": current ? ("page" as const) : undefined,
    children,
  };
  if (button) {
    return href === undefined ? (
      <Button
        {...(rest as ButtonHTMLAttributes<HTMLButtonElement>)}
        {...button}
        {...common}
        type="button"
        className={cn(className)}
      />
    ) : (
      <LinkButton
        {...rest}
        {...button}
        {...common}
        className={cn(className)}
        href={href}
      />
    );
  }
  if (href === undefined) {
    return (
      <button
        {...(rest as ButtonHTMLAttributes<HTMLButtonElement>)}
        {...common}
        type="button"
        className={cn("cursor-pointer text-left", className)}
      />
    );
  }
  return (
    <LinkComponent {...rest} {...common} className={className} href={href} />
  );
}
