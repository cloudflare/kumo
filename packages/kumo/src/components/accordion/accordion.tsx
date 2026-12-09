import { Accordion as AccordionBase } from "@base-ui/react/accordion";
import { CaretDownIcon } from "@phosphor-icons/react";
import {
  createContext,
  forwardRef,
  useContext,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import { cn } from "../../utils/cn";

// =============================================================================
// Variants
// =============================================================================

/** Accordion variant and size definitions mapping options to their Tailwind classes. */
export const KUMO_ACCORDION_VARIANTS = {
  variant: {
    default: {
      classes: "divide-y divide-kumo-hairline border-y border-kumo-hairline",
      description: "Borderless list with hairline dividers between items",
    },
    card: {
      classes:
        "divide-y divide-kumo-hairline overflow-hidden rounded-lg bg-kumo-base ring ring-kumo-line",
      description: "All items grouped inside a single card surface",
    },
    separated: {
      classes: "flex flex-col gap-2",
      description: "Each item rendered as its own card surface",
    },
  },
  size: {
    sm: {
      classes: "text-sm",
      description: "Compact spacing for dense dashboard layouts",
    },
    base: {
      classes: "text-base",
      description: "Default spacing for FAQs and settings groups",
    },
  },
} as const;

export const KUMO_ACCORDION_DEFAULT_VARIANTS = {
  variant: "default",
  size: "base",
} as const;

export type KumoAccordionVariant = keyof typeof KUMO_ACCORDION_VARIANTS.variant;
export type KumoAccordionSize = keyof typeof KUMO_ACCORDION_VARIANTS.size;

export interface KumoAccordionVariantsProps {
  /**
   * Visual treatment of the accordion items.
   * - `"default"` — Borderless list with hairline dividers between items
   * - `"card"` — All items grouped inside a single card surface
   * - `"separated"` — Each item rendered as its own card surface
   * @default "default"
   */
  variant?: KumoAccordionVariant;
  /**
   * Density of triggers and panels.
   * - `"sm"` — Compact spacing for dense dashboard layouts
   * - `"base"` — Default spacing for FAQs and settings groups
   * @default "base"
   */
  size?: KumoAccordionSize;
}

export function accordionVariants({
  variant = KUMO_ACCORDION_DEFAULT_VARIANTS.variant,
  size = KUMO_ACCORDION_DEFAULT_VARIANTS.size,
}: KumoAccordionVariantsProps = {}) {
  return cn(
    "w-full",
    KUMO_ACCORDION_VARIANTS.variant[variant].classes,
    KUMO_ACCORDION_VARIANTS.size[size].classes,
  );
}

// =============================================================================
// Context
// =============================================================================

interface AccordionContextValue {
  variant: KumoAccordionVariant;
  size: KumoAccordionSize;
}

const AccordionContext = createContext<AccordionContextValue>({
  variant: KUMO_ACCORDION_DEFAULT_VARIANTS.variant,
  size: KUMO_ACCORDION_DEFAULT_VARIANTS.size,
});

// =============================================================================
// Accordion Root
// =============================================================================

export interface AccordionRootProps<Value = unknown>
  extends
    Omit<AccordionBase.Root.Props<Value>, "className">,
    KumoAccordionVariantsProps {
  /** Additional CSS classes */
  className?: string;
}

/**
 * Root container that coordinates open state across accordion items.
 *
 * @example
 * ```tsx
 * <Accordion.Root defaultValue={["item-1"]}>
 *   <Accordion.Item value="item-1">
 *     <Accordion.Header>
 *       <Accordion.Trigger>What is Kumo?</Accordion.Trigger>
 *     </Accordion.Header>
 *     <Accordion.Panel>Cloudflare's design system.</Accordion.Panel>
 *   </Accordion.Item>
 * </Accordion.Root>
 * ```
 */
function AccordionRoot<Value = unknown>({
  variant = KUMO_ACCORDION_DEFAULT_VARIANTS.variant,
  size = KUMO_ACCORDION_DEFAULT_VARIANTS.size,
  className,
  children,
  ...props
}: AccordionRootProps<Value>) {
  return (
    <AccordionContext.Provider value={{ variant, size }}>
      <AccordionBase.Root
        data-kumo-component="Accordion"
        data-kumo-part="root"
        data-variant={variant}
        data-size={size}
        className={cn(accordionVariants({ variant, size }), className)}
        {...props}
      >
        {children}
      </AccordionBase.Root>
    </AccordionContext.Provider>
  );
}

AccordionRoot.displayName = "Accordion";

// =============================================================================
// Accordion Item
// =============================================================================

type BaseItemProps = ComponentPropsWithoutRef<typeof AccordionBase.Item>;

export interface AccordionItemProps extends Omit<BaseItemProps, "className"> {
  /** Additional CSS classes */
  className?: string;
}

/**
 * Groups an accordion header with its collapsible panel.
 */
const AccordionItem = forwardRef<HTMLDivElement, AccordionItemProps>(
  ({ className, ...props }, ref) => {
    const { variant } = useContext(AccordionContext);

    return (
      <AccordionBase.Item
        ref={ref}
        data-kumo-component="Accordion"
        data-kumo-part="item"
        className={cn(
          "data-disabled:opacity-50",
          variant === "separated" &&
            "overflow-hidden rounded-lg bg-kumo-base ring ring-kumo-line",
          className,
        )}
        {...props}
      />
    );
  },
);

AccordionItem.displayName = "Accordion.Item";

// =============================================================================
// Accordion Header
// =============================================================================

type BaseHeaderProps = ComponentPropsWithoutRef<typeof AccordionBase.Header>;

export interface AccordionHeaderProps extends Omit<
  BaseHeaderProps,
  "className"
> {
  /** Additional CSS classes */
  className?: string;
}

/**
 * Heading wrapper for an accordion trigger. Renders an `<h3>` by default;
 * use the `render` prop (e.g. `render={<h2 />}`) to match your page outline.
 */
const AccordionHeader = forwardRef<HTMLHeadingElement, AccordionHeaderProps>(
  ({ className, ...props }, ref) => {
    return (
      <AccordionBase.Header
        ref={ref}
        data-kumo-component="Accordion"
        data-kumo-part="header"
        className={cn("m-0 flex", className)}
        {...props}
      />
    );
  },
);

AccordionHeader.displayName = "Accordion.Header";

// =============================================================================
// Accordion Trigger
// =============================================================================

type BaseTriggerProps = ComponentPropsWithoutRef<typeof AccordionBase.Trigger>;

export interface AccordionTriggerProps extends Omit<
  BaseTriggerProps,
  "className" | "children"
> {
  /** Trigger label content */
  children?: ReactNode;
  /**
   * Custom open/close indicator rendered at the end of the trigger.
   * Defaults to a rotating caret icon; pass `null` to omit the indicator.
   */
  indicator?: ReactNode;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Button that toggles its sibling panel. Includes a rotating caret indicator
 * matching `Collapsible.DefaultTrigger` by default.
 */
const AccordionTrigger = forwardRef<HTMLButtonElement, AccordionTriggerProps>(
  ({ children, indicator, className, ...props }, ref) => {
    const { variant, size } = useContext(AccordionContext);
    const isBoxed = variant === "card" || variant === "separated";

    const resolvedIndicator =
      indicator === undefined ? (
        <span className="inline-grid size-4 shrink-0 place-items-center text-kumo-subtle">
          <CaretDownIcon
            aria-hidden
            size={12}
            weight="bold"
            className="block size-3 origin-center transition-transform duration-150 ease-out motion-reduce:transition-none [[data-panel-open]_&]:rotate-180"
          />
        </span>
      ) : (
        indicator
      );

    return (
      <AccordionBase.Trigger
        ref={ref}
        data-kumo-component="Accordion"
        data-kumo-part="trigger"
        className={cn(
          // Defensive resets matching Collapsible.DefaultTrigger
          "m-0 border-none bg-transparent shadow-none",
          // Layout, typography, and interaction
          "flex w-full cursor-pointer items-center justify-between gap-3 text-left font-medium text-kumo-default transition-colors duration-150 select-none motion-reduce:transition-none",
          // Focus ring (outline-hidden preserves keyboard focus in forced-colors mode)
          "focus-visible:ring-2 focus-visible:ring-kumo-focus focus-visible:outline-hidden focus-visible:ring-inset",
          // Disabled state
          "disabled:cursor-not-allowed",
          // Density and surface hover
          isBoxed
            ? [
                size === "sm" ? "px-3 py-2" : "px-4 py-3",
                "hover:bg-kumo-tint disabled:hover:bg-transparent",
              ]
            : [
                size === "sm" ? "py-2" : "py-3",
                "rounded-sm hover:text-kumo-strong disabled:hover:text-kumo-default",
              ],
          className,
        )}
        {...props}
      >
        <span className="flex-1">{children}</span>
        {resolvedIndicator}
      </AccordionBase.Trigger>
    );
  },
);

AccordionTrigger.displayName = "Accordion.Trigger";

// =============================================================================
// Accordion Panel
// =============================================================================

type BasePanelProps = ComponentPropsWithoutRef<typeof AccordionBase.Panel>;

export interface AccordionPanelProps extends Omit<
  BasePanelProps,
  "className" | "children"
> {
  /** Panel body content */
  children?: ReactNode;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Animated collapsible panel for an accordion item.
 * Reuses `Collapsible.DefaultPanel`'s height and opacity transition pattern.
 */
const AccordionPanel = forwardRef<HTMLDivElement, AccordionPanelProps>(
  ({ children, className, ...props }, ref) => {
    const { variant, size } = useContext(AccordionContext);
    const isBoxed = variant === "card" || variant === "separated";

    return (
      <AccordionBase.Panel
        ref={ref}
        data-kumo-component="Accordion"
        data-kumo-part="panel"
        className={cn(
          "h-[var(--accordion-panel-height)] overflow-hidden transition-[height,opacity] duration-150 ease-out data-ending-style:h-0 data-ending-style:opacity-0 data-starting-style:h-0 data-starting-style:opacity-0 motion-reduce:transition-none [&[hidden]:not([hidden='until-found'])]:hidden",
          className,
        )}
        {...props}
      >
        <div
          className={cn(
            "text-kumo-subtle",
            isBoxed
              ? size === "sm"
                ? "px-3 pb-3"
                : "px-4 pb-4"
              : size === "sm"
                ? "pb-3"
                : "pb-4",
          )}
        >
          {children}
        </div>
      </AccordionBase.Panel>
    );
  },
);

AccordionPanel.displayName = "Accordion.Panel";

// =============================================================================
// Compound Component Export
// =============================================================================

/**
 * Accordion — stacked disclosure sections built on Base UI's Accordion.
 *
 * Use for FAQs, settings groups, and grouped detail sections. For a single
 * standalone disclosure, use `Collapsible`; for peer views where one is always
 * visible, use `Tabs`.
 *
 * @example
 * ```tsx
 * <Accordion.Root defaultValue={["what-is-kumo"]}>
 *   <Accordion.Item value="what-is-kumo">
 *     <Accordion.Header>
 *       <Accordion.Trigger>What is Kumo?</Accordion.Trigger>
 *     </Accordion.Header>
 *     <Accordion.Panel>
 *       Kumo is Cloudflare's design system built on Base UI and Tailwind CSS v4.
 *     </Accordion.Panel>
 *   </Accordion.Item>
 * </Accordion.Root>
 * ```
 */
export const Accordion = Object.assign(AccordionRoot, {
  Root: AccordionRoot,
  Item: AccordionItem,
  Header: AccordionHeader,
  Trigger: AccordionTrigger,
  Panel: AccordionPanel,
});

// =============================================================================
// Type Exports
// =============================================================================

export type AccordionProps<Value = unknown> = AccordionRootProps<Value>;
export type AccordionValue<Value = unknown> = AccordionBase.Root.Value<Value>;
export type AccordionChangeEventDetails = AccordionBase.Root.ChangeEventDetails;
export type AccordionItemChangeEventDetails =
  AccordionBase.Item.ChangeEventDetails;
