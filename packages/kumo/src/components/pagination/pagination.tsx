import {
  createContext,
  isValidElement,
  useContext,
  useEffect,
  useMemo,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { InputGroup } from "../input-group";
import {
  CaretDoubleLeftIcon,
  CaretDoubleRightIcon,
  CaretLeftIcon,
  CaretRightIcon,
} from "@phosphor-icons/react";
import { cn } from "../../utils/cn";
import { resolveVariant } from "../../utils/resolve-variant";
import { Select } from "../select";

const DEFAULT_PAGE_SIZE_OPTIONS = [25, 50, 100, 250] as const;

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

// ============================================================================
// i18n Labels
// ============================================================================

/**
 * Labels for internationalization of Pagination component.
 * All labels have English defaults and can be overridden for other locales.
 *
 * Note: To customize the "Showing X-Y of Z" text, use the `children` render prop
 * on `Pagination.Info` instead. To customize the "Per page:" label, use the
 * `label` prop on `Pagination.PageSize`.
 */
export interface PaginationLabels {
  /** Aria label for the navigation landmark. @default "Pagination" */
  navigation?: string;
  /** Aria label for the first page button. @default "First page" */
  firstPage?: string;
  /** Aria label for the previous page button. @default "Previous page" */
  previousPage?: string;
  /** Aria label for the next page button. @default "Next page" */
  nextPage?: string;
  /** Aria label for the last page button. @default "Last page" */
  lastPage?: string;
  /** Aria label for the page number input/select. @default "Page number" */
  pageNumber?: string;
  /** Aria label for the page size select. @default "Page size" */
  pageSize?: string;
}

const DEFAULT_LABELS: Required<PaginationLabels> = {
  navigation: "Pagination",
  firstPage: "First page",
  previousPage: "Previous page",
  nextPage: "Next page",
  lastPage: "Last page",
  pageNumber: "Page number",
  pageSize: "Page size",
};

/** Pagination controls variant definitions. */
export const KUMO_PAGINATION_VARIANTS = {
  controls: {
    full: {
      classes: "",
      description:
        "Full pagination controls with first, previous, page input, next, and last buttons",
    },
    simple: {
      classes: "",
      description:
        "Simple pagination controls with only previous and next buttons",
    },
  },
} as const;

export type KumoPaginationControls =
  keyof typeof KUMO_PAGINATION_VARIANTS.controls;

export const KUMO_PAGINATION_DEFAULT_VARIANTS = {
  controls: "full",
} as const;

export interface KumoPaginationVariantsProps {
  controls?: KumoPaginationControls;
}

export function paginationVariants({
  controls = KUMO_PAGINATION_DEFAULT_VARIANTS.controls,
}: KumoPaginationVariantsProps = {}) {
  return cn(
    "flex items-center justify-between gap-2",
    resolveVariant(
      KUMO_PAGINATION_VARIANTS.controls,
      controls,
      KUMO_PAGINATION_DEFAULT_VARIANTS.controls,
    ).classes,
  );
}

// ============================================================================
// Pagination Context
// ============================================================================

interface PaginationContextValue {
  page: number;
  perPage?: number;
  totalCount?: number;
  hasNextPage?: boolean;
  maxPage: number;
  pageShowingRange: string;
  setPage: (page: number) => void;
  editingPage: string;
  setEditingPage: (page: string) => void;
  labels: Required<PaginationLabels>;
}

const PaginationContext = createContext<PaginationContextValue | null>(null);

function usePaginationContext() {
  const context = useContext(PaginationContext);
  if (!context) {
    throw new Error(
      "Pagination compound components must be used within a Pagination component",
    );
  }
  return context;
}

// ============================================================================
// Pagination.Info
// ============================================================================

export interface PaginationInfoProps {
  /** Custom render function for the info text */
  children?: (props: {
    page: number;
    perPage?: number;
    totalCount?: number;
    pageShowingRange: string;
  }) => ReactNode;
  /** Additional CSS classes */
  className?: string;
}

function PaginationInfo({ children, className }: PaginationInfoProps) {
  const { page, perPage, totalCount, pageShowingRange } =
    usePaginationContext();

  const content = children ? (
    children({ page, perPage, totalCount, pageShowingRange })
  ) : totalCount && totalCount > 0 ? (
    <>
      Showing <span className="tabular-nums">{pageShowingRange}</span> of{" "}
      <span className="tabular-nums">{totalCount}</span>
    </>
  ) : null;

  return (
    <div
      data-slot="pagination-info"
      className={cn("text-sm text-kumo-subtle", className)}
    >
      {content}
    </div>
  );
}

PaginationInfo.displayName = "Pagination.Info";

// ============================================================================
// Pagination.PageSize
// ============================================================================

export interface PaginationPageSizeProps {
  /** Current page size value */
  value: number;
  /** Callback when page size changes */
  onChange: (size: number) => void;
  /** Available page size options */
  options?: number[];
  /**
   * Label text shown before the selector.
   * @default "Per page:"
   */
  label?: ReactNode;
  /** Additional CSS classes */
  className?: string;
}

function PaginationPageSize({
  value,
  onChange,
  options = DEFAULT_PAGE_SIZE_OPTIONS as unknown as number[],
  label = "Per page:",
  className,
}: PaginationPageSizeProps) {
  const { labels } = usePaginationContext();

  return (
    <div
      data-slot="pagination-page-size"
      className={cn("flex items-center gap-2", className)}
    >
      {label && <span className="text-sm text-kumo-subtle">{label}</span>}
      <Select
        aria-label={labels.pageSize}
        value={value}
        onValueChange={(v) => onChange(v as number)}
      >
        {options.map((size) => (
          <Select.Option key={size} value={size}>
            {size}
          </Select.Option>
        ))}
      </Select>
    </div>
  );
}

PaginationPageSize.displayName = "Pagination.PageSize";

/**
 * Collects the page sizes offered by every `Pagination.PageSize` element in
 * `node`, looking through arrays, fragments and wrapper elements.
 *
 * The root reads them from the element tree while it renders, instead of having
 * `Pagination.PageSize` register itself in an effect, so that `hideOnSinglePage`
 * gives the same answer on the server and on the first client render (no
 * hydration mismatch, no flash of controls). A `Pagination.PageSize` rendered
 * inside another component's body can't be seen this way.
 *
 * The walk is by hand rather than with `Children.forEach`, which throws on
 * plain objects: a nested component may take any value as `children` (a render
 * function, or an object as react-i18next's `Trans` does) and consume it
 * itself. Anything that is not an array or an element is ignored.
 */
function collectPageSizeOptions(node: unknown, sizes: number[] = []): number[] {
  if (Array.isArray(node)) {
    for (const child of node) {
      collectPageSizeOptions(child, sizes);
    }
    return sizes;
  }
  if (!isValidElement<{ children?: unknown; options?: number[] }>(node)) {
    return sizes;
  }
  if (node.type === PaginationPageSize) {
    sizes.push(...(node.props.options ?? DEFAULT_PAGE_SIZE_OPTIONS));
    return sizes;
  }
  return collectPageSizeOptions(node.props.children, sizes);
}

/**
 * The smallest page size the user can end up with: `perPage`, or the smallest
 * `Pagination.PageSize` option when that is lower.
 */
function getSmallestPageSize(perPage: number | undefined, children: ReactNode) {
  const sizes = collectPageSizeOptions(children).filter(
    (size) => Number.isFinite(size) && size > 0,
  );
  return Math.min(perPage ?? 1, ...sizes);
}

// ============================================================================
// Pagination.Controls
// ============================================================================

export interface PaginationControlsProps extends KumoPaginationVariantsProps {
  /**
   * How the page number selector is rendered in "full" controls mode.
   * - `"input"` (default): A text input where users type a page number.
   * - `"dropdown"`: A dropdown select with all page numbers as options.
   *
   * **Note:** `"dropdown"` renders an option for every page, so it is best
   * suited for small page counts. For large datasets (hundreds of pages or
   * more) prefer `"input"` to avoid rendering performance overhead.
   */
  pageSelector?: "input" | "dropdown";
  /** Additional CSS classes */
  className?: string;
}

function PaginationControls({
  controls = KUMO_PAGINATION_DEFAULT_VARIANTS.controls,
  pageSelector = "input",
  className,
}: PaginationControlsProps) {
  const {
    page,
    totalCount,
    hasNextPage,
    maxPage,
    setPage,
    editingPage,
    setEditingPage,
    labels,
  } = usePaginationContext();
  const hasKnownTotal = totalCount != null;
  const isUnknownTotal = !hasKnownTotal && hasNextPage !== undefined;
  const showFullControls = controls === "full" && !isUnknownTotal;
  const isNextDisabled = hasKnownTotal ? page >= maxPage : hasNextPage !== true;

  const commitEditingPage = () => {
    const value = editingPage.trim();
    if (!/^\d+$/.test(value)) {
      setEditingPage(String(page));
      return;
    }
    const clamped = clamp(Number(value), 1, maxPage);
    setPage(clamped);
    setEditingPage(String(clamped));
  };

  return (
    <div
      data-slot="pagination-controls"
      className={cn("flex grow flex-col items-end", className)}
    >
      <nav aria-label={labels.navigation}>
        <InputGroup>
          {showFullControls && (
            <InputGroup.Button
              variant="secondary"
              aria-label={labels.firstPage}
              disabled={page <= 1}
              onClick={() => {
                setPage(1);
                setEditingPage("1");
              }}
            >
              <CaretDoubleLeftIcon size={16} />
            </InputGroup.Button>
          )}
          <InputGroup.Button
            variant="secondary"
            aria-label={labels.previousPage}
            disabled={page <= 1}
            onClick={() => {
              const previousPage = Math.max(page - 1, 1);
              setPage(previousPage);
              setEditingPage(String(previousPage));
            }}
          >
            <CaretLeftIcon size={16} />
          </InputGroup.Button>
          {showFullControls &&
            (pageSelector === "dropdown" ? (
              <Select
                aria-label={labels.pageNumber}
                className="rounded-none ring-kumo-hairline"
                value={page}
                onValueChange={(value) => {
                  const num = value as number;
                  setPage(num);
                  setEditingPage(String(num));
                }}
              >
                {Array.from({ length: maxPage }, (_, i) => i + 1).map((p) => (
                  <Select.Option key={p} value={p}>
                    {p}
                  </Select.Option>
                ))}
              </Select>
            ) : (
              <InputGroup.Input
                style={{ width: 50 }}
                className="text-center"
                aria-label={labels.pageNumber}
                value={editingPage}
                onValueChange={(value: string) => {
                  setEditingPage(value);
                }}
                onBlur={commitEditingPage}
                onKeyDown={(e: KeyboardEvent) => {
                  if (e.key === "Enter") {
                    commitEditingPage();
                  }
                }}
                // Prevent password managers from auto-filling
                autoComplete="off"
                data-1p-ignore
                data-lpignore="true"
                data-form-type="other"
              />
            ))}
          <InputGroup.Button
            variant="secondary"
            aria-label={labels.nextPage}
            disabled={isNextDisabled}
            onClick={() => {
              const nextPage = hasKnownTotal
                ? Math.min(page + 1, maxPage)
                : page + 1;
              setPage(nextPage);
              setEditingPage(String(nextPage));
            }}
          >
            <CaretRightIcon size={16} />
          </InputGroup.Button>
          {showFullControls && (
            <InputGroup.Button
              variant="secondary"
              aria-label={labels.lastPage}
              disabled={page >= maxPage}
              onClick={() => {
                setPage(maxPage);
                setEditingPage(String(maxPage));
              }}
            >
              <CaretDoubleRightIcon size={16} />
            </InputGroup.Button>
          )}
        </InputGroup>
      </nav>
    </div>
  );
}

PaginationControls.displayName = "Pagination.Controls";

// ============================================================================
// Pagination.Separator
// ============================================================================

export interface PaginationSeparatorProps {
  /** Additional CSS classes */
  className?: string;
}

function PaginationSeparator({ className }: PaginationSeparatorProps) {
  return (
    <div
      data-slot="pagination-separator"
      className={cn("mx-2 h-6 border-l border-kumo-hairline", className)}
    />
  );
}

PaginationSeparator.displayName = "Pagination.Separator";

// ============================================================================
// Pagination Root
// ============================================================================

/** Base props shared by both compound and legacy Pagination APIs */
interface PaginationBaseProps {
  /** Callback fired when the current page changes. */
  setPage: (page: number) => void;
  /**
   * Current page number (1-indexed).
   * @default 1
   */
  page?: number;
  /** Number of items displayed per page. */
  perPage?: number;
  /** Total number of items across all pages. */
  totalCount?: number;
  /**
   * Whether another page exists when the total count is unknown. Ignored when
   * `totalCount` is provided. Unknown totals use sequential controls only.
   */
  hasNextPage?: boolean;
  /**
   * Render nothing when there is nothing to paginate: `totalCount` is known and
   * every item fits on one page at the smallest page size the user can select.
   *
   * That size is `perPage`, or the smallest `Pagination.PageSize` option when
   * one is rendered, so raising the page size on a short list never removes the
   * selector needed to lower it again. `Pagination.PageSize` must be passed in
   * `children` (wrapper elements and fragments are fine) rather than rendered
   * inside another component for its options to count.
   *
   * Pagination stays visible when `totalCount` is unknown (`hasNextPage` mode)
   * and while `page` is past the first page, so users can always get back.
   * @default false
   */
  hideOnSinglePage?: boolean;
  /** Additional CSS classes for the container */
  className?: string;
  /**
   * Labels for internationalization of aria-labels. All labels have English defaults.
   *
   * For visible text like "Showing X of Y", use render props on sub-components:
   * - `Pagination.Info` children for the info text
   * - `Pagination.PageSize` label prop for the "Per page:" text
   *
   * @example
   * ```tsx
   * <Pagination
   *   labels={{
   *     firstPage: "Première page",
   *     previousPage: "Page précédente",
   *     nextPage: "Page suivante",
   *     lastPage: "Dernière page",
   *     pageNumber: "Numéro de page",
   *     pageSize: "Taille de page",
   *   }}
   *   // ...
   * />
   * ```
   */
  labels?: PaginationLabels;
}

/**
 * Props for the compound component API (recommended).
 *
 * @example
 * ```tsx
 * <Pagination page={page} setPage={setPage} perPage={perPage} totalCount={500}>
 *   <Pagination.Info />
 *   <Pagination.PageSize value={perPage} onChange={setPerPage} />
 *   <Pagination.Controls />
 * </Pagination>
 * ```
 */
export interface PaginationCompoundProps extends PaginationBaseProps {
  /**
   * Compound component children for custom layouts.
   * Use Pagination.Info, Pagination.PageSize, Pagination.Controls, and Pagination.Separator.
   */
  children: ReactNode;
  controls?: never;
  text?: never;
}

/**
 * Props for the legacy API (deprecated, use compound components instead).
 *
 * @deprecated Use the compound component API with children instead:
 * ```tsx
 * <Pagination page={page} setPage={setPage} perPage={perPage} totalCount={500}>
 *   <Pagination.Info />
 *   <Pagination.Controls />
 * </Pagination>
 * ```
 *
 * @example
 * ```tsx
 * // Legacy usage (deprecated)
 * <Pagination page={page} setPage={setPage} perPage={10} totalCount={100} />
 * ```
 */
export interface PaginationLegacyProps
  extends PaginationBaseProps, KumoPaginationVariantsProps {
  children?: never;
  /** @deprecated Use Pagination.Info with children prop instead */
  text?: (props: {
    page?: number;
    perPage?: number;
    totalCount?: number;
    pageShowingRange: string;
  }) => ReactNode;
}

/**
 * Pagination component props.
 *
 * Prefer the compound component API for new code:
 * @example
 * ```tsx
 * <Pagination page={page} setPage={setPage} perPage={perPage} totalCount={500}>
 *   <Pagination.Info />
 *   <Pagination.PageSize value={perPage} onChange={setPerPage} />
 *   <Pagination.Controls />
 * </Pagination>
 * ```
 */
export type PaginationProps = PaginationCompoundProps | PaginationLegacyProps;

/**
 * Page navigation controls with page count display.
 *
 * Supports both compound component and legacy patterns. Prefer compound components for new code:
 *
 * @example
 * // Compound component (recommended)
 * ```tsx
 * <Pagination page={page} setPage={setPage} perPage={perPage} totalCount={500}>
 *   <Pagination.Info />
 *   <Pagination.Separator />
 *   <Pagination.PageSize value={perPage} onChange={setPerPage} />
 *   <Pagination.Controls />
 * </Pagination>
 * ```
 *
 * @example
 * // Legacy (deprecated)
 * ```tsx
 * <Pagination page={page} setPage={setPage} perPage={10} totalCount={100} />
 * ```
 */
function PaginationRoot(props: PaginationProps) {
  const {
    page = 1,
    perPage,
    totalCount,
    hasNextPage,
    hideOnSinglePage = false,
    setPage,
    children,
    className,
    labels: labelsProp,
  } = props;

  // Extract legacy props (only present when children is not provided)
  const text = "text" in props ? props.text : undefined;
  const controls =
    "controls" in props
      ? (props.controls ?? KUMO_PAGINATION_DEFAULT_VARIANTS.controls)
      : KUMO_PAGINATION_DEFAULT_VARIANTS.controls;
  const [editingPage, setEditingPage] = useState<string>(String(page));

  // Merge provided labels with defaults
  const labels = useMemo<Required<PaginationLabels>>(
    () => ({ ...DEFAULT_LABELS, ...labelsProp }),
    [labelsProp],
  );

  useEffect(() => {
    setEditingPage(String(page));
  }, [page]);

  const pageShowingRange = useMemo(() => {
    let lower = page * (perPage ?? 1) - (perPage ?? 0) + 1;
    let upper = Math.min(page * (perPage ?? 0), totalCount ?? 0);

    if (Number.isNaN(lower)) lower = 0;
    if (Number.isNaN(upper)) upper = 0;

    return `${lower}-${upper}`;
  }, [page, perPage, totalCount]);

  const maxPage = useMemo(() => {
    // An empty result set still has a single (empty) page
    return Math.max(Math.ceil((totalCount ?? 1) / (perPage ?? 1)), 1);
  }, [totalCount, perPage]);

  const contextValue: PaginationContextValue = {
    page,
    perPage,
    totalCount,
    hasNextPage,
    maxPage,
    pageShowingRange,
    setPage,
    editingPage,
    setEditingPage,
    labels,
  };

  // Opt-in: nothing to paginate, so render nothing. The children are only
  // inspected once the cheaper conditions already say "hide".
  if (
    hideOnSinglePage &&
    totalCount != null &&
    page <= 1 &&
    totalCount <= (perPage ?? 1) &&
    totalCount <= getSmallestPageSize(perPage, children)
  ) {
    return null;
  }

  // Compound component mode: render children within context
  if (children) {
    return (
      <PaginationContext.Provider value={contextValue}>
        <div
          data-slot="pagination"
          className={cn("flex w-full items-center gap-2", className)}
        >
          {children}
        </div>
      </PaginationContext.Provider>
    );
  }

  // Legacy mode: render default layout for backwards compatibility
  const getPaginationText = () => {
    if (text) {
      return text({ page, perPage, totalCount, pageShowingRange });
    } else if (totalCount && totalCount > 0) {
      return (
        <>
          Showing <span className="tabular-nums">{pageShowingRange}</span> of{" "}
          <span className="tabular-nums">{totalCount}</span>
        </>
      );
    }
    return null;
  };

  return (
    <PaginationContext.Provider value={contextValue}>
      <div
        data-slot="pagination"
        className={cn("flex w-full items-center gap-2", className)}
      >
        <div
          aria-live="polite"
          aria-atomic="true"
          data-slot="pagination-info"
          className="grow text-sm text-kumo-subtle"
        >
          {getPaginationText()}
        </div>
        <PaginationControls controls={controls} />
      </div>
    </PaginationContext.Provider>
  );
}

PaginationRoot.displayName = "Pagination";

// ============================================================================
// Compound Component Export
// ============================================================================

export const Pagination = Object.assign(PaginationRoot, {
  Info: PaginationInfo,
  PageSize: PaginationPageSize,
  Controls: PaginationControls,
  Separator: PaginationSeparator,
});

export {
  PaginationInfo,
  PaginationPageSize,
  PaginationControls,
  PaginationSeparator,
};
