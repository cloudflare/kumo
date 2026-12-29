import {
  Children,
  createContext,
  forwardRef,
  isValidElement,
  useContext,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type MouseEventHandler,
  type ReactElement,
  type ReactNode,
  type UIEvent,
} from "react";
import { Drawer as DrawerBase } from "@base-ui/react/drawer";
import { ScrollArea as ScrollAreaBase } from "@base-ui/react/scroll-area";
import { useMediaQuery } from "@base-ui/react/unstable-use-media-query";
import { CaretDownIcon, X } from "@phosphor-icons/react";
import { Button } from "../button/button";
import { ButtonGroup } from "../button-group/button-group";
import { DropdownMenu } from "../dropdown/dropdown";
import { LayerCard } from "../layer-card/layer-card";
import { Text } from "../text/text";
import { cn } from "../../utils/cn";
import { resolveVariant } from "../../utils/resolve-variant";
import {
  usePortalContainer,
  type PortalContainer,
} from "../../utils/portal-provider";
import type { RouterOptions } from "../../utils/link-provider";
import { useKumoLocale } from "../../utils/locale-provider";

export const KUMO_LAYER_DIALOG_VARIANTS = {
  size: {
    sm: {
      classes: "sm:max-w-md",
      description: "Compact desktop dialog width (448px)",
    },
    base: {
      classes: "sm:max-w-xl",
      description: "Default desktop dialog width (576px)",
    },
    lg: {
      classes: "sm:max-w-2xl",
      description: "Large desktop dialog width (672px)",
    },
    xl: {
      classes: "sm:max-w-3xl",
      description: "Extra large desktop dialog width (768px)",
    },
  },
  verticalAlign: {
    top: {
      classes: "sm:items-start sm:pt-16 sm:pb-6",
      description: "Align the desktop dialog near the top of the viewport",
    },
    center: {
      classes: "sm:items-center sm:py-6",
      description: "Center the desktop dialog vertically",
    },
  },
} as const;

export const KUMO_LAYER_DIALOG_DEFAULT_VARIANTS = {
  size: "base",
  verticalAlign: "center",
} as const;

export type KumoLayerDialogSize = keyof typeof KUMO_LAYER_DIALOG_VARIANTS.size;
export type KumoLayerDialogVerticalAlign =
  keyof typeof KUMO_LAYER_DIALOG_VARIANTS.verticalAlign;

const DesktopContext = createContext(false);
const DismissDisabledContext = createContext(false);
const AlertContext = createContext(false);
const LayerDialogPortalContainerContext = createContext<
  PortalContainer | undefined
>(undefined);

/**
 * Slots that `LayerDialog.Content` hands to `LayerDialog.Body` so the title
 * frame, optional description, and automatic X render inside the body surface.
 * Private on purpose: consumers compose these as siblings, never as Body props.
 */
interface BodySlots {
  title: ReactNode;
  description: ReactNode;
  actions: ReactNode;
  showCloseButton: boolean;
  closeLabel: string;
  /** False when a props-based dialog has a description but no body content. */
  hasBody: boolean;
}

const BodySlotsContext = createContext<BodySlots>({
  title: null,
  description: null,
  actions: null,
  showCloseButton: false,
  closeLabel: "",
  hasBody: true,
});

type RootProps = ComponentPropsWithoutRef<typeof DrawerBase.Root>;

export type LayerDialogRootProps = RootProps & {
  /** Prevent every user-initiated dismissal while dialog work is pending. */
  dismissDisabled?: boolean;
};

/** Props for `LayerDialog` / `LayerDialog.Root`. */
export type LayerDialogProps = LayerDialogRootProps;

/**
 * Close reasons that originate from the user. Programmatic closes
 * (`actionsRef.current.close()`, controlled `open` changes) are never blocked.
 */
const USER_DISMISSAL_REASONS: ReadonlySet<string> = new Set([
  "close-press",
  "close-watcher",
  "escape-key",
  "outside-press",
  "swipe",
  "trigger-press",
]);

function LayerDialogRootImpl({
  alert,
  children,
  dismissDisabled = false,
  onOpenChange,
  disablePointerDismissal,
  modal,
  ...props
}: LayerDialogRootProps & { alert: boolean }) {
  const isDesktop = useMediaQuery("(min-width: 640px)", {
    defaultMatches: false,
  });

  const handleOpenChange: NonNullable<RootProps["onOpenChange"]> = (
    open,
    eventDetails,
  ) => {
    if (
      !open &&
      dismissDisabled &&
      USER_DISMISSAL_REASONS.has(eventDetails.reason)
    ) {
      eventDetails.cancel();
      return;
    }

    onOpenChange?.(open, eventDetails);
  };

  // Mirrors Base UI's AlertDialog.Root: alerts are always modal and never
  // dismiss on outside press, while Escape still closes them.
  const rootProps = {
    ...props,
    disablePointerDismissal:
      alert || dismissDisabled || disablePointerDismissal,
    modal: alert ? true : modal,
    onOpenChange: handleOpenChange,
  };

  return (
    <AlertContext.Provider value={alert}>
      <DesktopContext.Provider value={isDesktop}>
        <DismissDisabledContext.Provider value={dismissDisabled}>
          <DrawerBase.Root {...rootProps}>{children}</DrawerBase.Root>
        </DismissDisabledContext.Provider>
      </DesktopContext.Provider>
    </AlertContext.Provider>
  );
}

function LayerDialogRoot(props: LayerDialogRootProps) {
  return <LayerDialogRootImpl {...props} alert={false} />;
}

LayerDialogRoot.displayName = "LayerDialog.Root";

/**
 * A confirmation dialog that requires the user to choose an explicit action.
 * Takes `LayerDialog.AlertContent`.
 */
function LayerDialogAlert(props: LayerDialogRootProps) {
  return <LayerDialogRootImpl {...props} alert />;
}

LayerDialogAlert.displayName = "LayerDialog.Alert";

export type LayerDialogTriggerProps = ComponentPropsWithoutRef<
  typeof DrawerBase.Trigger
>;

function LayerDialogTrigger(props: LayerDialogTriggerProps) {
  return <DrawerBase.Trigger {...props} />;
}

LayerDialogTrigger.displayName = "LayerDialog.Trigger";

interface LayerDialogContentBaseProps {
  /**
   * Container element for the portal. Overrides `KumoPortalProvider` context.
   * @default document.body (or KumoPortalProvider container if set)
   */
  container?: PortalContainer;
  /** Desktop-only width. Mobile dialogs always remain full-width. */
  size?: KumoLayerDialogSize;
  /** Desktop-only positioning. Mobile dialogs always remain bottom sheets. */
  verticalAlign?: KumoLayerDialogVerticalAlign;
  /**
   * Accessible name of the automatic X button. Overrides the `close`
   * translation from KumoLocaleProvider.
   * @default "Close"
   */
  closeLabel?: string;
  /**
   * Element to focus when the dialog opens. Defaults to the popup itself, so
   * a mobile sheet does not open the on-screen keyboard. Pass a ref to focus
   * a field instead. Accepts the same values as Base UI's `Drawer.Popup`.
   */
  initialFocus?: PopupProps["initialFocus"];
  /**
   * Element to focus when the dialog closes. Defaults to the trigger, or the
   * element that had focus before the dialog opened. Accepts the same values
   * as Base UI's `Drawer.Popup`.
   */
  finalFocus?: PopupProps["finalFocus"];
}

/* -------------------------------------------------------------------------- */
/* The dialog's shape as Content props                                        */
/* -------------------------------------------------------------------------- */

/** One item in the split action's menu. Plain data: Kumo renders the item. */
export type LayerDialogMenuItem =
  | {
      label: string;
      onClick: () => void;
      disabled?: boolean;
      href?: never;
      target?: never;
      routerOptions?: never;
    }
  | {
      label: string;
      /** Navigates, resolved through `LinkProvider` like every Kumo link. */
      href: string;
      /** Overrides the provider's new-tab policy, e.g. `"_blank"`. */
      target?: string;
      /** Options for your router, such as React Router's `state` or `replace`. */
      routerOptions?: RouterOptions;
      onClick?: never;
      disabled?: never;
    };

/** Visual emphasis of `primaryAction`. `"default"` renders a primary button. */
export type LayerDialogPrimaryActionVariant = "default" | "destructive";

/**
 * Primary action that runs a handler or submits a form. These are the only
 * props it takes: nothing else reaches the button.
 */
export interface LayerDialogPrimaryButtonAction {
  label: string;
  /** @default "button" */
  type?: "button" | "submit";
  onClick?: MouseEventHandler<HTMLButtonElement>;
  /** Id of the form a `type: "submit"` action submits. */
  form?: string;
  /** Form control name submitted with a `type: "submit"` action. */
  name?: string;
  /** Id(s) of elements describing the action (e.g. permission or quota notices). */
  "aria-describedby"?: string;
  disabled?: boolean;
  loading?: boolean;
  /** @default "default" */
  variant?: LayerDialogPrimaryActionVariant;
  /** Related actions, such as "Save as draft", in a split-button menu. */
  menu?: LayerDialogMenuItem[];
  /**
   * Accessible name of the split-button menu trigger.
   * @default "More actions"
   */
  menuLabel?: string;
  href?: never;
  target?: never;
  routerOptions?: never;
}

/**
 * Primary action that navigates. Rendered as a `Button` with `href`, resolved
 * through `LinkProvider` like every Kumo link.
 */
export interface LayerDialogPrimaryLinkAction {
  label: string;
  type: "link";
  /** Navigates, resolved through `LinkProvider` like every Kumo link. */
  href: string;
  /** Overrides the provider's new-tab policy, e.g. `"_blank"`. */
  target?: string;
  /** Options for your router, such as React Router's `state` or `replace`. */
  routerOptions?: RouterOptions;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
  /** Renders a disabled button instead of the link. */
  disabled?: boolean;
  /** Id(s) of elements describing the action (e.g. permission or quota notices). */
  "aria-describedby"?: string;
  /** @default "default" */
  variant?: LayerDialogPrimaryActionVariant;
  form?: never;
  name?: never;
  loading?: never;
  menu?: never;
  menuLabel?: never;
}

/**
 * Primary action that closes the dialog directly (e.g. "Got it"). Always uses
 * primary button emphasis.
 */
export interface LayerDialogPrimaryCloseAction {
  label: string;
  type: "close";
  /** Runs before the dialog closes. */
  onClick?: MouseEventHandler<HTMLButtonElement>;
  href?: never;
  target?: never;
  routerOptions?: never;
  form?: never;
  name?: never;
  "aria-describedby"?: never;
  disabled?: never;
  loading?: never;
  variant?: never;
  menu?: never;
  menuLabel?: never;
}

/** Primary footer actions allowed inside `LayerDialog.AlertContent`. */
export type LayerDialogAlertPrimaryAction =
  | LayerDialogPrimaryButtonAction
  | LayerDialogPrimaryLinkAction;

/** The primary footer action. Always on the right. */
export type LayerDialogPrimaryAction =
  | LayerDialogAlertPrimaryAction
  | LayerDialogPrimaryCloseAction;

/** Secondary action that runs a handler. Always ghost (secondary on mobile). */
export interface LayerDialogSecondaryButtonAction {
  label: string;
  /** @default "button" */
  type?: "button";
  onClick?: MouseEventHandler<HTMLButtonElement>;
  /** Id(s) of elements describing the action (e.g. permission or quota notices). */
  "aria-describedby"?: string;
  disabled?: boolean;
  loading?: boolean;
  href?: never;
  target?: never;
  routerOptions?: never;
}

/**
 * Secondary action that navigates. Rendered as a ghost `Button` with `href`,
 * resolved through `LinkProvider` like every Kumo link.
 */
export interface LayerDialogSecondaryLinkAction {
  label: string;
  type: "link";
  /** Navigates, resolved through `LinkProvider` like every Kumo link. */
  href: string;
  /** Overrides the provider's new-tab policy, e.g. `"_blank"`. */
  target?: string;
  /** Options for your router, such as React Router's `state` or `replace`. */
  routerOptions?: RouterOptions;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
  /** Renders a disabled button instead of the link. */
  disabled?: boolean;
  /** Id(s) of elements describing the action (e.g. permission or quota notices). */
  "aria-describedby"?: string;
  loading?: never;
}

/** Secondary action that closes the dialog directly (e.g. "Cancel", "Remind me later"). */
export interface LayerDialogSecondaryCloseAction {
  label: string;
  type: "close";
  /** Runs before the dialog closes, e.g. to record "Remind me later". */
  onClick?: MouseEventHandler<HTMLButtonElement>;
  href?: never;
  target?: never;
  routerOptions?: never;
  "aria-describedby"?: never;
  disabled?: never;
  loading?: never;
}

/** The secondary footer action. Always ghost (secondary on mobile) on the left. */
export type LayerDialogSecondaryAction =
  | LayerDialogSecondaryButtonAction
  | LayerDialogSecondaryLinkAction
  | LayerDialogSecondaryCloseAction;

/**
 * `LayerDialog.AlertContent` secondary action: overrides the default "Cancel"
 * label only. Always closes the dialog.
 */
export interface LayerDialogAlertSecondaryAction {
  label: string;
  type?: never;
  href?: never;
  target?: never;
  routerOptions?: never;
  onClick?: never;
  "aria-describedby"?: never;
  disabled?: never;
  loading?: never;
}

/**
 * Every supported footer on `LayerDialog.Content`. The layout is fixed:
 *
 *   [ secondaryAction? ]  ---------------  [ primaryAction? ]
 *
 * Every dialog has a single close control: the header X renders whenever
 * neither footer slot has `type: "close"`, and both slots cannot close the
 * dialog at the same time.
 */
type FooterShape =
  | {
      /** The primary action on the right. */
      primaryAction?: LayerDialogAlertPrimaryAction;
      /** Optional secondary ghost action on the left. */
      secondaryAction?: LayerDialogSecondaryAction;
    }
  | {
      /**
       * The primary action on the right. If it might close the dialog,
       * `secondaryAction` can't. If they take turns closing it, such as Cancel
       * and Save becoming Done, render one `LayerDialog.Content` per step.
       */
      primaryAction?: LayerDialogPrimaryAction;
      /**
       * Optional secondary ghost action on the left. If it might close the
       * dialog, `primaryAction` can't. If they take turns closing it, render
       * one `LayerDialog.Content` per step.
       */
      secondaryAction?:
        | LayerDialogSecondaryButtonAction
        | LayerDialogSecondaryLinkAction;
    };

/** A dialog needs a description, body content, or both. */
type BodyShape =
  | {
      /** Supporting copy beneath the title. Also the accessible description. */
      description: string;
      /** The body. Optional when there is a description. */
      children?: ReactNode;
    }
  | { description?: string; children: ReactNode };

/** Title, description, and footer as props; children are the body. */
type PropsShape = {
  /** The dialog title. Plain text only. */
  title: string;
} & BodyShape &
  FooterShape;

/** Deprecated API: Title, Description, Body, and Actions as slot children. */
type SlotShape = {
  children: ReactNode;
  title?: never;
  description?: never;
  primaryAction?: never;
  secondaryAction?: never;
};

export type LayerDialogContentProps = LayerDialogContentBaseProps &
  (PropsShape | SlotShape);

/**
 * `LayerDialog.AlertContent` props: no header X, a non-closing `primaryAction`
 * is required, and `secondaryAction` is always a close button defaulting to
 * "Cancel" (optionally customized via `{ label }`).
 */
export type LayerDialogAlertContentProps = Omit<
  LayerDialogContentBaseProps,
  "closeLabel"
> & {
  /** The dialog title. Plain text only. */
  title: string;
} & BodyShape & {
    /** The action that confirms the decision. Required. */
    primaryAction: LayerDialogAlertPrimaryAction;
    /**
     * Customizes the close button label. Always closes the dialog.
     * @default { label: "Cancel" }
     */
    secondaryAction?: LayerDialogAlertSecondaryAction;
  };

/** Reports a misused prop in development. Production renders a fallback. */
function warnInDev(message: string) {
  if (process.env.NODE_ENV !== "production") {
    console.warn(`[kumo] ${message}`);
  }
}

type PopupProps = ComponentPropsWithoutRef<typeof DrawerBase.Popup>;

type SlotType =
  | typeof LayerDialogTitle
  | typeof LayerDialogDescription
  | typeof LayerDialogBody
  | typeof LayerDialogActions;

function collectSlot(children: ReactNode[], type: SlotType) {
  const matches = children.filter(
    (child) => isValidElement(child) && child.type === type,
  );
  return { element: matches[0], count: matches.length };
}

/** Read lazily: LayerDialogActions is declared further down the module. */
function isSlotType(type: unknown) {
  return (
    type === LayerDialogTitle ||
    type === LayerDialogDescription ||
    type === LayerDialogBody ||
    type === LayerDialogActions
  );
}

function hasRenderableChildren(children: ReactNode) {
  return Children.toArray(children).some(
    (child) => !(typeof child === "string" && child.trim() === ""),
  );
}

interface ResolvedSlots {
  title: ReactNode;
  description: ReactNode;
  body: ReactNode;
  actions: ReactNode;
  hasBody: boolean;
}

/** Build the slots from Content props. */
function resolvePropSlots(props: PropsShape, isAlert: boolean): ResolvedSlots {
  const { title, description, children, primaryAction, secondaryAction } =
    props;

  if (
    Children.toArray(children).some(
      (child) => isValidElement(child) && isSlotType(child.type),
    )
  ) {
    warnInDev(
      "LayerDialog.Content: pass title, description, and the footer as props, or use slot children, not both.",
    );
  }

  const hasBody = hasRenderableChildren(children);
  if (!hasBody && !description) {
    warnInDev(
      "LayerDialog.Content needs a description, body content, or both.",
    );
  }

  if (isAlert && !primaryAction) {
    warnInDev(
      "LayerDialog.Alert requires a primaryAction on LayerDialog.AlertContent.",
    );
  }

  // An alert always has a footer, so it always has a way out.
  const hasFooter =
    isAlert || primaryAction !== undefined || secondaryAction !== undefined;

  return {
    title: <LayerDialogTitle>{title}</LayerDialogTitle>,
    description: description ? (
      <LayerDialogDescription>{description}</LayerDialogDescription>
    ) : null,
    body: <LayerDialogBody>{children}</LayerDialogBody>,
    actions: hasFooter ? (
      <LayerDialogFooter
        primaryAction={primaryAction}
        secondaryAction={secondaryAction}
      />
    ) : null,
    hasBody: hasBody || !description,
  };
}

/** Deprecated path: read Title, Description, Body, and Actions from children. */
function resolveChildSlots(
  children: ReactNode,
  isAlert: boolean,
): ResolvedSlots {
  const childArray = Children.toArray(children);
  const title = collectSlot(childArray, LayerDialogTitle);
  const description = collectSlot(childArray, LayerDialogDescription);
  const body = collectSlot(childArray, LayerDialogBody);
  const actions = collectSlot(childArray, LayerDialogActions);
  const hasInvalidChildren = childArray.some(
    (child) => !isValidElement(child) || !isSlotType(child.type),
  );

  if (
    hasInvalidChildren ||
    title.count !== 1 ||
    body.count !== 1 ||
    description.count > 1 ||
    actions.count > 1 ||
    (isAlert && actions.count !== 1)
  ) {
    throw new Error(
      isAlert
        ? "LayerDialog.Alert requires exactly one direct LayerDialog.Title, LayerDialog.Body, and LayerDialog.Actions, with an optional direct LayerDialog.Description."
        : "LayerDialog.Content requires exactly one direct LayerDialog.Title and LayerDialog.Body, with an optional direct LayerDialog.Description and LayerDialog.Actions.",
    );
  }

  return {
    title: title.element,
    description: description.element ?? null,
    body: body.element,
    actions: actions.element ?? null,
    hasBody: true,
  };
}

function LayerDialogContentImpl(
  props: LayerDialogContentProps & { fromAlertContent?: boolean },
) {
  const {
    closeLabel,
    container: containerProp,
    finalFocus,
    initialFocus,
    size = KUMO_LAYER_DIALOG_DEFAULT_VARIANTS.size,
    verticalAlign = KUMO_LAYER_DIALOG_DEFAULT_VARIANTS.verticalAlign,
  } = props;
  const { layerDialog } = useKumoLocale();
  const contextContainer = usePortalContainer();
  const container = containerProp ?? contextContainer ?? undefined;
  const isDesktop = useContext(DesktopContext);
  const dismissDisabled = useContext(DismissDisabledContext);
  const isAlert = useContext(AlertContext);
  const isPropsApi = props.title !== undefined;
  if (isPropsApi && isAlert && !props.fromAlertContent) {
    // The types can't see which root is around the content, and each root
    // handles the footer differently, so a mismatch leaves buttons that don't
    // do what they say.
    throw new Error(
      "LayerDialog.Alert takes LayerDialog.AlertContent. Replace LayerDialog.Content with LayerDialog.AlertContent.",
    );
  }
  if (props.fromAlertContent && !isAlert) {
    throw new Error(
      "LayerDialog.Root takes LayerDialog.Content. Replace LayerDialog.AlertContent with LayerDialog.Content, or LayerDialog.Root with LayerDialog.Alert.",
    );
  }
  const slots = isPropsApi
    ? resolvePropSlots(props, isAlert)
    : resolveChildSlots(props.children, isAlert);

  const sizeConfig = resolveVariant(
    KUMO_LAYER_DIALOG_VARIANTS.size,
    size,
    KUMO_LAYER_DIALOG_DEFAULT_VARIANTS.size,
  );
  const verticalAlignConfig = resolveVariant(
    KUMO_LAYER_DIALOG_VARIANTS.verticalAlign,
    verticalAlign,
    KUMO_LAYER_DIALOG_DEFAULT_VARIANTS.verticalAlign,
  );

  const hasFooterClose =
    isPropsApi &&
    (props.primaryAction?.type === "close" ||
      props.secondaryAction?.type === "close");

  const bodySlots: BodySlots = {
    title: slots.title,
    description: slots.description,
    actions: slots.actions,
    showCloseButton: isPropsApi
      ? !isAlert && !hasFooterClose
      : slots.actions === null,
    closeLabel: closeLabel ?? layerDialog.close,
    hasBody: slots.hasBody,
  };

  return (
    <LayerDialogPortalContainerContext.Provider value={container}>
      <DrawerBase.Portal container={container}>
        <DrawerBase.Backdrop
          forceRender
          data-layer-dialog-backdrop
          className="fixed inset-0 bg-kumo-recessed opacity-80 transition-opacity duration-[450ms] ease-[cubic-bezier(0.32,0.72,0,1)] data-[ending-style]:opacity-0 data-[ending-style]:duration-[calc(var(--drawer-swipe-strength)*400ms)] data-[starting-style]:opacity-0 data-[swiping]:duration-0 motion-reduce:transition-none sm:duration-200 sm:data-[ending-style]:duration-200"
        />
        {/*
        Desktop sizing contract: the viewport owns the vertical breathing room
        (via the verticalAlign variant) and the popup fills it with
        `max-h-full`, so the cap can never drift from the alignment padding.
        Mobile sheets are bottom-anchored and capped at 85dvh instead.
      */}
        <DrawerBase.Viewport
          className={cn(
            "fixed inset-0 flex items-end justify-center sm:px-4",
            verticalAlignConfig.classes,
          )}
          data-base-ui-swipe-ignore={
            isDesktop || dismissDisabled || isAlert ? "" : undefined
          }
        >
          <DrawerBase.Popup
            initialFocus={initialFocus}
            finalFocus={finalFocus}
            render={isAlert ? <div role="alertdialog" /> : <div />}
            className={cn(
              "fixed inset-x-0 bottom-0 flex max-h-[85dvh] min-h-0 w-full max-w-none [transform:translate3d(0,var(--drawer-swipe-movement-y,0px),0)] transform-gpu overflow-visible transition-[transform,opacity] duration-[450ms] ease-[cubic-bezier(0.32,0.72,0,1)] will-change-transform outline-none data-[ending-style]:[transform:translate3d(0,100%,0)] data-[ending-style]:duration-[calc(var(--drawer-swipe-strength)*400ms)] data-[starting-style]:[transform:translate3d(0,100%,0)] data-[swiping]:duration-0 data-[swiping]:select-none motion-reduce:transition-none sm:static sm:max-h-full sm:[transform:translate3d(0,0,0)] sm:duration-200 sm:data-[ending-style]:[transform:translate3d(0,8px,0)] sm:data-[ending-style]:opacity-0 sm:data-[ending-style]:duration-200 sm:data-[starting-style]:[transform:translate3d(0,8px,0)] sm:data-[starting-style]:opacity-0",
              sizeConfig.classes,
            )}
          >
            <LayerCard className="flex max-h-[85dvh] min-h-0 w-full flex-col overflow-hidden rounded-none bg-kumo-elevated p-1.5 shadow-[0_20px_25px_-5px_rgb(0_0_0/0.03),0_8px_10px_-6px_rgb(0_0_0/0.03)] max-sm:border-t max-sm:border-kumo-hairline max-sm:pb-[calc(0.375rem+env(safe-area-inset-bottom,0px))] max-sm:shadow-xs max-sm:ring-0 sm:max-h-full sm:rounded-xl">
              {!isDesktop && !isAlert && (
                <div
                  aria-hidden
                  className="flex shrink-0 justify-center pt-1.5 pb-3"
                >
                  <div className="h-1 w-10 rounded-full bg-kumo-fill" />
                </div>
              )}
              <DrawerBase.Content className="flex min-h-0 flex-col overflow-visible">
                <BodySlotsContext.Provider value={bodySlots}>
                  {slots.body}
                </BodySlotsContext.Provider>
                {isDesktop && slots.actions}
              </DrawerBase.Content>
            </LayerCard>
          </DrawerBase.Popup>
        </DrawerBase.Viewport>
      </DrawerBase.Portal>
    </LayerDialogPortalContainerContext.Provider>
  );
}

function LayerDialogContent(props: LayerDialogContentProps) {
  return <LayerDialogContentImpl {...props} />;
}

LayerDialogContent.displayName = "LayerDialog.Content";

/**
 * The content of a `LayerDialog.Alert`, as props: `primaryAction` is required
 * and never closes the dialog, and `secondaryAction` always closes it ("Cancel"
 * by default).
 */
function LayerDialogAlertContent(props: LayerDialogAlertContentProps) {
  return <LayerDialogContentImpl {...props} fromAlertContent />;
}

LayerDialogAlertContent.displayName = "LayerDialog.AlertContent";

/** @deprecated Use the `title` prop of `LayerDialog.Content` instead. */
export interface LayerDialogTitleProps {
  children: ReactNode;
}

function LayerDialogTitle({ children }: LayerDialogTitleProps) {
  const title = (props: ComponentPropsWithoutRef<"h2">) => (
    <Text
      {...props}
      as="h2"
      variant="heading"
      DANGEROUS_className="font-medium text-pretty wrap-anywhere"
    >
      {children}
    </Text>
  );

  return <DrawerBase.Title render={title} />;
}

LayerDialogTitle.displayName = "LayerDialog.Title";

/** @deprecated Use the `description` prop of `LayerDialog.Content` instead. */
export interface LayerDialogDescriptionProps {
  children: ReactNode;
}

/**
 * Optional supporting copy rendered directly beneath the title inside the
 * sticky title frame. Also becomes the dialog's accessible description.
 */
function LayerDialogDescription({ children }: LayerDialogDescriptionProps) {
  const description = (props: ComponentPropsWithoutRef<"p">) => (
    <Text
      {...props}
      as="p"
      variant="secondary"
      DANGEROUS_className="text-pretty wrap-anywhere"
    >
      {children}
    </Text>
  );

  return <DrawerBase.Description render={description} />;
}

LayerDialogDescription.displayName = "LayerDialog.Description";

/** @deprecated Pass the body as children of `LayerDialog.Content` instead. */
export interface LayerDialogBodyProps {
  children: ReactNode;
}

/** Scroll distance before the header description condenses. */
const SCROLL_THRESHOLD = 8;
/** Overflow that must remain after the description collapses (see handleScroll). */
const CONDENSE_MIN_OVERFLOW = 16;

function LayerDialogBody({ children }: LayerDialogBodyProps) {
  const [condensed, setCondensed] = useState(false);
  const descriptionClipRef = useRef<HTMLDivElement>(null);
  const dismissDisabled = useContext(DismissDisabledContext);
  const { title, description, actions, showCloseButton, closeLabel, hasBody } =
    useContext(BodySlotsContext);
  const isDesktop = useContext(DesktopContext);

  const handleScroll = (event: UIEvent<HTMLDivElement>) => {
    const { scrollTop, scrollHeight, clientHeight } = event.currentTarget;
    const scrolled = scrollTop > SCROLL_THRESHOLD;

    if (!scrolled) {
      setCondensed(false);
      return;
    }
    if (condensed) return;

    // Collapsing the description hands its height to the viewport, which
    // shrinks the scroll range. If the content only barely overflows, that
    // shrink would clamp scrollTop back under the threshold and re-expand the
    // description, so only condense when enough overflow survives the collapse.
    // Scroll events fire after layout, so this offsetHeight read is free.
    const descriptionHeight = descriptionClipRef.current?.offsetHeight ?? 0;
    const overflowAfterCollapse =
      scrollHeight - clientHeight - descriptionHeight;
    if (overflowAfterCollapse > CONDENSE_MIN_OVERFLOW) setCondensed(true);
  };

  // Without an explicit Description slot, the body copy describes the dialog
  // so assistive tech still announces the consequence text for alerts.
  const content = description ? (
    children
  ) : (
    <DrawerBase.Description render={<div />}>{children}</DrawerBase.Description>
  );

  return (
    <LayerCard.Primary className="min-h-0 flex-1 gap-0 p-0">
      <div
        className={cn(
          "z-10 flex shrink-0 items-start justify-between gap-4 rounded-t-lg bg-kumo-base px-4 py-4 sm:px-4.5",
          // Description-only dialogs: the header is the whole card.
          !hasBody && "rounded-b-lg sm:pb-4.5",
        )}
      >
        <div className="flex min-w-0 flex-col">
          {title}
          {description && (
            // grid-template-rows 1fr -> 0fr animates an auto-height row, which
            // plain height cannot. The description stays in the DOM so
            // aria-describedby keeps working while it is clipped.
            <div
              className={cn(
                "grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none",
                condensed
                  ? "grid-rows-[0fr] opacity-0"
                  : "grid-rows-[1fr] opacity-100",
              )}
              data-condensed={condensed || undefined}
            >
              <div ref={descriptionClipRef} className="min-h-0 overflow-hidden">
                <div className="pt-1">{description}</div>
              </div>
            </div>
          )}
        </div>
        {showCloseButton && (
          <LayerDialogIconClose disabled={dismissDisabled} label={closeLabel} />
        )}
      </div>
      {hasBody && (
        <ScrollAreaBase.Root className="relative flex min-h-0 flex-1 flex-col">
          {/* no-scrollbar keeps the native scrollbars of Base UI's
            `overflow: scroll` viewport hidden. Base UI hides them only with a
            <style> it adds to <head> once per document, which head-swapping
            client routers and strict CSPs can drop. */}
          <ScrollAreaBase.Viewport
            className="no-scrollbar min-h-0 flex-1 overscroll-none"
            onScroll={handleScroll}
          >
            {/* pt-0.5 keeps a first-child control's ring-drawn border and
              1.5px focus ring inside the viewport, which clips its edges. */}
            {isDesktop ? (
              <ScrollAreaBase.Content className="px-4.5 pt-0.5 pb-4.5">
                {content}
              </ScrollAreaBase.Content>
            ) : (
              <ScrollAreaBase.Content className="px-4 pt-0.5 pb-4">
                {content}
              </ScrollAreaBase.Content>
            )}
          </ScrollAreaBase.Viewport>
          <ScrollAreaBase.Scrollbar
            keepMounted
            orientation="vertical"
            className="my-1.5 mr-0.5 hidden w-2 p-px opacity-0 transition-opacity data-[has-overflow-y]:block data-[hovering]:opacity-100 data-[scrolling]:opacity-100"
          >
            <ScrollAreaBase.Thumb className="w-full rounded-full bg-kumo-contrast opacity-10 transition-opacity hover:opacity-20 active:opacity-30" />
          </ScrollAreaBase.Scrollbar>
        </ScrollAreaBase.Root>
      )}
      {!isDesktop && actions && (
        <div className="shrink-0 border-t border-kumo-hairline p-4">
          {actions}
        </div>
      )}
    </LayerCard.Primary>
  );
}

LayerDialogBody.displayName = "LayerDialog.Body";

export type LayerDialogSeparatorProps = ComponentPropsWithoutRef<"hr">;

/** A full-width divider between sections of `LayerDialog.Body`. */
const LayerDialogSeparator = forwardRef<
  HTMLHRElement,
  LayerDialogSeparatorProps
>(({ className, ...props }, ref) => (
  <hr
    ref={ref}
    className={cn(
      "-mx-4 my-4 h-px border-0 bg-kumo-hairline sm:-mx-4.5",
      className,
    )}
    {...props}
  />
));

LayerDialogSeparator.displayName = "LayerDialog.Separator";

function LayerDialogIconClose({
  disabled,
  label,
}: {
  disabled: boolean;
  label: string;
}) {
  const isDesktop = useContext(DesktopContext);
  const close = (closeProps: ComponentPropsWithoutRef<"button">) => (
    <Button
      {...closeProps}
      aria-label={label}
      className={isDesktop ? "-mt-1.5 -mr-1.5 rounded-lg" : "-my-2 -mr-2"}
      disabled={disabled}
      icon={<X size={isDesktop ? 15 : 18} />}
      shape="square"
      size={isDesktop ? "sm" : "lg"}
      variant="ghost"
    />
  );

  return <DrawerBase.Close render={close} />;
}

/** @deprecated Use `LayerDialogPrimaryAction` instead. */
export type LayerDialogActionProps = Omit<
  ComponentPropsWithoutRef<"button">,
  "children" | "className"
> & {
  children: ReactNode;
  loading?: boolean;
  /** Related actions exposed from the split-button menu. */
  menu?: ReactNode[];
  /** Accessible name for the split-button menu trigger. */
  menuLabel?: string;
  /**
   * Visual emphasis of the primary action. Use `destructive` when confirming
   * an irreversible action such as a delete.
   * @default "primary"
   */
  variant?: KumoLayerDialogPrimaryVariant;
};

/** @deprecated Use `LayerDialogPrimaryAction` instead. */
export type LayerDialogPrimaryProps = LayerDialogActionProps;

/** @deprecated Use `LayerDialogPrimaryActionVariant` instead. */
export type KumoLayerDialogPrimaryVariant = "primary" | "destructive";

/** @deprecated Use the `primaryAction` and `secondaryAction` props of `LayerDialog.Content` instead. */
export interface LayerDialogActionsProps {
  /**
   * Exactly one action. Pass `menu` to LayerDialog.Action for related actions
   * such as "Save as draft".
   */
  children: ReactNode;
  /**
   * Text of the automatic dismiss button. Say "Cancel" only when the
   * workflow has a real cancel outcome. Translate it for non-English
   * products.
   * @default "Close" ("Cancel" inside LayerDialog.Alert)
   */
  dismissLabel?: string;
}

function LayerDialogAction({
  children,
  loading,
  menu,
  menuLabel = "More actions",
  variant = "primary",
  ...props
}: LayerDialogActionProps) {
  const container = useContext(LayerDialogPortalContainerContext);
  const button = (
    <Button {...props} loading={loading} variant={variant}>
      {children}
    </Button>
  );

  if (!menu?.length) return button;

  // Disable the trigger only when the whole split button is unavailable:
  // the primary action is disabled and nothing in the menu can be chosen.
  // A lone disabled caret next to an enabled primary looks broken.
  const menuDisabled =
    props.disabled === true &&
    menu.every(
      (item) =>
        isValidElement<{ disabled?: boolean }>(item) &&
        item.props.disabled === true,
    );

  return (
    <ButtonGroup aria-label={menuLabel}>
      {button}
      <DropdownMenu>
        <DropdownMenu.Trigger
          render={
            <Button
              aria-label={menuLabel}
              disabled={menuDisabled}
              icon={<CaretDownIcon />}
              shape="square"
              variant={variant}
            />
          }
        />
        <DropdownMenu.Content container={container}>
          {menu}
        </DropdownMenu.Content>
      </DropdownMenu>
    </ButtonGroup>
  );
}

LayerDialogAction.displayName = "LayerDialog.Action";

const LayerDialogActions = Object.assign(
  function LayerDialogActions({
    children,
    dismissLabel,
  }: LayerDialogActionsProps) {
    const dismissDisabled = useContext(DismissDisabledContext);
    const isAlert = useContext(AlertContext);
    const isDesktop = useContext(DesktopContext);
    const { layerDialog } = useKumoLocale();
    const label =
      dismissLabel ?? (isAlert ? layerDialog.cancel : layerDialog.close);

    const actionChildren = Children.toArray(children);
    const action = actionChildren.filter(
      (
        child,
      ): child is ReactElement<
        LayerDialogActionProps,
        typeof LayerDialogAction
      > => isValidElement(child) && child.type === LayerDialogAction,
    );

    if (action.length !== 1 || actionChildren.length !== action.length) {
      throw new Error(
        "LayerDialog.Actions requires exactly one direct LayerDialog.Action.",
      );
    }

    const primaryAction = action[0];

    return (
      <div
        className={cn(
          "flex w-full items-center justify-between gap-2",
          isDesktop && "shrink-0 pt-1.75",
        )}
      >
        <LayerDialogDismiss disabled={dismissDisabled} label={label} />
        {primaryAction}
      </div>
    );
  },
  {
    /** @deprecated Use the `primaryAction` prop of `LayerDialog.Content` instead. */
    Primary: LayerDialogAction,
    displayName: "LayerDialog.Actions",
  },
);

function LayerDialogDismiss({
  disabled,
  label,
  onClick,
  primary = false,
}: {
  disabled: boolean;
  label: string;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  primary?: boolean;
}) {
  const isDesktop = useContext(DesktopContext);
  const close = (closeProps: ComponentPropsWithoutRef<"button">) => (
    <Button
      {...closeProps}
      onClick={(event) => {
        onClick?.(event);
        closeProps.onClick?.(event);
      }}
      className={primary ? undefined : "hover:bg-kumo-fill/50"}
      disabled={disabled}
      variant={primary ? "primary" : isDesktop ? "ghost" : "secondary"}
    >
      {label}
    </Button>
  );

  return <DrawerBase.Close render={close} />;
}

/** Renders the action's data menu items as DropdownMenu items. */
function renderMenuItems(menu: LayerDialogMenuItem[] | undefined) {
  return menu?.map((item, index) => {
    const key = `${index}-${item.label}`;
    if (item.href !== undefined) {
      return (
        <DropdownMenu.LinkItem
          key={key}
          href={item.href}
          target={item.target}
          routerOptions={item.routerOptions}
        >
          {item.label}
        </DropdownMenu.LinkItem>
      );
    }
    return (
      <DropdownMenu.Item
        key={key}
        onClick={item.onClick}
        disabled={item.disabled}
      >
        {item.label}
      </DropdownMenu.Item>
    );
  });
}

/** The footer's primary button, built from Content props. Internal on purpose. */
function LayerDialogPrimaryActionButton({
  action,
}: {
  action: LayerDialogPrimaryAction;
}) {
  const dismissDisabled = useContext(DismissDisabledContext);

  if (action.type === "close") {
    return (
      <LayerDialogDismiss
        disabled={dismissDisabled}
        label={action.label}
        onClick={action.onClick}
        primary
      />
    );
  }

  const buttonVariant: KumoLayerDialogPrimaryVariant =
    action.variant === "destructive" ? "destructive" : "primary";

  if (action.type === "link") {
    const {
      label,
      href,
      target,
      routerOptions,
      onClick,
      disabled,
      "aria-describedby": ariaDescribedBy,
    } = action;
    return (
      <Button
        href={href}
        target={target}
        routerOptions={routerOptions}
        onClick={onClick}
        disabled={disabled}
        aria-describedby={ariaDescribedBy}
        variant={buttonVariant}
      >
        {label}
      </Button>
    );
  }

  const {
    label,
    onClick,
    type,
    form,
    name,
    "aria-describedby": ariaDescribedBy,
    disabled,
    loading,
    menu,
    menuLabel,
  } = action;
  return (
    <LayerDialogAction
      onClick={onClick}
      type={type}
      form={form}
      name={name}
      aria-describedby={ariaDescribedBy}
      disabled={disabled}
      loading={loading}
      variant={buttonVariant}
      menu={renderMenuItems(menu)}
      menuLabel={menuLabel}
    >
      {label}
    </LayerDialogAction>
  );
}

function LayerDialogSecondaryActionButton({
  action,
}: {
  action: LayerDialogSecondaryAction;
}) {
  const dismissDisabled = useContext(DismissDisabledContext);
  const isDesktop = useContext(DesktopContext);
  const variant = isDesktop ? "ghost" : "secondary";

  if (action.type === "close") {
    return (
      <LayerDialogDismiss
        disabled={dismissDisabled}
        label={action.label}
        onClick={action.onClick}
      />
    );
  }

  if (action.type === "link") {
    const {
      label,
      href,
      target,
      routerOptions,
      onClick,
      disabled,
      "aria-describedby": ariaDescribedBy,
    } = action;
    return (
      <Button
        href={href}
        target={target}
        routerOptions={routerOptions}
        onClick={onClick}
        disabled={disabled}
        aria-describedby={ariaDescribedBy}
        variant={variant}
        className="hover:bg-kumo-fill/50"
      >
        {label}
      </Button>
    );
  }

  const {
    label,
    onClick,
    "aria-describedby": ariaDescribedBy,
    disabled,
    loading,
  } = action;
  return (
    <Button
      type="button"
      onClick={onClick}
      aria-describedby={ariaDescribedBy}
      disabled={disabled}
      loading={loading}
      variant={variant}
      className="hover:bg-kumo-fill/50"
    >
      {label}
    </Button>
  );
}

function hasDisallowedAlertSecondaryProps(
  action: LayerDialogSecondaryAction,
): boolean {
  return (
    action.type !== undefined ||
    action.href !== undefined ||
    action.target !== undefined ||
    action.routerOptions !== undefined ||
    action.onClick !== undefined ||
    action["aria-describedby"] !== undefined ||
    action.disabled !== undefined ||
    action.loading !== undefined
  );
}

function LayerDialogFooter({
  primaryAction,
  secondaryAction,
}: {
  primaryAction?: LayerDialogPrimaryAction;
  secondaryAction?: LayerDialogSecondaryAction;
}) {
  const isAlert = useContext(AlertContext);
  const isDesktop = useContext(DesktopContext);
  const { layerDialog } = useKumoLocale();

  let shownPrimary: LayerDialogPrimaryAction | undefined = primaryAction;
  let shownSecondary: LayerDialogSecondaryAction | undefined = secondaryAction;

  if (isAlert) {
    if (primaryAction?.type === "close") {
      warnInDev(
        'LayerDialog.AlertContent primaryAction cannot have type "close".',
      );
      shownPrimary = {
        label: primaryAction.label,
        onClick: primaryAction.onClick,
        type: "button",
      };
    }
    if (secondaryAction && hasDisallowedAlertSecondaryProps(secondaryAction)) {
      warnInDev(
        "LayerDialog.AlertContent secondaryAction only accepts a label and always closes the dialog.",
      );
    }
    shownSecondary = {
      label: secondaryAction?.label || layerDialog.cancel,
      type: "close",
    };
  } else if (
    primaryAction?.type === "close" &&
    secondaryAction?.type === "close"
  ) {
    warnInDev(
      "LayerDialog.Content can't have two close actions in the footer. If they take turns closing the dialog, render one LayerDialog.Content per step inside the same LayerDialog.Root.",
    );
    shownSecondary = undefined;
  }

  return (
    <div
      className={cn(
        "flex w-full flex-wrap items-center gap-2",
        isDesktop && "shrink-0 pt-1.75",
      )}
    >
      {shownSecondary && (
        <LayerDialogSecondaryActionButton action={shownSecondary} />
      )}
      {shownPrimary && (
        <div className="ml-auto">
          <LayerDialogPrimaryActionButton action={shownPrimary} />
        </div>
      )}
    </div>
  );
}

const LayerDialog = Object.assign(LayerDialogRoot, {
  Root: LayerDialogRoot,
  /**
   * A dialog for destructive or critical confirmations. Takes
   * `LayerDialog.AlertContent`, never `LayerDialog.Content`.
   *
   * @example
   * <LayerDialog.Alert open={open} onOpenChange={setOpen}>
   *   <LayerDialog.AlertContent
   *     title="Delete Worker"
   *     description={`This permanently deletes ${name}.`}
   *     primaryAction={{ label: "Delete Worker", variant: "destructive", onClick: remove }}
   *   />
   * </LayerDialog.Alert>
   */
  Alert: LayerDialogAlert,
  Trigger: LayerDialogTrigger,
  /**
   * The content of a `LayerDialog.Root`. Inside a `LayerDialog.Alert`, use
   * `LayerDialog.AlertContent` instead: `Content` throws there.
   */
  Content: LayerDialogContent,
  /**
   * The content of a `LayerDialog.Alert`. Requires a `primaryAction` and adds
   * a button that closes the alert, labeled "Cancel" by default. Throws inside
   * a `LayerDialog.Root`.
   */
  AlertContent: LayerDialogAlertContent,
  Separator: LayerDialogSeparator,
  /** @deprecated Use the `title` prop of `LayerDialog.Content` instead. */
  Title: LayerDialogTitle,
  /** @deprecated Use the `description` prop of `LayerDialog.Content` instead. */
  Description: LayerDialogDescription,
  /** @deprecated Pass the body as children of `LayerDialog.Content` instead. */
  Body: LayerDialogBody,
  /** @deprecated Use the `primaryAction` prop of `LayerDialog.Content` instead. */
  Action: LayerDialogAction,
  /** @deprecated Use the `primaryAction` and `secondaryAction` props of `LayerDialog.Content` instead. */
  Actions: LayerDialogActions,
});

export {
  LayerDialog,
  LayerDialogRoot,
  LayerDialogAlert,
  LayerDialogTrigger,
  LayerDialogContent,
  LayerDialogAlertContent,
  LayerDialogTitle,
  LayerDialogDescription,
  LayerDialogBody,
  LayerDialogSeparator,
  LayerDialogAction,
  LayerDialogActions,
};
