import {
  WarningIcon,
  MagnifyingGlassIcon,
  WarningCircleIcon,
  XIcon,
} from "@phosphor-icons/react";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  type Ref,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Banner } from "../../components/banner";
import { Button } from "../../components/button";
import { Empty } from "../../components/empty";
import { Input } from "../../components/input";
import { InputGroup } from "../../components/input-group";
import { LayerDialog } from "../../components/layer-dialog";
import { Loader, SkeletonLine } from "../../components/loader";
import {
  findPaths,
  isAccessDenied,
  isSizeLimitError,
  matchPositions,
  quotaErrorMessage,
} from "./artifacts-utils";
import { cn } from "../../utils/cn";
import type { ArtifactsLoadedList, ArtifactsResource } from "./artifacts-data";
import { useLabels } from "./artifacts-labels";
import type { ArtifactsError, ArtifactsTreeEntry } from "./artifacts-types";

// Many rows can share a single observer. Only overflowing names need measuring.
const labelUpdates = new WeakMap<Element, () => void>();
let labelObserver: ResizeObserver | undefined;
let segmenter: Intl.Segmenter | undefined;

function shortenFilename(text: Text, space: number) {
  const name = text.data;
  const range = text.ownerDocument.createRange();
  function width(start: number, end: number) {
    range.setStart(text, start);
    range.setEnd(text, end);
    return range.getBoundingClientRect().width;
  }

  // Reserve the extension before splitting the remaining space. For compound
  // endings such as .test.tsx, .module.css and .tar.gz, keep both if possible.
  const end = name.length;
  const dot = name.lastIndexOf(".");
  const compound = dot > 0 ? name.lastIndexOf(".", dot - 1) : -1;
  let suffix = dot > 0 ? dot : end;
  if (compound > 0 && dot - compound <= 8 && width(compound, end) <= space) {
    suffix = compound;
  }

  segmenter ??= new Intl.Segmenter();
  const starts = Array.from(segmenter.segment(name), (part) => part.index);
  // Include a stem character before the dot when possible, so the
  // ellipsis and extension don't run together. Leave room for a prefix.
  const stem = starts[starts.indexOf(suffix) - 1];
  if (stem && width(stem, end) + width(0, starts[1]!) <= space) {
    suffix = stem;
  }

  // Allocate the tail first. Measure rendered glyphs instead of counting
  // characters, since fonts, tracking and emoji all affect what fits.
  const tailBudget = Math.min(
    space,
    Math.max(space * 0.6, width(suffix, end), width(starts.at(-1)!, end)),
  );
  let left = 0;
  let right = starts.length;
  while (left < right) {
    const mid = Math.floor((left + right) / 2);
    if (width(starts[mid]!, end) <= tailBudget) right = mid;
    else left = mid + 1;
  }
  const tail = starts[left] ?? end;
  const remaining = space - width(tail, end);
  right = Math.max(0, left - 1);
  left = 0;
  while (left < right) {
    const mid = Math.ceil((left + right) / 2);
    if (width(0, starts[mid]!) <= remaining) left = mid;
    else right = mid - 1;
  }
  return name.slice(0, starts[left]) + "…" + name.slice(tail);
}

/** Keep the measured text intact. Paint matches only on the visible label. */
export function MatchedText({
  text,
  query,
  filename = false,
  short,
}: {
  text: string;
  query: string;
  filename?: boolean;
  short?: string;
}) {
  if (!query.trim()) return short || text;
  const positions = matchPositions(text, query, filename);
  const visible = short || text;
  const split = short ? short.indexOf("…") : -1;
  const parts: ReactNode[] = [];
  let start = 0,
    marked = false;
  for (let i = 0; i <= visible.length; i++) {
    const index =
      split < 0 || i < split
        ? i
        : i === split
          ? -1
          : i + text.length - visible.length;
    const next = positions.has(index);
    if (next !== marked || i === visible.length) {
      const segment = visible.slice(start, i);
      parts.push(
        marked ? (
          <mark
            key={start}
            className="rounded-xs bg-kumo-warning-tint text-kumo-strong underline decoration-kumo-brand underline-offset-2"
          >
            {segment}
          </mark>
        ) : (
          segment
        ),
      );
      start = i;
      marked = next;
    }
  }
  return <>{parts}</>;
}

/** A filename with a single middle ellipsis. The full text remains accessible. */
export function ArtifactsFileLabel({
  name,
  query = "",
  className,
}: {
  name: string;
  query?: string;
  className?: string;
}) {
  const box = useRef<HTMLSpanElement>(null);
  const full = useRef<HTMLSpanElement>(null);
  const ellipsis = useRef<HTMLSpanElement>(null);
  const [short, setShort] = useState("");

  useLayoutEffect(() => {
    const element = box.current;
    const source = full.current;
    const dots = ellipsis.current;
    if (!element || !source || !dots || typeof ResizeObserver === "undefined")
      return undefined;
    const update = () => {
      const available = element.getBoundingClientRect().width;
      const text = source.firstChild;
      if (!available || !(text instanceof Text)) return;
      setShort(
        source.getBoundingClientRect().width <= available
          ? ""
          : shortenFilename(
              text,
              available - dots.getBoundingClientRect().width - 1,
            ),
      );
    };
    labelObserver ??= new ResizeObserver((entries) => {
      const updates = new Set(
        entries.map(({ target }) => labelUpdates.get(target)),
      );
      for (const refresh of updates) refresh?.();
    });
    // The unshortened span keeps intrinsic sizing stable when the panel
    // grows, and also reports late font loads and weight changes.
    for (const node of [element, source]) {
      labelUpdates.set(node, update);
      labelObserver.observe(node);
    }
    return () => {
      for (const node of [element, source]) {
        labelObserver?.unobserve(node);
        labelUpdates.delete(node);
      }
    };
  }, [name]);

  return (
    <span
      ref={box}
      className={cn(
        "relative flex min-w-0 justify-end overflow-hidden whitespace-pre",
        className,
      )}
      title={short ? name : undefined}
    >
      <span
        ref={full}
        className={cn(
          "me-auto w-max shrink-0",
          (short || query) && "opacity-0",
        )}
      >
        {name}
      </span>
      <span
        ref={ellipsis}
        aria-hidden
        className="invisible absolute top-0 left-0 w-max after:content-['…']"
      />
      {(short || query) && (
        <span
          aria-hidden
          data-artifacts-part={short ? "short-filename" : "matched-filename"}
          className="pointer-events-none absolute inset-y-0 right-0 w-max min-w-full text-left select-none"
        >
          <MatchedText text={name} short={short} query={query} filename />
        </span>
      )}
    </span>
  );
}

/** For public text only. A browser may hide the API or deny the write. */
export function useCopyText(text: string) {
  const labels = useLabels();
  const [result, setResult] = useState<"copied" | "manual">();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(text);
      setResult("copied");
      timer.current = setTimeout(() => setResult(undefined), 1600);
    } catch {
      setResult("manual");
    }
  };
  return {
    copy,
    copied: result === "copied",
    resetCopy: () => setResult(undefined),
    fallback: (
      <LayerDialog
        open={result === "manual"}
        onOpenChange={(open) => !open && setResult(undefined)}
      >
        <LayerDialog.Content
          size="sm"
          initialFocus={input}
          closeLabel={labels.close}
        >
          <LayerDialog.Title>{labels.copyFailed}</LayerDialog.Title>
          <LayerDialog.Body>
            <Input
              ref={input}
              aria-label={labels.copyFailed}
              readOnly
              value={text}
              onFocus={(event) => event.currentTarget.select()}
              className="w-full font-mono"
            />
          </LayerDialog.Body>
        </LayerDialog.Content>
      </LayerDialog>
    ),
  };
}

export const HEADER_CLASSES =
  "flex flex-wrap items-center gap-3 border-b border-kumo-hairline px-4 py-3";
export const TITLE_CLASSES =
  "m-0 flex min-w-0 items-center gap-2 text-base font-semibold text-kumo-default";
export const FOOTER_CLASSES =
  "flex justify-center border-t border-kumo-hairline p-2.5";

export type ArtifactsStatus = "loading" | "error" | "empty" | "ready";

export function statusOf<T>(
  resource: ArtifactsResource<T> | undefined,
  isEmpty: (data: T) => boolean = () => false,
): ArtifactsStatus {
  if (resource?.data !== undefined)
    return isEmpty(resource.data) ? "empty" : "ready";
  if (resource?.error) return "error";
  return "loading";
}

export function ArtifactsLoading({
  label,
  className,
}: {
  /** Read by screen readers and shown under the spinner. */
  label?: string | undefined;
  className?: string | undefined;
}) {
  const labels = useLabels();
  return (
    <output
      className={cn(
        "flex flex-col items-center gap-2 px-5 py-9 text-sm text-pretty text-kumo-subtle",
        className,
      )}
    >
      <Loader />
      <span>{label ?? labels.loading}</span>
    </output>
  );
}

// =============================================================================
// Skeletons: each view's loading look, sized like its real rows
// =============================================================================

const TEXT_SIZE = { xs: "text-xs", sm: "text-sm", base: "text-base" } as const;

/** Widths (percent) that repeat down a skeleton list, so rows don't all match. */
export const SKELETON_WIDTHS = [62, 45, 74, 52, 68, 38, 57, 70] as const;

/**
 * Kumo's `SkeletonLine` with a fixed width and shimmer timing: its random
 * defaults would differ between the server and the browser.
 */
export function ArtifactsSkeletonShape({
  className,
  width = 100,
  delay = 0,
}: {
  /** Size and shape, such as `size-4 rounded-full`. */
  className?: string | undefined;
  /** Percent of its box. */
  width?: number;
  /** Seconds before the shimmer starts. */
  delay?: number | undefined;
}) {
  // Whole numbers only: SkeletonLine floors `random + width`, so 24.8 lands
  // on 24 or 25.
  const percent = Math.round(width);
  return (
    <SkeletonLine
      className={cn("shrink-0", className)}
      minWidth={percent}
      maxWidth={percent}
      minDuration={1.5}
      maxDuration={1.5}
      minDelay={delay}
      maxDelay={delay}
    />
  );
}

/**
 * A bar exactly one line of `size` text tall (`1lh`), so a skeleton row is
 * as tall as the row it stands in for.
 */
export function ArtifactsSkeletonText({
  size = "sm",
  width,
  delay,
  className,
}: {
  size?: keyof typeof TEXT_SIZE;
  /** Percent of the box; size the box with `className`. */
  width: number;
  delay?: number | undefined;
  className?: string | undefined;
}) {
  return (
    <div
      className={cn(
        "flex h-[1lh] min-w-0 items-center",
        TEXT_SIZE[size],
        className,
      )}
    >
      <ArtifactsSkeletonShape width={width} delay={delay} />
    </div>
  );
}

/**
 * Wraps a view's skeleton: hidden from screen readers, which hear the
 * loading label instead.
 */
export function ArtifactsSkeleton({
  label,
  className,
  children,
}: {
  label?: string | undefined;
  className?: string | undefined;
  children: ReactNode;
}) {
  const labels = useLabels();
  return (
    <div className={className} aria-busy="true" data-artifacts-skeleton="">
      <output className="sr-only">{label ?? labels.loading}</output>
      <div aria-hidden>{children}</div>
    </div>
  );
}

/** `count` skeleton rows from `row(index)`, in the same list the real rows use. */
export function ArtifactsSkeletonRows({
  count,
  row,
}: {
  count: number;
  row: (index: number) => ReactNode;
}) {
  return (
    <ul className={LIST_CLASSES}>
      {Array.from({ length: count }, (_, index) => (
        <li key={index}>{row(index)}</li>
      ))}
    </ul>
  );
}

export interface ArtifactsErrorProps {
  /** What failed, as the user would say it. */
  title?: string;
  error?: ArtifactsError | null | undefined;
  /** Shows "Try again". */
  onRetry?: (() => void) | undefined;
  retrying?: boolean | undefined;
  /** Extra actions next to "Try again". */
  actions?: ReactNode;
  className?: string | undefined;
}

/** The whole view failed. Only translate reasons we recognize. */
export function ArtifactsErrorState({
  title,
  error,
  onRetry,
  retrying,
  actions,
}: ArtifactsErrorProps) {
  const labels = useLabels();
  const code = String(error?.code);
  const denied = isAccessDenied(error);
  const quotaMessage = quotaErrorMessage(error);
  const description = denied
    ? labels.accessDenied
    : quotaMessage
      ? quotaMessage
      : code === "SEARCH_LIMIT"
        ? labels.searchTooLarge
        : code === "404" || code === "NOT_FOUND"
          ? labels.missingResource
          : labels.temporarilyUnavailable;
  const retry =
    !denied && !isSizeLimitError(error) && code !== "SEARCH_LIMIT" && onRetry;
  return (
    <div className="w-full min-w-0" role="alert">
      <ArtifactsEmpty
        icon={<WarningIcon size={32} aria-hidden />}
        title={
          denied
            ? labels.permissionDenied
            : code === "SEARCH_LIMIT"
              ? labels.searchUnavailable
              : (title ?? labels.somethingWentWrong)
        }
        description={description}
        contents={
          (actions || retry) && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              {actions}
              {retry && (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  loading={!!retrying}
                  onClick={retry}
                >
                  {labels.tryAgain}
                </Button>
              )}
            </div>
          )
        }
      />
    </div>
  );
}

/** Use a banner only alongside retained data. */
export function ArtifactsErrorBanner({
  title,
  error,
  onRetry,
  retrying,
  className,
}: ArtifactsErrorProps) {
  const labels = useLabels();
  const quotaMessage = quotaErrorMessage(error);
  return (
    <div className={cn("p-4", className)}>
      <Banner
        variant="error"
        size="sm"
        role="alert"
        icon={<WarningCircleIcon weight="fill" />}
        title={
          onRetry ? labels.refreshFailed : (title ?? labels.somethingWentWrong)
        }
        {...(quotaMessage && { description: quotaMessage })}
        action={
          onRetry && (
            <Banner.Action
              variant="secondary"
              loading={!!retrying}
              onClick={onRetry}
            >
              {labels.tryAgain}
            </Banner.Action>
          )
        }
      />
    </div>
  );
}

export interface ArtifactsEmptyProps {
  icon?: ReactNode;
  title: string;
  description?: string | undefined;
  /** Buttons or a command under the description. */
  contents?: ReactNode;
  className?: string | undefined;
}

/** Render empty states directly on the surrounding Artifacts surface. */
export function ArtifactsEmpty({
  className,
  description,
  ...props
}: ArtifactsEmptyProps) {
  return (
    <Empty
      size="sm"
      className={cn(
        // Empty balances its description by default.
        "rounded-none border-0 bg-transparent py-16 text-center text-pretty wrap-anywhere [&_p]:text-pretty",
        className,
      )}
      {...props}
      {...(description !== undefined && { description })}
    />
  );
}

/**
 * Shows a resource's loading or error state, or nothing once it has data.
 * Returns `null` when the caller should render the data; then call
 * `staleError` for a failed reload of data still shown.
 */
export function resourceState<T>(
  resource: ArtifactsResource<T> | undefined,
  {
    title,
    loadingLabel,
    skeleton,
  }: {
    title: string;
    loadingLabel?: string;
    /** The view's skeleton, shown while loading instead of a spinner. */
    skeleton?: ReactNode;
  },
): ReactNode {
  if (resource?.data !== undefined) return null;
  if (resource?.error) {
    return (
      <ArtifactsErrorState
        title={title}
        error={resource.error}
        onRetry={resource.refetch}
        retrying={resource.isFetching}
      />
    );
  }
  if (skeleton) {
    return (
      <ArtifactsSkeleton label={loadingLabel}>{skeleton}</ArtifactsSkeleton>
    );
  }
  return <ArtifactsLoading label={loadingLabel} />;
}

/**
 * A failed reload while the old data stays on screen: a compact error with
 * Try again above the data, so the user knows it may be out of date.
 */
export function staleError<T>(
  resource: ArtifactsResource<T> | undefined,
  title: string,
): ReactNode {
  if (resource?.data === undefined || !resource.error) return null;
  return (
    <ArtifactsErrorBanner
      title={title}
      error={resource.error}
      onRetry={resource.refetch}
      retrying={resource.isFetching}
      className="pb-0"
    />
  );
}

/** Keep page-one errors above the rows and continuation errors at the cursor. */
export function staleListError<T>(
  list: ArtifactsLoadedList<T> | undefined,
  title: string,
): ReactNode {
  if (!list?.error || !list.data?.items.length || list.failed === "more")
    return null;
  return (
    <ArtifactsErrorBanner
      title={title}
      error={list.error}
      onRetry={list.retry}
      retrying={list.isFetching}
    />
  );
}

export function ArtifactsListFooter<T>({
  list,
  title,
  disabled = false,
  retryLabel,
  retryIcon,
}: {
  list: ArtifactsLoadedList<T> | undefined;
  title: string;
  disabled?: boolean;
  retryLabel?: string;
  retryIcon?: ReactNode;
}) {
  const labels = useLabels();
  if (!list?.data?.hasMore) return null;
  const error = list.failed === "more" && list.error;
  return (
    <div className={FOOTER_CLASSES}>
      {error && !list.isFetching && (
        <span role="alert" className="sr-only">
          {title}
        </span>
      )}
      <Button
        type="button"
        size="sm"
        variant="secondary"
        disabled={disabled}
        icon={error && !list.isFetching ? retryIcon : undefined}
        aria-busy={list.isFetching}
        className="shrink-0"
        loading={Boolean(list.isFetching)}
        onClick={error ? list.retry : list.loadMore}
      >
        {list.isFetching
          ? labels.loading
          : error
            ? (retryLabel ?? labels.retryPage)
            : labels.loadMore}
      </Button>
    </div>
  );
}

// =============================================================================
// Keyboard: arrow keys move between the rows of a list
// =============================================================================

const ROW = "[data-artifacts-row]";

/**
 * Arrow Up and Down, Home and End move focus between the focusable rows
 * (`data-artifacts-row`) of a list (`data-artifacts-rows`), so a long list
 * does not take one Tab per row. Put it on each row.
 */
export function onRowKeyDown(event: KeyboardEvent<HTMLElement>) {
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
  const list = event.currentTarget.closest("[data-artifacts-rows]");
  const rows = list ? [...list.querySelectorAll<HTMLElement>(ROW)] : [];
  const index = rows.indexOf(event.currentTarget);
  if (index < 0) return;
  const next =
    event.key === "Home"
      ? 0
      : event.key === "End"
        ? rows.length - 1
        : event.key === "ArrowDown"
          ? Math.min(rows.length - 1, index + 1)
          : Math.max(0, index - 1);
  event.preventDefault();
  rows[next]?.focus();
}

/** A flat directory keeps the same scroll container as its breadcrumbs,
 * recent files and README. Measure a real row so the phone and desktop
 * variants can share windowing without hard-coding font or target sizes. */
export function DirectoryRows({
  entries,
  render,
  className,
  current,
}: {
  entries: readonly ArtifactsTreeEntry[];
  render: (entry: ArtifactsTreeEntry) => ReactNode;
  className: string;
  current?: string | undefined;
}) {
  const list = useRef<HTMLUListElement>(null);
  const [range, setRange] = useState({ start: 0, end: 48, height: 0 });
  const [focus, setFocus] = useState(-1);
  const jump = useRef(-1);
  const count = entries.length;
  const windowed = count > 25;
  useLayoutEffect(() => {
    if (!windowed) return undefined;
    const el = list.current!;
    const container = el.closest<HTMLElement>("[data-directory-scroll]")!;
    const pane =
      getComputedStyle(container).overflowY === "visible" ? null : container;
    const scroller = pane ?? window;
    function sync() {
      const height = el.querySelector<HTMLElement>(":scope > li")?.offsetHeight;
      if (!height) return;
      const offset = pane
        ? pane.scrollTop - el.offsetTop
        : -el.getBoundingClientRect().top;
      const size = pane?.clientHeight ?? window.innerHeight;
      const start = Math.min(
        count - 1,
        Math.max(0, Math.floor(offset / height) - 8),
      );
      const end = Math.min(count, start + Math.ceil(size / height) + 17);
      setRange((prev) =>
        prev.start === start && prev.end === end && prev.height === height
          ? prev
          : { start, end, height },
      );
    }
    sync();
    scroller.addEventListener("scroll", sync, { passive: true });
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(sync)
        : undefined;
    observer?.observe(container);
    observer?.observe(el);
    return () => {
      scroller.removeEventListener("scroll", sync);
      observer?.disconnect();
    };
  }, [count, windowed]);
  // The sheet can animate and resize after opening. Reveal a selection
  // only once so a later measurement never undoes a user's scroll.
  const revealed = useRef<string | undefined>(undefined);
  useLayoutEffect(() => {
    if (
      !windowed ||
      !range.height ||
      current === undefined ||
      revealed.current === current
    )
      return;
    const el = list.current!;
    const pane = el.closest<HTMLElement>("[data-directory-scroll]")!;
    const index = entries.findIndex((e) => e.name === current);
    if (index < 0) return;
    revealed.current = current;
    const top = el.offsetTop + index * range.height;
    if (top + range.height > pane.clientHeight)
      pane.scrollTop = top - pane.clientHeight / 3;
  }, [current, entries, windowed, range.height]);
  useLayoutEffect(() => {
    if (jump.current === -1) return;
    const node = list.current?.querySelector<HTMLElement>(
      `[data-index="${jump.current}"] [data-artifacts-row]`,
    );
    jump.current = -1;
    node?.focus();
  }, [focus]);
  const indices: number[] = [];
  for (
    let i = windowed ? Math.min(range.start, count - 1) : 0;
    i < (windowed ? Math.min(count, range.end) : count);
    i++
  )
    indices.push(i);
  if (windowed && focus >= 0 && focus < count && !indices.includes(focus)) {
    if (focus < range.start) indices.unshift(focus);
    else indices.push(focus);
  }
  const size = windowed ? range.height : 0;
  return (
    <ul
      ref={list}
      data-artifacts-rows=""
      className={className}
      style={
        size
          ? {
              paddingTop: indices[0]! * size,
              paddingBottom: (count - 1 - indices.at(-1)!) * size,
            }
          : undefined
      }
      onFocusCapture={(event) => {
        if (!windowed) return;
        const row = (event.target as HTMLElement).closest<HTMLElement>(
          "[data-index]",
        );
        if (row) setFocus(Number(row.dataset.index));
      }}
      onKeyDownCapture={(event) => {
        if (
          !windowed ||
          !["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)
        )
          return;
        const row = (event.target as HTMLElement).closest<HTMLElement>(
          "[data-index]",
        );
        if (!row) return;
        const i = Number(row.dataset.index);
        const step = event.key === "ArrowUp" || event.key === "End" ? -1 : 1;
        let dest =
          event.key === "Home" ? 0 : event.key === "End" ? count - 1 : i + step;
        while (entries[dest]?.type === "gitlink") dest += step;
        if (!entries[dest] || dest === i) return;
        event.stopPropagation();
        event.preventDefault();
        jump.current = dest;
        setFocus(dest);
      }}
    >
      {indices.map((i, n) => {
        const entry = entries[i]!;
        const gap = n ? i - indices[n - 1]! - 1 : 0;
        return (
          <li
            key={entry.name}
            data-index={i}
            aria-posinset={i + 1}
            aria-setsize={count}
            style={gap ? { marginTop: gap * size } : undefined}
          >
            {render(entry)}
          </li>
        );
      })}
    </ul>
  );
}

/** A `<ul>` of rows; the last row drops its divider. */
export const LIST_CLASSES = "m-0 list-none p-0 [&>li:last-child>*]:border-b-0";

/** Row classes shared by every list, after the reference's `.cfa-row`. */
export const ROW_CLASSES =
  "flex w-full min-w-0 items-center gap-2.5 border-b border-kumo-hairline px-4 py-2.5 text-left text-sm text-kumo-default no-underline";

/** Hover and focus for rows that are links or buttons. */
export const INTERACTIVE_ROW_CLASSES =
  "cursor-pointer hover:bg-kumo-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-kumo-brand";

/**
 * A row in a phone sheet: 48px at least, so a thumb hits it. Put it on
 * full-width links and buttons inside `LayerDialog.Body` (`-mx-4` undoes its
 * padding).
 */
export const SHEET_ROW_CLASSES =
  "-mx-4 flex min-h-12 w-[calc(100%+2rem)] min-w-0 cursor-pointer items-center gap-3 px-4 py-1.5 text-left text-base text-kumo-default no-underline hover:bg-kumo-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-kumo-brand data-current:bg-kumo-tint data-current:font-medium data-shown:bg-kumo-tint data-shown:font-medium";

/**
 * Around a phone sheet's search and list: the sheet opens at its full
 * height, so it doesn't jump as results change or a folder opens.
 * LayerDialog caps a sheet at 85dvh; 8.5rem is its handle, title and
 * description.
 */
export const SHEET_BODY_CLASSES =
  "min-h-[calc(85dvh-8.5rem-env(safe-area-inset-bottom,0px))] text-pretty";

/** A titled group of rows in a phone sheet; renders nothing when empty. */
export function ArtifactsSheetGroup({
  title,
  children,
}: {
  title: string;
  children: ReactNode[];
}) {
  if (children.length === 0) return null;
  return (
    <>
      <p className="m-0 pt-3 pb-1 text-xs font-medium text-kumo-subtle">
        {title}
      </p>
      <ul className="m-0 list-none p-0">{children}</ul>
    </>
  );
}

/** The search field on top of a phone sheet: it stays put as the list scrolls under it. */
export function ArtifactsSheetSearch({
  value,
  onValueChange,
  label,
  placeholder,
  onKeyDown,
}: {
  value: string;
  onValueChange: (value: string) => void;
  label: string;
  placeholder: string;
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
}) {
  return (
    <div className="sticky top-0 z-10 -mx-4 bg-kumo-base px-4 pb-2">
      <InputGroup size="lg">
        <InputGroup.Addon>
          <MagnifyingGlassIcon />
        </InputGroup.Addon>
        <InputGroup.Input
          type="search"
          aria-label={label}
          placeholder={placeholder}
          spellCheck={false}
          autoCapitalize="none"
          autoCorrect="off"
          enterKeyHint="go"
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
          onKeyDown={onKeyDown}
        />
      </InputGroup>
    </div>
  );
}

/** The explorer's morph: 200 ms on its emphasized curve, none with reduced motion. */
export const ARTIFACTS_MORPH_CLASSES =
  "transition-[width,background-color,box-shadow] duration-200 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none";

/**
 * A search that starts as a ghost icon button and grows into a field, after
 * the Artifacts explorer's file search. Escape or the X closes it and clears
 * the text, putting focus back on the button.
 */
export function ArtifactsSearchMorph({
  busy = false,
  open,
  onOpenChange,
  value,
  onValueChange,
  label,
  placeholder,
  cancelLabel,
  openClassName,
  className,
  disabled,
  onKeyDown,
  triggerProps,
  inputProps,
}: {
  busy?: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: string;
  onValueChange: (value: string) => void;
  /** Names the button and the field. */
  label: string;
  placeholder?: string;
  cancelLabel: string;
  /** Its width when open; it is a square when closed. */
  openClassName: string;
  className?: string | undefined;
  disabled?: boolean;
  /** Keys in the field other than Escape. */
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
  triggerProps?: Record<`data-${string}`, string> & {
    "aria-keyshortcuts"?: string;
  };
  inputProps?: Record<`data-${string}`, string>;
}) {
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(open);
  useEffect(() => {
    if (open && !wasOpen.current) input.current?.focus();
    wasOpen.current = open;
  }, [open]);
  const close = () => {
    onValueChange("");
    onOpenChange(false);
    trigger.current?.focus();
  };

  return (
    <div
      data-artifacts-search=""
      data-open={open ? "" : undefined}
      className={cn(
        "flex h-6.5 shrink-0 items-center overflow-hidden rounded-md ring",
        ARTIFACTS_MORPH_CLASSES,
        open
          ? cn(
              "bg-kumo-base pr-0.5 pl-2 ring-kumo-line focus-within:ring-kumo-brand",
              openClassName,
            )
          : "w-6.5 justify-center ring-transparent hover:bg-kumo-tint has-[:focus-visible]:ring-kumo-brand",
        disabled && "pointer-events-none opacity-50",
        className,
      )}
    >
      <button
        {...triggerProps}
        ref={trigger}
        type="button"
        disabled={disabled}
        aria-label={label}
        title={label}
        aria-expanded={open}
        // Open, it is the field's icon; the field takes the focus.
        tabIndex={open ? -1 : undefined}
        onClick={() => (open ? input.current?.focus() : onOpenChange(true))}
        className={cn(
          "flex shrink-0 items-center justify-center text-kumo-default outline-none",
          open
            ? "size-4 cursor-default text-kumo-subtle"
            : "size-6.5 cursor-pointer",
        )}
      >
        {busy ? (
          <Loader size={14} />
        ) : (
          <MagnifyingGlassIcon className="size-3.5" />
        )}
      </button>
      <input
        {...inputProps}
        aria-busy={busy}
        ref={input}
        type="search"
        spellCheck={false}
        value={value}
        tabIndex={open ? undefined : -1}
        aria-hidden={open ? undefined : true}
        aria-label={label}
        placeholder={placeholder}
        onChange={(event) => onValueChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            close();
          } else {
            onKeyDown?.(event);
          }
        }}
        className={cn(
          "min-w-0 bg-transparent text-xs text-kumo-default transition-opacity duration-150 outline-none placeholder:text-kumo-subtle motion-reduce:transition-none [&::-webkit-search-cancel-button]:appearance-none",
          open
            ? "ml-1.5 flex-1 opacity-100"
            : "pointer-events-none w-0 flex-none opacity-0",
        )}
      />
      <button
        type="button"
        tabIndex={open ? undefined : -1}
        aria-hidden={open ? undefined : true}
        aria-label={cancelLabel}
        title={cancelLabel}
        onClick={close}
        className={cn(
          "flex shrink-0 items-center justify-center rounded text-kumo-subtle transition-[opacity,transform,width] duration-150 ease-out hover:bg-kumo-tint hover:text-kumo-default focus-visible:ring-2 focus-visible:ring-kumo-brand focus-visible:outline-none motion-reduce:transition-none",
          open
            ? "ml-0.5 size-5 scale-100 opacity-100"
            : "pointer-events-none w-0 scale-75 opacity-0",
        )}
      >
        <XIcon className="size-3" />
      </button>
    </div>
  );
}

/**
 * Kumo's Badge rings itself when a link around it is hovered. Rows here are
 * links, and their badges are labels, not controls: they stay still.
 */
export const STATIC_BADGE_CLASSES = "[a:hover_&]:ring-0";

/** Compact inline retry for transient file-list failures (never shown for 413 size limits). */
export function ArtifactsFileListRetry({
  onRetry,
  retrying,
  className,
}: {
  onRetry?: (() => void) | undefined;
  retrying?: boolean | undefined;
  className?: string | undefined;
}) {
  const labels = useLabels();
  return (
    <div
      role="status"
      className={cn(
        "flex flex-wrap items-center justify-center gap-2 border-t border-kumo-hairline px-4 py-2 text-xs text-kumo-subtle",
        className,
      )}
    >
      <span>{labels.fileListInlineError}</span>
      {onRetry && (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          loading={Boolean(retrying)}
          onClick={onRetry}
        >
          {labels.tryAgain}
        </Button>
      )}
    </div>
  );
}

/** Both pickers page through the same ranking, including matches past the first 50. */
export function ArtifactsMatches({
  paths,
  recent,
  query,
  row,
  listRef,
  complete = true,
  foldersRead = 0,
  walking = false,
  onKeepSearching,
}: {
  paths: readonly string[] | undefined;
  recent: readonly string[];
  query: string;
  row: (path: string) => ReactNode;
  listRef?: Ref<HTMLUListElement>;
  complete?: boolean | undefined;
  foldersRead?: number | undefined;
  walking?: boolean | undefined;
  onKeepSearching?: (() => void) | undefined;
}) {
  const labels = useLabels();
  const matches = useMemo(
    () => findPaths(paths ?? [], query, recent),
    [paths, query, recent],
  );
  const [limit, setLimit] = useState(50);
  if (!matches.length) {
    if (!complete) {
      return (
        <ArtifactsEmpty
          icon={<MagnifyingGlassIcon size={32} />}
          title={labels.noMatchInFolders(foldersRead)}
          contents={
            onKeepSearching && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                loading={walking}
                onClick={onKeepSearching}
              >
                {labels.keepSearching}
              </Button>
            )
          }
        />
      );
    }
    return (
      <ArtifactsEmpty
        icon={<MagnifyingGlassIcon size={32} />}
        title={labels.noFileMatches(query.trim())}
      />
    );
  }
  const visible = matches.slice(0, limit);
  return (
    <>
      <ul ref={listRef} className={LIST_CLASSES} data-artifacts-rows="">
        {visible.map(row)}
      </ul>
      <div className={cn(FOOTER_CLASSES, "flex-wrap items-center gap-3")}>
        <span role="status" className="text-xs text-kumo-subtle">
          {labels.matchCount(visible.length, matches.length)}
        </span>
        {visible.length < matches.length && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setLimit(limit + 50)}
          >
            {labels.showMore}
          </Button>
        )}
        {!complete && onKeepSearching && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            loading={walking}
            onClick={onKeepSearching}
          >
            {labels.keepSearching}
          </Button>
        )}
      </div>
    </>
  );
}

/**
 * Nearest vertically scrollable ancestor strictly inside `[data-artifacts-root]`.
 * Stops before `document.body` and `document.documentElement` so callers never
 * scroll `window`.
 */
export function findArtifactsScrollContainer(
  element: HTMLElement,
): HTMLElement | null {
  const root = element.closest<HTMLElement>("[data-artifacts-root]");
  for (let node = element.parentElement; node; node = node.parentElement) {
    if (node === document.body || node === document.documentElement) {
      return null;
    }
    const { overflowY } = getComputedStyle(node);
    if (
      (overflowY === "auto" ||
        overflowY === "scroll" ||
        overflowY === "overlay") &&
      node.scrollHeight > node.clientHeight
    ) {
      return node;
    }
    if (node === root) return null;
  }
  return null;
}

/**
 * Scrolls `target` into view inside its nearest internal artifacts scroll
 * container. Does nothing when no internal scrollable container exists — never
 * falls back to scrolling `window`.
 */
export function scrollElementIntoContainer(
  target: HTMLElement,
  options?: { block?: "start" | "nearest"; behavior?: ScrollBehavior },
): boolean {
  const container = findArtifactsScrollContainer(target);
  if (!container) return false;

  const targetRect = target.getBoundingClientRect();
  const containerRect = container.getBoundingClientRect();
  const block = options?.block ?? "start";

  let nextTop: number;
  if (block === "nearest") {
    if (targetRect.top < containerRect.top) {
      nextTop = targetRect.top - containerRect.top + container.scrollTop;
    } else if (targetRect.bottom > containerRect.bottom) {
      nextTop = targetRect.bottom - containerRect.bottom + container.scrollTop;
    } else {
      return false;
    }
  } else {
    nextTop = targetRect.top - containerRect.top + container.scrollTop;
  }

  const maxTop = Math.max(0, container.scrollHeight - container.clientHeight);
  const top = Math.max(0, Math.min(maxTop, nextTop));
  if (Math.abs(top - container.scrollTop) < 1) return false;

  const prefersReducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const behavior: ScrollBehavior = prefersReducedMotion
    ? "auto"
    : (options?.behavior ?? "auto");

  if (typeof container.scrollTo === "function") {
    container.scrollTo({ top, behavior });
  } else {
    container.scrollTop = top;
  }
  return true;
}
