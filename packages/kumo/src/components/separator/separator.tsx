import { Separator as BaseSeparator } from "@base-ui/react/separator";
import {
  forwardRef,
  useId,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import { cn } from "../../utils/cn";
import { resolveVariant } from "../../utils/resolve-variant";

/** Base styles applied to all separator variants. */
export const KUMO_SEPARATOR_BASE_STYLES = "shrink-0 border-0 border-kumo-line";

/** Separator variant definitions mapping variant and orientation options to their Tailwind classes and descriptions. */
export const KUMO_SEPARATOR_VARIANTS = {
  variant: {
    solid: {
      classes: "border-solid",
      description: "Solid 1px divider line",
    },
    dashed: {
      classes: "border-dashed",
      description: "Dashed 1px divider line",
    },
  },
  orientation: {
    horizontal: {
      classes: "w-full border-t",
      description: "Horizontal rule spanning the full container width",
    },
    vertical: {
      classes: "self-stretch border-l",
      description:
        "Vertical rule stretching to match its flex or grid container height",
    },
  },
} as const;

export const KUMO_SEPARATOR_DEFAULT_VARIANTS = {
  variant: "solid",
  orientation: "horizontal",
} as const;

// Derived types from KUMO_SEPARATOR_VARIANTS
export type KumoSeparatorVariant = keyof typeof KUMO_SEPARATOR_VARIANTS.variant;
export type KumoSeparatorOrientation =
  keyof typeof KUMO_SEPARATOR_VARIANTS.orientation;

export interface KumoSeparatorVariantsProps {
  /**
   * Line style variant.
   * - `"solid"` — Solid 1px divider line
   * - `"dashed"` — Dashed 1px divider line
   * @default "solid"
   */
  variant?: KumoSeparatorVariant;
  /**
   * Direction of the separator.
   * - `"horizontal"` — Horizontal rule spanning the full container width
   * - `"vertical"` — Vertical rule stretching to match its flex or grid container height
   * @default "horizontal"
   */
  orientation?: KumoSeparatorOrientation;
}

export function separatorVariants({
  variant = KUMO_SEPARATOR_DEFAULT_VARIANTS.variant,
  orientation = KUMO_SEPARATOR_DEFAULT_VARIANTS.orientation,
}: KumoSeparatorVariantsProps = {}) {
  return cn(
    KUMO_SEPARATOR_BASE_STYLES,
    resolveVariant(
      KUMO_SEPARATOR_VARIANTS.variant,
      variant,
      KUMO_SEPARATOR_DEFAULT_VARIANTS.variant,
    ).classes,
    resolveVariant(
      KUMO_SEPARATOR_VARIANTS.orientation,
      orientation,
      KUMO_SEPARATOR_DEFAULT_VARIANTS.orientation,
    ).classes,
  );
}

type BaseSeparatorProps = Omit<
  ComponentPropsWithoutRef<typeof BaseSeparator>,
  "className" | "orientation" | "children"
>;

/**
 * Separator component props.
 *
 * @example
 * ```tsx
 * <Separator />
 * <Separator variant="dashed" />
 * <Separator orientation="vertical" />
 * <Separator>or</Separator>
 * ```
 */
export interface SeparatorProps
  extends BaseSeparatorProps, KumoSeparatorVariantsProps {
  /** Additional CSS classes merged via `cn()`. Use kumo semantic tokens only. */
  className?: string;
  /**
   * Optional centered text label rendered between two horizontal lines.
   * Only rendered when `orientation="horizontal"`; ignored when vertical.
   */
  children?: ReactNode;
}

/**
 * Visual and semantic divider between sections or inline items, built on Base UI's Separator.
 * Supports horizontal and vertical orientations, solid and dashed styles, and an optional
 * centered label for horizontal rules.
 *
 * For dividers inside menus, selects, or dialogs, use their own `.Separator` sub-component.
 *
 * @example
 * ```tsx
 * <Separator />
 * <Separator variant="dashed" />
 * <Separator>or</Separator>
 * <div className="flex items-center gap-3">
 *   <span>Item A</span>
 *   <Separator orientation="vertical" />
 *   <span>Item B</span>
 * </div>
 * ```
 */
export const Separator = forwardRef<HTMLDivElement, SeparatorProps>(
  (
    {
      variant = KUMO_SEPARATOR_DEFAULT_VARIANTS.variant,
      orientation = KUMO_SEPARATOR_DEFAULT_VARIANTS.orientation,
      className,
      children,
      ...props
    },
    ref,
  ) => {
    const labelId = useId();
    const hasLabel =
      orientation === "horizontal" &&
      children !== undefined &&
      children !== null &&
      children !== false &&
      children !== "";

    if (hasLabel) {
      const variantClasses = resolveVariant(
        KUMO_SEPARATOR_VARIANTS.variant,
        variant,
        KUMO_SEPARATOR_DEFAULT_VARIANTS.variant,
      ).classes;
      const lineClasses = cn(
        "min-w-4 flex-1 border-0 border-t border-kumo-line",
        variantClasses,
      );

      return (
        <BaseSeparator
          ref={ref}
          orientation="horizontal"
          className={cn(
            "flex w-full shrink-0 items-center gap-3 text-xs text-kumo-subtle",
            className,
          )}
          // A separator is not named from its content, so point it at the label.
          aria-labelledby={props["aria-label"] ? undefined : labelId}
          {...props}
        >
          <span aria-hidden="true" className={lineClasses} />
          <span id={labelId} className="text-center">
            {children}
          </span>
          <span aria-hidden="true" className={lineClasses} />
        </BaseSeparator>
      );
    }

    return (
      <BaseSeparator
        ref={ref}
        orientation={orientation}
        className={cn(separatorVariants({ variant, orientation }), className)}
        {...props}
      />
    );
  },
);

Separator.displayName = "Separator";
