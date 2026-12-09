import { Avatar as AvatarBase } from "@base-ui/react/avatar";
import {
  Children,
  createContext,
  forwardRef,
  useContext,
  type ComponentPropsWithoutRef,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { cn } from "../../utils/cn";
import { resolveVariant } from "../../utils/resolve-variant";

// =============================================================================
// Variants
// =============================================================================

/** Base styles applied to all avatar variants. */
export const KUMO_AVATAR_BASE_STYLES =
  "relative inline-flex shrink-0 items-center justify-center overflow-hidden align-middle font-medium select-none ring-1 ring-inset";

/** Avatar variant definitions mapping size, shape, and fallback surface style to Tailwind classes. */
export const KUMO_AVATAR_VARIANTS = {
  size: {
    xs: {
      classes:
        "size-5 text-[10px] leading-none [&_[data-kumo-part='fallback']>svg]:size-3",
      description: "Extra small avatar (20px) for dense lists and menu items",
    },
    sm: {
      classes:
        "size-6.5 text-xs leading-none [&_[data-kumo-part='fallback']>svg]:size-3.5",
      description: "Small avatar (26px) matching compact controls",
    },
    base: {
      classes:
        "size-8 text-xs leading-none [&_[data-kumo-part='fallback']>svg]:size-4",
      description: "Default avatar size (32px)",
    },
    lg: {
      classes:
        "size-10 text-sm leading-none [&_[data-kumo-part='fallback']>svg]:size-5",
      description: "Large avatar (40px) for cards and headers",
    },
    xl: {
      classes:
        "size-12 text-base leading-none [&_[data-kumo-part='fallback']>svg]:size-6",
      description: "Extra large avatar (48px) for profile views",
    },
  },
  shape: {
    circle: {
      classes: "rounded-full",
      description: "Circular avatar (default, typically for people)",
    },
    rounded: {
      classes: "rounded-lg",
      description:
        "Rounded square avatar (typically for workspaces or organizations)",
    },
  },
  variant: {
    default: {
      classes: "bg-kumo-tint text-kumo-default ring-kumo-line",
      description: "Neutral tinted surface for fallback initials or icons",
    },
    subtle: {
      classes: "bg-kumo-elevated text-kumo-subtle ring-kumo-hairline",
      description: "Softer elevated surface with subtle contrast",
    },
    brand: {
      classes: "bg-kumo-info-tint text-kumo-link ring-kumo-line",
      description: "Accented surface for highlighted identities",
    },
  },
} as const;

export const KUMO_AVATAR_DEFAULT_VARIANTS = {
  size: "base",
  shape: "circle",
  variant: "default",
} as const;

export type KumoAvatarSize = keyof typeof KUMO_AVATAR_VARIANTS.size;
export type KumoAvatarShape = keyof typeof KUMO_AVATAR_VARIANTS.shape;
export type KumoAvatarVariant = keyof typeof KUMO_AVATAR_VARIANTS.variant;

export interface KumoAvatarVariantsProps {
  /**
   * Avatar dimensions.
   * - `"xs"` — 20px
   * - `"sm"` — 26px
   * - `"base"` — 32px (default)
   * - `"lg"` — 40px
   * - `"xl"` — 48px
   * @default "base"
   */
  size?: KumoAvatarSize;
  /**
   * Corner geometry of the avatar container.
   * - `"circle"` — Circular (default)
   * - `"rounded"` — Rounded square
   * @default "circle"
   */
  shape?: KumoAvatarShape;
  /**
   * Surface style shown behind the image or when the fallback is visible.
   * - `"default"` — Neutral tint
   * - `"subtle"` — Softer elevated surface
   * - `"brand"` — Accented surface
   * @default "default"
   */
  variant?: KumoAvatarVariant;
}

export function avatarVariants({
  size = KUMO_AVATAR_DEFAULT_VARIANTS.size,
  shape = KUMO_AVATAR_DEFAULT_VARIANTS.shape,
  variant = KUMO_AVATAR_DEFAULT_VARIANTS.variant,
}: KumoAvatarVariantsProps = {}) {
  return cn(
    KUMO_AVATAR_BASE_STYLES,
    resolveVariant(
      KUMO_AVATAR_VARIANTS.size,
      size,
      KUMO_AVATAR_DEFAULT_VARIANTS.size,
    ).classes,
    resolveVariant(
      KUMO_AVATAR_VARIANTS.shape,
      shape,
      KUMO_AVATAR_DEFAULT_VARIANTS.shape,
    ).classes,
    resolveVariant(
      KUMO_AVATAR_VARIANTS.variant,
      variant,
      KUMO_AVATAR_DEFAULT_VARIANTS.variant,
    ).classes,
  );
}

// =============================================================================
// Group Context
// =============================================================================

interface AvatarGroupContextValue {
  size: KumoAvatarSize;
  shape: KumoAvatarShape;
}

const AvatarGroupContext = createContext<AvatarGroupContextValue | null>(null);

const GROUP_OVERLAP_CLASSES: Record<KumoAvatarSize, string> = {
  xs: "-space-x-1.5",
  sm: "-space-x-1.5",
  base: "-space-x-2",
  lg: "-space-x-2.5",
  xl: "-space-x-3",
};

// =============================================================================
// Avatar Root
// =============================================================================

type BaseRootProps = Omit<
  ComponentPropsWithoutRef<typeof AvatarBase.Root>,
  "className"
>;

export interface AvatarRootProps
  extends BaseRootProps, KumoAvatarVariantsProps {
  /** Additional CSS classes merged via `cn()`. */
  className?: string;
}

/**
 * Container for an avatar image and its fallback content.
 * Renders `role="img"` automatically when `aria-label` or `aria-labelledby` is provided.
 *
 * @example
 * ```tsx
 * <Avatar aria-label="Ada Lovelace">
 *   <Avatar.Image src="/ada.jpg" />
 *   <Avatar.Fallback>AL</Avatar.Fallback>
 * </Avatar>
 * ```
 */
const AvatarRoot = forwardRef<HTMLSpanElement, AvatarRootProps>(
  ({ size, shape, variant, className, role, ...props }, ref) => {
    const group = useContext(AvatarGroupContext);
    const resolvedSize =
      size ?? group?.size ?? KUMO_AVATAR_DEFAULT_VARIANTS.size;
    const resolvedShape =
      shape ?? group?.shape ?? KUMO_AVATAR_DEFAULT_VARIANTS.shape;
    const resolvedVariant = variant ?? KUMO_AVATAR_DEFAULT_VARIANTS.variant;
    const hasAccessibleName = Boolean(
      props["aria-label"] || props["aria-labelledby"],
    );

    return (
      <AvatarBase.Root
        ref={ref}
        role={role ?? (hasAccessibleName ? "img" : undefined)}
        data-kumo-component="Avatar"
        className={cn(
          avatarVariants({
            size: resolvedSize,
            shape: resolvedShape,
            variant: resolvedVariant,
          }),
          className,
        )}
        {...props}
      />
    );
  },
);

AvatarRoot.displayName = "Avatar";

// =============================================================================
// Avatar Image
// =============================================================================

type BaseImageProps = Omit<
  ComponentPropsWithoutRef<typeof AvatarBase.Image>,
  "className"
>;

export interface AvatarImageProps extends BaseImageProps {
  /** Additional CSS classes merged via `cn()`. */
  className?: string;
}

/**
 * Image rendered inside an `Avatar`. Stays unmounted until loaded (unless `keepMounted` is set)
 * so `Avatar.Fallback` shows while loading or on error.
 */
const AvatarImage = forwardRef<HTMLImageElement, AvatarImageProps>(
  ({ className, alt = "", ...props }, ref) => {
    return (
      <AvatarBase.Image
        ref={ref}
        alt={alt}
        data-kumo-component="Avatar"
        data-kumo-part="image"
        className={cn(
          "size-full object-cover transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none",
          className,
        )}
        {...props}
      />
    );
  },
);

AvatarImage.displayName = "Avatar.Image";

// =============================================================================
// Avatar Fallback
// =============================================================================

type BaseFallbackProps = Omit<
  ComponentPropsWithoutRef<typeof AvatarBase.Fallback>,
  "className"
>;

export interface AvatarFallbackProps extends BaseFallbackProps {
  /** Additional CSS classes merged via `cn()`. */
  className?: string;
}

/**
 * Fallback content (initials or icon) shown when no image is provided or while it loads / fails.
 */
const AvatarFallback = forwardRef<HTMLSpanElement, AvatarFallbackProps>(
  ({ className, ...props }, ref) => {
    return (
      <AvatarBase.Fallback
        ref={ref}
        data-kumo-component="Avatar"
        data-kumo-part="fallback"
        className={cn("flex size-full items-center justify-center", className)}
        {...props}
      />
    );
  },
);

AvatarFallback.displayName = "Avatar.Fallback";

// =============================================================================
// Avatar Overflow
// =============================================================================

export interface AvatarOverflowProps extends HTMLAttributes<HTMLSpanElement> {
  /** Number of additional hidden avatars. Rendered as `+{count}`. */
  count: number;
  /** Avatar size. Inherits from `Avatar.Group` when nested inside one. */
  size?: KumoAvatarSize;
  /** Avatar shape. Inherits from `Avatar.Group` when nested inside one. */
  shape?: KumoAvatarShape;
  /** Additional CSS classes merged via `cn()`. */
  className?: string;
}

/**
 * Overflow counter chip (`+N`) displayed at the end of an `Avatar.Group`.
 */
const AvatarOverflow = forwardRef<HTMLSpanElement, AvatarOverflowProps>(
  (
    { count, size, shape, className, "aria-label": ariaLabel, ...props },
    ref,
  ) => {
    const group = useContext(AvatarGroupContext);
    const resolvedSize =
      size ?? group?.size ?? KUMO_AVATAR_DEFAULT_VARIANTS.size;
    const resolvedShape =
      shape ?? group?.shape ?? KUMO_AVATAR_DEFAULT_VARIANTS.shape;

    return (
      <span
        ref={ref}
        data-kumo-component="Avatar"
        data-kumo-part="overflow"
        aria-label={ariaLabel ?? `${count} more`}
        className={cn(
          avatarVariants({
            size: resolvedSize,
            shape: resolvedShape,
            variant: "subtle",
          }),
          "bg-kumo-recessed text-kumo-subtle tabular-nums ring-kumo-line",
          className,
        )}
        {...props}
      >
        +{count}
      </span>
    );
  },
);

AvatarOverflow.displayName = "Avatar.Overflow";

// =============================================================================
// Avatar Group
// =============================================================================

export interface AvatarGroupProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  "role"
> {
  /**
   * Shared size applied to child avatars and the overflow chip.
   * @default "base"
   */
  size?: KumoAvatarSize;
  /**
   * Shared shape applied to child avatars and the overflow chip.
   * @default "circle"
   */
  shape?: KumoAvatarShape;
  /** Maximum number of avatars to display before showing an overflow indicator. */
  max?: number;
  /** Custom renderer for the overflow indicator when `max` hides avatars. */
  renderOverflow?: (count: number) => ReactNode;
  /** Additional CSS classes merged via `cn()`. */
  className?: string;
  /** Avatar elements to stack. */
  children?: ReactNode;
}

/**
 * Overlaps a row of avatars with a cutout ring and optional overflow counter.
 *
 * @example
 * ```tsx
 * <Avatar.Group aria-label="Collaborators" max={3}>
 *   <Avatar aria-label="Ada Lovelace"><Avatar.Fallback>AL</Avatar.Fallback></Avatar>
 *   <Avatar aria-label="Grace Hopper"><Avatar.Fallback>GH</Avatar.Fallback></Avatar>
 *   <Avatar aria-label="Linus Torvalds"><Avatar.Fallback>LT</Avatar.Fallback></Avatar>
 *   <Avatar aria-label="Margaret Hamilton"><Avatar.Fallback>MH</Avatar.Fallback></Avatar>
 * </Avatar.Group>
 * ```
 */
const AvatarGroup = forwardRef<HTMLDivElement, AvatarGroupProps>(
  (
    {
      size = KUMO_AVATAR_DEFAULT_VARIANTS.size,
      shape = KUMO_AVATAR_DEFAULT_VARIANTS.shape,
      max,
      renderOverflow,
      className,
      children,
      ...props
    },
    ref,
  ) => {
    const items = Children.toArray(children);
    const hasLimit = max !== undefined && max >= 0 && items.length > max;
    const visibleItems = hasLimit ? items.slice(0, max) : items;
    const overflowCount = hasLimit ? items.length - max : 0;
    const overlapClasses =
      GROUP_OVERLAP_CLASSES[size] ??
      GROUP_OVERLAP_CLASSES[KUMO_AVATAR_DEFAULT_VARIANTS.size];

    return (
      <AvatarGroupContext.Provider value={{ size, shape }}>
        <div
          ref={ref}
          role="group"
          data-kumo-component="Avatar"
          data-kumo-part="group"
          className={cn(
            "inline-flex items-center",
            overlapClasses,
            "[&>[data-kumo-component='Avatar']]:outline-2 [&>[data-kumo-component='Avatar']]:outline-kumo-base",
            className,
          )}
          {...props}
        >
          {visibleItems}
          {overflowCount > 0 ? (
            renderOverflow ? (
              renderOverflow(overflowCount)
            ) : (
              <AvatarOverflow count={overflowCount} />
            )
          ) : null}
        </div>
      </AvatarGroupContext.Provider>
    );
  },
);

AvatarGroup.displayName = "Avatar.Group";

// =============================================================================
// Compound Component Export
// =============================================================================

/**
 * Displays a user or workspace identity with an image and automatic fallback to initials or an icon.
 * Built on Base UI's Avatar primitive with Kumo sizing, shapes, semantic surfaces, and `Avatar.Group` stacking.
 *
 * @example
 * ```tsx
 * <Avatar aria-label="Ada Lovelace">
 *   <Avatar.Image src="/ada.jpg" />
 *   <Avatar.Fallback>AL</Avatar.Fallback>
 * </Avatar>
 * ```
 */
export const Avatar = Object.assign(AvatarRoot, {
  Root: AvatarRoot,
  Image: AvatarImage,
  Fallback: AvatarFallback,
  Group: AvatarGroup,
  Overflow: AvatarOverflow,
});

export type AvatarProps = AvatarRootProps;
