import React from "react";
import { ArrowsClockwise, type Icon } from "@phosphor-icons/react";
import { Loader } from "../loader/loader";
import { Tooltip } from "../tooltip/tooltip";
import { cn } from "../../utils/cn";
import { resolveVariant } from "../../utils/resolve-variant";
import { useLink, type UseLinkOptions } from "../../utils/link-provider";
import { unwrapLazyElement } from "../../utils/unwrap-lazy-element";

/** Button variant definitions mapping shape, size, and variant names to their Tailwind classes. */
export const KUMO_BUTTON_VARIANTS = {
  shape: {
    base: {
      classes: "",
      description: "Default rectangular button shape",
    },
    square: {
      classes: "items-center justify-center p-0",
      description: "Square button for icon-only actions",
    },
    circle: {
      classes: "items-center justify-center p-0 rounded-full",
      description: "Circular button for icon-only actions",
    },
  },
  // Each size leaves a whole-pixel gap between the label's line box and the
  // button edge. text-base's 21px line box would leave 7.5px in h-9, and
  // browsers round the text up or down depending on where the button lands
  // on the page, so base and lg use a 20px line box instead.
  size: {
    xs: {
      classes: "h-5 gap-1 rounded-sm px-1.5 text-xs",
      description: "Extra small button for compact UIs",
    },
    sm: {
      classes: "h-6.5 gap-1 rounded-md px-2 text-xs",
      description: "Small button for secondary actions",
    },
    base: {
      classes: "h-9 gap-1.5 rounded-lg px-3 text-base leading-5",
      description: "Default button size",
    },
    lg: {
      classes: "h-10 gap-2 rounded-lg px-4 text-base leading-5",
      description: "Large button for primary CTAs",
    },
  },
  compactSize: {
    xs: { classes: "size-3.5" },
    sm: { classes: "size-6.5" },
    base: { classes: "size-9" },
    lg: { classes: "size-10" },
  },
  variant: {
    primary: {
      classes:
        "relative overflow-hidden bg-(--kumo-button-emphasis-bg) !text-white ring ring-(--kumo-button-emphasis-ring) focus:ring-(--kumo-button-emphasis-ring) focus-visible:ring-(--kumo-button-emphasis-ring) active:ring-(--kumo-button-emphasis-ring) disabled:opacity-50",
      description: "High-emphasis button for primary actions",
    },
    secondary: {
      classes:
        "bg-kumo-base !text-kumo-default ring not-disabled:hover:bg-kumo-tint disabled:bg-kumo-base/50 disabled:!text-kumo-default/70 ring-kumo-line data-[state=open]:bg-kumo-base",
      description: "Default button style for most actions",
    },
    ghost: {
      classes: "text-kumo-default hover:bg-kumo-tint shadow-none",
      description: "Minimal button with no background",
    },
    destructive: {
      classes:
        "relative overflow-hidden bg-(--kumo-button-emphasis-bg) !text-white ring ring-(--kumo-button-emphasis-ring) focus:ring-(--kumo-button-emphasis-ring) focus-visible:ring-(--kumo-button-emphasis-ring) active:ring-(--kumo-button-emphasis-ring) disabled:opacity-50",
      description: "Danger button for destructive actions like delete",
    },
    "secondary-destructive": {
      classes:
        "bg-kumo-base !text-kumo-danger ring not-disabled:hover:!text-kumo-danger not-disabled:hover:ring-kumo-danger/30 disabled:bg-kumo-base/50 disabled:!text-kumo-danger/70 ring-kumo-line data-[state=open]:bg-kumo-base",
      description:
        "Secondary button with destructive text for less prominent dangerous actions",
    },
    outline: {
      classes:
        "bg-transparent text-kumo-default ring ring-kumo-line transition-colors not-disabled:hover:text-kumo-strong not-disabled:hover:ring-kumo-focus/25",
      description: "Bordered button with transparent background",
    },
  },
} as const;

export const KUMO_BUTTON_DEFAULT_VARIANTS = {
  shape: "base",
  size: "base",
  variant: "secondary",
} as const;

// Derived types from KUMO_BUTTON_VARIANTS
export type KumoButtonShape = keyof typeof KUMO_BUTTON_VARIANTS.shape;
export type KumoButtonSize = keyof typeof KUMO_BUTTON_VARIANTS.size;
export type KumoButtonVariant = keyof typeof KUMO_BUTTON_VARIANTS.variant;

export interface KumoButtonVariantsProps {
  /**
   * Button shape.
   * - `"base"` — Default rectangular button
   * - `"square"` — Square button for icon-only actions
   * - `"circle"` — Circular button for icon-only actions
   * @default "base"
   */
  shape?: KumoButtonShape;
  /**
   * Button size.
   * - `"xs"` — Extra small for compact UIs
   * - `"sm"` — Small for secondary actions
   * - `"base"` — Default size
   * - `"lg"` — Large for primary CTAs
   * @default "base"
   */
  size?: KumoButtonSize;
  /**
   * Visual style of the button.
   * - `"primary"` — High-emphasis, brand-colored for primary actions
   * - `"secondary"` — Default style with border for most actions
   * - `"ghost"` — Minimal, no background for tertiary actions
   * - `"destructive"` — Danger button for destructive actions
   * - `"secondary-destructive"` — Secondary style with destructive text
   * - `"outline"` — Bordered with transparent background
   * @default "secondary"
   */
  variant?: KumoButtonVariant;
}

export function buttonVariants({
  variant = KUMO_BUTTON_DEFAULT_VARIANTS.variant,
  size = KUMO_BUTTON_DEFAULT_VARIANTS.size,
  shape = KUMO_BUTTON_DEFAULT_VARIANTS.shape,
}: KumoButtonVariantsProps = {}) {
  const isCompactShape = shape === "square" || shape === "circle";

  return cn(
    // Base styles
    "group flex w-max shrink-0 items-center font-medium select-none",
    "border-0 shadow-xs",
    "focus:ring-kumo-focus/50 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-kumo-brand",
    "cursor-pointer",
    // Disabled state
    "disabled:cursor-not-allowed disabled:text-kumo-subtle",
    resolveVariant(
      KUMO_BUTTON_VARIANTS.size,
      size,
      KUMO_BUTTON_DEFAULT_VARIANTS.size,
    ).classes,
    resolveVariant(
      KUMO_BUTTON_VARIANTS.shape,
      shape,
      KUMO_BUTTON_DEFAULT_VARIANTS.shape,
    ).classes,
    isCompactShape &&
      resolveVariant(
        KUMO_BUTTON_VARIANTS.compactSize,
        size,
        KUMO_BUTTON_DEFAULT_VARIANTS.size,
      ).classes,
    resolveVariant(
      KUMO_BUTTON_VARIANTS.variant,
      variant,
      KUMO_BUTTON_DEFAULT_VARIANTS.variant,
    ).classes,
  );
}

// Icons carry built-in whitespace inside their viewBox, so trim the leading
// padding of icon + text buttons to optically match the trailing padding.
const ICON_LEADING_PADDING: Record<KumoButtonSize, string> = {
  xs: "pl-1",
  sm: "pl-1.5",
  base: "pl-2.5",
  lg: "pl-3.5",
};

const getIconPaddingClasses = (
  shape: KumoButtonShape,
  size: KumoButtonSize,
  iconNode: React.ReactNode,
  children: React.ReactNode,
) => {
  const hasText = React.Children.toArray(children).some(
    (child) => child !== "",
  );
  if (shape !== "base" || !hasText || iconNode == null) return undefined;
  return ICON_LEADING_PADDING[size];
};

// Normalize icon prop to support both React elements and component types
const renderIconNode = (iconProp?: Icon | React.ReactNode) => {
  const IconComponent = unwrapLazyElement(iconProp);
  if (!IconComponent) return null;
  if (React.isValidElement(IconComponent)) return IconComponent;
  const Comp = IconComponent as React.ComponentType<Record<string, unknown>>;
  return <Comp />;
};

const getEmphasisToken = (variant: KumoButtonVariant) => {
  if (variant === "primary") return "var(--color-kumo-brand)";
  if (variant === "destructive") return "var(--color-kumo-danger)";
  return undefined;
};

const getEmphasisStyle = (variant: KumoButtonVariant) => {
  const token = getEmphasisToken(variant);
  if (!token) return undefined;

  return {
    "--kumo-button-emphasis-ring": `color-mix(in oklch, ${token}, black 10%)`,
    "--kumo-button-emphasis-bg": `color-mix(in oklch, ${token}, white 30%)`,
    "--kumo-button-emphasis-gradient-start": `color-mix(in oklch, ${token}, white 15%)`,
    "--kumo-button-emphasis-gradient-end": token,
  } satisfies React.CSSProperties & Record<`--${string}`, string>;
};

const ANCHOR_ONLY_PROPS = new Set([
  "href",
  "target",
  "rel",
  "download",
  "hrefLang",
  "media",
  "ping",
  "referrerPolicy",
  "newTabIcon",
]);

const toDisabledButtonProps = (
  props: React.AnchorHTMLAttributes<HTMLAnchorElement>,
): React.ButtonHTMLAttributes<HTMLButtonElement> => {
  const result: Partial<React.AnchorHTMLAttributes<HTMLAnchorElement>> = {
    ...props,
  };
  for (const key of Object.keys(result)) {
    // event handlers are inert on a disabled button, and anchor-only attrs are invalid on it
    if (key.startsWith("on") || ANCHOR_ONLY_PROPS.has(key)) {
      delete result[key as keyof typeof result];
    }
  }
  return result as React.ButtonHTMLAttributes<HTMLButtonElement>;
};

const renderButtonContent = (
  variant: KumoButtonVariant,
  iconNode: React.ReactNode,
  children: React.ReactNode,
) => {
  const childNode =
    children != null ? <span className="contents">{children}</span> : null;

  if (!getEmphasisToken(variant)) {
    return (
      <>
        {iconNode}
        {childNode}
      </>
    );
  }

  return (
    <>
      <span
        aria-hidden="true"
        className="absolute inset-0 rounded-[inherit] bg-linear-to-b from-(--kumo-button-emphasis-gradient-start) to-(--kumo-button-emphasis-gradient-end) shadow-[inset_0_1px_0_0_var(--kumo-button-emphasis-bg)] group-hover:from-(--kumo-button-emphasis-bg)"
      />
      <span className="relative flex items-center gap-1.5">
        {iconNode}
        {childNode}
      </span>
    </>
  );
};

const hasTitle = (title: React.ReactNode) =>
  title != null && title !== false && title !== "";

// Props for a titled button that is disabled or loading. It stays focusable so
// its title can be reached, and withholds the same handlers as Base UI's
// `focusableWhenDisabled`. `preventDefault` also stops form submission.
const UNAVAILABLE_BUTTON_PROPS = {
  "aria-disabled": true,
  onClick: (event: React.MouseEvent) => event.preventDefault(),
  onMouseDown: undefined,
  onPointerDown: undefined,
  onKeyDown: undefined,
  onKeyUp: undefined,
} satisfies React.ButtonHTMLAttributes<HTMLButtonElement>;

// The variants' `disabled:` styles, for a titled button that isn't `:disabled`.
// Each `not-disabled:hover:` class replaces the variant's hover style in `cn()`.
const UNAVAILABLE_VARIANT_CLASSES: Record<KumoButtonVariant, string> = {
  primary: "opacity-50",
  secondary:
    "bg-kumo-base/50 !text-kumo-default/70 not-disabled:hover:bg-kumo-base/50",
  ghost: "",
  destructive: "opacity-50",
  "secondary-destructive":
    "bg-kumo-base/50 !text-kumo-danger/70 not-disabled:hover:!text-kumo-danger/70 not-disabled:hover:ring-kumo-line",
  outline:
    "not-disabled:hover:text-kumo-subtle not-disabled:hover:ring-kumo-line",
};

const getTitleLabel = (title: React.ReactNode) => {
  if (typeof title === "string") return title;
  if (typeof title === "number") return String(title);
  return undefined;
};

/**
 * Button component props.
 *
 * Uses a discriminated union on `shape` so that icon-only buttons
 * (`shape="square"` or `shape="circle"`) require an accessible name.
 *
 * @example
 * ```tsx
 * <Button variant="primary">Save</Button>
 * <Button variant="secondary" shape="square" icon={PlusIcon} aria-label="Add" />
 * <Button variant="destructive" loading>Deleting...</Button>
 * ```
 */
type ButtonBaseProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  /** Content rendered inside the button. */
  children?: React.ReactNode;
  /** Additional CSS classes merged via `cn()`. */
  className?: string;
  /** Icon from `@phosphor-icons/react` or a React element. Rendered before children. */
  icon?: Icon | React.ReactNode;
  /** Shows a loading spinner and disables interaction. */
  loading?: boolean;
  /**
   * Shows this content in a tooltip on hover and keyboard focus, and exposes it
   * to screen readers as the button's description (or as its name, for an
   * icon-only button without `aria-label`).
   *
   * While `disabled` or `loading`, a button with a title stays in the tab
   * order with `aria-disabled` and ignores clicks and key presses, so the
   * title can explain why it's unavailable.
   */
  title?: React.ReactNode;
};

type ButtonWithTextProps = ButtonBaseProps & {
  shape?: "base";
  size?: KumoButtonSize;
  variant?: KumoButtonVariant;
};

type IconOnlyButtonAccessibleNameProps =
  | {
      /** Required for icon-only buttons to provide an accessible label for screen readers. */
      "aria-label": string;
      "aria-labelledby"?: string;
    }
  | {
      "aria-label"?: string;
      /** References an element that provides the accessible label for screen readers. */
      "aria-labelledby": string;
    }
  | {
      /** Used as tooltip content and as a fallback accessible label when no children are provided. */
      title: string | number;
      "aria-label"?: string;
      "aria-labelledby"?: string;
    };

type IconOnlyButtonProps = ButtonBaseProps &
  IconOnlyButtonAccessibleNameProps & {
    shape: "square" | "circle";
    size?: KumoButtonSize;
    variant?: KumoButtonVariant;
  };

export type RefreshButtonProps = Omit<
  IconOnlyButtonProps,
  "children" | "icon" | "shape"
>;

type ButtonLinkBaseProps = Omit<
  UseLinkOptions,
  "children" | "className" | "href"
> & {
  /**
   * Renders the button as a link. `LinkProvider` decides whether it renders
   * through your router or a plain `<a>`, and whether it opens in a new tab.
   */
  href: string;
  /** Content rendered inside the button. */
  children?: React.ReactNode;
  /** Additional CSS classes merged via `cn()`. */
  className?: string;
  /** Icon from `@phosphor-icons/react` or a React element. Rendered before children. */
  icon?: Icon | React.ReactNode;
  /**
   * Renders a disabled `<button>` instead of a link, with the same behavior as
   * a disabled `Button`.
   */
  disabled?: boolean;
  loading?: never;
};

/** Props for a `Button` with `href`, which renders a link. */
export type ButtonLinkProps = ButtonLinkBaseProps &
  (
    | { shape?: "base"; size?: KumoButtonSize; variant?: KumoButtonVariant }
    | (IconOnlyButtonAccessibleNameProps & {
        shape: "square" | "circle";
        size?: KumoButtonSize;
        variant?: KumoButtonVariant;
      })
  );

type NativeButtonProps = (ButtonWithTextProps | IconOnlyButtonProps) & {
  href?: undefined;
};

/**
 * Props for a `Button` without `href`, which renders a `<button>`. Build
 * button-only wrappers on this type to keep `type`, `form`, `name`, and `value`.
 */
export type ButtonElementProps = NativeButtonProps;

/**
 * Button props. Pass `href` to render a link styled as a button.
 *
 * `href` must be a string. When the URL may be missing, render a link or a
 * button explicitly:
 *
 * @example
 * ```tsx
 * <Button variant="primary">Save</Button>
 * <Button href="/settings">Settings</Button>
 * {url ? <Button href={url}>Open</Button> : <Button disabled>Open</Button>}
 * ```
 */
export type ButtonProps = NativeButtonProps | ButtonLinkProps;

/**
 * Primary action trigger. Supports multiple variants, sizes, shapes, icons, and loading state.
 *
 * @example
 * ```tsx
 * <Button variant="primary">Save</Button>
 * <Button variant="secondary" icon={PlusIcon}>Create Worker</Button>
 * ```
 */
const NativeButton = React.forwardRef<HTMLButtonElement, NativeButtonProps>(
  (
    {
      children,
      className,
      disabled,
      loading,
      shape = KUMO_BUTTON_DEFAULT_VARIANTS.shape,
      size = KUMO_BUTTON_DEFAULT_VARIANTS.size,
      variant = KUMO_BUTTON_DEFAULT_VARIANTS.variant,
      icon: IconComponent,
      style,
      title,
      ...props
    },
    ref,
  ) => {
    const { type, ...restProps } = props;
    const emphasisStyle = getEmphasisStyle(variant);
    const titleLabel = getTitleLabel(title);
    const titleDescriptionId = React.useId();
    const titleIsName = Boolean(
      !React.Children.count(children) &&
      !restProps["aria-label"] &&
      !restProps["aria-labelledby"] &&
      titleLabel,
    );
    // A hint like `title="Rename"` on a button already named "Rename" would
    // otherwise be read twice.
    const titleRepeatsName =
      titleIsName ||
      (titleLabel !== undefined &&
        (titleLabel === restProps["aria-label"] || titleLabel === children));
    const isUnavailable = hasTitle(title) && Boolean(disabled || loading);
    // Screen readers don't announce the tooltip, so the title that explains why
    // the button is unavailable becomes its description.
    const describesTitle = isUnavailable && !titleRepeatsName;
    const buttonProps = {
      ...restProps,
      ...(titleIsName && { "aria-label": titleLabel }),
      ...(isUnavailable && UNAVAILABLE_BUTTON_PROPS),
      "aria-busy": loading ? true : restProps["aria-busy"],
      "aria-describedby":
        [restProps["aria-describedby"], describesTitle && titleDescriptionId]
          .filter(Boolean)
          .join(" ") || undefined,
    };
    const iconNode = loading ? (
      <Loader size={size === "lg" ? 16 : 14} />
    ) : (
      renderIconNode(IconComponent)
    );

    const button = (
      <button
        ref={ref}
        data-kumo-component="Button"
        className={cn(
          buttonVariants({ variant, size, shape }),
          getIconPaddingClasses(shape, size, iconNode, children),
          disabled && "cursor-not-allowed opacity-50",
          isUnavailable && [
            "cursor-not-allowed text-kumo-subtle",
            UNAVAILABLE_VARIANT_CLASSES[variant],
          ],
          className,
        )}
        disabled={(loading || disabled) && !isUnavailable}
        style={emphasisStyle ? { ...emphasisStyle, ...style } : style}
        type={type ?? "button"}
        {...buttonProps}
      >
        {renderButtonContent(variant, iconNode, children)}
        {describesTitle && (
          // `hidden` keeps it out of the name but not the description.
          <span id={titleDescriptionId} hidden>
            {title}
          </span>
        )}
      </button>
    );

    if (hasTitle(title)) {
      // The button is the trigger in every state, so the tooltip doesn't
      // remount when `disabled` or `loading` changes.
      return <Tooltip content={title} render={button} />;
    }

    return button;
  },
);

NativeButton.displayName = "Button";

/**
 * Square button with a rotating arrows icon, used to trigger data refresh actions.
 *
 * @example
 * ```tsx
 * <RefreshButton loading={isRefreshing} onClick={refresh} />
 * ```
 */
export const RefreshButton = ({
  "aria-label": ariaLabel = "Refresh",
  loading,
  ...props
}: RefreshButtonProps) => (
  <Button shape="square" aria-label={ariaLabel} {...props}>
    <ArrowsClockwise
      className={cn({
        "animate-refresh": loading,
        "size-4.5": props.size === "base" || !props.size,
        "size-4": props.size === "sm",
        "size-5": props.size === "lg",
      })}
    />
  </Button>
);

const ButtonLink = React.forwardRef<
  HTMLButtonElement | HTMLAnchorElement,
  ButtonLinkProps
>(
  (
    {
      children,
      className,
      disabled = false,
      shape = KUMO_BUTTON_DEFAULT_VARIANTS.shape,
      size = KUMO_BUTTON_DEFAULT_VARIANTS.size,
      variant = KUMO_BUTTON_DEFAULT_VARIANTS.variant,
      icon: IconComponent,
      style,
      title,
      newTabIcon,
      routerOptions,
      ...props
    },
    ref,
  ) => {
    const emphasisStyle = getEmphasisStyle(variant);
    // An icon-only button keeps its square or circle shape: the new-tab icon is
    // hidden by default, but the announcement is still part of its name.
    const isIconOnly = shape !== "base" && React.Children.count(children) === 0;
    const titleLabel = getTitleLabel(title);
    const { Component, linkProps, newTabCue } = useLink({
      ...props,
      // Same fallback as NativeButton: `title` names an icon-only button.
      ...(!React.Children.count(children) &&
        !props["aria-label"] &&
        !props["aria-labelledby"] &&
        titleLabel && { "aria-label": titleLabel }),
      newTabIcon: newTabIcon ?? !isIconOnly,
      routerOptions,
    });

    if (disabled) {
      // A disabled link renders a <button>, so the ref points at it.
      return (
        <NativeButton
          ref={ref as React.Ref<HTMLButtonElement>}
          {...toDisabledButtonProps(props)}
          className={cn("select-text", className)}
          data-kumo-part="link"
          disabled
          icon={IconComponent}
          shape={shape as "base"}
          size={size}
          style={style}
          title={title}
          variant={variant}
        >
          {children}
        </NativeButton>
      );
    }

    const iconNode = renderIconNode(IconComponent);
    // The announcement goes inside the content layer, above the gradient of
    // emphasis variants. The visible icon is the link's ::after.
    const content =
      newTabCue === null ? (
        children
      ) : (
        <>
          {children}
          {newTabCue}
        </>
      );
    const link = (
      <Component
        ref={ref as React.Ref<HTMLAnchorElement>}
        data-kumo-component="Button"
        data-kumo-part="link"
        {...linkProps}
        className={cn(
          buttonVariants({ variant, size, shape }),
          getIconPaddingClasses(shape, size, iconNode, children),
          "flex items-center no-underline! select-text",
          className,
        )}
        style={emphasisStyle ? { ...emphasisStyle, ...style } : style}
      >
        {renderButtonContent(variant, iconNode, content)}
      </Component>
    );

    if (hasTitle(title)) {
      return <Tooltip content={title} render={link} />;
    }

    return link;
  },
);

ButtonLink.displayName = "Button";

/**
 * Primary action trigger. Supports multiple variants, sizes, shapes, icons, and
 * loading state. Pass `href` to render a link styled as a button; it resolves
 * through `LinkProvider` like `Link`.
 *
 * @example
 * ```tsx
 * <Button variant="primary">Save</Button>
 * <Button variant="secondary" icon={PlusIcon}>Create Worker</Button>
 * <Button href="/settings" variant="ghost">Settings</Button>
 * ```
 */
export const Button = React.forwardRef<
  HTMLButtonElement | HTMLAnchorElement,
  ButtonProps
>((props, ref) =>
  props.href !== undefined ? (
    <ButtonLink ref={ref} {...props} />
  ) : (
    <NativeButton ref={ref as React.Ref<HTMLButtonElement>} {...props} />
  ),
);

Button.displayName = "Button";
