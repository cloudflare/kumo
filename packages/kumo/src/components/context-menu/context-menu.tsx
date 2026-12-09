import { ContextMenu as ContextMenuPrimitive } from "@base-ui/react/context-menu";
import * as React from "react";
import { cn } from "../../utils/cn";
import { resolveVariant } from "../../utils/resolve-variant";
import {
  usePortalContainer,
  type PortalContainer,
} from "../../utils/portal-provider";
import { CaretRightIcon, CheckIcon, type Icon } from "@phosphor-icons/react";
import {
  menuCheckboxIndicatorClasses,
  menuLabelClasses,
  menuPopupClasses,
  menuRowClasses,
  menuSeparatorClasses,
  menuShortcutClasses,
  renderMenuIconNode,
  submenuAlignOffset,
  submenuSideOffset,
} from "../dropdown/menu-shared";

/** Context menu item variant definitions (default and danger styles). */
export const KUMO_CONTEXT_MENU_VARIANTS = {
  variant: {
    default: {
      classes: "",
      description: "Default context menu item appearance",
    },
    danger: {
      classes:
        "text-kumo-danger data-highlighted:bg-kumo-danger/5 data-highlighted:text-kumo-danger",
      description: "Destructive action item",
    },
  },
} as const;

export const KUMO_CONTEXT_MENU_DEFAULT_VARIANTS = {
  variant: "default",
} as const;

export type KumoContextMenuVariant =
  keyof typeof KUMO_CONTEXT_MENU_VARIANTS.variant;

export interface KumoContextMenuVariantsProps {
  /**
   * Visual style of the context menu item.
   * - `"default"` — Standard item appearance
   * - `"danger"` — Destructive action with red text
   * @default "default"
   */
  variant?: KumoContextMenuVariant;
}

export function contextMenuVariants({
  variant = KUMO_CONTEXT_MENU_DEFAULT_VARIANTS.variant,
}: KumoContextMenuVariantsProps = {}) {
  return cn(
    resolveVariant(
      KUMO_CONTEXT_MENU_VARIANTS.variant,
      variant,
      KUMO_CONTEXT_MENU_DEFAULT_VARIANTS.variant,
    ).classes,
  );
}

export type ContextMenuProps = React.ComponentProps<
  typeof ContextMenuPrimitive.Root
>;

/**
 * ContextMenuTrigger — region that opens the context menu on right-click or
 * long-press. Renders a `<div>` by default; pass `render` to attach to an
 * existing element.
 */
const ContextMenuTrigger = React.forwardRef<
  React.ElementRef<typeof ContextMenuPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof ContextMenuPrimitive.Trigger>
>((props, ref) => (
  <ContextMenuPrimitive.Trigger
    ref={ref}
    data-kumo-component="ContextMenu"
    data-kumo-part="trigger"
    {...props}
  />
));
ContextMenuTrigger.displayName = "ContextMenu.Trigger";

/**
 * ContextMenuPortal — moves the menu popup to the end of the document body
 * (or the `KumoPortalProvider` container, if set).
 *
 * Only needed when composing `Positioner` and `Popup` yourself; `Content` and
 * `SubContent` include it.
 */
function ContextMenuPortal({
  container: containerProp,
  ...props
}: Omit<
  React.ComponentProps<typeof ContextMenuPrimitive.Portal>,
  "container"
> & {
  /**
   * Container element for the portal. Use this to render the context menu
   * inside a Shadow DOM or custom container. Overrides `KumoPortalProvider`
   * context.
   * @default document.body (or KumoPortalProvider container if set)
   */
  container?: PortalContainer;
}) {
  const contextContainer = usePortalContainer();
  const container = containerProp ?? contextContainer ?? undefined;

  return <ContextMenuPrimitive.Portal container={container} {...props} />;
}
ContextMenuPortal.displayName = "ContextMenu.Portal";

/**
 * ContextMenuPositioner — positions the context menu popup against the pointer
 * (or a custom `anchor`).
 */
const ContextMenuPositioner = React.forwardRef<
  React.ElementRef<typeof ContextMenuPrimitive.Positioner>,
  React.ComponentPropsWithoutRef<typeof ContextMenuPrimitive.Positioner>
>(({ className, ...props }, ref) => (
  <ContextMenuPrimitive.Positioner
    ref={ref}
    data-kumo-component="ContextMenu"
    data-kumo-part="positioner"
    className={(state) =>
      cn(
        "outline-hidden",
        typeof className === "function" ? className(state) : className,
      )
    }
    {...props}
  />
));
ContextMenuPositioner.displayName = "ContextMenu.Positioner";

/**
 * ContextMenuPopup — the styled menu surface that holds the items.
 * Shares styling and animation with `DropdownMenu.Popup`.
 */
const ContextMenuPopup = React.forwardRef<
  React.ElementRef<typeof ContextMenuPrimitive.Popup>,
  Omit<
    React.ComponentPropsWithoutRef<typeof ContextMenuPrimitive.Popup>,
    "className"
  > & { className?: string }
>(({ className, ...props }, ref) => (
  <ContextMenuPrimitive.Popup
    ref={ref}
    data-kumo-component="ContextMenu"
    data-kumo-part="popup"
    className={cn(menuPopupClasses, className)}
    {...props}
  />
));
ContextMenuPopup.displayName = "ContextMenu.Popup";

export type ContextMenuContentProps = React.ComponentPropsWithoutRef<
  typeof ContextMenuPositioner
> & {
  /**
   * Container element for the portal. Use this to render the context menu
   * inside a Shadow DOM or custom container. Overrides `KumoPortalProvider`
   * context.
   * @default document.body (or KumoPortalProvider container if set)
   */
  container?: PortalContainer;
  /** Classes for the popup surface. */
  className?: string;
};

/**
 * ContextMenuContent — Portal, Positioner and Popup in one.
 *
 * Positioning props go to the Positioner (anchored to the pointer by default),
 * and `className` goes to the Popup. Compose `Portal`, `Positioner` and `Popup`
 * directly when you need more control over either part.
 */
const ContextMenuContent = React.forwardRef<
  React.ElementRef<typeof ContextMenuPositioner>,
  ContextMenuContentProps
>(({ className, children, container, ...props }, ref) => (
  <ContextMenuPortal container={container}>
    <ContextMenuPositioner ref={ref} {...props}>
      <ContextMenuPopup className={className}>{children}</ContextMenuPopup>
    </ContextMenuPositioner>
  </ContextMenuPortal>
));
ContextMenuContent.displayName = "ContextMenu.Content";

const ContextMenuSubTrigger = React.forwardRef<
  React.ElementRef<typeof ContextMenuPrimitive.SubmenuTrigger>,
  React.ComponentPropsWithoutRef<typeof ContextMenuPrimitive.SubmenuTrigger> & {
    inset?: boolean;
    icon?: Icon | React.ReactNode;
  }
>(({ className, inset, children, icon: IconComponent, ...props }, ref) => (
  <ContextMenuPrimitive.SubmenuTrigger
    ref={ref}
    data-kumo-component="ContextMenu"
    data-kumo-part="submenu-trigger"
    className={cn(
      menuRowClasses,
      "data-popup-open:bg-kumo-tint", // keep highlighted while the submenu is open
      inset && "pl-8",
      className,
    )}
    {...props}
  >
    {renderMenuIconNode(IconComponent)}
    {children}
    <CaretRightIcon className="ml-auto h-4 w-4" />
  </ContextMenuPrimitive.SubmenuTrigger>
));
ContextMenuSubTrigger.displayName = "ContextMenu.SubTrigger";

/**
 * ContextMenuSubContent — popup for a nested submenu.
 *
 * Same as `Content`, with submenu offsets matching `DropdownMenu.SubContent`:
 * beside the trigger it cancels the popup padding so the first item lines up
 * with the SubTrigger, and overlaps the parent menu slightly.
 */
const ContextMenuSubContent = React.forwardRef<
  React.ElementRef<typeof ContextMenuContent>,
  ContextMenuContentProps
>(
  (
    {
      align = "start",
      sideOffset = submenuSideOffset,
      alignOffset = submenuAlignOffset,
      ...props
    },
    ref,
  ) => (
    <ContextMenuContent
      ref={ref}
      align={align}
      sideOffset={sideOffset}
      alignOffset={alignOffset}
      {...props}
    />
  ),
);
ContextMenuSubContent.displayName = "ContextMenu.SubContent";

/**
 * ContextMenuItem — a single actionable item within a context menu.
 *
 * For navigation links, use `ContextMenu.LinkItem` instead.
 */
const ContextMenuItem = React.forwardRef<
  React.ElementRef<typeof ContextMenuPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof ContextMenuPrimitive.Item> & {
    inset?: boolean;
    icon?: Icon | React.ReactNode;
    selected?: boolean;
    variant?: KumoContextMenuVariant;
  }
>(
  (
    {
      className,
      inset,
      icon: IconComponent,
      children,
      selected,
      variant = "default",
      ...props
    },
    ref,
  ) => {
    const hasInnerContent =
      Boolean(IconComponent) || Boolean(selected) || children !== undefined;

    return (
      <ContextMenuPrimitive.Item
        ref={ref}
        data-kumo-component="ContextMenu"
        data-kumo-part="item"
        className={cn(
          menuRowClasses,
          inset && "pl-8",
          contextMenuVariants({ variant }),
          className,
        )}
        {...props}
      >
        {hasInnerContent ? (
          <>
            {IconComponent && renderMenuIconNode(IconComponent)}
            {children}
            {selected && (
              <span className="inline-flex">
                <CheckIcon />
              </span>
            )}
          </>
        ) : undefined}
      </ContextMenuPrimitive.Item>
    );
  },
);
ContextMenuItem.displayName = "ContextMenu.Item";

/**
 * ContextMenuLinkItem — a context menu item that navigates to a URL.
 */
const ContextMenuLinkItem = React.forwardRef<
  React.ElementRef<typeof ContextMenuPrimitive.LinkItem>,
  React.ComponentPropsWithoutRef<typeof ContextMenuPrimitive.LinkItem> & {
    inset?: boolean;
    icon?: Icon | React.ReactNode;
    variant?: KumoContextMenuVariant;
  }
>(
  (
    {
      className,
      inset,
      icon: IconComponent,
      children,
      variant = "default",
      ...props
    },
    ref,
  ) => (
    <ContextMenuPrimitive.LinkItem
      ref={ref}
      data-kumo-component="ContextMenu"
      data-kumo-part="link-item"
      className={cn(
        menuRowClasses,
        "text-inherit no-underline",
        inset && "pl-8",
        contextMenuVariants({ variant }),
        className,
      )}
      {...props}
    >
      {IconComponent && renderMenuIconNode(IconComponent)}
      {children}
    </ContextMenuPrimitive.LinkItem>
  ),
);
ContextMenuLinkItem.displayName = "ContextMenu.LinkItem";

const ContextMenuCheckboxItem = React.forwardRef<
  React.ElementRef<typeof ContextMenuPrimitive.CheckboxItem>,
  React.ComponentPropsWithoutRef<typeof ContextMenuPrimitive.CheckboxItem>
>(({ className, children, checked, ...props }, ref) => (
  <ContextMenuPrimitive.CheckboxItem
    ref={ref}
    data-kumo-component="ContextMenu"
    data-kumo-part="checkbox-item"
    className={cn(menuRowClasses, "pl-8 transition-colors", className)}
    checked={checked}
    {...props}
  >
    <ContextMenuPrimitive.CheckboxItemIndicator
      className={menuCheckboxIndicatorClasses}
    >
      <CheckIcon weight="bold" size={12} />
    </ContextMenuPrimitive.CheckboxItemIndicator>
    {children}
  </ContextMenuPrimitive.CheckboxItem>
));
ContextMenuCheckboxItem.displayName = "ContextMenu.CheckboxItem";

const ContextMenuLabel = React.forwardRef<
  React.ElementRef<typeof ContextMenuPrimitive.GroupLabel>,
  React.ComponentPropsWithoutRef<typeof ContextMenuPrimitive.GroupLabel> & {
    inset?: boolean;
  }
>(({ className, inset, ...props }, ref) => (
  <ContextMenuPrimitive.GroupLabel
    ref={ref}
    className={cn(menuLabelClasses, inset && "pl-8", className)}
    {...props}
  />
));
ContextMenuLabel.displayName = "ContextMenu.Label";

const ContextMenuSeparator = React.forwardRef<
  React.ElementRef<typeof ContextMenuPrimitive.Separator>,
  React.ComponentPropsWithoutRef<typeof ContextMenuPrimitive.Separator>
>(({ className, ...props }, ref) => (
  <ContextMenuPrimitive.Separator
    ref={ref}
    className={cn(menuSeparatorClasses, className)}
    {...props}
  />
));
ContextMenuSeparator.displayName = "ContextMenu.Separator";

const ContextMenuShortcut = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement>) => (
  <span className={cn(menuShortcutClasses, className)} {...props} />
);
ContextMenuShortcut.displayName = "ContextMenu.Shortcut";

const ContextMenuRadioItem = React.forwardRef<
  React.ElementRef<typeof ContextMenuPrimitive.RadioItem>,
  React.ComponentPropsWithoutRef<typeof ContextMenuPrimitive.RadioItem> & {
    inset?: boolean;
    icon?: Icon | React.ReactNode;
  }
>(({ className, children, inset, icon: IconComponent, ...props }, ref) => (
  <ContextMenuPrimitive.RadioItem
    ref={ref}
    data-kumo-component="ContextMenu"
    data-kumo-part="radio-item"
    className={cn(menuRowClasses, inset && "pl-8", className)}
    {...props}
  >
    {IconComponent && renderMenuIconNode(IconComponent)}
    {children}
  </ContextMenuPrimitive.RadioItem>
));
ContextMenuRadioItem.displayName = "ContextMenu.RadioItem";

const ContextMenuRadioItemIndicator = React.forwardRef<
  React.ElementRef<typeof ContextMenuPrimitive.RadioItemIndicator>,
  React.ComponentPropsWithoutRef<typeof ContextMenuPrimitive.RadioItemIndicator>
>(({ className, children, ...props }, ref) => (
  <ContextMenuPrimitive.RadioItemIndicator
    ref={ref}
    className={cn("ml-auto", className)}
    {...props}
  >
    {children ?? <CheckIcon className="h-4 w-4" />}
  </ContextMenuPrimitive.RadioItemIndicator>
));
ContextMenuRadioItemIndicator.displayName = "ContextMenu.RadioItemIndicator";

/**
 * ContextMenu — accessible menu opened by right-clicking or long-pressing a
 * trigger area. Shares item, separator, group, submenu and shortcut styling
 * with `DropdownMenu`.
 *
 * Always provide a visible alternative to the same actions (such as a
 * `DropdownMenu` button or row controls) for keyboard and touch users.
 *
 * Compound component: `ContextMenu` (Root), `.Trigger`, `.Content`, `.Item`,
 * `.LinkItem`, `.CheckboxItem`, `.RadioGroup`, `.RadioItem`,
 * `.RadioItemIndicator`, `.Sub`, `.SubTrigger`, `.SubContent`, `.Label`,
 * `.Separator`, `.Shortcut`, `.Group`. `.Content` and `.SubContent` combine
 * `.Portal`, `.Positioner` and `.Popup`, which can also be composed directly.
 *
 * Built on `@base-ui/react/context-menu`.
 *
 * @example
 * ```tsx
 * <ContextMenu>
 *   <ContextMenu.Trigger className="rounded-lg border border-dashed border-kumo-line p-8">
 *     Right-click here
 *   </ContextMenu.Trigger>
 *   <ContextMenu.Content>
 *     <ContextMenu.Item>Edit</ContextMenu.Item>
 *     <ContextMenu.Item icon={CopyIcon}>
 *       Duplicate
 *       <ContextMenu.Shortcut>⌘D</ContextMenu.Shortcut>
 *     </ContextMenu.Item>
 *     <ContextMenu.Separator />
 *     <ContextMenu.Item variant="danger">Delete</ContextMenu.Item>
 *   </ContextMenu.Content>
 * </ContextMenu>
 * ```
 *
 * @see https://base-ui.com/react/components/context-menu
 */
export const ContextMenu = Object.assign(ContextMenuPrimitive.Root, {
  Trigger: ContextMenuTrigger,
  Portal: ContextMenuPortal,
  Positioner: ContextMenuPositioner,
  Popup: ContextMenuPopup,
  Sub: ContextMenuPrimitive.SubmenuRoot,
  SubTrigger: ContextMenuSubTrigger,
  SubContent: ContextMenuSubContent,
  Content: ContextMenuContent,
  Item: ContextMenuItem,
  LinkItem: ContextMenuLinkItem,
  CheckboxItem: ContextMenuCheckboxItem,
  RadioGroup: ContextMenuPrimitive.RadioGroup,
  RadioItem: ContextMenuRadioItem,
  RadioItemIndicator: ContextMenuRadioItemIndicator,
  Label: ContextMenuLabel,
  Separator: ContextMenuSeparator,
  Shortcut: ContextMenuShortcut,
  Group: ContextMenuPrimitive.Group,
});
