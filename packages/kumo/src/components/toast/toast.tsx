import {
  Toast,
  ToastManagerAddOptions,
  ToastManagerUpdateOptions,
  ToastObject,
} from "@base-ui/react/toast";
import { useDirection } from "@base-ui/react/direction-provider";
import type React from "react";
import { cn } from "../../utils/cn";
import { resolveVariant } from "../../utils/resolve-variant";
import { Button, ButtonProps } from "../../components/button";
import { textVariants } from "../../components/text/text";
import {
  usePortalContainer,
  type PortalContainer,
} from "../../utils/portal-provider";
import {
  CheckCircleIcon,
  InfoIcon,
  WarningIcon,
  WarningOctagonIcon,
  XIcon,
} from "@phosphor-icons/react/dist/ssr";

/**
 * Toast styling configuration for Figma plugin consumption.
 * Toast has no user-facing variants but documents the styling structure.
 */
export const KUMO_TOAST_VARIANTS = {
  root: {
    classes:
      "rounded-lg border border-kumo-fill bg-kumo-control px-4 py-3 shadow-lg text-kumo-default",
    description: "Toast container with background, border, and shadow",
  },
  title: {
    classes: "text-kumo-default text-lg font-semibold",
    description:
      'Toast title matching `<Text variant="heading">`, tinted on status toasts',
  },
  description: {
    classes: "text-kumo-subtle text-base",
    description:
      'Toast description matching `<Text variant="secondary">`, tinted on status toasts',
  },
  close: {
    classes:
      "absolute top-2 end-2 size-5 rounded text-kumo-subtle hover:bg-current/15",
    description: "Button-based close control with variant-aware hover tint",
  },
  variant: {
    default: {
      classes: "border-kumo-fill bg-kumo-base",
      description: "Default toast style",
    },
    success: {
      classes:
        "ring-(length:--kumo-ring-width-hairline) ring-kumo-success bg-kumo-base [&_[data-toast-icon]]:text-kumo-success [&_[data-toast-title]]:text-kumo-success [&_[data-toast-description]]:text-kumo-success",
      description: "Success toast for confirmations and positive outcomes",
      icon: CheckCircleIcon,
    },
    error: {
      classes:
        "ring-(length:--kumo-ring-width-hairline) ring-kumo-danger bg-kumo-base [&_[data-toast-icon]]:text-kumo-danger [&_[data-toast-title]]:text-kumo-danger [&_[data-toast-description]]:text-kumo-danger",
      description: "Error toast for critical issues",
      icon: WarningOctagonIcon,
    },
    warning: {
      classes:
        "ring-(length:--kumo-ring-width-hairline) ring-kumo-warning bg-kumo-base [&_[data-toast-icon]]:text-kumo-warning [&_[data-toast-title]]:text-kumo-warning [&_[data-toast-description]]:text-kumo-warning",
      description: "Warning toast for cautionary messages",
      icon: WarningIcon,
    },
    info: {
      classes:
        "ring-(length:--kumo-ring-width-hairline) ring-kumo-info bg-kumo-control [&_[data-toast-icon]]:text-kumo-info [&_[data-toast-title]]:text-kumo-info [&_[data-toast-description]]:text-kumo-info",
      description: "Info toast for neutral informational messages",
      icon: InfoIcon,
    },
  },
} as const;

export const KUMO_TOAST_DEFAULT_VARIANTS = {
  variant: "default",
} as const;

/**
 * Toast styling configuration for Figma plugin consumption.
 * Provides structured metadata for generating Toast components in Figma.
 */
export const KUMO_TOAST_STYLING = {
  container: {
    width: 300,
    /** Horizontal padding (px-4); vertical padding is `paddingY` (py-3). */
    padding: 16,
    paddingY: 12,
    borderRadius: 8,
    background: "bg-kumo-base",
    border: "ring-[0.3px] ring-kumo-hairline",
    shadow: "shadow-lg",
    gap: 4,
  },
  title: {
    fontSize: 16,
    fontWeight: 600,
    color: "text-color-surface",
  },
  description: {
    fontSize: 14,
    fontWeight: 400,
    color: "text-color-muted",
  },
  closeButton: {
    size: 20,
    iconSize: 16,
    iconName: "ph-x",
    iconColor: "text-color-muted",
    hoverBackground: "color-color-2",
    hoverColor: "text-color-label",
    borderRadius: 4,
  },
} as const;

// Derived types from KUMO_TOAST_VARIANTS
export type KumoToastVariant = keyof typeof KUMO_TOAST_VARIANTS.variant;

export interface KumoToastVariantsProps {
  variant?: KumoToastVariant;
}

export function toastVariants({
  variant = KUMO_TOAST_DEFAULT_VARIANTS.variant,
}: KumoToastVariantsProps = {}) {
  return cn(
    // Base styles for the toast surface
    "rounded-(--radius-kumo-dialog) ring ring-kumo-line bg-clip-padding px-4 py-3 shadow-(--shadow-kumo-overlay)",
    // Apply variant styles from KUMO_TOAST_VARIANTS
    resolveVariant(
      KUMO_TOAST_VARIANTS.variant,
      variant,
      KUMO_TOAST_DEFAULT_VARIANTS.variant,
    ).classes,
  );
}

/**
 * Toasty component props.
 *
 * Wrap your app with `<Toasty>` to enable toast notifications.
 * Use `Toast.useToastManager().notify(…)` to create toasts.
 *
 * @example
 * ```tsx
 * // 1. Wrap your app
 * <Toasty>
 *   <App />
 * </Toasty>
 *
 * // 2. Show a toast from any child component
 * const toasts = Toast.useToastManager();
 * toasts.notify({ title: "Saved", description: "Changes saved successfully." });
 * ```
 *
 * @example Dispatching toasts from non-React-component code
 * ```tsx
 * // 1. Create a manager at module scope
 * import { createKumoToastManager } from "@cloudflare/kumo";
 * export const appToastManager = createKumoToastManager();
 *
 * // 2. Pass it to <Toasty>
 * <Toasty toastManager={appToastManager}>
 *   <App />
 * </Toasty>
 *
 * // 3. Dispatch from anywhere — timers, callbacks, query-cache listeners
 * appToastManager.add({ title: "Saved" });
 * ```
 */
export interface ToastyProps extends KumoToastVariantsProps {
  /** Application content. Toasts render via a portal above this. */
  children: React.ReactNode;
  /**
   * Container element for the portal. Use this to render toasts inside
   * a Shadow DOM or custom container. Overrides `KumoPortalProvider` context.
   * @default document.body (or KumoPortalProvider container if set)
   */
  container?: PortalContainer;
  /**
   * Optional toast manager created by `createKumoToastManager()`. When
   * provided, allows code outside the React tree (timers, module-load
   * callbacks, query-cache listeners) to dispatch toasts via the same
   * dedupe-aware manager that `useKumoToastManager()` returns inside the
   * tree.
   *
   * Forwarded to the underlying `@base-ui/react/toast` `Toast.Provider`
   * `toastManager` prop — see
   * https://base-ui.com/react/components/toast for the upstream primitive.
   */
  toastManager?: ReturnType<typeof createKumoToastManager>;
}

type KumoToastOptionsBase = {
  variant?: KumoToastVariant;
  content?: React.ReactNode;
  actions?: Array<ButtonProps>;
  bump?: boolean;
};

// Set by every `add()` and cleared by `update()` and promise results.
// `ToastList` only bumps when this is set and `updateKey > 0`, because Base UI
// increments `updateKey` for duplicate adds and explicit updates alike.
const KUMO_TOAST_AUTO_BUMP = Symbol("kumo-toast-auto-bump");

type KumoToastInternalOptions = {
  [KUMO_TOAST_AUTO_BUMP]?: boolean;
};

export type KumoToastOptions<Data extends object> = ToastObject<Data> &
  KumoToastOptionsBase;

export type KumoToastManagerAddOptions<Data extends object> =
  ToastManagerAddOptions<Data> & KumoToastOptionsBase;

export type KumoToastManagerUpdateOptions<Data extends object> =
  ToastManagerUpdateOptions<Data> & KumoToastOptionsBase;

function withBumpIntent<T extends KumoToastOptionsBase>(
  options: T,
  autoBump: boolean,
): T & KumoToastInternalOptions {
  return {
    ...options,
    // Keep `bump` operation-scoped instead of inheriting a previous value
    // through Base UI's partial update merge.
    bump: options.bump,
    [KUMO_TOAST_AUTO_BUMP]: autoBump,
  };
}

function wrapManagerMethods<
  T extends {
    add: Function;
    update: Function;
    promise: Function;
    toasts?: Array<ToastObject<any>>;
  },
>(manager: T) {
  return {
    ...manager,

    add: (options: KumoToastManagerAddOptions<any>) => {
      const existingToast = options.id
        ? manager.toasts?.find((toast) => toast.id === options.id)
        : undefined;

      if (existingToast) {
        // Bump the visible toast instead of replacing it, and let an
        // exiting toast finish.
        if (existingToast.transitionStatus !== "ending") {
          const bumpOptions: KumoToastManagerUpdateOptions<any> =
            options.timeout !== undefined ? { timeout: options.timeout } : {};
          manager.update(existingToast.id, withBumpIntent(bumpOptions, true));
        }
        return existingToast.id;
      }

      return manager.add(withBumpIntent(options, true));
    },

    update: (
      id: string,
      options:
        | KumoToastManagerUpdateOptions<any>
        | ((
            prevToast: KumoToastOptions<any>,
          ) => KumoToastManagerUpdateOptions<any>),
    ) => {
      return manager.update(
        id,
        typeof options === "function"
          ? (prevToast: ToastObject<any>) =>
              withBumpIntent(options(prevToast), false)
          : withBumpIntent(options, false),
      );
    },

    promise: <T,>(
      promise: Promise<T>,
      options: {
        loading: KumoToastManagerAddOptions<any>;
        success:
          | KumoToastManagerAddOptions<any>
          | ((data: T) => KumoToastManagerAddOptions<any>);
        error:
          | KumoToastManagerAddOptions<any>
          | ((error: Error) => KumoToastManagerAddOptions<any>);
      },
    ) => {
      return manager.promise(promise, {
        loading: withBumpIntent(options.loading, false),
        success:
          typeof options.success === "function"
            ? (data: T) =>
                withBumpIntent(
                  (options.success as (
                    data: T,
                  ) => KumoToastManagerAddOptions<any>)(data),
                  false,
                )
            : withBumpIntent(options.success, false),
        error:
          typeof options.error === "function"
            ? (error: Error) =>
                withBumpIntent(
                  (options.error as (
                    error: Error,
                  ) => KumoToastManagerAddOptions<any>)(error),
                  false,
                )
            : withBumpIntent(options.error, false),
      });
    },
  };
}

export const useKumoToastManager = () => {
  const manager = Toast.useToastManager();
  return {
    ...wrapManagerMethods(manager),
    toasts: manager.toasts as Array<KumoToastOptions<any>>,
  };
};

export const createKumoToastManager = () => {
  return wrapManagerMethods(Toast.createToastManager());
};

/**
 * Toasty — toast notification provider and viewport.
 *
 * Renders a `Toast.Provider` with a fixed-position viewport at the bottom inline end.
 * Toasts stack with smooth enter/exit animations, swipe-to-dismiss, and expand-on-hover.
 *
 * Built on `@base-ui/react/toast`.
 *
 * @example
 * ```tsx
 * <Toasty>
 *   <App />
 * </Toasty>
 * ```
 */
export function Toasty({
  children,
  container: containerProp,
  toastManager,
}: ToastyProps) {
  const contextContainer = usePortalContainer();
  const container = containerProp ?? contextContainer ?? undefined;

  return (
    <Toast.Provider toastManager={toastManager}>
      {children}
      <Toast.Portal container={container}>
        <Toast.Viewport className="fixed top-auto end-4 bottom-4 z-(--kumo-z-sticky) mx-auto flex w-[calc(100%-2rem)] sm:end-8 sm:bottom-8 sm:w-[340px]">
          <ToastList />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  );
}

/** Alias for Toasty — provided for discoverability when migrating from other libraries */
export const ToastProvider = Toasty;

function getBumpAnimation(toast: KumoToastOptions<any>) {
  const updateKey = toast.updateKey ?? 0;
  const internalToast: KumoToastOptions<any> & KumoToastInternalOptions = toast;
  const shouldBump =
    toast.bump === true ||
    (toast.bump !== false &&
      internalToast[KUMO_TOAST_AUTO_BUMP] === true &&
      updateKey > 0);

  // Alternate between two identical animations so each bump replays.
  // Unlike clipboard-text, don't remount with `key={updateKey}`: that would
  // drop focus from a focused action or close button inside the toast.
  return (
    shouldBump &&
    (updateKey % 2 === 0 ? "animate-toast-bump-alternate" : "animate-toast-bump")
  );
}

function useToastSwipeDirection(): Array<"down" | "left" | "right"> {
  const direction = useDirection();
  return direction === "rtl" ? ["down", "left"] : ["down", "right"];
}

// The root owns the slide transition and the inner surface owns the bump,
// so a bump never cancels an in-progress slide-in.
function ToastList() {
  const { toasts } = useKumoToastManager();
  const swipeDirection = useToastSwipeDirection();

  return toasts.map((toast) => (
    <Toast.Root
      key={toast.id}
      toast={toast}
      swipeDirection={swipeDirection}
      {...(process.env.NODE_ENV !== "production"
        ? { "data-kumo-swipe-direction": swipeDirection.join(" ") }
        : undefined)}
      className={cn(
        "absolute end-0 bottom-0 start-auto z-[calc(1000-var(--toast-index))] me-0 h-[var(--height)] w-full origin-bottom rounded-(--radius-kumo-dialog) select-none motion-reduce:[transition-property:opacity]",
        "[--gap:0.75rem] [--height:var(--toast-frontmost-height,var(--toast-height))] [--offset-y:calc(var(--toast-offset-y)*-1+calc(var(--toast-index)*var(--gap)*-1)+var(--toast-swipe-movement-y))] [--peek:0.75rem] [--scale:calc(max(0,1-(var(--toast-index)*0.1)))] [--shrink:calc(1-var(--scale))]",
        "[transform:translateX(var(--toast-swipe-movement-x))_translateY(calc(var(--toast-swipe-movement-y)-(var(--toast-index)*var(--peek))-(var(--shrink)*var(--height))))_scale(var(--scale))] [transition:transform_0.5s_cubic-bezier(0.22,1,0.36,1),opacity_0.5s,height_0.15s]",
        "after:absolute after:top-full after:start-0 after:h-[calc(var(--gap)+1px)] after:w-full after:content-['']",
        "data-[ending-style]:opacity-0 data-[expanded]:h-[var(--toast-height)] data-[expanded]:[transform:translateX(var(--toast-swipe-movement-x))_translateY(calc(var(--offset-y)))] data-[limited]:opacity-0 data-[starting-style]:[transform:translateY(150%)]",
        "data-[ending-style]:data-[swipe-direction=down]:[transform:translateY(calc(var(--toast-swipe-movement-y)+150%))] data-[expanded]:data-[ending-style]:data-[swipe-direction=down]:[transform:translateY(calc(var(--toast-swipe-movement-y)+150%))]",
        "data-[ending-style]:data-[swipe-direction=left]:[transform:translateX(calc(var(--toast-swipe-movement-x)-150%))_translateY(var(--offset-y))] data-[expanded]:data-[ending-style]:data-[swipe-direction=left]:[transform:translateX(calc(var(--toast-swipe-movement-x)-150%))_translateY(var(--offset-y))]",
        "data-[ending-style]:data-[swipe-direction=right]:[transform:translateX(calc(var(--toast-swipe-movement-x)+150%))_translateY(var(--offset-y))] data-[expanded]:data-[ending-style]:data-[swipe-direction=right]:[transform:translateX(calc(var(--toast-swipe-movement-x)+150%))_translateY(var(--offset-y))]",
        "data-[ending-style]:data-[swipe-direction=up]:[transform:translateY(calc(var(--toast-swipe-movement-y)-150%))] data-[expanded]:data-[ending-style]:data-[swipe-direction=up]:[transform:translateY(calc(var(--toast-swipe-movement-y)-150%))]",
        "[&[data-ending-style]:not([data-limited]):not([data-swipe-direction])]:[transform:translateY(150%)]",
      )}
    >
      <div
        data-kumo-part="surface"
        className={cn(
          "relative h-full w-full",
          toastVariants({ variant: toast.variant }),
          getBumpAnimation(toast),
        )}
      >
        <ToastBackground variant={toast.variant} />
        <Toast.Content
          data-kumo-part="content"
          className="isolate flex flex-col gap-1 pe-6 transition-opacity [transition-duration:250ms] data-[behind]:pointer-events-none data-[behind]:opacity-0 data-[expanded]:pointer-events-auto data-[expanded]:opacity-100"
        >
          {toast.content ?? (
            <>
              <div className="flex items-start gap-2">
                <ToastIcon variant={toast.variant} />
                <div className="flex flex-col gap-1 overflow-hidden">
                  <Toast.Title
                    data-toast-title
                    className={TOAST_TITLE_CLASSES}
                  />
                  <Toast.Description
                    data-toast-description
                    className={TOAST_DESCRIPTION_CLASSES}
                  />

                  {!!toast.actions && (
                    <div className="mt-2 mb-1 flex min-w-0 flex-nowrap gap-2 overflow-x-auto p-px">
                      {toast.actions.map((actionProps, idx) => (
                        <Button
                          key={idx}
                          {...toastActionProps(actionProps, toast.variant)}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
          <Toast.Close
            data-kumo-part="close"
            aria-label="Close"
            render={
              <Button
                variant="ghost"
                size="sm"
                shape="square"
                aria-label="Close"
                className={cn(
                  "absolute top-2 end-2 size-5 rounded text-kumo-subtle hover:bg-current/15",
                  toast.variant && TOAST_CLOSE_CLASSES[toast.variant],
                )}
                icon={<XIcon className="h-3 w-3" />}
              />
            }
          />
        </Toast.Content>
      </div>
    </Toast.Root>
  ));
}

// Match `<Text variant="heading">` and `<Text variant="secondary">`. Status
// variants recolor both through the `data-toast-*` selectors on the surface.
const TOAST_TITLE_CLASSES = cn(
  "text-kumo-default",
  textVariants({ variant: "heading" }),
);
const TOAST_DESCRIPTION_CLASSES = cn(
  "text-kumo-default",
  textVariants({ variant: "secondary" }),
);

const TOAST_CLOSE_CLASSES: Record<string, string> = {
  success: "text-kumo-success",
  error: "text-kumo-danger",
  warning: "text-kumo-warning",
  info: "text-kumo-info",
};

/**
 * Per-toast-variant accent colors for `primary` and `secondary` actions,
 * matching `Banner.Action` styling. Unlisted variants keep standard buttons.
 */
const TOAST_ACTION_ACCENTS: Partial<
  Record<KumoToastVariant, { accent: string; secondary: string }>
> = {
  info: {
    accent: "var(--color-kumo-info)",
    secondary:
      "text-kumo-info ring-kumo-info/50 fill-kumo-info hover:!text-kumo-info hover:!ring-kumo-info/50 hover:bg-kumo-info/10",
  },
  error: {
    accent: "var(--color-kumo-danger)",
    secondary:
      "text-kumo-danger ring-kumo-danger/50 fill-kumo-danger hover:!text-kumo-danger hover:!ring-kumo-danger/50 hover:bg-kumo-danger/10",
  },
  warning: {
    accent: "var(--color-kumo-warning)",
    secondary:
      "text-kumo-warning ring-kumo-warning/50 fill-kumo-warning hover:!text-kumo-warning hover:!ring-kumo-warning/50 hover:bg-kumo-warning/10",
  },
  success: {
    accent: "var(--color-kumo-success)",
    secondary:
      "text-kumo-success ring-kumo-success/50 fill-kumo-success hover:!text-kumo-success hover:!ring-kumo-success/50 hover:bg-kumo-success/10",
  },
};

function toastActionAccentVars(accent: string) {
  return {
    "--kumo-button-emphasis-ring": `color-mix(in oklch, ${accent}, black 10%)`,
    "--kumo-button-emphasis-bg": `color-mix(in oklch, ${accent}, white 30%)`,
    "--kumo-button-emphasis-gradient-start": `color-mix(in oklch, ${accent}, white 15%)`,
    "--kumo-button-emphasis-gradient-end": accent,
  } satisfies React.CSSProperties & Record<`--${string}`, string>;
}

// Actions default to `size="sm"`. Secondary actions render as `outline` (like
// `Banner.Action`) so the accent ring and text are not overridden by the
// secondary button's base styles.
function toastActionProps(
  props: ButtonProps,
  toastVariant: KumoToastVariant = KUMO_TOAST_DEFAULT_VARIANTS.variant,
): ButtonProps {
  const actionProps: ButtonProps = { ...props, size: props.size ?? "sm" };
  const accent = TOAST_ACTION_ACCENTS[toastVariant];
  const actionVariant = actionProps.variant ?? "secondary";
  if (!accent) return actionProps;

  if (actionVariant === "primary") {
    return {
      ...actionProps,
      style: { ...toastActionAccentVars(accent.accent), ...actionProps.style },
    };
  }

  if (actionVariant === "secondary") {
    return {
      ...actionProps,
      variant: "outline",
      className: cn(accent.secondary, actionProps.className),
    };
  }

  return actionProps;
}

const TOAST_BACKGROUND_CLASSES: Record<string, string> = {
  success: "bg-kumo-success-tint/20",
  error: "bg-kumo-danger-tint/50",
  warning: "bg-kumo-warning-tint/50",
  info: "bg-kumo-info-tint/50",
};

function ToastBackground({ variant }: { variant?: KumoToastVariant }) {
  const background = variant && TOAST_BACKGROUND_CLASSES[variant];
  return (
    <div
      className={cn(
        "absolute inset-0 rounded-xl bg-kumo-base/90",
        background,
      )}
    />
  );
}

function ToastIcon({ variant }: { variant?: KumoToastVariant }) {
  if (!variant || variant === "default") return null;
  const variantConfig = resolveVariant(
    KUMO_TOAST_VARIANTS.variant,
    variant,
    KUMO_TOAST_DEFAULT_VARIANTS.variant,
  );
  if (!("icon" in variantConfig)) return null;
  const Icon = variantConfig.icon;
  return (
    <Icon data-toast-icon className="-ms-0.5 mt-1 h-4 w-4 shrink-0" weight="fill" />
  );
}
