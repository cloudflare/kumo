import type {
  ArtifactsCloneCommands,
  ArtifactsCloneInput,
  ArtifactsFile,
  ArtifactsError,
  ArtifactsLocation,
  ArtifactsRepoLocation,
  ArtifactsTab,
  ArtifactsTreeEntry,
} from "./artifacts-types";

export function isAccessDenied(error?: ArtifactsError | null) {
  return error?.code === "FORBIDDEN" || String(error?.code) === "403";
}

export function isSizeLimitError(error?: ArtifactsError | null) {
  return error?.status === 413 || String(error?.code) === "413";
}

export function isQuotaErrorCode(code: unknown): code is 10307 | 10308 | 10309 {
  return code === 10307 || code === 10308 || code === 10309;
}

export function isQuotaError(error?: ArtifactsError | null) {
  return isQuotaErrorCode(error?.code);
}

export function quotaErrorMessage(error?: ArtifactsError | null) {
  if (!isQuotaError(error)) return undefined;
  const message = error?.message.trim();
  return message || undefined;
}

/** A location with every field filled in, as the parts read it. */
export interface ArtifactsResolvedLocation {
  /** With several namespaces: the repository's namespace. */
  namespace?: string;
  repo: string;
  tab: ArtifactsTab;
  ref: string;
  path: string;
  file: string | null;
  /** The open file shows its Code instead of its Preview. */
  plain: boolean;
  commit: string | null;
  /** Compare tab only: the base revision, `""` for the default branch. */
  base?: string;
  /** Compare tab only: the head revision, `""` for the default branch. */
  head?: string;
  /** Compare tab only. */
  compareMode?: "branch" | "commit";
}

/** Fills in a location's defaults: the files tab, the default branch, the root folder. */
export function resolveLocation(
  location: ArtifactsRepoLocation,
): ArtifactsResolvedLocation {
  const tab = location.tab ?? "files";
  const file = tab === "files" ? (location.file ?? null) : null;
  return {
    ...(location.namespace !== undefined && { namespace: location.namespace }),
    repo: location.repo,
    tab,
    ref: location.ref ?? "",
    // A file's folder is where "up" from the file leads.
    path:
      tab !== "files" ? "" : file ? parentPath(file) : (location.path ?? ""),
    file,
    plain: Boolean(file && location.plain),
    commit: tab === "commits" ? (location.commit ?? null) : null,
    // Other tabs leave these out, so their parsed locations stay unchanged.
    ...(tab === "compare" && {
      base: location.base ?? "",
      head: location.head ?? "",
      compareMode:
        location.compareMode === "commit"
          ? ("commit" as const)
          : ("branch" as const),
    }),
  };
}

/** Percent-encodes a value but leaves `/` readable: paths and branch names are full of them. */
const encode = (value: string) =>
  encodeURIComponent(value).replaceAll("%2F", "/");

/** True for the create form's location. */
export const isCreateLocation = (
  location: ArtifactsLocation | null | undefined,
): location is Extract<ArtifactsLocation, { view: "create" }> =>
  location?.view === "create";

/**
 * A location as a query string, for a URL fragment or search params:
 * `repo=site&ref=main&file=src/index.ts`, `view=create` for the create
 * form. `null` (the list) is `""`.
 */
export function formatLocation(location: ArtifactsLocation | null): string {
  if (!location) return "";
  const ns = location.namespace ? `ns=${encode(location.namespace)}&` : "";
  if (isCreateLocation(location)) {
    return location.mode === "import"
      ? `${ns}view=create&mode=import`
      : `${ns}view=create`;
  }
  const resolved = resolveLocation(location);
  const parts = [`${ns}repo=${encode(resolved.repo)}`];
  if (resolved.ref) parts.push(`ref=${encode(resolved.ref)}`);
  if (resolved.tab === "files") {
    if (resolved.file) {
      parts.push(`file=${encode(resolved.file)}`);
      // GitHub's and GitLab's name for "show the code, not the preview".
      if (resolved.plain) parts.push("plain=1");
    } else if (resolved.path) parts.push(`dir=${encode(resolved.path)}`);
  } else {
    parts.push(`tab=${resolved.tab}`);
    if (resolved.commit) parts.push(`commit=${encode(resolved.commit)}`);
    if (resolved.base) parts.push(`base=${encode(resolved.base)}`);
    if (resolved.head) parts.push(`head=${encode(resolved.head)}`);
    if (resolved.compareMode === "commit") parts.push("mode=commit");
  }
  return parts.join("&");
}

/** Reads what `formatLocation` wrote, with or without a leading `#` or `?`. Anything else is the list. */
export function parseLocation(query: string): ArtifactsLocation | null {
  const params = new URLSearchParams(query.replace(/^[#?]/, ""));
  const namespace = params.get("ns") || undefined;
  const scoped = namespace ? { namespace } : {};
  if (params.get("view") === "create") {
    return params.get("mode") === "import"
      ? { view: "create", mode: "import", ...scoped }
      : { view: "create", ...scoped };
  }
  const repo = params.get("repo");
  if (!repo) return null;
  const requested = params.get("tab");
  const tab: ArtifactsTab =
    requested === "commits" || requested === "tokens" || requested === "compare"
      ? requested
      : "files";
  return resolveLocation({
    ...scoped,
    repo,
    tab,
    ref: params.get("ref") ?? "",
    path: params.get("dir") ?? "",
    file: params.get("file") || null,
    plain: params.get("plain") === "1",
    commit: params.get("commit") || null,
    base: params.get("base") ?? "",
    head: params.get("head") ?? "",
    compareMode: params.get("mode") === "commit" ? "commit" : "branch",
  });
}

/** True when two locations show the same place. */
export function sameLocation(
  a: ArtifactsLocation | null,
  b: ArtifactsLocation | null,
): boolean {
  return formatLocation(a) === formatLocation(b);
}

export function parentPath(path: string): string {
  return path.split("/").slice(0, -1).join("/");
}

export function joinPath(folder: string, name: string): string {
  return folder ? `${folder}/${name}` : name;
}

export function baseName(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

export function plainTextUrl(data: ArtifactsFile) {
  return URL.createObjectURL(
    new Blob([data.file.contents], { type: "text/plain;charset=utf-8" }),
  );
}

/** @internal Saves a file from its raw URL, or its text. */
export function downloadFile(data: ArtifactsFile) {
  const name = baseName(data.path);
  const url = data.url ?? plainTextUrl(data);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  // Cross-origin hosts can ignore download. Keep the repository page intact.
  if (anchor.protocol === "http:" || anchor.protocol === "https:") {
    if (anchor.origin !== window.location.origin) {
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
    }
  }
  anchor.click();
  if (!data.url) URL.revokeObjectURL(url);
}

/** A fuzzy token matches in order, within one filename. Folder terms stay literal. */
function subsequence(name: string, word: string, positions?: Set<number>) {
  if (word.length < 2) return false;
  let at = -1;
  for (const character of word) {
    at = name.indexOf(character, at + 1);
    if (at === -1) return false;
  }
  if (positions) {
    // Walk backwards from the first possible end for a tighter match.
    for (const character of Array.from(word).reverse()) {
      at = name.lastIndexOf(character, at);
      positions.add(at--);
    }
  }
  return true;
}

/** Highlight literal words and the letters that matched a filename abbreviation. */
export function matchPositions(text: string, query: string, fuzzy: boolean) {
  const lower = text.toLowerCase();
  const result = new Set<number>();
  for (const word of query.toLowerCase().split(/\s+/).filter(Boolean)) {
    const start = lower.indexOf(word);
    if (start >= 0) {
      for (let i = start; i < start + word.length; i++) result.add(i);
    } else if (fuzzy) subsequence(lower, word, result);
  }
  return result;
}

/** Exact filenames and literal matches outrank abbreviations. Recency breaks ties. */
export function findPaths(
  paths: readonly string[],
  query: string,
  recent: readonly string[] = [],
): string[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const matches: { path: string; rank: number; recent: number }[] = [];
  for (const path of paths) {
    const lower = path.toLowerCase();
    const name = baseName(lower);
    let rank = name === words[0] ? 0 : name.startsWith(words[0]!) ? 1 : 2;
    for (const word of words) {
      if (name.includes(word)) continue;
      if (lower.includes(word)) rank = Math.max(rank, 3);
      else if (subsequence(name, word)) rank = 4;
      else {
        rank = -1;
        break;
      }
    }
    if (rank < 0) continue;
    const index = recent.indexOf(path);
    matches.push({ path, rank, recent: index < 0 ? recent.length : index });
  }
  matches.sort(
    (a, b) =>
      a.rank - b.rank ||
      a.recent - b.recent ||
      a.path.length - b.path.length ||
      (a.path < b.path ? -1 : 1),
  );
  return matches.map((match) => match.path);
}

export const isReadme = (name: string) =>
  /^readme(\.(md|markdown|txt))?$/i.test(name);

/** The first README in this folder, if present. */
export function findReadme(
  entries: readonly ArtifactsTreeEntry[] | undefined,
): ArtifactsTreeEntry | undefined {
  return entries?.find(
    (entry) => entry.type === "blob" && isReadme(entry.name),
  );
}

export function fileByteSize(file: ArtifactsFile): number {
  return file.size ?? new Blob([file.file.contents]).size;
}

/** Text split into lines, without the empty line a trailing newline adds. */
export function splitLines(text: string): string[] {
  const lines = text.split("\n");
  if (lines.length > 1 && lines[lines.length - 1] === "") lines.pop();
  return lines;
}

/** Match splitLines without allocating an array for every line of a large file. */
export function countLines(text: string): number {
  let count = 1;
  let newline = text.indexOf("\n");
  while (newline !== -1 && newline < text.length - 1) {
    count++;
    newline = text.indexOf("\n", newline + 1);
  }
  return count;
}

/** ISO 8601 or Unix seconds, as milliseconds. */
export function toMillis(time: string | number): number {
  return typeof time === "number" ? time * 1000 : Date.parse(time);
}

/** How long ago a time was, in words. `now` is for tests. */
export function timeAgo(time: string | number, now = Date.now()): string {
  const ms = toMillis(time);
  if (Number.isNaN(ms)) return "";
  const seconds = Math.max(0, Math.round((now - ms) / 1000));
  if (seconds < 45) return "just now";
  const units: [number, string][] = [
    [60, "minute"],
    [3600, "hour"],
    [86400, "day"],
    [2592000, "month"],
    [31536000, "year"],
  ];
  let label = "";
  for (const [size, unit] of units) {
    if (seconds >= size * 0.75) {
      const n = Math.max(1, Math.round(seconds / size));
      label = `${n} ${unit}${n === 1 ? "" : "s"} ago`;
    }
  }
  return label;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export const shortHash = (hash: string) => hash.slice(0, 7);

const FULL_HASH = /^[0-9a-f]{40}$/i;

/** A ref for display: commit hashes shortened, names as they are. */
export const refLabel = (ref: string) =>
  FULL_HASH.test(ref)
    ? shortHash(ref)
    : ref.replace(/^refs\/(heads|tags)\//, "");

/** The first line of a commit message; `fallback` when it is empty. */
export const subject = (message: string, fallback = "(no message)") =>
  message.split("\n", 1)[0] || fallback;

/** A commit message without its first line. */
export const messageBody = (message: string) =>
  message.split("\n").slice(1).join("\n").trim();

/** POSIX shell single quotes: nothing inside is expanded. */
export function shellQuote(value: string): string {
  return `'${value.replaceAll("'", `'\\''`)}'`;
}

/** `remote` when it is an HTTPS URL, else `null`: it goes into commands people paste into a shell. */
export function httpsRemote(remote: string | undefined): string | null {
  if (!remote || !/^https:\/\/[^/?#]/i.test(remote) || /[\\\s]/.test(remote))
    return null;
  try {
    const url = new URL(remote);
    return url.protocol === "https:" && !url.username && !url.password
      ? remote
      : null;
  } catch {
    return null;
  }
}

/**
 * The default clone command. When `token` is given, `git` puts
 * `token.plaintext` in a one-off header scoped to the remote's host so it is
 * not written to `.git/config`; without a token it reads `$ARTIFACTS_TOKEN`.
 */
export function defaultCloneCommands({
  remote,
  token,
}: ArtifactsCloneInput): ArtifactsCloneCommands {
  const origin = new URL(remote).origin;
  const header = token
    ? shellQuote(
        `http.${origin}/.extraHeader=Authorization: Bearer ${token.plaintext}`,
      )
    : `${shellQuote(`http.${origin}/.extraHeader=Authorization: Bearer `)}"$ARTIFACTS_TOKEN"`;
  return { git: `git -c ${header} clone ${shellQuote(remote)}` };
}

/** Repository names: a letter or digit, then letters, digits, `.`, `_` or `-`. */
export const NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
/** The API's limits (`maxLength` in `POST /repos` and `/fork`). */
export const NAME_MAX_LENGTH = 256;
export const DESCRIPTION_MAX_LENGTH = 1024;
