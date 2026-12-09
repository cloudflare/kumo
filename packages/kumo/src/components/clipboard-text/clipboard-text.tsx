import {
  CheckIcon,
  CopyIcon,
  EyeIcon,
  EyeSlashIcon,
} from "@phosphor-icons/react";
import { forwardRef, useCallback, useEffect, useRef, useState } from "react";
import { Toast } from "@base-ui/react/toast";
import { Tooltip } from "@base-ui/react/tooltip";
import { Button } from "../button";
import { inputVariants } from "../input";
import { cn } from "../../utils/cn";
import { resolveVariant } from "../../utils/resolve-variant";

// External manager — same-id re-adds update + reset timeout in Base UI's store
const clipboardToastManager = Toast.createToastManager();

const COPIED_FEEDBACK_MS = 1500;

/** ClipboardText size variant definitions mapping sizes to their Tailwind classes. */
export const KUMO_CLIPBOARD_TEXT_VARIANTS = {
  size: {
    sm: {
      classes: "text-xs",
      buttonSize: "sm" as const,
      description: "Small clipboard text for compact UIs",
    },
    base: {
      classes: "text-sm",
      buttonSize: "base" as const,
      description: "Default clipboard text size",
    },
    lg: {
      classes: "text-sm",
      buttonSize: "lg" as const,
      description: "Large clipboard text for prominent display",
    },
  },
} as const;

export const KUMO_CLIPBOARD_TEXT_DEFAULT_VARIANTS = {
  size: "lg",
} as const;

const clipboardTextAnimations = {
  slide: {
    initial:
      "pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 translate-y-full",
    animate: "translate-y-0 opacity-100",
    end: "pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 -translate-y-full",
  },
} as const;

// Derived types from KUMO_CLIPBOARD_TEXT_VARIANTS
export type KumoClipboardTextSize =
  keyof typeof KUMO_CLIPBOARD_TEXT_VARIANTS.size;

export interface KumoClipboardTextVariantsProps {
  /**
   * Size of the clipboard text field.
   * - `"sm"` — Small clipboard text for compact UIs
   * - `"base"` — Default clipboard text size
   * - `"lg"` — Large clipboard text for prominent display
   * @default "lg"
   */
  size?: KumoClipboardTextSize;
}

export function clipboardTextVariants({
  size = KUMO_CLIPBOARD_TEXT_DEFAULT_VARIANTS.size,
}: KumoClipboardTextVariantsProps = {}) {
  return cn(
    // Base styles
    "flex items-center gap-0 overflow-hidden bg-kumo-base px-0 font-mono",
    // Apply size styles from KUMO_CLIPBOARD_TEXT_VARIANTS
    resolveVariant(
      KUMO_CLIPBOARD_TEXT_VARIANTS.size,
      size,
      KUMO_CLIPBOARD_TEXT_DEFAULT_VARIANTS.size,
    ).classes,
  );
}

// Legacy type alias for backwards compatibility
export type ClipboardTextSize = KumoClipboardTextSize;

/**
 * ClipboardText component props.
 *
 * @example
 * ```tsx
 * <ClipboardText text="sk_live_abc123" />
 * <ClipboardText text="npm install @cloudflare/kumo" size="sm" />
 * ```
 */
export interface ClipboardTextProps extends KumoClipboardTextVariantsProps {
  /** The text to display and copy to clipboard. */
  text: string;
  /** If provided, this text will be copied to clipboard instead of the `text` prop. */
  textToCopy?: string;
  /** Masks the text initially and adds a control to reveal or hide it. @default false */
  masked?: boolean;
  /** Additional CSS classes merged via `cn()`. */
  className?: string;
  /** Callback fired after text is copied to clipboard. */
  onCopy?: () => void;
  /**
   * Tooltip config. Shows tooltip on hover, anchored toast on click.
   * @example
   * ```tsx
   * <ClipboardText
   *   text="abc123"
   *   tooltip={{ text: "Copy", copiedText: "Copied!", side: "top" }}
   * />
   * ```
   */
  tooltip?: {
    /** Text shown in tooltip on hover. @default "Copy" */
    text?: string;
    /** Text shown in toast after copying. @default "Copied" */
    copiedText?: string;
    /** Tooltip/toast placement. @default "top" */
    side?: "top" | "bottom" | "left" | "right";
  };
  /** Accessible labels for i18n. */
  labels?: {
    /** @default "Copy to clipboard" */
    copyAction?: string;
    /** @default "Reveal value" */
    revealAction?: string;
    /** @default "Hide value" */
    hideAction?: string;
  };
}

/**
 * Anchored toasts viewport - renders "Copied" toasts anchored to buttons
 */
function AnchoredToasts() {
  const { toasts } = Toast.useToastManager();
  return (
    <Toast.Viewport className="pointer-events-none fixed inset-0 isolate">
      {toasts.map((toast) => {
        const updateKey = toast.updateKey ?? 0;
        return (
          <Toast.Positioner key={toast.id} toast={toast} className="absolute">
            {/* key forces a fresh animation instance on every bump */}
            <Toast.Root
              key={updateKey}
              toast={toast}
              className={cn(
                "flex origin-[var(--transform-origin)] flex-col rounded-md bg-kumo-base px-3 py-1.5 font-sans text-xs text-kumo-default",
                "shadow-(--shadow-kumo-overlay) outline outline-kumo-line",
                updateKey > 0 && "animate-clipboard-toast-bump",
              )}
            >
              <Toast.Description />
            </Toast.Root>
          </Toast.Positioner>
        );
      })}
    </Toast.Viewport>
  );
}

/**
 * Internal wrapper that provides Toast context when tooltip is enabled.
 */
function TooltipWrapper({ children }: { children: React.ReactNode }) {
  return (
    <Tooltip.Provider>
      <Toast.Provider toastManager={clipboardToastManager}>
        <AnchoredToasts />
        {children}
      </Toast.Provider>
    </Tooltip.Provider>
  );
}

/**
 * Read-only text field with a one-click copy-to-clipboard button.
 *
 * @example
 * ```tsx
 * <ClipboardText text="0c239dd2" />
 * ```
 */
export const ClipboardText = forwardRef<HTMLDivElement, ClipboardTextProps>(
  (
    {
      text,
      textToCopy,
      masked = false,
      className,
      size = KUMO_CLIPBOARD_TEXT_DEFAULT_VARIANTS.size,
      onCopy,
      tooltip,
      labels: {
        copyAction = "Copy to clipboard",
        revealAction = "Reveal value",
        hideAction = "Hide value",
      } = {},
    },
    ref,
  ) => {
    const [copied, setCopied] = useState(false);
    const [revealed, setRevealed] = useState(false);
    const buttonRef = useRef<HTMLButtonElement | null>(null);
    const resetTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const toastIdRef = useRef<string | null>(null);
    const sizeConfig = resolveVariant(
      KUMO_CLIPBOARD_TEXT_VARIANTS.size,
      size,
      KUMO_CLIPBOARD_TEXT_DEFAULT_VARIANTS.size,
    );

    // Destructure tooltip config with defaults
    const {
      text: tooltipText = "Copy",
      copiedText = "Copied",
      side: tooltipSide = "top",
    } = tooltip ?? {};

    useEffect(() => {
      return () => {
        if (resetTimeoutRef.current !== null) {
          clearTimeout(resetTimeoutRef.current);
        }
      };
    }, []);

    const scheduleCopiedReset = useCallback(() => {
      if (resetTimeoutRef.current !== null) {
        clearTimeout(resetTimeoutRef.current);
      }
      resetTimeoutRef.current = setTimeout(() => {
        setCopied(false);
        resetTimeoutRef.current = null;
      }, COPIED_FEEDBACK_MS);
    }, []);

    const copyToClipboard = useCallback(async () => {
      try {
        if (
          typeof navigator !== "undefined" &&
          navigator.clipboard &&
          typeof navigator.clipboard.writeText === "function"
        ) {
          await navigator.clipboard.writeText(textToCopy ?? text);
        } else if (typeof document !== "undefined") {
          // Fallback for older browsers
          const textarea = document.createElement("textarea");
          textarea.value = textToCopy ?? text;
          textarea.setAttribute("readonly", "");
          textarea.style.position = "absolute";
          textarea.style.left = "-9999px";
          document.body.appendChild(textarea);
          const selection = document.getSelection();
          const previousRange = selection?.rangeCount
            ? selection.getRangeAt(0)
            : null;
          textarea.select();
          try {
            document.execCommand("copy");
          } finally {
            document.body.removeChild(textarea);
            if (previousRange) {
              selection?.removeAllRanges();
              selection?.addRange(previousRange);
            }
          }
        }

        setCopied(true);

        // Show anchored toast if tooltip mode is enabled
        if (tooltip) {
          toastIdRef.current = clipboardToastManager.add({
            id: toastIdRef.current ?? undefined,
            description: copiedText,
            positionerProps: {
              anchor: buttonRef.current,
              side: tooltipSide,
              sideOffset: 8,
            },
            timeout: COPIED_FEEDBACK_MS,
            onClose() {
              toastIdRef.current = null;
              setCopied(false);
            },
          });
        } else {
          // Keep check icon visible; only reset after the last click settles
          scheduleCopiedReset();
        }

        onCopy?.();
      } catch (error) {
        console.warn("Clipboard copy failed", error);
      }
    }, [
      text,
      textToCopy,
      onCopy,
      tooltip,
      copiedText,
      tooltipSide,
      scheduleCopiedReset,
    ]);

    const copyButton = (
      <Button
        ref={buttonRef}
        size={sizeConfig.buttonSize}
        variant="ghost"
        className={cn(
          "relative isolate overflow-hidden rounded-l-none rounded-r-[inherit] border-l! border-kumo-line! px-3 transition-all duration-(--kumo-duration-base)",
          "focus:ring-kumo-focus/50 focus:ring-inset",
          "focus-visible:ring-(length:--kumo-ring-width-focus) focus-visible:ring-kumo-brand focus-visible:ring-inset",
        )}
        onClick={copyToClipboard}
        aria-label={copyAction}
      >
        <span
          className={cn(
            "flex items-center gap-1 transition-all duration-(--kumo-duration-base)",
            copied
              ? clipboardTextAnimations.slide.animate
              : clipboardTextAnimations.slide.initial,
          )}
        >
          <CheckIcon />
        </span>
        <span
          className={cn(
            "flex items-center justify-center transition-all duration-(--kumo-duration-base)",
            copied
              ? clipboardTextAnimations.slide.end
              : clipboardTextAnimations.slide.animate,
          )}
        >
          <CopyIcon />
        </span>
      </Button>
    );

    const visibilityButton = masked ? (
      <Button
        size={sizeConfig.buttonSize}
        variant="ghost"
        className={cn(
          "rounded-none border-l! border-kumo-line! px-3",
          "focus:ring-kumo-focus/50 focus:ring-inset",
          "focus-visible:ring-(length:--kumo-ring-width-focus) focus-visible:ring-kumo-brand focus-visible:ring-inset",
        )}
        onClick={() => setRevealed((value) => !value)}
        aria-label={revealed ? hideAction : revealAction}
        aria-pressed={revealed}
      >
        {revealed ? <EyeSlashIcon /> : <EyeIcon />}
      </Button>
    ) : null;

    return (
      <div
        ref={ref}
        className={cn(
          inputVariants({ size: sizeConfig.buttonSize }),
          clipboardTextVariants({ size }),
          className,
        )}
      >
        <span className="grow truncate ps-4 pe-2">
          {masked && !revealed ? "••••••••" : text}
        </span>
        {visibilityButton}
        {tooltip ? (
          <TooltipWrapper>
            <Tooltip.Root
              disabled={copied}
              onOpenChange={(open, eventDetails) => {
                // Prevent tooltip from closing when button is clicked
                if (eventDetails.reason === "trigger-press") {
                  eventDetails.cancel();
                }
              }}
            >
              <Tooltip.Trigger render={copyButton} />
              <Tooltip.Portal>
                <Tooltip.Positioner side={tooltipSide} sideOffset={8}>
                  <Tooltip.Popup
                    className={cn(
                      "flex origin-[var(--transform-origin)] flex-col rounded-md bg-kumo-base px-3 py-1.5 text-xs text-kumo-default",
                      "shadow-(--shadow-kumo-popover) outline outline-kumo-line",
                    )}
                  >
                    {tooltipText}
                  </Tooltip.Popup>
                </Tooltip.Positioner>
              </Tooltip.Portal>
            </Tooltip.Root>
          </TooltipWrapper>
        ) : (
          copyButton
        )}
        <span className="sr-only" aria-live="polite">
          {copied ? copiedText : ""}
        </span>
      </div>
    );
  },
);

ClipboardText.displayName = "ClipboardText";
