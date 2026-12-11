import { forwardRef, useCallback } from "react";
import { CheckIcon, CopyIcon } from "@phosphor-icons/react";
import { cn } from "../../utils";
import { resolveVariant } from "../../utils/resolve-variant";
import { useCopyFeedback } from "../../utils/use-copy-feedback";
import { Button } from "../button";
import { Checkbox, type CheckboxChangeEventDetails } from "../checkbox";
import { SkeletonLine } from "../loader/skeleton-line";

/** Table layout and row variant definitions mapping names to their Tailwind classes. */
export const KUMO_TABLE_VARIANTS = {
  layout: {
    auto: {
      classes: "",
      description: "Auto table layout - columns resize based on content",
    },
    fixed: {
      classes: "table-fixed",
      description:
        "Fixed table layout - columns have equal width, controlled via colgroup",
    },
  },
  variant: {
    default: {
      classes:
        "even:bg-kumo-elevated [--kumo-table-row-bg:var(--color-kumo-base)] even:[--kumo-table-row-bg:var(--color-kumo-elevated)]",
      description: "Default row variant",
    },
    selected: {
      classes: "bg-kumo-tint [--kumo-table-row-bg:var(--color-kumo-tint)]",
      description: "Selected row variant",
    },
  },
  sticky: {
    left: {
      classes: "sticky left-0",
      description: "Pin column to the left edge of the scroll container",
    },
    right: {
      classes: "sticky right-0",
      description: "Pin column to the right edge of the scroll container",
    },
  },
} as const;

export type KumoTableStickyColumn = keyof typeof KUMO_TABLE_VARIANTS.sticky;

/**
 * Shared sticky-column styles for `<th>` and `<td>`.
 *
 * - Opaque background so scrolling content doesn't show through.
 * - Gradient fade on the inner edge so the sticky boundary isn't a hard clip.
 * - z-index kept to z-0/z-1/z-2 within the table's `isolate` stacking context:
 *   - `z-0` — normal cells (default)
 *   - `z-1` — sticky body cells (`<td>`)
 *   - `z-2` — sticky header cells (`<th>`) so they sit above sticky body cells
 *
 * Header cells use `:has()` to detect if they're in a compact header (which has
 * `bg-kumo-elevated`) and adjust both the background and gradient fade colors.
 */
const stickyColumnClasses = (
  side: KumoTableStickyColumn,
  /** "head" renders at z-2, "cell" at z-1 */
  element: "head" | "cell",
) => {
  const base = resolveVariant(KUMO_TABLE_VARIANTS.sticky, side, "left").classes;
  const z = element === "head" ? "z-2" : "z-1";

  const fadePosition = side === "right" ? "before:-left-6" : "before:-right-6";
  const fadeBase =
    "before:pointer-events-none before:absolute before:inset-y-0 before:w-6";

  if (element === "cell") {
    // Body cells match their row, including striped and selected backgrounds
    const fade =
      side === "right"
        ? "before:bg-gradient-to-r before:from-transparent before:to-(--kumo-table-row-bg)"
        : "before:bg-gradient-to-l before:from-transparent before:to-(--kumo-table-row-bg)";
    return cn(
      base,
      z,
      "bg-(--kumo-table-row-bg)",
      fadeBase,
      fadePosition,
      fade,
    );
  }

  // Header cells: use kumo-base by default, kumo-elevated when in compact header
  // The compact header applies a data attribute we can target with :has()
  const bg = "bg-kumo-base group-data-[compact]/header:bg-kumo-elevated";
  const fade =
    side === "right"
      ? "before:bg-gradient-to-r before:from-transparent before:to-kumo-base group-data-[compact]/header:before:to-kumo-elevated"
      : "before:bg-gradient-to-l before:from-transparent before:to-kumo-base group-data-[compact]/header:before:to-kumo-elevated";

  return cn(base, z, bg, fadeBase, fadePosition, fade);
};

export const KUMO_TABLE_DEFAULT_VARIANTS = {
  layout: "auto",
  variant: "default",
} as const;

export type KumoTableRowVariant = keyof typeof KUMO_TABLE_VARIANTS.variant;
export type KumoTableLayout = keyof typeof KUMO_TABLE_VARIANTS.layout;

/**
 * Table root — applies layout, padding, and header styles.
 *
 * @example
 * ```tsx
 * <Table layout="fixed">
 *   <Table.Header>
 *     <Table.Row>
 *       <Table.Head>Name</Table.Head>
 *       <Table.Head>Status</Table.Head>
 *     </Table.Row>
 *   </Table.Header>
 *   <Table.Body>
 *     <Table.Row>
 *       <Table.Cell>Worker A</Table.Cell>
 *       <Table.Cell>Active</Table.Cell>
 *     </Table.Row>
 *   </Table.Body>
 * </Table>
 * ```
 */
const TableRoot = forwardRef<
  HTMLTableElement,
  React.HTMLAttributes<HTMLTableElement> & {
    /**
     * Table layout algorithm.
     * - `"auto"` — columns resize based on content
     * - `"fixed"` — equal-width columns, controlled via `<colgroup>`
     * @default "auto"
     */
    layout?: KumoTableLayout;
  }
>(({ layout = "auto", ...props }, ref) => {
  const className = cn(
    "isolate w-full", // isolate creates a stacking context so z-0/z-1/z-2 never leak out
    resolveVariant(
      KUMO_TABLE_VARIANTS.layout,
      layout,
      KUMO_TABLE_DEFAULT_VARIANTS.layout,
    ).classes,
    "[&_td]:p-3", // Cell padding
    "[&_th]:border-b [&_th]:border-kumo-fill [&_th]:p-3 [&_th]:text-base [&_th]:font-semibold", // Header styles
    "[&_th]:bg-kumo-base", // Header background color
    "text-left text-base text-kumo-default",
    props.className,
  );

  return <table ref={ref} {...props} className={className} />;
});

const TableHeader = forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement> & {
    variant?: "default" | "compact";
    /**
     * Make the header row stick to the top of the scroll container.
     * Requires the table's parent to have a constrained height with
     * `overflow-y: auto`.
     */
    sticky?: boolean;
  }
>(({ variant = "default", sticky, ...props }, ref) => {
  const isCompact = variant === "compact";
  const className = cn(
    "group/header",
    isCompact && "text-xs text-kumo-strong [&_th]:bg-kumo-elevated [&_th]:py-2",
    sticky && "[&_th]:sticky [&_th]:top-0 [&_th]:z-1",
    props.className,
  );

  return (
    <thead
      ref={ref}
      {...props}
      className={className}
      {...(isCompact && { "data-compact": "" })}
    />
  );
});

const TableHead = forwardRef<
  HTMLTableCellElement,
  React.HTMLAttributes<HTMLTableCellElement> & {
    /**
     * Pin this header cell to the left or right edge of the scroll container.
     * Adds `position: sticky`, an opaque background, and a gradient fade on the
     * inner edge. Sticky header columns render at `z-2` so they sit above both
     * normal cells and sticky body cells (`z-1`).
     */
    sticky?: KumoTableStickyColumn;
  }
>(({ sticky, ...props }, ref) => {
  const className = cn(
    "group relative",
    sticky && stickyColumnClasses(sticky, "head"),
    props.className,
  );
  return <th ref={ref} {...props} className={className} />;
});

const TableRow = forwardRef<
  HTMLTableRowElement,
  React.HTMLAttributes<HTMLTableRowElement> & {
    variant?: KumoTableRowVariant;
  }
>(({ variant = KUMO_TABLE_DEFAULT_VARIANTS.variant, ...props }, ref) => {
  const className = cn(
    resolveVariant(
      KUMO_TABLE_VARIANTS.variant,
      variant,
      KUMO_TABLE_DEFAULT_VARIANTS.variant,
    ).classes,
    props.className,
  );

  return <tr ref={ref} {...props} className={className} />;
});

const TableBody = forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>((props, ref) => {
  return <tbody ref={ref} {...props} />;
});

const TableCell = forwardRef<
  HTMLTableCellElement,
  React.TdHTMLAttributes<HTMLTableCellElement> & {
    /**
     * Pin this cell to the left or right edge of the scroll container.
     * Adds `position: sticky`, an opaque background, and a gradient fade on
     * the inner edge. Requires the table's parent to have `overflow-x: auto`.
     */
    sticky?: KumoTableStickyColumn;
  }
>(({ sticky, ...props }, ref) => {
  const className = cn(
    sticky && stickyColumnClasses(sticky, "cell"),
    props.className,
  );
  return <td ref={ref} {...props} className={className} />;
});

const TableFooter = forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>((props, ref) => {
  return <tfoot ref={ref} {...props} />;
});

const TableResizeHandle = forwardRef<
  HTMLButtonElement,
  React.HTMLAttributes<HTMLButtonElement>
>((props, ref) => {
  return (
    <button
      ref={ref}
      {...props}
      type="button"
      aria-label="Resize column"
      className={cn(
        "invisible h-full group-hover:visible", // Make the handle invisible by default
        "w-[10px]", // Hitting area
        "flex items-center justify-center", // Center the handle
        "cursor-col-resize touch-none select-none", // Prevent selection and touch events
        "absolute top-0 right-0", // Position the handle
        "m-0 bg-kumo-base p-0", // Override the stratus button styles
        "focus-visible:ring-2 focus-visible:ring-kumo-brand", // Consistent keyboard focus styling
      )}
    >
      <span className="h-5 w-[2px] rounded bg-kumo-hairline" />
    </button>
  );
});

/**
 * Special cell that makes the entire cell area a hit target for the checkbox.
 */

const TableCheckCell = forwardRef<
  HTMLTableCellElement,
  React.TdHTMLAttributes<HTMLTableCellElement> & {
    checked?: boolean;
    indeterminate?: boolean;
    /**
     * Called when the checkbox's checked state changes. The optional second
     * argument exposes event details from the underlying Checkbox, matching
     * the Checkbox component's signature.
     */
    onCheckedChange?: (
      checked: boolean,
      eventDetails?: CheckboxChangeEventDetails,
    ) => void;
    /** @deprecated Use `onCheckedChange` instead. Will be removed in a future major version. */
    onValueChange?: (checked: boolean) => void;
    label?: string;
    disabled?: boolean;
  }
>(
  (
    {
      checked,
      indeterminate,
      onCheckedChange,
      onValueChange,
      label,
      disabled,
      ...props
    },
    ref,
  ) => {
    return (
      <TableCell
        ref={ref}
        {...props}
        className={cn("w-10 leading-none", props.className)}
      >
        <Checkbox
          checked={checked}
          indeterminate={indeterminate}
          onCheckedChange={(newChecked, eventDetails) => {
            onCheckedChange?.(newChecked, eventDetails);
            onValueChange?.(newChecked);
          }}
          aria-label={label ?? "Select row"}
          disabled={disabled}
          className="relative before:absolute before:-inset-3 before:content-['']"
        />
      </TableCell>
    );
  },
);

const TableCheckHead = forwardRef<
  HTMLTableCellElement,
  React.ThHTMLAttributes<HTMLTableCellElement> & {
    checked?: boolean;
    indeterminate?: boolean;
    /**
     * Called when the checkbox's checked state changes. The optional second
     * argument exposes event details from the underlying Checkbox, matching
     * the Checkbox component's signature.
     */
    onCheckedChange?: (
      checked: boolean,
      eventDetails?: CheckboxChangeEventDetails,
    ) => void;
    /** @deprecated Use `onCheckedChange` instead. Will be removed in a future major version. */
    onValueChange?: (checked: boolean) => void;
    label?: string;
    disabled?: boolean;
  }
>(
  (
    {
      checked,
      indeterminate,
      onCheckedChange,
      onValueChange,
      label,
      disabled,
      ...props
    },
    ref,
  ) => {
    return (
      <TableHead
        ref={ref}
        {...props}
        className={cn("w-10 leading-none", props.className)}
      >
        <Checkbox
          checked={checked}
          indeterminate={indeterminate}
          onCheckedChange={(newChecked, eventDetails) => {
            onCheckedChange?.(newChecked, eventDetails);
            onValueChange?.(newChecked);
          }}
          aria-label={label ?? "Select all rows"}
          disabled={disabled}
          className="relative before:absolute before:-inset-3 before:content-['']"
        />
      </TableHead>
    );
  },
);

export interface TableCopyCellProps extends React.TdHTMLAttributes<HTMLTableCellElement> {
  /** The string copied to the clipboard when the copy button is clicked. */
  value: string;
  /** Optional custom display content. Defaults to `value`. */
  children?: React.ReactNode;
  /** Pin this cell to the left or right edge of the scroll container. */
  sticky?: KumoTableStickyColumn;
  /** Render the displayed value in a monospace font (useful for IDs and keys). @default false */
  mono?: boolean;
  /** Truncate the displayed value with an ellipsis when it overflows the cell. @default false */
  truncate?: boolean;
  /**
   * Hide the copy button until the cell is hovered or focused.
   * Uses opacity rather than `visibility: hidden` so the button stays keyboard-focusable.
   * @default true
   */
  revealOnHover?: boolean;
  /** Accessible label for the copy button. @default "Copy to clipboard" */
  copyLabel?: string;
  /** Accessible status announced after copying. @default "Copied to clipboard" */
  copiedLabel?: string;
  /** Callback fired after `value` is copied to the clipboard. */
  onCopy?: () => void;
}

/**
 * Table cell with an inline copy-to-clipboard button and confirmation feedback.
 */
const TableCopyCell = forwardRef<HTMLTableCellElement, TableCopyCellProps>(
  (
    {
      value,
      children,
      sticky,
      mono = false,
      truncate = false,
      revealOnHover = true,
      copyLabel = "Copy to clipboard",
      copiedLabel = "Copied to clipboard",
      onCopy,
      className,
      ...props
    },
    ref,
  ) => {
    const { copied, runCopy } = useCopyFeedback(1500);

    const handleCopy = useCallback(
      async (event: React.MouseEvent<HTMLButtonElement>) => {
        event.stopPropagation();
        const ok = await runCopy(
          () => navigator.clipboard.writeText(value),
          (error) => console.warn("Clipboard copy failed", error),
        );
        if (ok) {
          onCopy?.();
        }
      },
      [value, runCopy, onCopy],
    );

    return (
      <TableCell
        ref={ref}
        sticky={sticky}
        {...props}
        className={cn("group/copy", className)}
      >
        <div className="flex min-w-0 items-center gap-1">
          <span
            className={cn(
              "min-w-0",
              mono && "font-mono",
              truncate && "truncate",
            )}
          >
            {children ?? value}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            shape="square"
            aria-label={copyLabel}
            onClick={handleCopy}
            icon={
              copied ? (
                <CheckIcon size={14} className="text-kumo-success" />
              ) : (
                <CopyIcon size={14} />
              )
            }
            className={cn(
              "shrink-0 text-kumo-subtle hover:text-kumo-default",
              revealOnHover &&
                !copied &&
                "opacity-0 transition-opacity group-hover/copy:opacity-100 focus-visible:opacity-100",
              copied && "opacity-100",
            )}
          />
          <span className="sr-only" aria-live="polite" aria-atomic="true">
            {copied ? copiedLabel : ""}
          </span>
        </div>
      </TableCell>
    );
  },
);

export interface TableEmptyCellProps extends React.TdHTMLAttributes<HTMLTableCellElement> {
  /** Pin this cell to the left or right edge of the scroll container. */
  sticky?: KumoTableStickyColumn;
  /** Accessible label for screen readers when rendering the default em-dash. @default "No value" */
  label?: string;
}

/**
 * Table cell for missing or empty values. Renders a muted em-dash (`—`) with an accessible label.
 */
const TableEmptyCell = forwardRef<HTMLTableCellElement, TableEmptyCellProps>(
  ({ sticky, label = "No value", children, className, ...props }, ref) => {
    return (
      <TableCell
        ref={ref}
        sticky={sticky}
        {...props}
        className={cn("text-kumo-subtle", className)}
      >
        {children !== undefined ? (
          children
        ) : (
          <span aria-label={label}>
            <span aria-hidden="true">—</span>
          </span>
        )}
      </TableCell>
    );
  },
);

export interface TableEmptyRowProps extends Omit<
  React.HTMLAttributes<HTMLTableRowElement>,
  "title"
> {
  /** Number of columns the empty state cell should span. */
  colSpan: number;
  /** Decorative icon displayed above the title. */
  icon?: React.ReactNode;
  /** Primary empty-state heading. */
  title?: React.ReactNode;
  /** Supporting message displayed below the title. */
  description?: React.ReactNode;
  /** Action buttons or links displayed below the description. */
  actions?: React.ReactNode;
  /** Additional classes for the spanning `Table.Cell`. */
  cellClassName?: string;
}

/**
 * Full-width table row for empty states inside `Table.Body`.
 */
const TableEmptyRow = forwardRef<HTMLTableRowElement, TableEmptyRowProps>(
  (
    {
      colSpan,
      icon,
      title,
      description,
      actions,
      children,
      cellClassName,
      className,
      ...props
    },
    ref,
  ) => {
    const hasStructuredContent =
      icon !== undefined ||
      title !== undefined ||
      description !== undefined ||
      actions !== undefined;

    return (
      <TableRow ref={ref} {...props} className={className}>
        <TableCell
          colSpan={colSpan}
          className={cn("py-10 text-center", cellClassName)}
        >
          {hasStructuredContent ? (
            <div className="flex flex-col items-center justify-center gap-2">
              {icon !== undefined && (
                <div className="text-kumo-subtle" aria-hidden="true">
                  {icon}
                </div>
              )}
              {title !== undefined && (
                <div className="text-base font-medium text-kumo-default">
                  {title}
                </div>
              )}
              {description !== undefined && (
                <div className="max-w-md text-sm text-balance text-kumo-subtle">
                  {description}
                </div>
              )}
              {actions !== undefined && (
                <div className="mt-2 flex items-center justify-center gap-2">
                  {actions}
                </div>
              )}
              {children}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center gap-2 text-sm text-kumo-subtle">
              {children}
            </div>
          )}
        </TableCell>
      </TableRow>
    );
  },
);

export interface TableSkeletonRowsProps {
  /** Number of placeholder rows to render. @default 5 */
  rows?: number;
  /**
   * Column count, or an array of optional Tailwind class names (e.g. widths
   * like `["w-36", "w-24", "w-20"]`) applied to each column's `SkeletonLine`.
   */
  columns: number | ReadonlyArray<string | null | undefined>;
  /** Additional classes for each placeholder `Table.Row`. */
  rowClassName?: string;
  /** Additional classes for each placeholder `Table.Cell`. */
  cellClassName?: string;
}

/**
 * Repeated skeleton placeholder rows for loading states inside `Table.Body`.
 */
function TableSkeletonRows({
  rows = 5,
  columns,
  rowClassName,
  cellClassName,
}: TableSkeletonRowsProps) {
  const columnClasses: ReadonlyArray<string | null | undefined> =
    typeof columns === "number"
      ? Array.from({ length: columns }, () => undefined)
      : columns;

  return (
    <>
      {Array.from({ length: rows }, (_, rowIndex) => (
        <TableRow key={rowIndex} aria-hidden="true" className={rowClassName}>
          {columnClasses.map((colClass, colIndex) => (
            <TableCell key={colIndex} className={cellClassName}>
              <SkeletonLine className={colClass ?? undefined} />
            </TableCell>
          ))}
        </TableRow>
      ))}
    </>
  );
}

TableRoot.displayName = "Table";
TableBody.displayName = "Table.Body";
TableHead.displayName = "Table.Head";
TableRow.displayName = "Table.Row";
TableCell.displayName = "Table.Cell";
TableFooter.displayName = "Table.Footer";
TableHeader.displayName = "Table.Header";
TableResizeHandle.displayName = "Table.ResizeHandle";
TableCheckCell.displayName = "Table.CheckCell";
TableCheckHead.displayName = "Table.CheckHead";
TableCopyCell.displayName = "Table.CopyCell";
TableEmptyCell.displayName = "Table.EmptyCell";
TableEmptyRow.displayName = "Table.EmptyRow";
TableSkeletonRows.displayName = "Table.SkeletonRows";

/**
 * Table — semantic HTML table with styled rows, cells, and selection support.
 *
 * Compound component: `Table` (Root), `.Header`, `.Head`, `.Body`, `.Row`,
 * `.Cell`, `.Footer`, `.CheckCell`, `.CheckHead`, `.CopyCell`, `.EmptyCell`,
 * `.EmptyRow`, `.SkeletonRows`, `.ResizeHandle`.
 *
 * @example
 * ```tsx
 * <Table>
 *   <Table.Header>
 *     <Table.Row>
 *       <Table.CheckHead checked={allSelected} onCheckedChange={toggleAll} />
 *       <Table.Head>Name</Table.Head>
 *     </Table.Row>
 *   </Table.Header>
 *   <Table.Body>
 *     {rows.map((row) => (
 *       <Table.Row key={row.id} variant={selected.has(row.id) ? "selected" : "default"}>
 *         <Table.CheckCell checked={selected.has(row.id)} onCheckedChange={() => toggle(row.id)} />
 *         <Table.Cell>{row.name}</Table.Cell>
 *       </Table.Row>
 *     ))}
 *   </Table.Body>
 * </Table>
 * ```
 */
export const Table = Object.assign(TableRoot, {
  Header: TableHeader,
  Head: TableHead,
  Row: TableRow,
  Body: TableBody,
  Cell: TableCell,
  CheckCell: TableCheckCell,
  CheckHead: TableCheckHead,
  CopyCell: TableCopyCell,
  EmptyCell: TableEmptyCell,
  EmptyRow: TableEmptyRow,
  SkeletonRows: TableSkeletonRows,
  Footer: TableFooter,
  ResizeHandle: TableResizeHandle,
});
