import type { ComponentType, ReactNode } from "react";

/**
 * Structural types for the fields the Artifacts block reads. Loaders can return
 * additional metadata without an adapter.
 */

/** An error the block can show. Any `Error` fits. */
export interface ArtifactsError {
  message: string;
  /**
   * A machine-readable reason. `"FORBIDDEN"`, `403`, or an error with
   * `status: 403` on a failed `repo` load suppresses retry. `"IS_DIRECTORY"`
   * or `ArtifactsIsDirectoryError` on a failed `file` load opens the folder
   * instead. SDK errors named `ArtifactsRefNotFoundError` and
   * `ArtifactsNotFoundError` normalize to `"REF_NOT_FOUND"` and `"NOT_FOUND"`.
   * Quota codes `10307`, `10308`, and `10309` surface `message` directly.
   */
  code?:
    | "FORBIDDEN"
    | "NOT_FOUND"
    | "REF_NOT_FOUND"
    | "IS_DIRECTORY"
    | 403
    | 404
    | 10307
    | 10308
    | 10309
    | (string & {})
    | (number & {});
  /** HTTP status preserved when relevant (e.g. `413` for size-limited index walks, or `403`/`429` for quota errors). */
  status?: number;
}

/** One page of a list. */
export interface ArtifactsPage<T> {
  items: readonly T[];
  /** Pass it back to get the next page, for cursor-paged APIs. */
  cursor?: string;
  /** More items exist after these. Shows "Load more". */
  hasMore?: boolean;
  /** Some repositories could not be read. Retry without a cursor. */
  partial?: boolean;
  /** How many items exist in all, when known. Shown next to the title. */
  totalCount?: number;
}

/** A repository. */
export interface ArtifactsRepo {
  name: string;
  description?: string | null | undefined;
  /** Stored metadata; prefer `ArtifactsRefs.defaultBranch`. */
  default_branch?: string | undefined;
  /** ISO 8601. `null` when nothing has been pushed yet. */
  last_push_at?: string | null;
  /** Fork or import source, such as `https://github.com/owner/repo`. */
  source?: string | null;
  /** HTTPS git remote. Needed for the clone commands. */
  remote?: string;
  /** The namespace, for lists across several. */
  namespace?: string | undefined;
}

/** A git author or committer. */
export interface ArtifactsPerson {
  name: string;
  email: string;
}

/** A commit. */
export interface ArtifactsCommit {
  hash: string;
  message: string;
  author: ArtifactsPerson;
  committer?: ArtifactsPerson;
  parents?: readonly string[];
  /** ISO 8601, or Unix seconds. */
  committedAt: string | number;
  /** ISO 8601, or Unix seconds. */
  authoredAt?: string | number;
}

/** A branch or tag. */
export interface ArtifactsRef {
  name: string;
  hash: string;
}

/** Branches and tags. */
export interface ArtifactsRefs {
  /** The branch git `HEAD` points to. `null` for an empty repository. */
  defaultBranch: string | null;
  branches: readonly ArtifactsRef[];
  tags: readonly ArtifactsRef[];
}

export type ArtifactsTreeEntryType =
  | "tree"
  | "blob"
  | "symlink"
  | "gitlink"
  | "exec";

/** One entry of a folder. */
export interface ArtifactsTreeEntry {
  name: string;
  type: ArtifactsTreeEntryType;
  hash?: string;
  mode?: string;
}

/** A file's contents. */
export interface ArtifactsFile {
  /** Path from the repository root. */
  path: string;
  /** Complete decoded UTF-8 text, including for View raw. Empty for binary files. */
  file: { contents: string };
  isBinary?: boolean;
  /** File size in bytes. Supply this and lineCount to avoid measuring large files. */
  size?: number;
  lineCount?: number;
  /**
   * Where the raw bytes can be fetched, for image previews and Download.
   * Without it, text files download as their decoded text, and binary files
   * and images show a note instead of a preview or Download.
   */
  url?: string | undefined;
}

/** A file a commit touched. The block only reads paths and status. */
export interface ArtifactsChangedFile {
  path: string;
  oldPath?: string;
  status: "added" | "modified" | "deleted" | "renamed";
}

/**
 * One commit and, when available, every file it changed.
 */
export interface ArtifactsCommitDetail {
  commit: ArtifactsCommit;
  /** The first parent. Its hash is also in `commit.parents`. */
  parent?: { hash: string } | null;
  /**
   * All changed files, listed by path. An empty list means no files changed.
   * Omit when too many files changed to enumerate (all-or-nothing).
   */
  files?: readonly ArtifactsChangedFile[];
  /** The parent is not stored (a shallow import), so `files` lists every file as added. */
  parentMissing?: boolean;
  /** True when limits left out some changed files, so `files` is incomplete. */
  truncated?: boolean | undefined;
  /** How many changed files were left out, when known. */
  omittedFiles?: number | undefined;
}

/** What a compare loader gets. */
export interface ArtifactsCompareArgs extends ArtifactsRepoTarget {
  /** Base branch, tag, or commit hash. Empty string for the default branch. */
  base: string;
  /** Head branch, tag, or commit hash. Empty string for the default branch. */
  head: string;
  /**
   * `"branch"` (default): three-dot (`base...head`) PR-style diff from the
   * merge base, with `commits` only on `head`.
   * `"commit"`: two-dot (`base..head`) direct tree diff between two revisions.
   */
  mode?: "branch" | "commit" | undefined;
}

export type ArtifactsDiffFileKind = "text" | "binary" | "too_large";

/** One side of a diffed file. Matches `ArtifactsFile["file"]` and SDK `ArtifactFileContents`. */
export interface ArtifactsDiffFileContents {
  readonly contents: string;
  readonly name?: string | undefined;
  readonly cacheKey?: string | undefined;
  readonly lang?: string | undefined;
}

/** One file in a commit diff or compare result. */
export interface ArtifactsDiffFile {
  path: string;
  oldPath?: string | undefined;
  status: "added" | "modified" | "deleted" | "renamed";
  kind: ArtifactsDiffFileKind;
  additions: number;
  deletions: number;
  /** Standard unified diff patch string. */
  patch: string;
  /** Full decoded text of each side when available (enables context expansion and full-file highlighting). */
  oldFile?: ArtifactsDiffFileContents | undefined;
  newFile?: ArtifactsDiffFileContents | undefined;
  oldHash?: string | null | undefined;
  newHash?: string | null | undefined;
  oldMode?: string | null | undefined;
  newMode?: string | null | undefined;
  isBinary?: boolean | undefined;
  /** True when the diff fell back to a coarse delete+insert hunk (e.g. >2,500-line changed span). */
  approximate?: boolean | undefined;
}

export interface ArtifactsDiffStats {
  filesChanged: number;
  additions: number;
  deletions: number;
}

/** One commit with full per-file diffs against its first parent. */
export interface ArtifactsCommitDiff {
  commit: ArtifactsCommit;
  /** The first parent, or `null` for a root commit / missing shallow parent. */
  parent?: { hash: string } | null | undefined;
  /** True when the parent commit is not stored (shallow import), so all files show as added. */
  parentMissing?: boolean | undefined;
  files: readonly ArtifactsDiffFile[];
  /** True when limits (`maxFiles`) omitted additional changed files. */
  truncated?: boolean | undefined;
  /** Count of omitted files when known. */
  omittedFiles?: number | undefined;
  /** Aggregate stats over `files` when precomputed by the loader. */
  stats?: ArtifactsDiffStats | undefined;
}

/** Diff between two revisions (`base...head` in branch mode or `base..head` in commit mode). */
export interface ArtifactsCompareDiff {
  base: ArtifactsCommit;
  head: ArtifactsCommit;
  files: readonly ArtifactsDiffFile[];
  /** Present in `"branch"` mode: the `git merge-base` commit. */
  mergeBase?: ArtifactsCommit | undefined;
  /** Present in `"branch"` mode: tip commit of `base`. */
  baseTip?: ArtifactsCommit | undefined;
  /** Present in `"branch"` mode: commits only on `head`, oldest first. */
  commits?: readonly ArtifactsCommit[] | undefined;
  truncated?: boolean | undefined;
  omittedFiles?: number | undefined;
  stats?: ArtifactsDiffStats | undefined;
}

/** How a diff lays out its lines: one column, or old and new side by side. */
export type ArtifactsDiffMode = "unified" | "split";

/**
 * What a diff renderer gets for one file: the `renderDiff` prop, or a
 * component in `DiffView`. The block draws the file header; this draws the
 * lines.
 */
export interface ArtifactsRenderDiffInput {
  /** Path from the repository root after the change; its extension names the language. */
  path: string;
  /** The path before a rename. */
  oldPath?: string | undefined;
  status: ArtifactsDiffFile["status"];
  /** Default `"text"`. */
  kind?: ArtifactsDiffFileKind | undefined;
  /** A unified diff patch for the file. Without one, the diff is computed from the contents. */
  patch?: string | undefined;
  /** The full text before the change, when known. With `newContents`, enables context expansion. */
  oldContents?: string | undefined;
  /** The full text after the change, when known. */
  newContents?: string | undefined;
  oldMode?: string | null | undefined;
  newMode?: string | null | undefined;
  additions?: number | undefined;
  deletions?: number | undefined;
  /** The patch is a coarse delete+insert span, not an exact line diff. */
  approximate?: boolean | undefined;
  mode: ArtifactsDiffMode;
  onModeChange?: ((mode: ArtifactsDiffMode) => void) | undefined;
}

export type ArtifactsTokenScope = "read" | "write";

/** A repository token's metadata. */
export interface ArtifactsToken {
  id: string;
  scope: ArtifactsTokenScope;
  state: "active" | "expired" | "revoked";
  /** ISO 8601. */
  created_at: string;
  /** ISO 8601. */
  expires_at: string;
}

/** A token just minted. */
export interface ArtifactsNewToken {
  /** Put into the copied clone command's one-off header; never shown on screen. */
  plaintext: string;
  scope: ArtifactsTokenScope;
  /** ISO 8601. */
  expires_at: string;
}

/** The repository tabs. */
export type ArtifactsTab = "files" | "commits" | "tokens" | "compare";

/**
 * A place in the block: a repository and where in it
 * (`ArtifactsRepoLocation`), the create form (`{ view: "create" }`), or
 * `null` for the repository list, which shows every namespace.
 */
export type ArtifactsLocation = ArtifactsRepoLocation | ArtifactsCreateLocation;

/** The create form, as a place you can link to. */
export interface ArtifactsCreateLocation {
  view: "create";
  /** Start on Import instead of Empty. */
  mode?: "empty" | "import";
  /** With several namespaces: the one to create in. */
  namespace?: string | undefined;
  /** Always empty, so `location?.repo` reads without narrowing. */
  repo?: undefined;
}

/** A repository and where in it. Everything but `repo` is optional. */
export interface ArtifactsRepoLocation {
  /** Leave it out; it tells a repository from the create form. */
  view?: "repo";
  /** With several namespaces: the repository's namespace. Filled in from the current one when left out. */
  namespace?: string | undefined;
  repo: string;
  /** Default `"files"`. */
  tab?: ArtifactsTab;
  /** Branch, tag or commit hash. Empty or left out for the default branch. */
  ref?: string;
  /** The open folder, from the repository root. Empty for the root. */
  path?: string;
  /** The open file, on the files tab. */
  file?: string | null;
  /**
   * Show the open file's Code instead of its Preview (`plain=1` in
   * `formatLocation`, as on GitHub). Only files with a Preview read it.
   */
  plain?: boolean | undefined;
  /** The open commit, on the commits tab. */
  commit?: string | null;
  /** On the compare tab: the branch, tag or commit to compare against. Empty for the default branch. */
  base?: string;
  /** On the compare tab: the branch, tag or commit with the changes. Empty for the default branch. */
  head?: string;
  /** On the compare tab: `"branch"` (default) diffs from the merge base, `"commit"` diffs the two trees directly. */
  compareMode?: "branch" | "commit";
}

/** What the create form submits. */
export interface ArtifactsCreateRepoInput {
  /** `"import"` copies an existing HTTPS git remote. */
  mode: "empty" | "import";
  /** The host's creation scope. Defaults to the first configured namespace. */
  namespace: string;
  name: string;
  description?: string | undefined;
  /** Import only. */
  url?: string | undefined;
  /** Import only. The remote's default branch when left out. */
  branch?: string | undefined;
}

/** The repository for a loader or action. An empty namespace uses the server default. */
export interface ArtifactsRepoTarget {
  namespace: string;
  repo: string;
}

/**
 * How the block shows a commit author, from `getAuthor` or `loadAuthors`.
 * Leave out what you don't know; the block fills it in.
 */
export interface ArtifactsAuthor {
  /** Display name. Defaults to the git name. */
  name?: string;
  /**
   * Photo URL (a data URL works). Initials show until it has loaded and stay
   * if it fails, so a slow or missing photo never moves the row. Loaded with
   * `referrerPolicy="no-referrer"`; your CSP's `img-src` must allow the host.
   */
  avatarUrl?: string;
  /**
   * Shows “· Agent” after the author name in history and commit details.
   * Defaults to `true` for `[bot]` names and emails. Pass `false` to turn that off.
   */
  agent?: boolean;
  /** A profile page. The name becomes a link, through Kumo's `LinkProvider`. */
  href?: string;
}

/** What the clone popover builds its command from. */
export interface ArtifactsCloneInput {
  repo: ArtifactsRepo;
  remote: string;
  namespace?: string | undefined;
  /**
   * A token minted when the user copies the clone command. `defaultCloneCommands`
   * puts it in `git`'s one-off header so it is not written to `.git/config`.
   */
  token?: ArtifactsNewToken;
}

/** The clone popover's command. */
export interface ArtifactsCloneCommands {
  /** A `git clone` command. Called with `input.token` set when copying with a token. */
  git: string;
}

/**
 * Which files a preview is for. Names and extensions ignore case. When
 * several previews match, the most specific wins: a name, then the longest
 * extension (`geo.json` before `json`), then `test` alone. On a tie a
 * later entry in the preview list wins.
 */
export interface ArtifactsPreviewMatch {
  /** Whole file names, such as `"Dockerfile"` or `"package.json"`. */
  names?: readonly string[];
  /** Extensions without the dot. A compound one such as `"geo.json"` is allowed. */
  extensions?: readonly string[];
  /**
   * A last check on the loaded file, such as sniffing its contents. With
   * `names` or `extensions` it must pass as well; alone, it is the least
   * specific match.
   */
  test?: (file: ArtifactsFile) => boolean;
}

/** What a preview's `render` gets. */
export interface ArtifactsPreviewInput {
  /** Path from the repository root. */
  path: string;
  /** The file's text. Empty for binary files. */
  text: string;
  /** Where the raw bytes are (`ArtifactsFile.url`), when the loader gave one. Fetch it for bytes. */
  url?: string | undefined;
  /** Bytes. */
  size: number;
  /** The file returned by the loader. */
  file: ArtifactsFile;
  /**
   * Where a link in the file points inside the repository, as written
   * (`../src/index.ts`, `docs/`). Render it with `<ArtifactsLink to={...}>`.
   * `null` for web links, anchors, other schemes and links that leave the
   * repository: render web links yourself, the rest as text.
   */
  linkTo: (href: string) => ArtifactsLocation | null;
}

/**
 * A Preview for some kind of file, shown next to its Code .
 * Edit the list in artifacts-previews.tsx to add or remove formats.
 */
export interface ArtifactsPreview {
  /** Names the preview: its identifier in `data-preview` on the file view. */
  id: string;
  /** Which files it previews. */
  match: ArtifactsPreviewMatch;
  /**
   * What it reads. `"text"` (the default) skips binary files.
   * `"url"` needs `ArtifactsFile.url` and
   * is skipped without one, so the next match, or the code, shows instead.
   */
  needs?: "text" | "url";
  /**
   * Automatic preview limit in bytes. Defaults to 1 MiB for text and no limit
   * for URLs. Text over both this limit and 1 MiB offers View raw and Download.
   * Other files over this limit ask before rendering. The built-in PDF
   * viewer always stops at 50 MiB and offers Download for larger files.
   */
  maxBytes?: number;
  /** The switch's name for this view. Default `labels.preview`. */
  label?: string;
  /**
   * Custom file icon for matching files across the tree, search results,
   * headers and diffs. Pass an element (such as `<GameControllerIcon />`) or
   * a function of the file's path; returning `null`, `undefined`, or `false`
   * falls back to the built-in file icon.
   */
  icon?: ReactNode | ((path: string) => ReactNode);
  /**
   * Renders the preview. It may suspend, such as a `React.lazy` component
   * that loads a heavy library: the block shows a loading state meanwhile,
   * and if it throws, a note with a switch back to the code.
   */
  render: (input: ArtifactsPreviewInput) => ReactNode;
}

/** What the repository list loader gets: the namespaces to list. */
export interface ArtifactsReposArgs {
  /** All namespaces on the root. Empty when the root has no `namespace`. */
  namespaces: readonly string[];
  /** Trimmed search text. Match across the authorized scope before paging. Empty for the list. */
  query: string;
}

/** What a loader for a ref of a repository gets. `ref` is `""` for the default branch. */
export interface ArtifactsRefArgs extends ArtifactsRepoTarget {
  ref: string;
}
/** What a folder or file loader gets. `path` is from the repository root. */
export interface ArtifactsPathArgs extends ArtifactsRefArgs {
  path: string;
}
/** What a commit loader gets. */
export interface ArtifactsCommitArgs extends ArtifactsRepoTarget {
  hash: string;
}
/** What `loadAuthors` gets: the authors on screen it has not been asked about yet. */
export interface ArtifactsAuthorsArgs {
  people: readonly ArtifactsPerson[];
}
/** What a list loader gets on top: where the next page starts. */
export interface ArtifactsPageArgs {
  /** Items already loaded. `0` for the first page. */
  offset: number;
  /** The `cursor` the last page returned, if any. */
  cursor?: string | undefined;
}

/** Abort `signal` fires once the block no longer needs the result. */
export type ArtifactsLoader<T, Args> = (
  args: Args,
  options: { signal: AbortSignal },
) => Promise<T>;

/** A list loader returns one page; return a `cursor` to get it back for the next page. */
export type ArtifactsListLoader<T, Args> = ArtifactsLoader<
  ArtifactsPage<T>,
  Args & ArtifactsPageArgs
>;

/** How a navigation happened. */
export interface ArtifactsNavigateDetails {
  /**
   * True when the move corrects the last one (a link that named a folder as
   * a file), so a router should replace the history entry instead of adding
   * one.
   */
  replace: boolean;
}

/** Props for the local code view. */
export interface ArtifactsRenderCodeInput {
  /** Path from the repository root; its extension names the language. */
  path: string;
  contents: string;
  /** `contents` split into lines, without a trailing empty line. */
  lines: string[];
  /**
   * The file is long, so `contents` and `lines` hold only its start; the
   * block shows "Show all" under it.
   */
  truncated: boolean;
}

/** Supply the complete read path. Token visibility and writes depend on permissions. */
export interface ArtifactsLoaders {
  /** Search names and descriptions within the requested namespaces before paginating. */
  repos: ArtifactsListLoader<ArtifactsRepo, ArtifactsReposArgs>;
  /** The open repository. */
  repo: ArtifactsLoader<ArtifactsRepo, ArtifactsRepoTarget>;
  /** All branches and tags. A null default branch means no pushes yet. */
  refs: ArtifactsLoader<ArtifactsRefs, ArtifactsRepoTarget>;
  /** Immediate entries and type metadata. The root path is "". */
  tree: ArtifactsLoader<readonly ArtifactsTreeEntry[], ArtifactsPathArgs>;
  /** One file, including a folder’s README. */
  file: ArtifactsLoader<ArtifactsFile, ArtifactsPathArgs>;
  /** Every file path at this revision. Reject incomplete results. */
  paths: ArtifactsLoader<readonly string[], ArtifactsRefArgs>;
  /** History, newest first. Later pages are pinned to the first page’s head. */
  commits: ArtifactsListLoader<ArtifactsCommit, ArtifactsRefArgs>;
  /** Look up the commit by hash, including the files it touched. */
  commit: ArtifactsLoader<ArtifactsCommitDetail, ArtifactsCommitArgs>;
  /** Authorized token metadata. Omit when the viewer cannot list tokens. */
  tokens?: ArtifactsListLoader<ArtifactsToken, ArtifactsRepoTarget>;
  /** Full commit diff against the first parent. Omit to show changed file paths only (via `commit`). */
  commitDiff?: ArtifactsLoader<ArtifactsCommitDiff, ArtifactsCommitArgs>;
  /** Compare two branches, tags, or commits. Omit to hide the compare UI. */
  compare?: ArtifactsLoader<ArtifactsCompareDiff, ArtifactsCompareArgs>;
}

export interface ArtifactsProps extends ArtifactsLoaders {
  /** Narrow the desktop sidebar to matching paths while the file finder is open. */
  filterTreeOnSearch?: boolean;
  /** Omit to use the server's default. Several namespaces share one list. */
  namespace?: string | readonly string[];
  className?: string;
  /** Refresh visible data while the page is active. Off by default. */
  refreshInterval?: number;
  /**
   * Where the block is: a repository and the place in it, `{ view: "create" }`
   * for the create form, or `null` for the repository list. Pass it with
   * `onLocationChange` to keep it in your own state or router. Left out, the
   * block keeps track itself.
   */
  location?: ArtifactsLocation | null;
  /** Where an uncontrolled block starts. Default `null`, the repository list. */
  defaultLocation?: ArtifactsLocation | null;
  /**
   * Called whenever the user goes somewhere else, before the block shows it.
   * Use it to update your router or application state.
   */
  onLocationChange?: (
    location: ArtifactsLocation | null,
    details: ArtifactsNavigateDetails,
  ) => void;
  /**
   * Builds the URL for a location. With it, every place the block links to
   * renders as a real link (through Kumo's `LinkProvider`), so it can be
   * opened in a new tab or copied. A plain click still goes through
   * `onLocationChange`. Without it, links render as buttons.
   */
  getHref?: (location: ArtifactsLocation | null) => string;
  /** Shows "New repository". Resolve with the new repo to open it. Reject to show the error. */
  onCreateRepo?: (input: ArtifactsCreateRepoInput) => Promise<{ name: string }>;
  /** Enable importing a repository from an HTTPS remote. */
  onImportRepo?: (input: ArtifactsCreateRepoInput) => Promise<{ name: string }>;
  /** Shows Fork. `name` is the new repo's, in the source's namespace. Resolve with the fork to open it. */
  onForkRepo?: (
    name: string,
    source: ArtifactsRepoTarget,
  ) => Promise<{ name: string }>;
  /** Shows Delete. Resolve once the repository is gone; the block goes back to the list. */
  onDeleteRepo?: (repo: string, target: ArtifactsRepoTarget) => Promise<void>;
  /**
   * Shows the Clone button and mints a short-lived token when the user clicks
   * "Copy clone command". Omit when the user cannot clone the repository:
   * the clone button renders nothing without it. Mint the token on your
   * server, after checking the user may use the repo.
   */
  onCreateToken?: (
    scope: ArtifactsTokenScope,
    target: ArtifactsRepoTarget,
  ) => Promise<ArtifactsNewToken>;
  /**
   * Mint read-write tokens in the clone popover. When `true`, cloning mints
   * with `"write"` scope (read & write). Default `false` (`"read"` scope,
   * read-only).
   */
  allowWriteTokens?: boolean;
  /** Shows Revoke on active tokens. */
  onRevokeToken?: (id: string, target: ArtifactsRepoTarget) => Promise<void>;
  /**
   * Draws a file's diff lines instead of the built-in viewer, such as one
   * built on another diff library. The block keeps drawing file headers.
   */
  renderDiff?: ComponentType<ArtifactsRenderDiffInput>;
  /**
   * Renders a custom file icon for a repository path across the tree, search
   * results, file headers and diffs. Return `null`, `undefined`, or `false`
   * to fall back to a matching preview's `icon` or the built-in file icon.
   */
  renderFileIcon?: (path: string) => ReactNode;
}
