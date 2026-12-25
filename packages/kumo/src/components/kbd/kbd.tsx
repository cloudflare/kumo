import {
  forwardRef,
  Fragment,
  useSyncExternalStore,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import { cn } from "../../utils/cn";
import { resolveVariant } from "../../utils/resolve-variant";

/** Base styles applied to all Kbd variants. */
export const KUMO_KBD_BASE_STYLES =
  "inline-flex w-fit shrink-0 items-center justify-center gap-0.5 rounded font-sans font-medium whitespace-nowrap select-none align-baseline";

/** Kbd variant and size definitions mapping names to their Tailwind classes. */
export const KUMO_KBD_VARIANTS = {
  variant: {
    default: {
      classes: "border border-kumo-hairline bg-kumo-base text-kumo-default",
      description: "Bordered keycap on a base surface",
    },
    subtle: {
      classes: "border border-kumo-hairline bg-kumo-control text-kumo-subtle",
      description: "Subtle recessed keycap for prose and secondary hints",
    },
    ghost: {
      classes: "border border-transparent bg-transparent text-kumo-subtle px-0",
      description: "Unbordered inline shortcut hint for menus and input addons",
    },
  },
  size: {
    xs: {
      classes: "min-w-4.5 px-1 py-0.5 text-xs leading-none",
      description: "Compact keycap for toolbars, buttons, and palette footers",
    },
    sm: {
      classes: "min-w-5 px-1.5 py-0.5 text-xs leading-none",
      description: "Default keycap size for shortcuts and inline prose",
    },
    base: {
      classes: "min-w-6 px-1.5 py-1 text-sm leading-none",
      description: "Larger keycap for prominent shortcut displays",
    },
  },
} as const;

export const KUMO_KBD_DEFAULT_VARIANTS = {
  variant: "default",
  size: "sm",
} as const;

export type KumoKbdVariant = keyof typeof KUMO_KBD_VARIANTS.variant;
export type KumoKbdSize = keyof typeof KUMO_KBD_VARIANTS.size;

/** @deprecated Use KumoKbdVariant */
export type KbdVariant = KumoKbdVariant;
/** @deprecated Use KumoKbdSize */
export type KbdSize = KumoKbdSize;

export type KbdPlatform = "auto" | "mac" | "other";

export interface KumoKbdVariantsProps {
  /** Visual style of the keycap. */
  variant?: KumoKbdVariant;
  /** Size of the keycap. */
  size?: KumoKbdSize;
}

export function kbdVariants({
  variant = KUMO_KBD_DEFAULT_VARIANTS.variant,
  size = KUMO_KBD_DEFAULT_VARIANTS.size,
}: KumoKbdVariantsProps = {}) {
  return cn(
    KUMO_KBD_BASE_STYLES,
    resolveVariant(
      KUMO_KBD_VARIANTS.variant,
      variant,
      KUMO_KBD_DEFAULT_VARIANTS.variant,
    ).classes,
    resolveVariant(KUMO_KBD_VARIANTS.size, size, KUMO_KBD_DEFAULT_VARIANTS.size)
      .classes,
  );
}

type ResolvedPlatform = "mac" | "other";

interface NavigatorWithUAData extends Navigator {
  userAgentData?: { platform?: string };
}

function detectPlatform(): ResolvedPlatform {
  if (typeof navigator === "undefined") {
    return "mac";
  }
  const nav = navigator as NavigatorWithUAData;
  const platformString =
    nav.userAgentData?.platform ||
    navigator.platform ||
    navigator.userAgent ||
    "";
  return /mac|iphone|ipad|ipod/i.test(platformString) ? "mac" : "other";
}

function subscribePlatform() {
  return () => {};
}

function getServerPlatformSnapshot(): ResolvedPlatform {
  return "mac";
}

export interface KbdProps
  extends
    Omit<ComponentPropsWithoutRef<"kbd">, "children">,
    KumoKbdVariantsProps {
  /** Primary key label (for example `"K"`, `"Esc"`, or `"↵"`). */
  children?: ReactNode;
  /** Render the Command key (`⌘` on macOS, `Ctrl` on Windows and Linux). */
  meta?: boolean;
  /** Render the Control key (`⌃` on macOS, `Ctrl` on Windows and Linux). */
  ctrl?: boolean;
  /** Render the Option/Alt key (`⌥` on macOS, `Alt` on Windows and Linux). */
  alt?: boolean;
  /** Render the Shift key (`⇧` on macOS, `Shift` on Windows and Linux). */
  shift?: boolean;
  /**
   * Override modifier platform rendering.
   * - `"auto"` (default): renders macOS symbols during SSR, then adapts to the client OS after hydration without hydration mismatches or a pre-paint script.
   * - `"mac"`: always renders macOS symbols (`⌘`, `⌃`, `⌥`, `⇧`).
   * - `"other"`: always renders Windows/Linux key names (`Ctrl`, `Alt`, `Shift`) joined with `+`.
   */
  platform?: KbdPlatform;
}

/**
 * Displays a keyboard shortcut key or chord.
 *
 * Supports platform-aware modifier props (`meta`, `ctrl`, `alt`, `shift`) that
 * render symbols on macOS (`⌘K`) and key names on Windows and Linux (`Ctrl+K`).
 * SSR-safe via `useSyncExternalStore` with no pre-paint script required.
 *
 * @example
 * ```tsx
 * <Kbd>Esc</Kbd>
 * <Kbd meta>K</Kbd>
 * <Kbd meta shift>P</Kbd>
 * ```
 */
export const Kbd = forwardRef<HTMLElement, KbdProps>(
  (
    {
      variant = KUMO_KBD_DEFAULT_VARIANTS.variant,
      size = KUMO_KBD_DEFAULT_VARIANTS.size,
      meta = false,
      ctrl = false,
      alt = false,
      shift = false,
      platform = "auto",
      className,
      children,
      ...props
    },
    ref,
  ) => {
    const detectedPlatform = useSyncExternalStore(
      subscribePlatform,
      detectPlatform,
      getServerPlatformSnapshot,
    );
    const resolvedPlatform: ResolvedPlatform =
      platform === "auto" ? detectedPlatform : platform;

    const hasModifiers = meta || ctrl || alt || shift;
    const hasChildren =
      children !== undefined &&
      children !== null &&
      children !== false &&
      children !== "";

    let content: ReactNode = children;

    if (hasModifiers) {
      if (resolvedPlatform === "mac") {
        const modifiers: Array<{ key: string; symbol: string; label: string }> =
          [];
        if (ctrl)
          modifiers.push({ key: "ctrl", symbol: "⌃", label: "Control" });
        if (alt) modifiers.push({ key: "alt", symbol: "⌥", label: "Option" });
        if (shift)
          modifiers.push({ key: "shift", symbol: "⇧", label: "Shift" });
        if (meta)
          modifiers.push({ key: "meta", symbol: "⌘", label: "Command" });

        content = (
          <>
            {modifiers.map((mod) => (
              <span key={mod.key} role="img" aria-label={mod.label}>
                {mod.symbol}
              </span>
            ))}
            {hasChildren ? <span>{children}</span> : null}
          </>
        );
      } else {
        const parts: Array<{ key: string; label: string }> = [];
        if (ctrl || meta) parts.push({ key: "ctrl", label: "Ctrl" });
        if (alt) parts.push({ key: "alt", label: "Alt" });
        if (shift) parts.push({ key: "shift", label: "Shift" });

        content = (
          <>
            {parts.map((part, index) => (
              <Fragment key={part.key}>
                {index > 0 ? <span aria-hidden="true">+</span> : null}
                <span>{part.label}</span>
              </Fragment>
            ))}
            {hasChildren ? (
              <>
                <span aria-hidden="true">+</span>
                <span>{children}</span>
              </>
            ) : null}
          </>
        );
      }
    }

    return (
      <kbd
        ref={ref}
        dir="ltr"
        data-kumo-component="Kbd"
        className={cn(kbdVariants({ variant, size }), className)}
        {...props}
      >
        {content}
      </kbd>
    );
  },
);

Kbd.displayName = "Kbd";
