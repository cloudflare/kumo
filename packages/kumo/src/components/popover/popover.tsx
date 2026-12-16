import { Popover as PopoverBase } from "@base-ui/react/popover";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cn } from "../../utils/cn";
import {
  usePortalContainer,
  type PortalContainer,
} from "../../utils/portal-provider";

/** Popover side variant definitions mapping positions to their Tailwind classes. */
export const KUMO_POPOVER_VARIANTS = {
  side: {
    top: {
      classes: "",
      description: "Popover appears above the trigger",
    },
    bottom: {
      classes: "",
      description: "Popover appears below the trigger",
    },
    left: {
      classes: "",
      description: "Popover appears to the left of the trigger",
    },
    right: {
      classes: "",
      description: "Popover appears to the right of the trigger",
    },
  },
} as const;

export const KUMO_POPOVER_DEFAULT_VARIANTS = {
  side: "bottom",
} as const;

// Derived types from KUMO_POPOVER_VARIANTS
export type KumoPopoverSide = keyof typeof KUMO_POPOVER_VARIANTS.side;

export interface KumoPopoverVariantsProps {
  /**
   * Which side of the trigger the popover appears on.
   * - `"top"` — Above the trigger
   * - `"bottom"` — Below the trigger
   * - `"left"` — Left of the trigger
   * - `"right"` — Right of the trigger
   * @default "bottom"
   */
  side?: KumoPopoverSide;
}

// ============================================================================
// Popover Root
// ============================================================================

type BasePopoverRootProps = ComponentPropsWithoutRef<typeof PopoverBase.Root>;

export type PopoverRootProps = BasePopoverRootProps;

function PopoverRoot({ children, ...props }: PopoverRootProps) {
  return <PopoverBase.Root {...props}>{children}</PopoverBase.Root>;
}

PopoverRoot.displayName = "Popover";

// ============================================================================
// Popover Trigger
// ============================================================================

type BasePopoverTriggerProps = ComponentPropsWithoutRef<
  typeof PopoverBase.Trigger
>;

export type PopoverTriggerProps = BasePopoverTriggerProps & {
  /**
   * @deprecated Use the `render` prop instead.
   * @example `<Popover.Trigger render={<Button />}>Open</Popover.Trigger>` instead of `<Popover.Trigger asChild><Button>Open</Button></Popover.Trigger>`
   */
  asChild?: boolean;
};

function PopoverTrigger({
  children,
  className,
  asChild,
  render,
  ...props
}: PopoverTriggerProps) {
  // Support both render prop (preferred) and deprecated asChild pattern
  // When using asChild, children IS the render element, so don't pass it as children
  const resolvedRender =
    render ??
    (asChild ? (children as BasePopoverTriggerProps["render"]) : undefined);

  return (
    <PopoverBase.Trigger
      data-kumo-component="Popover"
      data-kumo-part="trigger"
      className={className}
      render={resolvedRender}
      {...props}
    >
      {asChild ? undefined : children}
    </PopoverBase.Trigger>
  );
}

PopoverTrigger.displayName = "Popover.Trigger";

// ============================================================================
// Popover Portal
// ============================================================================

type BasePopoverPortalProps = ComponentPropsWithoutRef<
  typeof PopoverBase.Portal
>;

export type PopoverPortalProps = Omit<BasePopoverPortalProps, "container"> & {
  /**
   * Container element for the portal. Use this to render the popover inside
   * a Shadow DOM or custom container. Overrides `KumoPortalProvider` context.
   * @default document.body (or KumoPortalProvider container if set)
   */
  container?: PortalContainer;
};

function PopoverPortal({
  container: containerProp,
  ...props
}: PopoverPortalProps) {
  const contextContainer = usePortalContainer();
  const container = containerProp ?? contextContainer ?? undefined;

  return <PopoverBase.Portal container={container} {...props} />;
}

PopoverPortal.displayName = "Popover.Portal";

// ============================================================================
// Popover Backdrop
// ============================================================================

type BasePopoverBackdropProps = ComponentPropsWithoutRef<
  typeof PopoverBase.Backdrop
>;

export type PopoverBackdropProps = BasePopoverBackdropProps;

function PopoverBackdrop(props: PopoverBackdropProps) {
  return <PopoverBase.Backdrop {...props} />;
}

PopoverBackdrop.displayName = "Popover.Backdrop";

// ============================================================================
// Popover Positioner
// ============================================================================

type BasePopoverPositionerProps = ComponentPropsWithoutRef<
  typeof PopoverBase.Positioner
>;

export type PopoverPositionerProps = BasePopoverPositionerProps;

function PopoverPositioner({
  side = KUMO_POPOVER_DEFAULT_VARIANTS.side,
  sideOffset = 8,
  ...props
}: PopoverPositionerProps) {
  return (
    <PopoverBase.Positioner side={side} sideOffset={sideOffset} {...props} />
  );
}

PopoverPositioner.displayName = "Popover.Positioner";

// ============================================================================
// Popover Popup
// ============================================================================

type BasePopoverPopupProps = ComponentPropsWithoutRef<typeof PopoverBase.Popup>;

export type PopoverPopupProps = BasePopoverPopupProps;

const popupBaseClassName =
  "flex flex-col rounded-(--radius-kumo-card) bg-kumo-base px-4 py-3 text-sm text-kumo-default shadow-(--shadow-kumo-popover) outline outline-kumo-line kumo-popover-popup";

function PopoverPopup({ className, ...props }: PopoverPopupProps) {
  return (
    <PopoverBase.Popup
      data-kumo-component="Popover"
      data-kumo-part="popup"
      className={(state) =>
        cn(
          popupBaseClassName,
          "origin-(--transform-origin) transition-[transform,scale,opacity] duration-(--kumo-duration-fast)",
          "data-starting-style:scale-90 data-starting-style:opacity-0",
          "data-ending-style:scale-90 data-ending-style:opacity-0",
          "data-instant:duration-0",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

PopoverPopup.displayName = "Popover.Popup";

// ============================================================================
// Popover Arrow
// ============================================================================

type BasePopoverArrowProps = ComponentPropsWithoutRef<typeof PopoverBase.Arrow>;

export type PopoverArrowProps = BasePopoverArrowProps;

function PopoverArrow({
  className,
  children = <ArrowSvg />,
  ...props
}: PopoverArrowProps) {
  return (
    <PopoverBase.Arrow
      data-kumo-component="Popover"
      data-kumo-part="arrow"
      className={(state) =>
        cn(
          "flex",
          "data-[side=bottom]:-top-2",
          "data-[side=left]:right-[-13px] data-[side=left]:rotate-90",
          "data-[side=right]:left-[-13px] data-[side=right]:-rotate-90",
          "data-[side=top]:-bottom-2 data-[side=top]:rotate-180",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    >
      {children}
    </PopoverBase.Arrow>
  );
}

PopoverArrow.displayName = "Popover.Arrow";

// ============================================================================
// Popover Viewport
// ============================================================================

type BasePopoverViewportProps = ComponentPropsWithoutRef<
  typeof PopoverBase.Viewport
>;

export type PopoverViewportProps = BasePopoverViewportProps;

function PopoverViewport(props: PopoverViewportProps) {
  return <PopoverBase.Viewport {...props} />;
}

PopoverViewport.displayName = "Popover.Viewport";

// ============================================================================
// Popover Content
// ============================================================================

/** Alignment options for popover positioning */
type PopoverAlign = "start" | "center" | "end";

/**
 * Popover content panel props.
 *
 * @deprecated Prefer composing `Popover.Portal`, `Popover.Positioner`,
 * `Popover.Popup`, and `Popover.Arrow` to match Base UI's structure.
 *
 * @example
 * ```tsx
 * <Popover.Content side="top" align="start" sideOffset={12}>
 *   <p>Popover body</p>
 * </Popover.Content>
 * ```
 */
export type PopoverContentProps = KumoPopoverVariantsProps & {
  /**
   * An element to position the popup against.
   * By default, the popup will be positioned against the trigger.
   *
   * Accepts a DOM element, a ref to a DOM element, a virtual element
   * (object with a `getBoundingClientRect` method), or a function
   * returning any of these.
   *
   * This is useful when the popover trigger and the desired anchor point
   * are in different component trees, or when positioning against a
   * coordinate (e.g., a `DOMRect` from `getBoundingClientRect()`).
   *
   * @example Virtual element (e.g., anchoring to a DOMRect)
   * ```tsx
   * <Popover open={open} onOpenChange={setOpen}>
   *   <Popover.Content anchor={{ getBoundingClientRect: () => anchorRect }}>
   *     <p>Anchored content</p>
   *   </Popover.Content>
   * </Popover>
   * ```
   */
  anchor?: BasePopoverPositionerProps["anchor"];
  /**
   * How to align the popover relative to the trigger.
   * @default "center"
   */
  align?: PopoverAlign;
  /**
   * Distance between the trigger and the popover in pixels.
   * @default 8
   */
  sideOffset?: number;
  /**
   * Additional offset along the alignment axis in pixels.
   * @default 0
   */
  alignOffset?: number;
  /**
   * Determines which CSS `position` property to use.
   * Use "fixed" when the popover needs to escape stacking contexts (e.g., inside sticky headers).
   * @default "absolute"
   */
  positionMethod?: "absolute" | "fixed";
  /** Additional CSS classes merged via `cn()`. */
  className?: string;
  /** Content to render inside the popover. */
  children?: ReactNode;
  /**
   * Container element for the portal. Use this to render the popover inside
   * a Shadow DOM or custom container. Overrides `KumoPortalProvider` context.
   * @default document.body (or KumoPortalProvider container if set)
   */
  container?: PortalContainer;
};

function PopoverContent({
  children,
  side = KUMO_POPOVER_DEFAULT_VARIANTS.side,
  align = "center",
  sideOffset = 8,
  alignOffset = 0,
  positionMethod = "absolute",
  anchor,
  className,
  container: containerProp,
}: PopoverContentProps) {
  return (
    <PopoverPortal container={containerProp}>
      <PopoverPositioner
        anchor={anchor}
        align={align}
        alignOffset={alignOffset}
        side={side}
        sideOffset={sideOffset}
        positionMethod={positionMethod}
      >
        <PopoverBase.Popup
          data-kumo-component="Popover"
          data-kumo-part="popup"
          className={cn(
            popupBaseClassName,
            "transition-opacity duration-(--kumo-duration-fast)",
            "data-starting-style:opacity-0",
            "data-ending-style:opacity-0",
            "data-instant:duration-0",
            className,
          )}
        >
          <PopoverArrow />
          {children}
        </PopoverBase.Popup>
      </PopoverPositioner>
    </PopoverPortal>
  );
}

PopoverContent.displayName = "Popover.Content";

// ============================================================================
// Popover Title
// ============================================================================

type BasePopoverTitleProps = ComponentPropsWithoutRef<typeof PopoverBase.Title>;

export type PopoverTitleProps = BasePopoverTitleProps;

function PopoverTitle({ className, ...props }: PopoverTitleProps) {
  return (
    <PopoverBase.Title
      className={cn("m-0 text-base leading-6 font-medium", className)}
      {...props}
    />
  );
}

PopoverTitle.displayName = "Popover.Title";

// ============================================================================
// Popover Description
// ============================================================================

type BasePopoverDescriptionProps = ComponentPropsWithoutRef<
  typeof PopoverBase.Description
>;

export type PopoverDescriptionProps = BasePopoverDescriptionProps;

function PopoverDescription({ className, ...props }: PopoverDescriptionProps) {
  return (
    <PopoverBase.Description
      className={cn("m-0 text-base leading-6 text-kumo-subtle", className)}
      {...props}
    />
  );
}

PopoverDescription.displayName = "Popover.Description";

// ============================================================================
// Popover Close
// ============================================================================

type BasePopoverCloseProps = ComponentPropsWithoutRef<typeof PopoverBase.Close>;

export type PopoverCloseProps = BasePopoverCloseProps & {
  /**
   * @deprecated Use the `render` prop instead.
   * @example `<Popover.Close render={<Button />}>Close</Popover.Close>` instead of `<Popover.Close asChild><Button>Close</Button></Popover.Close>`
   */
  asChild?: boolean;
};

function PopoverClose({
  children,
  className,
  asChild,
  render,
  ...props
}: PopoverCloseProps) {
  // Support both render prop (preferred) and deprecated asChild pattern
  // When using asChild, children IS the render element, so don't pass it as children
  const resolvedRender =
    render ??
    (asChild ? (children as BasePopoverCloseProps["render"]) : undefined);

  return (
    <PopoverBase.Close className={className} render={resolvedRender} {...props}>
      {asChild ? undefined : children}
    </PopoverBase.Close>
  );
}

PopoverClose.displayName = "Popover.Close";

// ============================================================================
// Arrow SVG
// ============================================================================

/**
 * Arrow SVG with three paths for proper border rendering in both light and dark modes.
 * This approach matches Base UI's popover/tooltip implementation.
 *
 * The three paths are:
 * 1. ArrowFill - The main arrow body, matches popover background
 * 2. ArrowOuterStroke - Border visible in light mode only (transparent in dark)
 * 3. ArrowInnerStroke - Border visible in dark mode only (transparent in light)
 *
 * This is necessary because the outer and inner stroke paths have different geometries,
 * and using both ensures the arrow border aligns perfectly with the popover's outline
 * in both color modes.
 *
 * @see https://base-ui.com/react/components/popover
 */
function ArrowSvg(props: React.ComponentProps<"svg">) {
  return (
    <svg width="20" height="10" viewBox="0 0 20 10" fill="none" {...props}>
      <path
        d="M9.66437 2.60207L4.80758 6.97318C4.07308 7.63423 3.11989 8 2.13172 8H0V10H20V8H18.5349C17.5468 8 16.5936 7.63423 15.8591 6.97318L11.0023 2.60207C10.622 2.2598 10.0447 2.25979 9.66437 2.60207Z"
        className="fill-kumo-base"
      />
      <path
        d="M8.99542 1.85876C9.75604 1.17425 10.9106 1.17422 11.6713 1.85878L16.5281 6.22989C17.0789 6.72568 17.7938 7.00001 18.5349 7.00001L15.89 7L11.0023 2.60207C10.622 2.2598 10.0447 2.2598 9.66436 2.60207L4.77734 7L2.13171 7.00001C2.87284 7.00001 3.58774 6.72568 4.13861 6.22989L8.99542 1.85876Z"
        className="fill-kumo-arrow-edge"
      />
      <path
        d="M10.3333 3.34539L5.47654 7.71648C4.55842 8.54279 3.36693 9 2.13172 9H0V8H2.13172C3.11989 8 4.07308 7.63423 4.80758 6.97318L9.66437 2.60207C10.0447 2.25979 10.622 2.2598 11.0023 2.60207L15.8591 6.97318C16.5936 7.63423 17.5468 8 18.5349 8H20V9H18.5349C17.2998 9 16.1083 8.54278 15.1901 7.71648L10.3333 3.34539Z"
        className="fill-kumo-arrow-stroke"
      />
    </svg>
  );
}

// ============================================================================
// Compound Component Export
// ============================================================================

/**
 * Popover component for displaying accessible popup content anchored to a trigger.
 *
 * @example
 * ```tsx
 * <Popover.Root>
 *   <Popover.Trigger render={<Button>Open</Button>} />
 *   <Popover.Portal>
 *     <Popover.Positioner>
 *       <Popover.Popup>
 *         <Popover.Arrow />
 *         <Popover.Title>Notifications</Popover.Title>
 *         <Popover.Description>You are all caught up!</Popover.Description>
 *       </Popover.Popup>
 *     </Popover.Positioner>
 *   </Popover.Portal>
 * </Popover.Root>
 * ```
 *
 * @see https://base-ui.com/react/components/popover
 */
export const Popover = Object.assign(PopoverRoot, {
  Root: PopoverRoot,
  Trigger: PopoverTrigger,
  Portal: PopoverPortal,
  Backdrop: PopoverBackdrop,
  Positioner: PopoverPositioner,
  Popup: PopoverPopup,
  Arrow: PopoverArrow,
  Viewport: PopoverViewport,
  Content: PopoverContent,
  Title: PopoverTitle,
  Description: PopoverDescription,
  Close: PopoverClose,
});

// Export sub-components for direct access and type inference
export {
  PopoverRoot,
  PopoverTrigger,
  PopoverPortal,
  PopoverBackdrop,
  PopoverPositioner,
  PopoverPopup,
  PopoverArrow,
  PopoverViewport,
  PopoverContent,
  PopoverTitle,
  PopoverDescription,
  PopoverClose,
};
