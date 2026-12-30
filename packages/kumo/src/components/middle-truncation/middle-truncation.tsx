import {
  forwardRef,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
} from "react";
import { cn } from "../../utils/cn";
import { Tooltip } from "../tooltip/tooltip";

/** Shorter values fit or lose too little to be worth splitting. */
const MIN_SPLIT_LENGTH = 16;
/** Longest last path segment (slash included) kept whole as the tail. */
const MAX_SEGMENT_LENGTH = 16;
/** Default trailing character count when not keeping a path segment. */
const MAX_TAIL_LENGTH = 10;

// useLayoutEffect warns when rendered with react-dom/server (React 18).
const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

/**
 * MiddleTruncation has no visual variants. The required exports are kept for
 * the Kumo variant standard.
 */
export const KUMO_MIDDLE_TRUNCATION_VARIANTS = {} as const;

export const KUMO_MIDDLE_TRUNCATION_DEFAULT_VARIANTS = {} as const;

/** Base classes shared by every MiddleTruncation. */
export const KUMO_MIDDLE_TRUNCATION_STYLING = {
  baseClasses: "inline-flex max-w-full min-w-0 items-baseline overflow-hidden",
} as const;

export interface MiddleTruncationProps extends Omit<
  ComponentPropsWithoutRef<"span">,
  "children"
> {
  /** The full text to display and truncate in the middle when it overflows. */
  children: string;
  /**
   * Number of trailing characters to preserve at the end of the string.
   * When omitted, preserves the last path segment (if short) or up to 10
   * characters.
   */
  endLength?: number;
  /**
   * Show a Kumo Tooltip with the full text when the string is truncated.
   * Set to `false` when placing `MiddleTruncation` inside an interactive
   * element (such as a `Link` or `Button`) or when managing your own `Tooltip`
   * via `onTruncatedChange`.
   * @default true
   */
  tooltip?: boolean;
  /**
   * Called whenever the truncation state changes (including on mount when the
   * string is already truncated).
   */
  onTruncatedChange?: (truncated: boolean) => void;
}

function toGraphemes(value: string): string[] {
  if (typeof Intl !== "undefined" && typeof Intl.Segmenter === "function") {
    const segmenter = new Intl.Segmenter(undefined, {
      granularity: "grapheme",
    });
    return Array.from(segmenter.segment(value), (s) => s.segment);
  }
  return Array.from(value);
}

function splitForMiddleTruncation(
  value: string,
  endLength?: number,
): { head: string; tail: string } {
  const graphemes = toGraphemes(value);

  if (endLength !== undefined) {
    const clampedEnd = Math.max(0, Math.floor(endLength));
    if (clampedEnd === 0 || graphemes.length <= clampedEnd + 3) {
      return { head: value, tail: "" };
    }
    return {
      head: graphemes.slice(0, -clampedEnd).join(""),
      tail: graphemes.slice(-clampedEnd).join(""),
    };
  }

  if (graphemes.length < MIN_SPLIT_LENGTH) {
    return { head: value, tail: "" };
  }

  // Keep the last path segment (with its leading slash and any trailing
  // slashes) when it is short and not the entire value.
  let end = graphemes.length;
  while (end > 0 && graphemes[end - 1] === "/") end--;
  const slash = end > 0 ? graphemes.lastIndexOf("/", end - 1) : -1;
  const segmentLength = end - slash;
  const tailLength =
    slash > 0 && segmentLength > 1 && segmentLength <= MAX_SEGMENT_LENGTH
      ? graphemes.length - slash
      : Math.min(MAX_TAIL_LENGTH, Math.floor(graphemes.length / 3));

  return {
    head: graphemes.slice(0, -tailLength).join(""),
    tail: graphemes.slice(-tailLength).join(""),
  };
}

/**
 * Truncates a single line of text in the middle so both the start and end stay
 * visible (for example, long IDs, hashes, file paths, and hostnames).
 *
 * Uses a CSS flexbox split so truncation works on first paint without a
 * pre-paint script and adapts automatically on resize. Screen readers and
 * copy receive the full value, and a built-in Tooltip reveals the full text
 * only while truncated.
 *
 * @example
 * ```tsx
 * <MiddleTruncation className="font-mono text-sm">
 *   f86b3f10-32e9-4db7-ae95-84a1b2c3d4e5
 * </MiddleTruncation>
 * ```
 */
export const MiddleTruncation = forwardRef<
  HTMLSpanElement,
  MiddleTruncationProps
>(
  (
    {
      children,
      endLength,
      tooltip = true,
      onTruncatedChange,
      className,
      dir = "auto",
      tabIndex,
      onCopy,
      ...props
    },
    ref,
  ) => {
    const { head, tail } = useMemo(
      () => splitForMiddleTruncation(children, endLength),
      [children, endLength],
    );
    const hasTail = tail.length > 0;

    const rootNodeRef = useRef<HTMLSpanElement | null>(null);
    const [headEl, setHeadEl] = useState<HTMLSpanElement | null>(null);
    const [isTruncated, setIsTruncated] = useState(false);

    const onTruncatedChangeRef = useRef(onTruncatedChange);
    onTruncatedChangeRef.current = onTruncatedChange;
    const prevTruncatedRef = useRef(false);

    const setRootRef = useCallback(
      (node: HTMLSpanElement | null) => {
        rootNodeRef.current = node;
        if (typeof ref === "function") {
          ref(node);
        } else if (ref) {
          ref.current = node;
        }
      },
      [ref],
    );

    const headRef = useCallback((node: HTMLSpanElement | null) => {
      setHeadEl(node);
    }, []);

    useIsomorphicLayoutEffect(() => {
      if (!headEl) return undefined;

      const check = () => {
        const next = headEl.scrollWidth > headEl.clientWidth;
        setIsTruncated(next);
      };

      check();

      let observer: ResizeObserver | undefined;
      if (typeof ResizeObserver !== "undefined") {
        observer = new ResizeObserver(check);
        observer.observe(headEl);
        if (rootNodeRef.current) {
          observer.observe(rootNodeRef.current);
        }
      }

      let cancelled = false;
      if (typeof document !== "undefined" && document.fonts?.ready) {
        void document.fonts.ready.then(() => {
          if (!cancelled) check();
        });
      }

      return () => {
        cancelled = true;
        observer?.disconnect();
      };
    }, [headEl, children, endLength]);

    useEffect(() => {
      if (prevTruncatedRef.current !== isTruncated) {
        prevTruncatedRef.current = isTruncated;
        onTruncatedChangeRef.current?.(isTruncated);
      }
    }, [isTruncated]);

    const handleCopy = useCallback(
      (event: React.ClipboardEvent<HTMLSpanElement>) => {
        onCopy?.(event);
        if (event.defaultPrevented || !hasTail || !rootNodeRef.current) return;

        // Copying across adjacent flex items in Chromium can insert a newline
        // between `head` and `tail`. When the selection starts and ends inside
        // this component, strip that synthetic break so the copied string
        // matches the original value.
        const selection = window.getSelection();
        if (
          selection &&
          selection.rangeCount > 0 &&
          rootNodeRef.current.contains(selection.anchorNode) &&
          rootNodeRef.current.contains(selection.focusNode)
        ) {
          const selected = selection.toString().replace(/\r?\n/g, "");
          if (selected.length > 0 && event.clipboardData) {
            event.clipboardData.setData("text/plain", selected);
            event.preventDefault();
          }
        }
      },
      [hasTail, onCopy],
    );

    const isFocusable = tooltip && isTruncated;
    const resolvedTabIndex =
      tabIndex !== undefined ? tabIndex : isFocusable ? 0 : undefined;

    const rootClassName = cn(
      KUMO_MIDDLE_TRUNCATION_STYLING.baseClasses,
      isFocusable &&
        "focus-visible:ring-kumo-ring rounded-xs focus-visible:ring-2 focus-visible:outline-hidden",
      className,
    );

    // Split visual parts are hidden from screen readers so assistive tech
    // announces the single sr-only value instead of two fragments or an
    // ellipsis. The sr-only span is `select-none` so mouse selection does not
    // duplicate the text.
    const innerContent = (
      <>
        <span
          ref={headRef}
          aria-hidden={hasTail || undefined}
          className={cn(
            "overflow-hidden text-ellipsis whitespace-pre",
            hasTail ? "min-w-[2ch]" : "min-w-0",
          )}
        >
          {head}
        </span>
        {hasTail ? (
          <>
            <span aria-hidden="true" className="shrink-0 whitespace-pre">
              {tail}
            </span>
            <span className="sr-only select-none">{children}</span>
          </>
        ) : null}
      </>
    );

    if (!tooltip) {
      return (
        <span
          ref={setRootRef}
          dir={dir}
          data-truncated={isTruncated ? "" : undefined}
          tabIndex={resolvedTabIndex}
          className={rootClassName}
          onCopy={handleCopy}
          {...props}
        >
          {innerContent}
        </span>
      );
    }

    return (
      <Tooltip
        content={<span className="max-w-96 break-all">{children}</span>}
        disabled={!isTruncated}
        render={
          <span
            ref={setRootRef}
            dir={dir}
            data-truncated={isTruncated ? "" : undefined}
            // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Tooltip reveals the full truncated text on keyboard focus.
            tabIndex={resolvedTabIndex}
            className={rootClassName}
            onCopy={handleCopy}
            {...props}
          />
        }
      >
        {innerContent}
      </Tooltip>
    );
  },
);

MiddleTruncation.displayName = "MiddleTruncation";
