import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import type { TabsTab } from "@base-ui/react/tabs";
import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import { cn } from "../../utils/cn";

/** Tabs variant definitions. */
export const KUMO_TABS_VARIANTS = {
  variant: ["segmented", "underline"],
  size: ["base", "sm"],
} as const;

export const KUMO_TABS_DEFAULT_VARIANTS = {
  variant: "segmented",
  size: "base",
} as const;

export const KUMO_TABS_STYLING = {
  container: {
    height: 34,
    borderRadius: 8,
    background: "color-accent",
    padding: 1,
  },
  tab: {
    paddingX: 10,
    verticalMargin: 1,
    fontSize: 16,
    fontWeight: 500,
    borderRadius: 8,
    activeColor: "text-color-surface",
    inactiveColor: "text-color-label",
  },
  indicator: {
    background: "color-surface-secondary",
    ring: "color-color-2",
    borderRadius: 6,
    shadow: "shadow-sm",
  },
} as const;

/** Labels for internationalization of Tabs component. */
export interface TabsLabels {
  /** Aria label for the button that scrolls to earlier tabs. @default "Scroll tabs left" ("Scroll tabs right" in RTL) */
  scrollStart?: string;
  /** Aria label for the button that scrolls to later tabs. @default "Scroll tabs right" ("Scroll tabs left" in RTL) */
  scrollEnd?: string;
}

const DEFAULT_LABELS: Required<TabsLabels> = {
  scrollStart: "Scroll tabs left",
  scrollEnd: "Scroll tabs right",
};

const DEFAULT_RTL_LABELS: Required<TabsLabels> = {
  scrollStart: "Scroll tabs right",
  scrollEnd: "Scroll tabs left",
};

// Derived types from KUMO_TABS_VARIANTS
export interface KumoTabsVariantsProps {
  /**
   * Tab style.
   * - `"segmented"` — Pill-shaped indicator on a filled track
   * - `"underline"` — Underline indicator below tab text
   * @default "segmented"
   */
  variant?: (typeof KUMO_TABS_VARIANTS.variant)[number];
  /**
   * Tab size.
   * - `"base"` — Default size (h-9 segmented, h-7.5 underline, text-base) — matches Button size="base"
   * - `"sm"` — Compact size (h-6.5 segmented, h-6.5 underline, text-xs) — matches Button size="sm"
   * @default "base"
   */
  size?: (typeof KUMO_TABS_VARIANTS.size)[number];
}

/** Configuration for a single tab within the Tabs component. */
export type TabsItem = {
  /** Unique identifier for the tab, used as the controlled value. */
  value: string;
  /** Display content for the tab trigger. */
  label: ReactNode;
  /** Additional CSS classes for this tab trigger. */
  className?: string;
  /**
   * Custom render function or element to replace the tab element (e.g. for link-based tabs).
   * When using a function, it receives the props to spread on the element and the tab's state.
   */
  render?: TabsTab.Props["render"];
  /**
   * Whether the rendered tab is a native button. Set to `false` when `render` produces a non-button element, such as a link.
   * @default true
   */
  nativeButton?: TabsTab.Props["nativeButton"];
  /** Whether the tab is disabled. Remains focusable for keyboard navigation, but cannot be activated. */
  disabled?: TabsTab.Props["disabled"];
};

/**
 * Tabs component props.
 *
 * @example
 * ```tsx
 * <Tabs
 *   tabs={[
 *     { value: "overview", label: "Overview" },
 *     { value: "settings", label: "Settings" },
 *   ]}
 *   value={activeTab}
 *   onValueChange={setActiveTab}
 * />
 * ```
 */
export type TabsProps = KumoTabsVariantsProps & {
  /** Array of tab items to render. */
  tabs?: TabsItem[];
  /** Controlled value. When set, component becomes controlled. */
  value?: string;
  /** Default selected value for uncontrolled mode. Ignored when `value` is set. */
  selectedValue?: string;
  /** Callback fired when the active tab changes. */
  onValueChange?: (value: string) => void;
  /**
   * When `true`, tabs are activated immediately upon receiving focus via arrow keys.
   * When `false` (default), tabs receive focus but require Enter/Space to activate.
   */
  activateOnFocus?: boolean;
  /** Additional CSS classes for the root element. */
  className?: string;
  /** Additional CSS classes for the tab list element. */
  listClassName?: string;
  /** Additional CSS classes for the indicator element. */
  indicatorClassName?: string;
  /** Labels for internationalization of aria-labels. All labels have English defaults. */
  labels?: TabsLabels;
  /** Accessible name for the tab list, when no visible heading names it. */
  "aria-label"?: string;
  /** Id of the element that names the tab list. */
  "aria-labelledby"?: string;
};

/**
 * Tab navigation component with segmented or underline style.
 * Built on Base UI Tabs with animated active indicator.
 *
 * @example
 * ```tsx
 * <Tabs
 *   variant="segmented"
 *   tabs={[{ value: "tab1", label: "Tab 1" }, { value: "tab2", label: "Tab 2" }]}
 *   value={active}
 *   onValueChange={setActive}
 * />
 * ```
 */
export function Tabs({
  tabs,
  value,
  selectedValue,
  onValueChange,
  activateOnFocus,
  className,
  listClassName,
  indicatorClassName,
  labels: labelsProp,
  variant = KUMO_TABS_DEFAULT_VARIANTS.variant,
  size = KUMO_TABS_DEFAULT_VARIANTS.size,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledby,
}: TabsProps) {
  const items: TabsItem[] = tabs ?? [];
  const overflowWatchKey = items.map((item) => item.value).join("|");
  const {
    ref: listRef,
    isRtl,
    isOverflowing,
    canScrollStart,
    canScrollEnd,
  } = useOverflowDetect(items.length > 0, overflowWatchKey);
  const bindDrag = useHorizontalDragScroll(listRef, isOverflowing);

  if (items.length === 0) {
    return null;
  }

  const fallbackValue =
    items.find((item) => !item.disabled)?.value ?? items[0]?.value;
  const isControlled = value !== undefined;
  const rootProps = {
    value: isControlled ? value : undefined,
    defaultValue: isControlled ? undefined : (selectedValue ?? fallbackValue),
  };

  const isSegmented = variant === "segmented";
  const isUnderline = variant === "underline";
  const isSm = size === "sm";
  const labels = {
    ...(isRtl ? DEFAULT_RTL_LABELS : DEFAULT_LABELS),
    ...labelsProp,
  };

  return (
    <TabsPrimitive.Root
      {...rootProps}
      className={cn(
        "relative isolate min-w-0 font-(weight:--font-weight-kumo-emphasis)",
        isSegmented &&
          (isSm
            ? "h-(--spacing-kumo-control-sm) rounded-(--radius-kumo-control-sm)"
            : "h-(--spacing-kumo-control-base) rounded-(--radius-kumo-control)") +
            " ring ring-kumo-hairline/70",
        className,
      )}
      onValueChange={(nextValue) => {
        const stringValue = String(nextValue);
        onValueChange?.(stringValue);
      }}
    >
      {/* Background element for segmented variant */}
      {isSegmented && (
        <div
          aria-hidden="true"
          data-kumo-component="Tabs"
          data-kumo-part="track"
          className={cn(
            "pointer-events-none absolute inset-x-0 top-1/2 z-0 -translate-y-1/2 bg-kumo-recessed",
            isSm
              ? "h-(--spacing-kumo-control-sm) rounded-(--radius-kumo-control-sm)"
              : "h-(--spacing-kumo-control-base) rounded-(--radius-kumo-control)",
          )}
        />
      )}
      <TabsPrimitive.List
        ref={listRef}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledby}
        activateOnFocus={activateOnFocus}
        data-overflowing={isOverflowing ? "" : undefined}
        data-overflow-start={canScrollStart ? "" : undefined}
        data-overflow-end={canScrollEnd ? "" : undefined}
        {...bindDrag()}
        className={cn(
          "kumo-tabs-list relative flex min-w-0 shrink scroll-px-(--scroll-fade-width) items-stretch [--scroll-fade-width:3rem]",
          isSegmented && !isOverflowing
            ? "overflow-visible"
            : "overflow-x-auto overflow-y-hidden",
          // Room for the active pill's ring and shadow, so an overflowing list
          // doesn't clip them. Applied whether or not the list overflows: the
          // tabs must sit at the same offset inside the list in both states,
          // because Base UI's indicator doesn't re-measure when only the
          // list's padding changes (#1055).
          isSegmented &&
            (isSm
              ? "-top-1 -mx-0.5 h-[calc(var(--spacing-kumo-control-sm)+0.5rem)] rounded-(--radius-kumo-control-sm) px-0.5 py-1"
              : "-top-1 -mx-0.5 h-[calc(var(--spacing-kumo-control-base)+0.5rem)] rounded-(--radius-kumo-control) px-0.5 py-1"),
          // When the tabs fit, the list's padding reaches past the root; let
          // clicks there through to neighbouring content. Only while it fits,
          // so an overflowing list still takes wheel, touch and drag scrolling.
          isSegmented && !isOverflowing && "pointer-events-none",
          isOverflowing && "cursor-grab active:cursor-grabbing",
          isRtl && "[--scroll-fade-direction:to_left]",
          isUnderline && "gap-4 border-b border-kumo-hairline pb-2",
          isUnderline && (isSm ? "h-(--spacing-kumo-control-sm)" : "h-7.5"),
          listClassName,
        )}
      >
        {items.map((tab) => (
          <TabsPrimitive.Tab
            key={tab.value}
            data-kumo-component="Tabs"
            data-kumo-part="tab"
            value={tab.value}
            render={tab.render}
            nativeButton={tab.nativeButton}
            disabled={tab.disabled}
            onClick={(e) => {
              scrollTabIntoList(listRef.current, e.currentTarget, isRtl);
            }}
            className={cn(
              "pointer-events-auto relative z-(--kumo-z-raised) flex items-center rounded bg-transparent whitespace-nowrap focus:ring-kumo-focus/50 focus:outline-hidden focus-visible:ring-(length:--kumo-ring-width-focus) focus-visible:ring-kumo-brand",
              // The scrolling list clips external outlines; keep the forced-colors
              // fallback inside the tab, like the segmented variant's focus ring.
              "forced-colors:focus-visible:-outline-offset-2",
              isOverflowing
                ? "cursor-grab active:cursor-grabbing"
                : "cursor-pointer",
              "data-disabled:cursor-not-allowed data-disabled:opacity-50",
              isSm ? "text-xs" : "text-base",
              isSegmented &&
                "text-kumo-subtle hover:not-data-disabled:text-kumo-default focus-visible:ring-inset aria-selected:text-kumo-default",
              isSegmented &&
                (isSm
                  ? "rounded-(--radius-kumo-control-sm) px-2"
                  : "rounded-(--radius-kumo-control) px-2.5"),
              isUnderline &&
                "text-kumo-subtle hover:not-data-disabled:bg-kumo-tint hover:not-data-disabled:text-kumo-default aria-selected:font-(weight:--font-weight-kumo-emphasis) aria-selected:text-kumo-default aria-selected:hover:not-data-disabled:bg-kumo-tint",
              isUnderline && (isSm ? "px-1.5 py-2.5" : "px-2 py-3"),
              tab.className,
            )}
          >
            {tab.label}
          </TabsPrimitive.Tab>
        ))}
        <TabsPrimitive.Indicator
          render={(props) => (
            <div
              {...props}
              data-kumo-component="Tabs"
              data-kumo-part="indicator"
              className={cn(
                "absolute left-0 z-(--kumo-z-sticky)",
                "w-(--active-tab-width) translate-x-(--active-tab-left) transition-all duration-(--kumo-duration-base)",
                isSegmented &&
                  cn(
                    "top-(--active-tab-top) h-(--active-tab-height) bg-kumo-base shadow-(--shadow-kumo-elevated) ring ring-kumo-line",
                    isSm
                      ? "rounded-(--radius-kumo-control-sm)"
                      : "rounded-(--radius-kumo-control)",
                  ),
                isUnderline && "bottom-0 h-0.5 bg-kumo-brand",
                indicatorClassName,
              )}
            />
          )}
        />
      </TabsPrimitive.List>
      {isSegmented && (
        <>
          <TabsOverflowControl
            side="start"
            isRtl={isRtl}
            visible={canScrollStart}
            variant={variant}
            size={size}
            label={labels.scrollStart}
            onClick={() => scrollTabs(listRef, "start")}
          />
          <TabsOverflowControl
            side="end"
            isRtl={isRtl}
            visible={canScrollEnd}
            variant={variant}
            size={size}
            label={labels.scrollEnd}
            onClick={() => scrollTabs(listRef, "end")}
          />
        </>
      )}
    </TabsPrimitive.Root>
  );
}

function TabsOverflowControl({
  side,
  isRtl,
  visible,
  variant,
  size,
  label,
  onClick,
}: {
  side: "start" | "end";
  isRtl: boolean;
  visible: boolean;
  variant: NonNullable<TabsProps["variant"]>;
  size: NonNullable<TabsProps["size"]>;
  label: string;
  onClick: () => void;
}) {
  const isStart = side === "start";
  const isLeft = isStart !== isRtl;
  const isSegmented = variant === "segmented";

  return (
    <button
      type="button"
      data-kumo-component="Tabs"
      data-kumo-part="overflow-control"
      data-side={side}
      aria-label={label}
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      onClick={onClick}
      className={cn(
        "absolute inset-y-0 z-3 flex items-center border-0 bg-transparent p-0 transition-opacity duration-(--kumo-duration-fast) focus:outline-hidden focus-visible:[&>span]:ring-(length:--kumo-ring-width-focus) focus-visible:[&>span]:ring-kumo-brand",
        isLeft
          ? "left-0 justify-start bg-linear-to-r"
          : "right-0 justify-end bg-linear-to-l",
        visible
          ? "pointer-events-auto opacity-100"
          : "pointer-events-none opacity-0",
        isSegmented
          ? "from-kumo-recessed via-kumo-recessed/95 to-transparent"
          : "from-kumo-base via-kumo-base/95 to-transparent",
        isSegmented &&
          (size === "sm"
            ? "w-8 rounded-(--radius-kumo-control-sm)"
            : "w-10 rounded-(--radius-kumo-control)"),
        !isSegmented && "w-8",
      )}
    >
      <span
        className={cn(
          "flex items-center justify-center text-kumo-subtle transition-colors hover:text-kumo-default",
          size === "sm" ? "size-5" : "size-6",
          isSegmented
            ? size === "sm"
              ? "rounded-sm"
              : "rounded-md"
            : "rounded",
          isLeft ? "ml-1" : "mr-1",
        )}
      >
        <svg
          viewBox="0 0 16 16"
          fill="none"
          className="size-3.5"
          aria-hidden="true"
        >
          <path
            d={
              isLeft
                ? "M9.25 4.25L5.75 8L9.25 11.75"
                : "M6.75 4.25L10.25 8L6.75 11.75"
            }
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
          />
        </svg>
      </span>
    </button>
  );
}

function scrollTabIntoList(
  list: HTMLElement | null,
  tab: HTMLElement,
  isRtl: boolean,
) {
  if (!list || list.scrollWidth <= list.clientWidth) return;

  const listRect = list.getBoundingClientRect();
  const tabRect = tab.getBoundingClientRect();
  const style = getComputedStyle(list);
  const maxPad = Math.max(0, (listRect.width - tabRect.width) / 2);
  const padLeft = Math.min(parseFloat(style.scrollPaddingLeft) || 0, maxPad);
  const padRight = Math.min(parseFloat(style.scrollPaddingRight) || 0, maxPad);

  let delta = 0;
  if (isRtl) {
    if (tabRect.right > listRect.right - padRight) {
      delta = tabRect.right - (listRect.right - padRight);
    } else if (tabRect.left < listRect.left + padLeft) {
      delta = tabRect.left - (listRect.left + padLeft);
    }
  } else if (tabRect.left < listRect.left + padLeft) {
    delta = tabRect.left - (listRect.left + padLeft);
  } else if (tabRect.right > listRect.right - padRight) {
    delta = tabRect.right - (listRect.right - padRight);
  }

  if (Math.abs(delta) < 1) return;

  const behavior: ScrollBehavior =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth";
  if (typeof list.scrollTo === "function") {
    list.scrollTo({ left: list.scrollLeft + delta, behavior });
  } else {
    list.scrollLeft += delta;
  }
}

function scrollTabs(
  ref: React.RefObject<HTMLElement | null>,
  direction: "start" | "end",
) {
  const el = ref.current;
  if (!el) return;

  const tabEls = Array.from(
    el.querySelectorAll<HTMLElement>('[data-kumo-part="tab"]'),
  );
  const distance = getTabsScrollSize(el.clientWidth, tabEls);
  const towardEnd = direction === "end" ? distance : -distance;

  el.scrollBy({
    left: isRightToLeft(el) ? -towardEnd : towardEnd,
    behavior: "smooth",
  });
}

function isRightToLeft(el: HTMLElement) {
  return getComputedStyle(el).direction === "rtl";
}

function getTabsScrollSize(containerWidth: number, tabs: HTMLElement[]) {
  let totalWidth = 0;

  for (const tab of tabs) {
    const tabWidth = tab.offsetWidth;
    if (totalWidth + tabWidth > containerWidth) {
      return totalWidth || containerWidth;
    }
    totalWidth += tabWidth;
  }

  return Math.max(80, Math.floor(containerWidth * 0.8));
}

// ─── Horizontal drag-to-scroll ────────────────────────────────────────

/**
 * Enables mouse drag to horizontally scroll the tab list.
 * Touch devices keep native horizontal overflow scrolling and inertia.
 */
function useHorizontalDragScroll(
  ref: React.RefObject<HTMLElement | null>,
  enabled: boolean,
) {
  const dragState = useRef<{
    pointerId: number;
    startX: number;
    scrollLeft: number;
    dragging: boolean;
  } | null>(null);
  const shouldSuppressClick = useRef(false);

  return () => ({
    onPointerDownCapture: (event: PointerEvent<HTMLElement>) => {
      const el = ref.current;
      if (!el || !enabled) return;
      if (event.pointerType !== "mouse" || event.button !== 0) return;

      dragState.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        scrollLeft: el.scrollLeft,
        dragging: false,
      };
      shouldSuppressClick.current = false;
    },
    onPointerMoveCapture: (event: PointerEvent<HTMLElement>) => {
      const el = ref.current;
      const state = dragState.current;
      if (!el || !enabled || !state || state.pointerId !== event.pointerId)
        return;

      const movementX = event.clientX - state.startX;
      if (!state.dragging) {
        if (Math.abs(movementX) <= 3) return;
        state.dragging = true;
        shouldSuppressClick.current = true;
        el.setPointerCapture(event.pointerId);
      }

      event.preventDefault();
      el.scrollLeft = state.scrollLeft - movementX;
    },
    onPointerUpCapture: (event: PointerEvent<HTMLElement>) => {
      const el = ref.current;
      const state = dragState.current;
      if (!el || !state || state.pointerId !== event.pointerId) return;

      dragState.current = null;
      if (el.hasPointerCapture(event.pointerId)) {
        el.releasePointerCapture(event.pointerId);
      }
      if (shouldSuppressClick.current) {
        window.setTimeout(() => {
          shouldSuppressClick.current = false;
        }, 0);
      }
    },
    onPointerCancelCapture: (event: PointerEvent<HTMLElement>) => {
      const el = ref.current;
      const state = dragState.current;
      if (!el || !state || state.pointerId !== event.pointerId) return;

      dragState.current = null;
      if (el.hasPointerCapture(event.pointerId)) {
        el.releasePointerCapture(event.pointerId);
      }
    },
    onClickCapture: (event: MouseEvent<HTMLElement>) => {
      if (!shouldSuppressClick.current) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      shouldSuppressClick.current = false;
    },
  });
}

// ─── Overflow detection ───────────────────────────────────────────────

/**
 * Detects whether the element's content overflows horizontally.
 * Returns a ref to attach and a boolean for conditional rendering.
 * The `data-overflowing` attribute drives the scroll-fade CSS.
 */
function useOverflowDetect(enabled: boolean, watchKey: string) {
  const ref = useRef<HTMLDivElement>(null);
  const [overflowState, setOverflowState] = useState({
    isRtl: false,
    isOverflowing: false,
    canScrollStart: false,
    canScrollEnd: false,
  });

  useLayoutEffect(() => {
    if (!enabled) return;
    const el = ref.current;
    if (!el) return;

    setOverflowState((prevState) => getNextOverflowState(el, prevState));
  }, [enabled, watchKey]);

  useEffect(() => {
    if (!enabled) return;
    const el = ref.current;
    if (!el) return;

    const check = () => {
      setOverflowState((prevState) => getNextOverflowState(el, prevState));
    };

    const ro = new ResizeObserver(check);
    ro.observe(el);
    const mo = new MutationObserver(check);
    mo.observe(el, { childList: true, characterData: true, subtree: true });
    el.addEventListener("scroll", check, { passive: true });
    check();

    return () => {
      ro.disconnect();
      mo.disconnect();
      el.removeEventListener("scroll", check);
    };
  }, [enabled]);

  return { ref, ...overflowState };
}

function getNextOverflowState(
  el: HTMLElement,
  prevState: {
    isRtl: boolean;
    isOverflowing: boolean;
    canScrollStart: boolean;
    canScrollEnd: boolean;
  },
) {
  const rtl = isRightToLeft(el);
  const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
  // In RTL, scrollLeft runs from 0 at the first tab down to -maxScroll at the last.
  const scrolled = Math.min(
    Math.max(0, rtl ? -el.scrollLeft : el.scrollLeft),
    maxScroll,
  );
  const nextState = {
    isRtl: rtl,
    isOverflowing: maxScroll > 1,
    canScrollStart: scrolled > 1,
    canScrollEnd: maxScroll - scrolled > 1,
  };

  return prevState.isRtl === nextState.isRtl &&
    prevState.isOverflowing === nextState.isOverflowing &&
    prevState.canScrollStart === nextState.canScrollStart &&
    prevState.canScrollEnd === nextState.canScrollEnd
    ? prevState
    : nextState;
}
