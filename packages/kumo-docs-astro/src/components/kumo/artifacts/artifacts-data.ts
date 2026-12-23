import { indexFileTree } from "./file-tree";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  ArtifactsError,
  ArtifactsFile,
  ArtifactsListLoader,
  ArtifactsLoader,
  ArtifactsLoaders,
  ArtifactsPage,
  ArtifactsProps,
  ArtifactsToken,
  ArtifactsRefs,
  ArtifactsRefArgs,
  ArtifactsRepo,
  ArtifactsRepoTarget,
  ArtifactsTreeEntry,
} from "./artifacts-types";
import {
  findReadme,
  isAccessDenied,
  isQuotaErrorCode,
  joinPath,
  type ArtifactsResolvedLocation,
} from "./artifacts-utils";

/** A path from the repository root, without the leading `/` some APIs add. */
export const repoPath = (path: string) => path.replace(/^\//, "");

// =============================================================================
// Derived repository state
// =============================================================================

/** An unknown default branch stays unlabeled until confirmed. */
export function resolveDefaultBranch(
  refs?: ArtifactsRefs | null,
  repo?: Pick<ArtifactsRepo, "default_branch"> | null,
): string {
  return refs ? (refs.defaultBranch ?? "") : (repo?.default_branch ?? "");
}

/** The ref on screen by name; `""` or `undefined` means the default branch. */
export function resolveCurrentRef(
  ref: string | undefined,
  refs?: ArtifactsRefs | null,
  repo?: Pick<ArtifactsRepo, "default_branch"> | null,
): string {
  return ref || resolveDefaultBranch(refs, repo);
}

/** Derive display state from loaded values without depending on the request lifecycle. */
export function deriveRepoState(
  location: ArtifactsResolvedLocation | null,
  {
    refs,
    repo,
    readme,
    file,
  }: {
    refs?: ArtifactsRefs | undefined;
    repo?: ArtifactsRepo | undefined;
    readme?: ArtifactsTreeEntry | undefined;
    file?: ArtifactsFile | undefined;
    entries?: readonly ArtifactsTreeEntry[] | undefined;
  },
) {
  return {
    defaultBranch: resolveDefaultBranch(refs, repo),
    currentRef: resolveCurrentRef(location?.ref, refs, repo),
    isEmptyRepo: Boolean(
      location &&
      !location.ref &&
      !location.path &&
      !location.file &&
      refs?.defaultBranch === null,
    ),
    readme,
    readmePath:
      location && readme ? joinPath(location.path, readme.name) : undefined,
    openFile:
      location?.file && file && repoPath(file.path) === location.file
        ? file
        : undefined,
  };
}

const repoKey = (repo: ArtifactsRepo) =>
  JSON.stringify([repo.namespace, repo.name]);

/** The list loads on mount. The switcher waits for its first open. */
export function useRepositories(
  load: ArtifactsLoaders["repos"],
  namespaces: readonly string[],
  generation: number,
  paused = false,
) {
  return usePage(
    load,
    { namespaces, query: "" },
    generation,
    repoKey,
    undefined,
    paused,
  );
}

/** Keep the unfiltered list and its cursor intact while paging through matches. */
export function useRepositorySearch(
  load: ArtifactsLoaders["repos"],
  namespaces: readonly string[],
  query: string,
  generation: number,
) {
  const [settled, setSettled] = useState("");
  useEffect(() => {
    if (!query) {
      setSettled("");
      return undefined;
    }
    const timer = setTimeout(() => setSettled(query), 100);
    return () => clearTimeout(timer);
  }, [query]);

  // Key by the current text immediately to cancel stale requests. Only start
  // the new request after typing stops, without delaying Load more or retry.
  return usePage(
    load,
    query ? { namespaces, query } : null,
    generation,
    repoKey,
    undefined,
    settled !== query,
  );
}

type Entries = readonly ArtifactsTreeEntry[];

// Walk folders in bounded batches when the full path index is unavailable.
// Matches appear as each wave completes; users can continue past each batch.
const SEARCH_BATCH_FOLDERS = 64;
const SEARCH_CONCURRENCY = 4;

export interface FolderWalkSnapshot {
  paths: readonly string[];
  foldersRead: number;
  complete: boolean;
  walking: boolean;
  error?: ArtifactsError | undefined;
}

/** Reuse successful reads across navigation, the sheet and search for this revision. */
function createFolderReader(load: NonNullable<ArtifactsLoaders["tree"]>) {
  const cache = new Map<string, Entries>();
  // A search can reach a directory that's already opening in the sidebar.
  // Cancel the underlying request only when its last reader leaves.
  const pending = new Map<
    string,
    {
      controller: AbortController;
      readers: number;
      promise: Promise<Entries>;
    }
  >();
  const read: typeof load = async (args, { signal }) => {
    signal.throwIfAborted();
    const { path } = args;
    const known = cache.get(path);
    if (known) return known;
    let request = pending.get(path);
    if (!request) {
      const controller = new AbortController();
      const promise = load(args, { signal: controller.signal })
        .then((entries) => {
          if (!controller.signal.aborted) cache.set(path, entries);
          return entries;
        })
        .finally(() => {
          if (pending.get(path)?.controller === controller)
            pending.delete(path);
        });
      request = { controller, readers: 0, promise };
      pending.set(path, request);
    }
    request.readers++;
    const release = () => {
      if (--request.readers === 0 && pending.get(path) === request) {
        pending.delete(path);
        request.controller.abort();
      }
    };
    signal.addEventListener("abort", release, { once: true });
    try {
      return await request.promise;
    } finally {
      signal.removeEventListener("abort", release);
    }
  };

  const discoveredFiles: string[] = [];
  const seenFiles = new Set<string>();
  const queue: string[] = [""];
  const queued = new Set<string>([""]);
  const readFolders = new Set<string>();
  const failedFolders: string[] = [];
  let lastError: ArtifactsError | undefined;

  function processEntries(folderPath: string, entries: Entries) {
    if (readFolders.has(folderPath)) return;
    readFolders.add(folderPath);
    for (const { name, type } of entries) {
      if (
        !name ||
        name === "." ||
        name === ".." ||
        name.includes("/") ||
        type === "gitlink"
      )
        continue;
      const path = joinPath(folderPath, name);
      if (type !== "tree") {
        if (!seenFiles.has(path)) {
          seenFiles.add(path);
          discoveredFiles.push(path);
        }
      } else if (!queued.has(path)) {
        queued.add(path);
        queue.push(path);
      }
    }
  }

  function absorbCached() {
    let progress = true;
    while (progress) {
      progress = false;
      let i = 0;
      while (i < queue.length) {
        const folderPath = queue[i]!;
        if (readFolders.has(folderPath)) {
          queue.splice(i, 1);
          progress = true;
        } else {
          const cached = cache.get(folderPath);
          if (cached) {
            queue.splice(i, 1);
            processEntries(folderPath, cached);
            progress = true;
          } else {
            i++;
          }
        }
      }
    }
    for (const [folderPath, entries] of cache) {
      if (!readFolders.has(folderPath)) {
        queued.add(folderPath);
        processEntries(folderPath, entries);
      }
    }
  }

  const snapshot = (walking: boolean): FolderWalkSnapshot => ({
    paths: [...discoveredFiles],
    foldersRead: readFolders.size,
    complete: queue.length === 0 && failedFolders.length === 0,
    walking,
    ...(lastError && { error: lastError }),
  });

  function peekWalk(): FolderWalkSnapshot {
    absorbCached();
    return snapshot(false);
  }

  async function walk(
    revision: ArtifactsRefArgs,
    signal: AbortSignal,
    onUpdate: (state: FolderWalkSnapshot) => void,
    batchLimit = SEARCH_BATCH_FOLDERS,
  ) {
    absorbCached();
    if (failedFolders.length > 0) {
      queue.unshift(...failedFolders.splice(0));
      lastError = undefined;
    }
    if (queue.length === 0) {
      onUpdate(snapshot(false));
      return;
    }
    onUpdate(snapshot(true));
    let fetchedThisBatch = 0;
    while (
      !signal.aborted &&
      queue.length > 0 &&
      fetchedThisBatch < batchLimit
    ) {
      absorbCached();
      if (queue.length === 0) break;
      const count = Math.min(
        SEARCH_CONCURRENCY,
        batchLimit - fetchedThisBatch,
        queue.length,
      );
      const batch = queue.splice(0, count);
      const restore = () => {
        for (let i = batch.length - 1; i >= 0; i--) {
          const folderPath = batch[i]!;
          if (!readFolders.has(folderPath) && !queue.includes(folderPath)) {
            queue.unshift(folderPath);
          }
        }
      };
      signal.addEventListener("abort", restore, { once: true });
      const settled = await Promise.allSettled(
        batch.map((path) => read({ ...revision, path }, { signal })),
      );
      signal.removeEventListener("abort", restore);
      if (signal.aborted) return;

      let waveError: ArtifactsError | undefined;
      for (const [i, result] of settled.entries()) {
        const folderPath = batch[i]!;
        if (result.status === "fulfilled") {
          processEntries(folderPath, result.value);
          fetchedThisBatch++;
        } else {
          failedFolders.push(folderPath);
          waveError ??= toError(result.reason);
        }
      }
      if (waveError) {
        lastError = waveError;
        onUpdate(snapshot(false));
        return;
      }
      absorbCached();
      const done = queue.length === 0 && failedFolders.length === 0;
      const moreInBatch = !done && fetchedThisBatch < batchLimit;
      onUpdate(snapshot(moreInBatch));
    }
    if (!signal.aborted) onUpdate(snapshot(false));
  }

  return { read, peekWalk, walk, peek: (path: string) => cache.get(path) };
}

/** Share the current revision across the header, tabs and file views. */
export function useArtifactsData(
  loaders: ArtifactsProps,
  requested: ArtifactsRepoTarget | null,
  location: ArtifactsResolvedLocation | null,
  showIndex: boolean,
  generation: number,
  /** A part on screen reads the open commit's full diff. */
  showCommitDiff = false,
) {
  const repo = useLoader(loaders.repo, requested, generation);
  // Losing repository access invalidates every dependent request, including
  // paused tabs. Null keys abort pending reads and discard the folder cache.
  const target = isAccessDenied(repo?.error) ? null : requested;
  const revision = target && location && { ...target, ref: location.ref };
  const files = location?.tab === "files";
  const refs = useLoader(loaders.refs, target, generation);
  const commits = usePage(
    loaders.commits,
    revision,
    generation,
    (commit) => commit.hash,
    (head) => ({ ref: head.hash }),
    location?.tab !== "commits" || Boolean(location.commit),
  );
  const commitArgs =
    target && location?.commit ? { ...target, hash: location.commit } : null;
  const commit = useLoader(loaders.commit, commitArgs, generation);
  // Diffs are heavy. Only load one while a part that shows it is mounted.
  const commitDiff = useLoader(loaders.commitDiff, commitArgs, generation, {
    paused: !showCommitDiff,
  });
  const base = location?.base ?? "";
  const head = location?.head ?? "";
  // The same revision on both sides has nothing to compare: skip the request.
  const compare = useLoader(
    loaders.compare,
    target && location?.tab === "compare" && base !== head
      ? { ...target, base, head, mode: "branch" }
      : null,
    generation,
  );
  const tokens = useTokens(
    loaders,
    target,
    location?.tab === "tokens",
    generation,
  );
  // A tab change hides these resources. Keep the last exact key so returning
  // to the same revision can display it without another loading screen.
  const paths = useLoader(loaders.paths, revision, generation, {
    paused: !files || !showIndex,
  });
  const index = useMemo(
    () => paths?.data && indexFileTree(paths.data),
    [paths?.data],
  );
  const folder = revision && location && { ...revision, path: location.path };
  const treeLoader = useRef(loaders.tree);
  treeLoader.current = loaders.tree;
  const revisionKey = JSON.stringify(revision);
  const folders = useMemo(
    () =>
      createFolderReader((args, options) => treeLoader.current(args, options)),
    // Inline readers may change identity on every render. Cache by revision.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [revisionKey, generation],
  );
  const tree = useLoader(folders.read, folder, generation, {
    paused: !files || Boolean(location?.file),
  });
  const readme = location?.file ? undefined : findReadme(tree?.data);
  const path =
    location?.file || (folder && readme && joinPath(folder.path, readme.name));
  // One request identity for the README preview and its Code tab.
  const file = useLoader(
    loaders.file,
    revision && path ? { ...revision, path } : null,
    generation,
    { paused: !files },
  );
  return {
    folders,
    index,
    repoState: deriveRepoState(location, {
      repo: repo?.data,
      refs: refs?.data,
      entries: tree?.data,
      file: file?.data,
      readme,
    }),
    repo,
    refs,
    commits,
    commit,
    commitDiff,
    compare,
    paths,
    tree,
    file,
    tokens,
  };
}

/** A write belongs to the repository, even if its Tokens tab is temporarily hidden. */
function useTokens(
  { tokens: loader, onRevokeToken }: ArtifactsProps,
  target: ArtifactsRepoTarget | null,
  visible: boolean,
  generation: number,
) {
  const scope = loader && target ? JSON.stringify(target) : null;
  const resource = useRequest<readonly ArtifactsToken[]>(
    visible ? scope : null,
    generation,
    async (signal) => {
      // Sort only after all pages arrive. Never expose incomplete history.
      const tokens = new Map<string, ArtifactsToken>();
      const seen = new Set<string>();
      let cursor: string | undefined;
      let offset = 0;
      while (true) {
        signal.throwIfAborted();
        const page: ArtifactsPage<ArtifactsToken> = await loader!(
          { ...target!, offset, cursor },
          { signal },
        );
        const previousSize = tokens.size;
        for (const token of page.items) tokens.set(token.id, { ...token });
        if (!(page.hasMore ?? Boolean(page.cursor))) break;
        if (page.cursor) {
          if (seen.has(page.cursor)) throw new Error("Repeated token cursor");
          seen.add(page.cursor);
        } else if (tokens.size === previousSize || cursor) {
          throw new Error("Missing token continuation");
        }
        offset += page.items.length;
        cursor = page.cursor;
      }
      return [...tokens.values()];
    },
  );

  const [mutation, setMutation] = useState<{
    scope: string;
    pending: string | null;
    revoked: ReadonlySet<string>;
  }>();
  if (mutation && mutation.scope !== scope) setMutation(undefined);
  const inFlight = useRef<symbol | null>(null);
  useEffect(
    () => () => {
      inFlight.current = null;
    },
    [scope],
  );

  // A successful revoke is final, even if a following read fails or lags.
  const revoked = mutation?.revoked;
  const data = useMemo(() => {
    if (!revoked?.size) return resource?.data;
    return resource?.data?.map((token) =>
      token.state === "active" && revoked.has(token.id)
        ? { ...token, state: "revoked" as const }
        : token,
    );
  }, [resource?.data, revoked]);
  if (!resource || !scope || !target) return undefined;

  const revoke = async (id: string) => {
    if (!onRevokeToken || inFlight.current || revoked?.has(id)) return;
    const request = Symbol();
    inFlight.current = request;
    setMutation({ scope, pending: id, revoked: revoked ?? new Set() });
    try {
      await onRevokeToken(id, target);
      if (inFlight.current !== request) return;
      await resource.refetch();
      if (inFlight.current === request) {
        setMutation({
          scope,
          pending: null,
          revoked: new Set(revoked).add(id),
        });
      }
    } catch (cause) {
      if (inFlight.current === request) setMutation(mutation);
      throw cause;
    } finally {
      if (inFlight.current === request) inFlight.current = null;
    }
  };
  return { ...resource, data, revoke, revoking: mutation?.pending };
}

/** Internal request state. Consumers only supply async functions. */
export interface ArtifactsResource<T> {
  data?: T | undefined;
  error?: ArtifactsError;
  isLoading?: boolean;
  isFetching?: boolean;
  refetch?: () => Promise<void>;
}

export interface ArtifactsLoadedList<T> extends ArtifactsResource<
  ArtifactsPage<T>
> {
  loadMore: () => void;
  failed?: "initial" | "more" | undefined;
  retry: () => void;
}

type LoadMode = "first" | "refresh" | "more";
interface Result<T> extends ArtifactsResource<T> {
  key: string | null;
  fetching?: LoadMode;
  failed?: LoadMode;
}
export function toError(cause: unknown): ArtifactsError {
  if (
    cause &&
    typeof cause === "object" &&
    "message" in cause &&
    typeof cause.message === "string"
  ) {
    const name =
      "name" in cause && typeof cause.name === "string"
        ? cause.name
        : undefined;
    const status =
      "status" in cause && typeof cause.status === "number"
        ? cause.status
        : undefined;
    const rawCode = "code" in cause ? cause.code : undefined;
    const isQuota = isQuotaErrorCode(rawCode);
    const code =
      name === "ArtifactsRefNotFoundError"
        ? "REF_NOT_FOUND"
        : name === "ArtifactsIsDirectoryError"
          ? "IS_DIRECTORY"
          : name === "ArtifactsNotFoundError"
            ? "NOT_FOUND"
            : status === 403 && !isQuota
              ? "FORBIDDEN"
              : typeof rawCode === "string" || typeof rawCode === "number"
                ? rawCode
                : undefined;
    const message = isQuota ? cause.message.trim() : cause.message;
    const error: ArtifactsError =
      code !== undefined ? { message, code } : { message };
    return status === 413 || (isQuota && status !== undefined)
      ? { ...error, status }
      : error;
  }
  return { message: String(cause) };
}

/** `before`, then the items of `after` not already in it. */
function mergeItems<T>(
  before: readonly T[],
  after: readonly T[],
  getKey: (item: T) => string,
) {
  const seen = new Set(before.map(getKey));
  const merged = [...before];
  for (const item of after) {
    const key = getKey(item);
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(item);
    }
  }
  return merged;
}

function usePage<T, Args extends object>(
  loader: ArtifactsListLoader<T, Args> | undefined,
  args: Args | null,
  generation: number,
  getKey: (item: T) => string,
  pin?: (head: T) => Partial<Args>,
  paused = false,
): ArtifactsLoadedList<T> | undefined {
  // The pinned ref, raw offset and cursor describe the same server snapshot.
  // A newer first page can change both the visible head and the row count.
  type Page = ArtifactsPage<T> & {
    continuation?: { head: T | undefined; offset: number };
  };
  const result = useRequest<Page>(
    loader && args ? JSON.stringify(args) : null,
    generation,
    async (signal, mode, old) => {
      const more = mode === "more" && old;
      const head = more ? (old.continuation?.head ?? old.items[0]) : undefined;
      const offset = more ? (old.continuation?.offset ?? old.items.length) : 0;
      const page = await loader!(
        {
          ...args!,
          ...(head && pin?.(head)),
          offset,
          cursor: more ? old.cursor : undefined,
        },
        { signal },
      );
      if (more)
        return {
          ...page,
          ...(old.partial && { partial: true }),
          continuation: { head, offset: offset + page.items.length },
          items: mergeItems(old.items, page.items, getKey),
        };
      // A partial cursor skips failed namespaces. Start a new snapshot
      // when coverage changes so a stale tail cannot restore hidden rows.
      if (page.partial || old?.partial) return page;
      if (mode === "refresh" && old?.continuation && page.hasMore) {
        // Only an incomplete first page needs the previously loaded tail.
        const items = mergeItems(page.items, old.items, getKey);
        return {
          ...old,
          ...(page.totalCount !== undefined && { totalCount: page.totalCount }),
          items,
          continuation:
            pin || old.cursor
              ? old.continuation
              : { head: items[0], offset: items.length },
        };
      }
      return page;
    },
    { paused },
  );
  if (!result) return undefined;
  const { load, failed, ...resource } = result;
  return {
    ...resource,
    loadMore: () => load("more"),
    failed: failed && (failed === "more" ? "more" : "initial"),
    retry: () => load(failed ?? "first"),
  };
}

interface RequestOptions {
  paused?: boolean;
}

export function useLoader<T, Args>(
  loader: ArtifactsLoader<T, Args> | undefined,
  args: Args | null,
  generation: number,
  options?: RequestOptions,
): ArtifactsResource<T> | undefined {
  return useRequest<T>(
    loader && args ? JSON.stringify(args) : null,
    generation,
    (signal) => loader!(args!, { signal }),
    options,
  );
}

/**
 * Arguments identify the request. Inline loaders may change on every render.
 * Cancel on navigation and retain the current result during a refresh.
 */
function useRequest<T>(
  key: string | null,
  generation: number,
  request: (
    signal: AbortSignal,
    mode: LoadMode,
    previous: T | undefined,
  ) => Promise<T>,
  { paused = false }: RequestOptions = {},
) {
  const [state, setState] = useState<Result<T>>({ key: null });
  // Drop the previous key before rendering children. A quick A → B → A
  // must not reuse A just because B never finished loading.
  if (state.key !== null && state.key !== key) setState({ key: null });
  const latest = useRef({ key, state, request });
  latest.current = { key, state, request };
  const pending = useRef<AbortController | null>(null);

  const load = useCallback(
    async (mode: LoadMode) => {
      if (key === null || key !== latest.current.key) return;
      const { state: previous, request: run } = latest.current;
      const data = previous.key === key ? previous.data : undefined;
      if (pending.current && (mode !== "first" || previous.failed)) return;
      if (mode === "more" && !data) return;
      pending.current?.abort();
      const controller = new AbortController();
      pending.current = controller;
      // A new key already renders as loading. Only a reload has a visible
      // transition. Keep the previous error and controls mounted on retry.
      if (previous.key === key) {
        setState(
          previous.failed === mode || isAccessDenied(previous.error)
            ? { ...previous, fetching: mode }
            : { key, data, fetching: mode },
        );
      }
      try {
        const next = await run(controller.signal, mode, data);
        if (!controller.signal.aborted) setState({ key, data: next });
      } catch (cause) {
        if (!controller.signal.aborted) {
          // A transient failure after denial cannot confirm restored access.
          // Keep dependent reads paused until this key succeeds or changes.
          const error =
            previous.key === key &&
            previous.error &&
            isAccessDenied(previous.error)
              ? previous.error
              : toError(cause);
          setState({
            key,
            data: isAccessDenied(error) ? undefined : data,
            failed: mode,
            error,
          });
        }
      } finally {
        if (pending.current === controller) pending.current = null;
      }
    },
    [key],
  );

  const refreshed = useRef(generation);
  useEffect(() => {
    const cached = latest.current.state;
    if (
      key !== null &&
      !paused &&
      (cached.fetching || cached.data === undefined)
    ) {
      // A paused continuation resumes at its own cursor, never at page one.
      refreshed.current = generation;
      void load(cached.fetching ?? "first");
    }
    return () => {
      pending.current?.abort();
      pending.current = null;
    };
  }, [load, key, paused]);
  useEffect(() => {
    if (paused || refreshed.current === generation) return;
    refreshed.current = generation;
    void load("refresh");
  }, [load, generation, paused]);

  if (key === null) return undefined;
  const current: Result<T> =
    state.key === key ? state : { key, fetching: "first" };
  // Keep mounted rows (and the sidebar's scroll position) while paused.
  if (paused && current.data === undefined) return undefined;
  return {
    ...current,
    isLoading: current.data === undefined && !current.error,
    isFetching: Boolean(current.fetching) && !paused,
    load,
    refetch: () => load("first"),
  };
}
