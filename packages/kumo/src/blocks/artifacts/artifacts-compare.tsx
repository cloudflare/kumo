import { ArrowLeftIcon, GitDiffIcon } from "@phosphor-icons/react";
import { useRef, useState, type ReactNode } from "react";
import { Badge } from "../../components/badge";
import { Tabs } from "../../components/tabs";
import { cn } from "../../utils/cn";
import { ArtifactsCommitRow } from "./artifacts-commits";
import {
  useArrivalFocus,
  useArtifactsCompare,
  useArtifactsView,
} from "./artifacts-context";
import {
  ArtifactsDiffBrowser,
  ArtifactsDiffToolbar,
  type ArtifactsDiffListHandle,
} from "./artifacts-diff";
import { ArtifactsRefPicker } from "./artifacts-repo-browser";
import {
  ArtifactsEmpty,
  ArtifactsSkeletonRows,
  ArtifactsSkeletonShape,
  ArtifactsSkeletonText,
  LIST_CLASSES,
  resourceState,
  ROW_CLASSES,
  SKELETON_WIDTHS,
  staleError,
  statusOf,
} from "./artifacts-shared";
import type { ArtifactsDiffMode, ArtifactsError } from "./artifacts-types";

/**
 * What the SDK's `compare` rejects with when there is nothing to compare,
 * such as in a repository with no commits: an empty state, not an error.
 */
function isNothingToCompare(error: ArtifactsError) {
  return (
    error.code === "NOT_FOUND" ||
    error.code === 404 ||
    /nothing to compare/i.test(error.message)
  );
}

function CompareSkeleton() {
  return (
    <div className="p-4">
      <ArtifactsSkeletonText size="sm" width={100} className="mb-3 w-48" />
      <ArtifactsSkeletonRows
        count={4}
        row={(index) => (
          <div className={ROW_CLASSES}>
            <ArtifactsSkeletonShape
              className="size-4 rounded-sm"
              delay={index * 0.08}
            />
            <ArtifactsSkeletonText
              width={SKELETON_WIDTHS[index]!}
              delay={index * 0.08}
              className="flex-1"
            />
          </div>
        )}
      />
    </div>
  );
}

/** A tab's count. `more` when limits left out an unknown number. */
function CountBadge({
  count,
  more = false,
}: {
  count: number;
  more?: boolean;
}) {
  return (
    <Badge variant="secondary">
      {count.toLocaleString("en-US")}
      {more && "+"}
    </Badge>
  );
}

export type ArtifactsCompareProps = { className?: string };

/**
 * Compare two branches, tags or commits using base and compare pickers.
 * Shows changes since the merge base (`base...head`, with commits only on the
 * compare side) as diffs with a file tree beside them on wide screens. Reads
 * `compare`.
 */
export function ArtifactsCompare({ className }: ArtifactsCompareProps) {
  const { location, labels, navigate, repoState } = useArtifactsView();
  const compare = useArtifactsCompare();
  const [view, setView] = useState<"files" | "commits">("files");
  const [mode, setMode] = useState<ArtifactsDiffMode>("split");
  const [anyExpanded, setAnyExpanded] = useState(true);
  const diffs = useRef<ArtifactsDiffListHandle>(null);
  const status = statusOf(compare);
  const focus = useArrivalFocus(status !== "loading" || !compare);
  if (location?.tab !== "compare") return null;
  const base = location.base ?? "";
  const head = location.head ?? "";
  const go = (next: Partial<{ base: string; head: string }>) =>
    navigate(
      {
        repo: location.repo,
        ref: location.ref,
        tab: "compare",
        base,
        head,
        ...next,
      },
      { focus: false },
    );

  const empty = (description: string) => (
    <ArtifactsEmpty
      icon={<GitDiffIcon size={32} aria-hidden />}
      title={labels.compareEmpty}
      description={description}
    />
  );

  const data = compare?.data;
  let body: ReactNode;
  if (repoState.isEmptyRepo) body = empty(labels.compareNothingHint);
  else if (!compare) body = empty(labels.compareEmptyHint);
  else if (!data && compare.error && isNothingToCompare(compare.error)) {
    body = empty(labels.compareNothingHint);
  } else if (!data) {
    body = resourceState(compare, {
      title: labels.compareFailed,
      skeleton: <CompareSkeleton />,
    });
  } else {
    const commits = data.commits;
    if (!data.files.length && !commits?.length && !data.truncated) {
      body = empty(labels.compareEmptyHint);
    } else {
      const shown = commits && view === "commits" ? "commits" : "files";
      const tabs = commits ? (
        <Tabs
          variant="underline"
          size="sm"
          aria-label={labels.compareViews}
          listClassName="h-10 border-b-0 pt-2"
          value={shown}
          onValueChange={(value) =>
            setView(value === "commits" ? "commits" : "files")
          }
          tabs={[
            {
              value: "files",
              className: "text-kumo-default",
              label: (
                <span className="inline-flex items-center gap-1.5">
                  {labels.compareFiles}
                  <CountBadge
                    count={data.files.length + (data.omittedFiles ?? 0)}
                    more={Boolean(data.truncated && !data.omittedFiles)}
                  />
                </span>
              ),
            },
            {
              value: "commits",
              className: "text-kumo-default",
              label: (
                <span className="inline-flex items-center gap-1.5">
                  {labels.compareCommits}
                  <CountBadge count={commits.length} />
                </span>
              ),
            },
          ]}
        />
      ) : undefined;
      body = (
        <>
          {staleError(compare, labels.compareFailed)}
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
            leading={tabs}
            hideControls={shown !== "files"}
          />
          {shown === "commits" && commits ? (
            <section
              aria-label={labels.commitsAhead(commits.length)}
              className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain"
            >
              <ul className={LIST_CLASSES} data-artifacts-rows="">
                {commits.map((commit) => (
                  <li key={commit.hash}>
                    <ArtifactsCommitRow commit={commit} />
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            <section
              aria-label={labels.changedFiles}
              className="flex min-h-0 flex-1 flex-col"
            >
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
          )}
        </>
      );
    }
  }

  return (
    <div
      {...focus}
      data-artifacts-part="compare"
      data-status={repoState.isEmptyRepo || !compare ? "empty" : status}
      className={cn(
        "flex min-h-0 flex-1 flex-col text-pretty outline-none",
        className,
      )}
    >
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-kumo-hairline px-4 py-2">
        <ArtifactsRefPicker
          label={labels.compareBase}
          value={base}
          onValueChange={(ref) => go({ base: ref })}
          className="w-auto max-w-64 min-w-32"
        />
        <ArrowLeftIcon
          aria-hidden
          className="size-3.5 shrink-0 text-kumo-subtle"
        />
        <ArtifactsRefPicker
          label={labels.compareHead}
          value={head}
          onValueChange={(ref) => go({ head: ref })}
          className="w-auto max-w-64 min-w-32"
        />
      </div>
      {body}
    </div>
  );
}
