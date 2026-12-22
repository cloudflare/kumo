import { CheckIcon, EyeIcon, EyeSlashIcon } from "@phosphor-icons/react";
import { forwardRef, useEffect, useId, useState, type ReactNode } from "react";
import { Button } from "../button";
import { inputVariants } from "../input";
import { cn } from "../../utils/cn";
import { resolveVariant } from "../../utils/resolve-variant";
import { useClipboardCopy } from "../../utils/use-clipboard-copy";
import { CopyControlIcon } from "../../utils/copy-control-icon";
import {
  CopyFeedbackTooltip,
  COPY_FEEDBACK_SLIDE_ANIMATION,
  COPY_FEEDBACK_MOTION,
} from "../../utils/copy-feedback-tooltip";
import { InputGroup } from "../input-group/input-group";

const COPIED_FEEDBACK_MS = 1500;

/** ClipboardText size variant definitions mapping sizes to their Tailwind classes. */
export const KUMO_CLIPBOARD_TEXT_VARIANTS = {
  variant: {
    default: {
      classes: "",
      description: "Divided field with vertical action separators",
    },
    simple: {
      classes: "",
      description:
        "Selectable field with ghost actions and no vertical separators",
    },
  },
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
  variant: "default",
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
  /** Visual treatment, independent of tooltip feedback. @default "default" */
  variant?: "default" | "simple";
  /** Visible field label for the simple variant. */
  label?: ReactNode;
  /** Optional trailing InputGroup.Button controls, only in the simple variant. */
  actions?: ReactNode;
  /** Value typography and other input classes, only in the simple variant. */
  inputClassName?: string;
  /** Custom idle copy icon, only in the simple variant. Default glyph: 12px at sm, otherwise 16px. */
  copyIcon?: ReactNode;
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
   * Opt into copy/reveal tooltips and animated copy feedback in either variant.
   * Omit to use icon and live-region feedback without built-in tooltips.
   * Caller-owned actions configure their own tooltips.
   * @example
   * ```tsx
   * <ClipboardText
   *   text="abc123"
   *   tooltip={{ text: "Copy", copiedText: "Copied!", side: "top" }}
   * />
   * ```
   */
  tooltip?: {
    /** Text shown on hover/focus. Defaults to labels.copyAction ("Copy to clipboard"). */
    text?: string;
    /** Text shown in the tooltip and live region after copying. @default "Copied!" */
    copiedText?: string;
    /** Tooltip placement. @default "top" */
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
    /** Accessible input name when no visible label is provided. @default "Value to copy" */
    value?: string;
    /** Copy failure feedback for either variant. @default "Could not copy. Try again." */
    copyFailed?: string;
  };
}

/**
 * Read-only text field with a one-click copy-to-clipboard button.
 *
 * @example
 * ```tsx
 * <ClipboardText text="0c239dd2" />
 * ```
 */
const DefaultClipboardText = forwardRef<HTMLDivElement, ClipboardTextProps>(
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
        copyFailed = "Could not copy. Try again.",
      } = {},
    },
    ref,
  ) => {
    const [revealedText, setRevealedText] = useState<string | null>(null);
    const revealed = revealedText === text;
    const [pointerMotion, setPointerMotion] = useState(false);
    const { copied, failed, announcementKey, copy } = useClipboardCopy(
      textToCopy ?? text,
      tooltip ? 3000 : COPIED_FEEDBACK_MS,
      onCopy,
    );
    const copiedLabel = tooltip?.copiedText ?? "Copied!";
    const sizeConfig = resolveVariant(
      KUMO_CLIPBOARD_TEXT_VARIANTS.size,
      size,
      KUMO_CLIPBOARD_TEXT_DEFAULT_VARIANTS.size,
    );

    useEffect(() => setRevealedText(null), [text, masked]);

    const copyButton = (
      <Button
        type="button"
        size={sizeConfig.buttonSize}
        variant="ghost"
        className={cn(
          "relative isolate overflow-hidden rounded-l-none rounded-r-[inherit] border-l! border-kumo-line! px-3",
          "focus:ring-kumo-focus/50 focus:ring-inset",
          "focus-visible:ring-2 focus-visible:ring-kumo-brand focus-visible:ring-inset",
        )}
        onClick={() => void copy()}
        data-copy-feedback-motion={pointerMotion ? "pointer" : "none"}
        onPointerDownCapture={() => setPointerMotion(true)}
        onKeyDownCapture={() => setPointerMotion(false)}
        aria-label={copyAction}
      >
        <span
          aria-hidden
          data-slot="copy-feedback-check"
          className={cn(
            "flex items-center justify-center transition-[translate,opacity] motion-reduce:translate-y-0 motion-reduce:transition-opacity",
            COPY_FEEDBACK_MOTION,
            copied
              ? COPY_FEEDBACK_SLIDE_ANIMATION.animate
              : COPY_FEEDBACK_SLIDE_ANIMATION.initial,
          )}
        >
          <CheckIcon />
        </span>
        <span
          aria-hidden
          data-slot="copy-feedback-copy"
          className={cn(
            "flex items-center justify-center transition-[translate,opacity] motion-reduce:translate-y-0 motion-reduce:transition-opacity",
            COPY_FEEDBACK_MOTION,
            copied
              ? COPY_FEEDBACK_SLIDE_ANIMATION.end
              : COPY_FEEDBACK_SLIDE_ANIMATION.animate,
          )}
        >
          <CopyControlIcon />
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
          "focus-visible:ring-2 focus-visible:ring-kumo-brand focus-visible:ring-inset",
        )}
        onClick={() => setRevealedText(revealed ? null : text)}
        aria-label={revealed ? hideAction : revealAction}
        aria-pressed={revealed}
        title={tooltip ? (revealed ? hideAction : revealAction) : undefined}
      >
        {revealed ? <EyeSlashIcon /> : <EyeIcon />}
      </Button>
    ) : null;

    return (
      <div
        ref={ref}
        data-kumo-component="ClipboardText"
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
          <CopyFeedbackTooltip
            copied={copied}
            failed={failed}
            announcementKey={announcementKey}
            copyLabel={tooltip.text ?? copyAction}
            copiedLabel={copiedLabel}
            copiedIcon={null}
            failedLabel={copyFailed}
            side={tooltip.side}
          >
            {copyButton}
          </CopyFeedbackTooltip>
        ) : (
          copyButton
        )}
        <span className="sr-only" aria-live="polite" aria-atomic="true">
          <span key={announcementKey}>
            {copied ? copiedLabel : failed ? copyFailed : ""}
          </span>
        </span>
      </div>
    );
  },
);

DefaultClipboardText.displayName = "ClipboardText.Default";

const SimpleClipboardText = forwardRef<HTMLDivElement, ClipboardTextProps>(
  function SimpleClipboardText(
    {
      text,
      textToCopy,
      masked = false,
      size = KUMO_CLIPBOARD_TEXT_DEFAULT_VARIANTS.size,
      className,
      inputClassName,
      copyIcon,
      label,
      actions,
      tooltip,
      onCopy,
      labels: {
        copyAction = "Copy to clipboard",
        revealAction = "Reveal value",
        hideAction = "Hide value",
        value: valueLabel = "Value to copy",
        copyFailed = "Could not copy. Try again.",
      } = {},
    },
    ref,
  ) {
    const [revealedText, setRevealedText] = useState<string | null>(null);
    const [pointerMotion, setPointerMotion] = useState(false);
    const revealed = revealedText === text;
    const labelId = useId();
    const { copied, failed, announcementKey, copy } = useClipboardCopy(
      textToCopy ?? text,
      tooltip ? 3000 : COPIED_FEEDBACK_MS,
      onCopy,
    );
    const copiedLabel = tooltip?.copiedText ?? "Copied!";

    useEffect(() => setRevealedText(null), [text, masked]);

    const copyButton = (
      <InputGroup.Button
        shape="square"
        aria-label={copyAction}
        data-copy-feedback-motion={pointerMotion ? "pointer" : "none"}
        onPointerDownCapture={() => setPointerMotion(true)}
        onKeyDownCapture={() => setPointerMotion(false)}
        className="text-kumo-default opacity-50 hover:opacity-100 focus:opacity-100"
        icon={
          <span
            aria-hidden
            className="relative flex size-4 items-center justify-center overflow-hidden"
          >
            <span
              data-slot="copy-feedback-check"
              className={cn(
                "flex items-center justify-center transition-[translate,opacity] motion-reduce:translate-y-0 motion-reduce:transition-opacity",
                COPY_FEEDBACK_MOTION,
                copied
                  ? COPY_FEEDBACK_SLIDE_ANIMATION.animate
                  : COPY_FEEDBACK_SLIDE_ANIMATION.initial,
              )}
            >
              <CheckIcon size={16} />
            </span>
            <span
              data-slot="copy-feedback-copy"
              className={cn(
                "flex items-center justify-center transition-[translate,opacity] motion-reduce:translate-y-0 motion-reduce:transition-opacity",
                COPY_FEEDBACK_MOTION,
                copied
                  ? COPY_FEEDBACK_SLIDE_ANIMATION.end
                  : COPY_FEEDBACK_SLIDE_ANIMATION.animate,
              )}
            >
              {copyIcon ?? <CopyControlIcon size={16} />}
            </span>
          </span>
        }
        onClick={() => void copy()}
      />
    );

    return (
      <div
        ref={ref}
        data-kumo-component="ClipboardText"
        className={cn("min-w-0", className)}
      >
        <InputGroup
          label={label ? <span id={labelId}>{label}</span> : undefined}
          size={size}
        >
          <InputGroup.Input
            value={text}
            type={masked && !revealed ? "password" : "text"}
            readOnly
            aria-label={label ? undefined : valueLabel}
            aria-labelledby={label ? labelId : undefined}
            className={cn("font-mono", inputClassName)}
          />
          <InputGroup.Addon
            align="end"
            className={cn(
              "gap-px [&>button]:relative [&>button]:shrink-0 [&>button]:cursor-pointer",
              size === "sm"
                ? "pr-0.75 [&>button]:size-5 [&>button]:min-h-5 [&>button]:min-w-5 [&>button_svg]:size-3"
                : "pr-1.25 [&>button]:min-h-6 [&>button]:min-w-6",
              size === "lg" && "[&>button]:size-7.5",
              "[&>button:not(:last-child)]:after:absolute [&>button:not(:last-child)]:after:inset-y-0 [&>button:not(:last-child)]:after:-inset-e-px [&>button:not(:last-child)]:after:w-px [&>button:not(:last-child)]:after:content-['']",
            )}
          >
            {tooltip ? (
              <CopyFeedbackTooltip
                copied={copied}
                failed={failed}
                announcementKey={announcementKey}
                copyLabel={tooltip.text ?? copyAction}
                copiedLabel={copiedLabel}
                copiedIcon={null}
                failedLabel={copyFailed}
                side={tooltip.side}
              >
                {copyButton}
              </CopyFeedbackTooltip>
            ) : (
              copyButton
            )}
            {masked ? (
              <InputGroup.Button
                shape="square"
                aria-label={revealed ? hideAction : revealAction}
                aria-pressed={revealed}
                tooltip={
                  tooltip ? (revealed ? hideAction : revealAction) : undefined
                }
                tooltipSide="top"
                className="text-kumo-default opacity-50 hover:opacity-100 focus:opacity-100"
                icon={
                  revealed ? (
                    <EyeSlashIcon aria-hidden size={16} />
                  ) : (
                    <EyeIcon aria-hidden size={16} />
                  )
                }
                onClick={() => setRevealedText(revealed ? null : text)}
              />
            ) : null}
            {actions}
          </InputGroup.Addon>
          <span className="sr-only" aria-live="polite" aria-atomic="true">
            <span key={announcementKey}>
              {copied ? copiedLabel : failed ? copyFailed : ""}
            </span>
          </span>
        </InputGroup>
      </div>
    );
  },
);
SimpleClipboardText.displayName = "ClipboardText.Simple";

/** Read-only copy control with independent aesthetic and tooltip options. */
export const ClipboardText = forwardRef<HTMLDivElement, ClipboardTextProps>(
  function ClipboardText(
    { variant = KUMO_CLIPBOARD_TEXT_DEFAULT_VARIANTS.variant, ...props },
    ref,
  ) {
    if (variant === "simple")
      return <SimpleClipboardText {...props} ref={ref} />;
    if (
      props.actions != null ||
      props.label != null ||
      props.inputClassName != null ||
      props.copyIcon != null
    ) {
      throw new Error(
        'ClipboardText label, actions, inputClassName, and copyIcon require variant="simple".',
      );
    }
    return <DefaultClipboardText {...props} ref={ref} />;
  },
);
ClipboardText.displayName = "ClipboardText";
