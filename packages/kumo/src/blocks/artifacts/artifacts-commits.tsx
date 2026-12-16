import {
  ArrowClockwiseIcon,
  ArrowLeftIcon,
  CodeIcon,
  GitCommitIcon,
} from "@phosphor-icons/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Badge } from "../../components/badge";
import { buttonVariants } from "../../components/button";
import { Link } from "../../components/link";
import { cn } from "../../utils/cn";
import { useAuthor, type ArtifactsShownAuthor } from "./artifacts-authors";
import {
  ArtifactsLink,
  useArrivalFocus,
  useArtifactsCommitDiff,
  useArtifactsView,
} from "./artifacts-context";
import {
  ArtifactsDiffBrowser,
  ArtifactsDiffToolbar,
  type ArtifactsDiffListHandle,
} from "./artifacts-diff";
import {
  ArtifactsEmpty,
  ArtifactsErrorState,
  ArtifactsFileLabel,
  ArtifactsSkeletonRows,
  ArtifactsSkeletonShape,
  ArtifactsSkeletonText,
  ArtifactsListFooter,
  LIST_CLASSES,
  onRowKeyDown,
  resourceState,
  ROW_CLASSES,
  SKELETON_WIDTHS,
  staleError,
  staleListError,
  statusOf,
} from "./artifacts-shared";
import type { ArtifactsResource } from "./artifacts-data";
import type {
  ArtifactsChangedFile,
  ArtifactsCommit,
  ArtifactsCommitDiff,
  ArtifactsDiffMode,
  ArtifactsPerson,
} from "./artifacts-types";
import { messageBody, shortHash, subject, toMillis } from "./artifacts-utils";

// =============================================================================
// Author: avatar, name, inline role
// =============================================================================

/** Two letters fit from 24px; smaller avatars show one, and the colour tells people apart. */
function initialsOf(name: string, size: number) {
  const words = name.trim().split(/\s+/);
  const first = words[0]?.[0] ?? "";
  const last =
    words.length > 1 && size >= 24 ? (words[words.length - 1]?.[0] ?? "") : "";
  return (first + last).toUpperCase() || "?";
}

/**
 * Badge's colour pairs, without red (it reads as an error). The same email
 * always gets the same one, so people are easy to tell apart in a list.
 */
const INITIALS_COLORS = [
  "bg-kumo-badge-blue text-white",
  "bg-kumo-badge-green text-white",
  "bg-kumo-badge-purple text-white",
  "bg-kumo-badge-teal text-white",
  "bg-kumo-badge-orange text-black",
];

function colorFor(email: string) {
  let hash = 0;
  for (const char of email.trim().toLowerCase()) {
    hash = (hash * 31 + char.charCodeAt(0)) | 0;
  }
  return INITIALS_COLORS[Math.abs(hash) % INITIALS_COLORS.length];
}

/** Photos this page has shown, so a remounted avatar shows its photo at once. */
const shownPhotos = new Set<string>();

/**
 * Whether `src` has loaded. Like Base UI's Avatar, the photo loads off
 * screen and replaces the fallback only once it has, so a slow or broken
 * URL never shows an empty circle.
 */
function usePhotoLoaded(src: string | undefined) {
  const [loaded, setLoaded] = useState<string | null>(null);
  useEffect(() => {
    if (!src || shownPhotos.has(src)) return undefined;
    let live = true;
    const image = new Image();
    const onLoad = () => {
      shownPhotos.add(src);
      if (live) setLoaded(src);
    };
    image.referrerPolicy = "no-referrer";
    image.addEventListener("load", onLoad);
    image.src = src;
    return () => {
      live = false;
      image.removeEventListener("load", onLoad);
    };
  }, [src]);
  return Boolean(src && (loaded === src || shownPhotos.has(src)));
}

function AvatarView({
  person,
  author,
  size,
  label,
  className,
}: {
  person: ArtifactsPerson;
  author: ArtifactsShownAuthor;
  size: number;
  /** The accessible name; without it the avatar is hidden from assistive tech. */
  label?: string | undefined;
  className?: string | undefined;
}) {
  const photo = usePhotoLoaded(author.avatarUrl);
  return (
    <span
      {...(label
        ? { role: "img", "aria-label": label }
        : { "aria-hidden": true })}
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-sm font-semibold ring-1 ring-kumo-line",
        colorFor(person.email),
        className,
      )}
      // Never under 10px, so the initials stay readable.
      style={{
        width: size,
        height: size,
        fontSize: Math.max(10, Math.round(size * 0.45)),
      }}
    >
      {initialsOf(author.name, size)}
      {photo && (
        <img
          src={author.avatarUrl}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute inset-0 size-full object-cover transition-opacity duration-150 motion-reduce:transition-none starting:opacity-0"
        />
      )}
    </span>
  );
}

/**
 * A rounded square showing the author's photo or initials in a colour
 * picked from their email. Reads `getAuthor` and
 * `loadAuthors`. Named for screen readers; `AuthorLabel` shows the name.
 */
export function ArtifactsAvatar({
  person,
  size = 18,
  decorative = false,
  className,
}: {
  person: ArtifactsPerson;
  /** Pixels. Default 18. */
  size?: number;
  /** Hide from assistive tech when an enclosing link already names the control. */
  decorative?: boolean;
  className?: string | undefined;
}) {
  const author = useAuthor(person);
  return (
    <AvatarView
      person={person}
      author={author}
      size={size}
      label={decorative ? undefined : author.name}
      className={className}
    />
  );
}

/**
 * Avatar, name (a link when the author has `href`) and an inline role for agents.
 */
export function ArtifactsAuthorLabel({
  person,
  size = 18,
  className,
  nameClassName,
}: {
  person: ArtifactsPerson;
  size?: number;
  className?: string | undefined;
  /** On the name and agent label, to hide them where only the avatar fits. */
  nameClassName?: string;
}) {
  const { labels } = useArtifactsView();
  const author = useAuthor(person);
  const nameClasses = "truncate font-medium text-kumo-default";
  return (
    <span
      className={cn(
        // One line tall: the avatar and agent label centre on the line
        // instead of making agent rows taller than the rest.
        "inline-flex h-lh min-w-0 items-center gap-1.5 align-middle",
        className,
      )}
    >
      {/* The name is next to it, so screen readers skip the avatar. */}
      <AvatarView person={person} author={author} size={size} />
      {author.href ? (
        <Link
          href={author.href}
          variant="current"
          title={person.email}
          className={cn(nameClasses, nameClassName)}
        >
          {author.name}
        </Link>
      ) : (
        <span className={cn(nameClasses, nameClassName)} title={person.email}>
          {author.name}
        </span>
      )}
      {author.agent && (
        <span
          data-artifacts-agent=""
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 text-xs text-kumo-subtle",
            nameClassName,
          )}
        >
          <span aria-hidden>·</span>
          {labels.agent}
        </span>
      )}
    </span>
  );
}

// =============================================================================
// Commits: the history
// =============================================================================

export type ArtifactsCommitsProps = { className?: string };

/** History at the current ref, newest first, with Load more. Reads `commits`. */
export function ArtifactsCommits({ className }: ArtifactsCommitsProps) {
  const { queries, location, labels } = useArtifactsView();
  const commits = queries.commits;
  const status = statusOf(commits, (data) => data.items.length === 0);
  const focus = useArrivalFocus(status !== "loading");
  if (!location) return null;
  const items = commits?.data?.items;

  const body: ReactNode =
    commits?.error && !items?.length ? (
      <ArtifactsErrorState
        title={labels.loadCommitsFailed}
        error={commits.error}
        onRetry={commits.retry}
        retrying={commits.isFetching}
      />
    ) : (
      (resourceState(commits, {
        title: labels.loadCommitsFailed,
        skeleton: <ArtifactsSkeletonRows count={8} row={CommitRowSkeleton} />,
      }) ??
      (items?.length === 0 ? (
        <ArtifactsEmpty
          icon={<GitCommitIcon size={32} />}
          title={labels.noCommits}
          description={labels.noCommitsHint}
        />
      ) : (
        <>
          {staleListError(commits, labels.loadCommitsFailed)}
          <ul className={LIST_CLASSES} data-artifacts-rows="">
            {items?.map((commit) => (
              <li key={commit.hash}>
                <ArtifactsCommitRow commit={commit} />
              </li>
            ))}
          </ul>
          <ArtifactsListFooter
            list={commits}
            title={labels.loadMoreCommitsFailed}
            retryLabel={labels.retryCommits}
            retryIcon={<ArrowClockwiseIcon aria-hidden />}
          />
        </>
      )))
    );

  return (
    <div
      {...focus}
      data-artifacts-part="commits"
      data-status={status}
      className={cn("text-pretty outline-none", className)}
    >
      {body}
    </div>
  );
}

/** CommitRow's loading look: subject, author and time, hash, Browse files. */
function CommitRowSkeleton(index: number) {
  const width = SKELETON_WIDTHS[index % SKELETON_WIDTHS.length]!;
  const delay = index * 0.08;
  return (
    <div className={ROW_CLASSES}>
      <span className="grid min-w-0 flex-1 gap-0.5">
        <ArtifactsSkeletonText width={width} delay={delay} />
        <span className="flex min-w-0 items-center gap-1.5 text-xs">
          <ArtifactsSkeletonShape className="size-4 rounded-sm" delay={delay} />
          <ArtifactsSkeletonText
            size="xs"
            width={100}
            delay={delay}
            className="w-40 max-w-full"
          />
        </span>
      </span>
      <ArtifactsSkeletonText
        size="xs"
        width={100}
        delay={delay}
        className="w-14 shrink-0 @max-[640px]/artifacts:hidden"
      />
      <ArtifactsSkeletonShape
        className="size-6.5 rounded-md @max-[640px]/artifacts:hidden"
        delay={delay}
      />
    </div>
  );
}

/** One commit in a list: subject, author, time, hash and Browse files. */
export function ArtifactsCommitRow({ commit }: { commit: ArtifactsCommit }) {
  const { location, labels } = useArtifactsView();
  if (!location) return null;
  const short = shortHash(commit.hash);
  const committed = toMillis(commit.committedAt);
  return (
    <div className={ROW_CLASSES}>
      <span className="grid min-w-0 flex-1 gap-0.5">
        <ArtifactsLink
          to={{
            repo: location.repo,
            ref: location.ref,
            tab: "commits",
            commit: commit.hash,
          }}
          data-artifacts-row=""
          onKeyDown={onRowKeyDown}
          // Phones wrap the message to two lines instead of cutting it short.
          className="max-w-full justify-self-start truncate font-medium text-kumo-default hover:underline focus-visible:underline focus-visible:outline-none @max-[640px]/artifacts:line-clamp-2 @max-[640px]/artifacts:whitespace-normal"
        >
          {subject(commit.message, labels.noMessage)}
        </ArtifactsLink>
        <span className="flex min-w-0 items-center gap-1.5 text-xs text-kumo-subtle">
          <ArtifactsAuthorLabel person={commit.author} size={16} />
          {Number.isFinite(committed) && (
            <span className="inline-flex shrink-0 items-center gap-1.5 @max-[640px]/artifacts:hidden">
              <span aria-hidden>·</span>
              <time
                dateTime={new Date(committed).toISOString()}
                suppressHydrationWarning
              >
                {labels.timeAgo(committed)}
              </time>
            </span>
          )}
        </span>
      </span>
      {/* Phones give the author the room; the commit view has both. */}
      <span
        className="shrink-0 font-mono text-xs text-kumo-subtle @max-[640px]/artifacts:hidden"
        title={commit.hash}
      >
        {short}
      </span>
      <ArtifactsLink
        to={{ repo: location.repo, ref: commit.hash }}
        aria-label={labels.browseFilesAt(short)}
        title={labels.browseFilesAt(short)}
        className={cn(
          buttonVariants({
            size: "sm",
            shape: "square",
            variant: "ghost",
          }),
          "@max-[640px]/artifacts:hidden",
        )}
      >
        <CodeIcon aria-hidden />
      </ArtifactsLink>
    </div>
  );
}

/** CommitView's loading look for the message: subject and author line. */
function CommitMetaSkeleton() {
  return (
    <div className="grid gap-1.5 border-b border-kumo-hairline px-4 pt-1.5 pb-3.5">
      <ArtifactsSkeletonText
        size="base"
        width={100}
        className="w-80 max-w-full"
      />
      <span className="flex h-lh items-center gap-1 text-xs">
        <ArtifactsSkeletonShape className="size-[18px] rounded-sm" />
        <ArtifactsSkeletonText
          size="xs"
          width={100}
          className="w-56 max-w-full"
        />
      </span>
    </div>
  );
}

/** CommitView's loading look for the files: a count, then a few rows. */
function CommitFilesSkeleton() {
  return (
    <>
      <div className="flex min-h-10 items-center border-b border-kumo-hairline bg-kumo-elevated px-4 text-xs">
        <ArtifactsSkeletonText size="xs" width={100} className="w-24" />
      </div>
      <ArtifactsSkeletonRows
        count={3}
        row={(index) => (
          <div className={ROW_CLASSES}>
            <ArtifactsSkeletonShape
              className="h-5 w-16 rounded-full"
              delay={index * 0.08}
            />
            <ArtifactsSkeletonText
              width={SKELETON_WIDTHS[index]! / 2}
              delay={index * 0.08}
              className="flex-1"
            />
          </div>
        )}
      />
    </>
  );
}

// =============================================================================
// CommitView: one commit
// =============================================================================

const STATUS_BADGE = {
  added: "success",
  modified: "warning",
  deleted: "error",
  renamed: "info",
} as const;

export type ArtifactsCommitViewProps = { className?: string };

/**
 * One commit: its message, author, date and parent, then what it changed.
 * With the root's `commitDiff` loader, the changes show as diffs (Unified
 * or Split, with a file list beside them on wide screens). Without it,
 * `commit.files` shows as a list of paths. Reads `commit` and `commitDiff`.
 */
export function ArtifactsCommitView({ className }: ArtifactsCommitViewProps) {
  const { queries, location, labels, hasCommitDiff } = useArtifactsView();
  const diff = useArtifactsCommitDiff(hasCommitDiff);
  const paths = queries.commit;
  // With diffs, the diff decides when the view is ready; the path-only
  // commit may still fill in the message sooner.
  const status = hasCommitDiff ? statusOf(diff) : statusOf(paths);
  const focus = useArrivalFocus(
    status !== "loading" || !(hasCommitDiff ? diff : paths),
  );
  if (!location?.commit) return null;
  const detail = (hasCommitDiff ? diff?.data : undefined) ?? paths?.data;
  const hash = detail?.commit.hash ?? location.commit;
  const back = {
    repo: location.repo,
    ref: location.ref,
    tab: "commits" as const,
  };

  const header = (
    <div className="flex shrink-0 flex-wrap items-center gap-2 px-4 pt-3">
      <ArtifactsLink
        to={back}
        className="inline-flex min-h-7 items-center gap-1.5 text-sm text-kumo-link hover:underline"
      >
        <ArrowLeftIcon size={14} aria-hidden />
        {labels.allCommits}
      </ArtifactsLink>
      <span className="flex-1" />
      <span className="font-mono text-xs text-kumo-subtle" title={hash}>
        {shortHash(hash)}
      </span>
      <ArtifactsLink
        to={{ repo: location.repo, ref: hash }}
        className={buttonVariants({ size: "sm" })}
      >
        {labels.browseFiles}
      </ArtifactsLink>
    </div>
  );

  let body: ReactNode = null;
  if (!detail) {
    const skeleton = (
      <>
        <CommitMetaSkeleton />
        <CommitFilesSkeleton />
      </>
    );
    body = hasCommitDiff
      ? resourceState(diff, { title: labels.loadDiffFailed, skeleton })
      : resourceState(paths, { title: labels.loadCommitFailed, skeleton });
  } else {
    const parent = detail.parent?.hash ?? detail.commit.parents?.[0];
    body = (
      <>
        <CommitMeta
          commit={detail.commit}
          parent={parent}
          parentMissing={Boolean(detail.parentMissing)}
        />
        {hasCommitDiff ? (
          diff?.data ? (
            <CommitDiffFiles resource={diff} hash={hash} parent={parent} />
          ) : (
            resourceState(diff, {
              title: labels.loadDiffFailed,
              skeleton: <CommitFilesSkeleton />,
            })
          )
        ) : (
          paths?.data && (
            <CommitPathFiles
              hash={hash}
              parent={parent}
              files={paths.data.files}
              truncated={Boolean(paths.data.truncated)}
              omittedFiles={paths.data.omittedFiles}
            />
          )
        )}
      </>
    );
  }

  return (
    <div
      {...focus}
      data-artifacts-part="commit-view"
      data-status={status}
      className={cn(
        "flex min-h-0 flex-1 flex-col text-pretty outline-none",
        className,
      )}
    >
      {header}
      {body}
    </div>
  );
}

/** The commit's subject, message, author, date and parent. */
function CommitMeta({
  commit,
  parent,
  parentMissing,
}: {
  commit: ArtifactsCommit;
  parent: string | undefined;
  parentMissing: boolean;
}) {
  const { location, labels } = useArtifactsView();
  if (!location) return null;
  const text = messageBody(commit.message);
  const committed = toMillis(commit.committedAt);
  const validCommitted = Number.isFinite(committed);
  return (
    <div className="grid shrink-0 grid-cols-1 gap-1.5 border-b border-kumo-hairline px-4 pt-1.5 pb-3.5">
      <h3
        className="m-0 text-base font-semibold break-words text-kumo-default outline-none"
        tabIndex={-1}
        data-artifacts-focus=""
      >
        {subject(commit.message, labels.noMessage)}
      </h3>
      {text && (
        <pre className="m-0 font-sans text-sm break-words whitespace-pre-wrap text-kumo-subtle">
          {text}
        </pre>
      )}
      <span className="flex flex-wrap items-center gap-x-1 gap-y-1.5 text-xs text-kumo-subtle">
        <ArtifactsAuthorLabel person={commit.author} size={18} />
        <span className="flex flex-wrap items-center gap-1 @max-[640px]/artifacts:basis-full">
          {validCommitted ? (
            <time
              dateTime={new Date(committed).toISOString()}
              title={new Date(committed).toLocaleString()}
              suppressHydrationWarning
            >
              {labels.committed(labels.timeAgo(committed))}
            </time>
          ) : (
            <span>{String(commit.committedAt)}</span>
          )}
          <span aria-hidden>·</span>
          {parentMissing ? (
            <span>{labels.parentMissing}</span>
          ) : parent ? (
            <span>
              {labels.parent}{" "}
              <ArtifactsLink
                to={{
                  repo: location.repo,
                  ref: location.ref,
                  tab: "commits",
                  commit: parent,
                }}
                className="font-mono text-kumo-link hover:underline"
              >
                {shortHash(parent)}
              </ArtifactsLink>
              {(commit.parents?.length ?? 0) > 1 &&
                ` +${(commit.parents?.length ?? 1) - 1}`}
            </span>
          ) : (
            <span>{labels.firstCommit}</span>
          )}
        </span>
      </span>
    </div>
  );
}

/** Says the list is too long to show, and offers the files at the commit instead. */
function TooManyFiles({ hash }: { hash: string }) {
  const { location, labels } = useArtifactsView();
  if (!location) return null;
  return (
    <section aria-label={labels.tooManyFilesChanged}>
      <ArtifactsEmpty
        icon={<GitCommitIcon size={32} aria-hidden />}
        title={labels.tooManyFilesChanged}
        contents={
          <ArtifactsLink
            to={{ repo: location.repo, ref: hash }}
            button={{ size: "sm", variant: "secondary" }}
          >
            {labels.browseFilesAt(shortHash(hash))}
          </ArtifactsLink>
        }
      />
    </section>
  );
}

/** The commit's diffs, from `commitDiff`. */
function CommitDiffFiles({
  resource,
  hash,
  parent,
}: {
  resource: ArtifactsResource<ArtifactsCommitDiff>;
  hash: string;
  parent: string | undefined;
}) {
  const { labels } = useArtifactsView();
  const [mode, setMode] = useState<ArtifactsDiffMode>("split");
  const [anyExpanded, setAnyExpanded] = useState(true);
  const diffs = useRef<ArtifactsDiffListHandle>(null);
  const data = resource.data;
  if (!data) return null;
  // Nothing to diff: the same honest notes as the path list.
  if (data.files.length === 0) {
    return (
      <CommitPathFiles
        hash={hash}
        parent={parent}
        files={[]}
        truncated={Boolean(data.truncated)}
        omittedFiles={data.omittedFiles}
      />
    );
  }
  return (
    <section
      aria-label={labels.changedFiles}
      className="flex min-h-0 flex-1 flex-col"
    >
      {staleError(resource, labels.loadDiffFailed)}
      <ArtifactsDiffToolbar
        files={data.files}
        stats={data.stats}
        truncated={data.truncated}
        omittedFiles={data.omittedFiles}
        mode={mode}
        onModeChange={setMode}
        anyExpanded={anyExpanded}
        onExpandAll={() => diffs.current?.expandAll()}
        onCollapseAll={() => diffs.current?.collapseAll()}
      />
      <ArtifactsDiffBrowser
        ref={diffs}
        files={data.files}
        stats={data.stats}
        truncated={data.truncated}
        omittedFiles={data.omittedFiles}
        mode={mode}
        onModeChange={setMode}
        hideToolbar
        onAnyExpandedChange={setAnyExpanded}
        className="flex-1"
      />
    </section>
  );
}

/**
 * The files a commit touched, by path. A truncated list says so; an empty
 * truncated list (limits left out every file) is never "no files changed".
 */
function CommitPathFiles({
  hash,
  parent,
  files,
  truncated,
  omittedFiles,
}: {
  hash: string;
  parent: string | undefined;
  files: readonly ArtifactsChangedFile[] | undefined;
  truncated: boolean;
  omittedFiles: number | undefined;
}) {
  const { labels } = useArtifactsView();
  if (files === undefined || (truncated && files.length === 0)) {
    return <TooManyFiles hash={hash} />;
  }
  const fileCount = !truncated
    ? labels.filesChanged(files.length)
    : omittedFiles
      ? labels.filesChanged(files.length + omittedFiles)
      : labels.filesChangedAtLeast(files.length);
  return (
    <section aria-label={fileCount}>
      <div className="flex min-h-10 items-center border-b border-kumo-hairline bg-kumo-elevated px-4 text-xs font-semibold text-kumo-default">
        {fileCount}
      </div>
      {truncated && (
        <p className="m-0 border-b border-kumo-hairline px-4 py-2 text-xs text-kumo-subtle">
          {labels.diffTruncated(files.length, omittedFiles)}
        </p>
      )}
      {files.length === 0 ? (
        <p className="m-0 px-4 py-6 text-center text-sm text-kumo-subtle">
          {labels.noFilesChanged}
        </p>
      ) : (
        <ul className={LIST_CLASSES} data-artifacts-rows="">
          {files.map((file) => (
            <li key={file.path}>
              <ChangedFileRow file={file} hash={hash} parent={parent} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ChangedFileRow({
  file,
  hash,
  parent,
}: {
  file: ArtifactsChangedFile;
  hash: string;
  parent: string | undefined;
}) {
  const { location, labels } = useArtifactsView();
  if (!location) return null;
  // A deleted file still exists at the parent, so open it there.
  const at = file.status === "deleted" ? parent : hash;
  const name = file.oldPath ? `${file.oldPath} → ${file.path}` : file.path;
  return (
    <div className={ROW_CLASSES}>
      <Badge variant={STATUS_BADGE[file.status]}>
        {labels.fileStatus[file.status]}
      </Badge>
      {at ? (
        <ArtifactsLink
          to={{
            repo: location.repo,
            ref: at,
            file:
              file.status === "deleted"
                ? (file.oldPath ?? file.path)
                : file.path,
          }}
          data-artifacts-row=""
          onKeyDown={onRowKeyDown}
          className="min-w-0 font-mono text-xs text-kumo-default hover:underline focus-visible:underline focus-visible:outline-none"
        >
          <ArtifactsFileLabel name={name} />
        </ArtifactsLink>
      ) : (
        <ArtifactsFileLabel className="font-mono text-xs" name={name} />
      )}
    </div>
  );
}
