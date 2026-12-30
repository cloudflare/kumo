import * as React from "react";
import type { Menu as MenuPrimitive } from "@base-ui/react/menu";
import type { Icon } from "@phosphor-icons/react";
import { cn } from "../../utils/cn";
import { unwrapLazyElement } from "../../utils/unwrap-lazy-element";

/**
 * Renders a menu row icon inside an icon slot. Spacing comes from the row's
 * `gap-2`, so Phosphor components and pre-rendered elements are laid out
 * identically. The slot also lets icon-less rows detect that a sibling has an
 * icon and inset themselves to keep the text aligned.
 */
export const renderMenuIconNode = (iconProp?: Icon | React.ReactNode) => {
  const IconComponent = unwrapLazyElement(iconProp);
  if (!IconComponent) return null;
  let icon: React.ReactNode;
  if (React.isValidElement<{ className?: string }>(IconComponent)) {
    icon = React.cloneElement(IconComponent, {
      className: cn("h-4 w-4", IconComponent.props.className),
    });
  } else {
    const Comp = IconComponent as React.ComponentType<Record<string, unknown>>;
    icon = <Comp className="h-4 w-4" />;
  }
  return (
    <span data-kumo-part="icon" className="inline-flex shrink-0 items-center">
      {icon}
    </span>
  );
};

/**
 * Insets a row without an icon when another row in the same popup has one,
 * so the text of every row lines up. Same result as the `inset` prop.
 */
export const autoInsetClasses =
  "group-has-[[data-kumo-part=icon]]/menu:not-has-[[data-kumo-part=icon]]:pl-8";

/**
 * Shared layout and interaction styles for every selectable menu row
 * (Item, LinkItem, SubTrigger, CheckboxItem, RadioItem) so they highlight
 * with the same colour, radius and state across DropdownMenu and ContextMenu.
 */
export const menuRowClasses = cn(
  "relative flex cursor-default items-center gap-2 rounded-md px-2 py-1.5 text-base outline-hidden select-none", // base styles
  "focus:text-kumo-default focus-visible:ring-2 focus-visible:ring-kumo-brand", // focus state
  "data-highlighted:bg-kumo-tint", // highlight state
  "data-disabled:pointer-events-none data-disabled:opacity-50", // disabled state
  autoInsetClasses,
);

/**
 * Shared popup surface styles and Base UI enter/exit animation classes for
 * DropdownMenu and ContextMenu.
 */
export const menuPopupClasses = cn(
  "group/menu overflow-hidden bg-kumo-control text-kumo-default outline-hidden", // background; Base UI focuses the popup when the pointer leaves the items
  "max-h-[var(--available-height)] overflow-y-auto", // limit height when list is too long and might go off screen
  "rounded-lg shadow-lg ring ring-kumo-line", // border part
  "min-w-36 p-1.5", // spacing
  "origin-(--transform-origin) transition-[transform,scale,opacity] duration-150 motion-reduce:transition-none", // animation
  "data-starting-style:scale-95 data-starting-style:opacity-0", // enter
  "data-ending-style:scale-95 data-ending-style:opacity-0", // exit
  "data-instant:duration-0", // Base UI skips the animation for keyboard and dismiss transitions
);

export const menuLabelClasses = cn(
  "px-2 py-1.5 text-base font-semibold",
  autoInsetClasses,
);

export const menuSeparatorClasses = "-mx-1 my-1 h-px bg-kumo-hairline";

export const menuShortcutClasses = "ml-auto text-xs tracking-widest opacity-60";

export const menuCheckboxIndicatorClasses =
  "absolute left-2 flex h-3.5 w-3.5 items-center justify-center text-inherit";

/** Matches the `p-1.5` padding on the menu popup. */
const POPUP_PADDING = 6;

export type MenuPositionerSide = MenuPrimitive.Positioner.Props["side"];

function isBlockSide(side: MenuPositionerSide) {
  return side === "top" || side === "bottom";
}

/**
 * Submenu offsets, as functions of the resolved side (the pattern Base UI's
 * submenu demo uses). Beside the trigger, the submenu overlaps the parent menu
 * slightly and cancels the popup padding so its first item lines up with the
 * trigger. If collision avoidance moves it above or below the trigger, it falls
 * back to the same spacing as a top-level menu.
 */
export const submenuSideOffset = ({ side }: { side: MenuPositionerSide }) =>
  isBlockSide(side) ? 8 : 2;
export const submenuAlignOffset = ({ side }: { side: MenuPositionerSide }) =>
  isBlockSide(side) ? 0 : -POPUP_PADDING;
