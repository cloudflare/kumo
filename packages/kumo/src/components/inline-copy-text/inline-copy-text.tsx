import { CheckIcon } from "@phosphor-icons/react";
import {
  forwardRef,
  useState,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import { cn } from "../../utils/cn";
import { useClipboardCopy } from "../../utils/use-clipboard-copy";
import { CopyControlIcon } from "../../utils/copy-control-icon";
import {
  CopyFeedbackTooltip,
  COPY_FEEDBACK_SLIDE_ANIMATION,
  COPY_FEEDBACK_MOTION,
} from "../../utils/copy-feedback-tooltip";
import {
  Text,
  textVariants,
  type KumoTextSize,
  type KumoTextVariant,
  type TextProps,
} from "../text/text";

const COPIED_FEEDBACK_MS = 1500;

function resolveCopyValue(children: ReactNode, value: string | undefined) {
  if (value !== undefined) return value;
  if (typeof children === "string") return children;

  throw new Error(
    "InlineCopyText requires a value prop when children is not a string.",
  );
}

/**
 * Presentation is independent of Text's typography variants.
 */
export const KUMO_INLINE_COPY_TEXT_VARIANTS = {
  presentation: {
    icon: { classes: "", description: "Reveal a copy icon on hover or focus" },
    tooltip: {
      classes: "",
      description: "Icon-free text with tooltip feedback",
    },
  },
} as const;

export const KUMO_INLINE_COPY_TEXT_DEFAULT_VARIANTS = {
  presentation: "icon",
} as const;

/** Base classes shared by every InlineCopyText. */
export const KUMO_INLINE_COPY_TEXT_STYLING = {
  baseClasses:
    "group/inline-copy flex w-fit min-w-0 max-w-full cursor-pointer items-center gap-1 rounded-xs border-0 bg-transparent p-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-kumo-brand",
} as const;

export interface InlineCopyTextLabels {
  /** Accessible name before the text is copied. @default "Copy to clipboard" */
  copyAction?: string;
  /** Accessible name and live-region message after copying. @default "Copied!" */
  copied?: string;
  /** Failure feedback; never includes the copied value. @default "Could not copy. Try again." */
  copyFailed?: string;
}

type InlineCopyTextHeadingVariant = Extract<
  KumoTextVariant,
  `heading${string}`
>;
type InlineCopyTextVariant = Exclude<
  KumoTextVariant,
  InlineCopyTextHeadingVariant
>;
type InlineCopyTextCopyVariant = Exclude<
  InlineCopyTextVariant,
  "mono" | "mono-secondary"
>;
type InlineCopyTextMonospaceVariant = Extract<
  InlineCopyTextVariant,
  "mono" | "mono-secondary"
>;

type InlineCopyTextSharedTextProps = Pick<TextProps, "as" | "truncate">;

type InlineCopyTextTextProps =
  | (InlineCopyTextSharedTextProps & {
      variant: InlineCopyTextCopyVariant;
      size?: KumoTextSize;
      bold?: boolean;
    })
  | (InlineCopyTextSharedTextProps & {
      /** @default "mono-secondary" */
      variant?: InlineCopyTextMonospaceVariant;
      size?: "lg";
      bold?: never;
    });

type InlineCopyTextContentProps =
  | {
      /** Text content to display. Its value is copied unless `value` is provided. */
      children: string;
      /** The value to copy. Defaults to `children` when `children` is a string. */
      value?: string;
    }
  | {
      /** Rich content to display. */
      children: Exclude<ReactNode, string>;
      /** The value to copy. Required when `children` is not a string. */
      value: string;
    };

/**
 * InlineCopyText component props.
 *
 * @example
 * ```tsx
 * <InlineCopyText
 *   labels={{ copyAction: "Copy database ID", copied: "Copied!" }}
 * >
 *   0c239dd2
 * </InlineCopyText>
 * ```
 */
export type InlineCopyTextProps = Omit<
  ComponentPropsWithoutRef<"button">,
  "children" | "onCopy" | "value"
> &
  InlineCopyTextTextProps &
  InlineCopyTextContentProps & {
    /** Callback fired after text is copied successfully. */
    onCopy?: () => void;
    /** Accessible labels for localization. */
    labels?: InlineCopyTextLabels;
    /** Feedback presentation, independent of the text `variant`. @default "icon" */
    presentation?: "icon" | "tooltip";
  };

/**
 * Compact, borderless copy control for IDs and other short values displayed
 * inline or inside dense table cells.
 *
 * The copy icon appears when the control is hovered or focused. It also
 * responds to an enclosing unnamed Tailwind `group`, allowing table rows to
 * reveal the icon when the row is hovered. After a successful copy, the icon
 * changes to a checkmark and the copied message is announced.
 */
export const InlineCopyText = forwardRef<
  HTMLButtonElement,
  InlineCopyTextProps
>(
  (
    {
      children,
      value,
      variant = "mono-secondary",
      size,
      bold,
      truncate = true,
      as = "span",
      className,
      onClick,
      onCopy,
      presentation = KUMO_INLINE_COPY_TEXT_DEFAULT_VARIANTS.presentation,
      labels: {
        copyAction = "Copy to clipboard",
        copied: copiedLabel = "Copied!",
        copyFailed = "Could not copy. Try again.",
      } = {},
      ...props
    },
    ref,
  ) => {
    const valueToCopy = resolveCopyValue(children, value);
    const [pointerMotion, setPointerMotion] = useState(false);
    const { copied, failed, announcementKey, copy } = useClipboardCopy(
      valueToCopy,
      presentation === "tooltip" ? 2000 : COPIED_FEEDBACK_MS,
      onCopy,
    );

    const textHoverClasses =
      variant === "mono-secondary"
        ? "hover:text-kumo-default focus-visible:text-kumo-default"
        : undefined;
    const iconSizeClass =
      variant === "mono" || variant === "mono-secondary"
        ? "size-[calc(1em+2px)]"
        : "size-[calc(1em+1px)]";
    const renderedText =
      variant === "mono" || variant === "mono-secondary" ? (
        <Text<InlineCopyTextMonospaceVariant>
          as={as}
          size={size === "lg" ? size : undefined}
          truncate={truncate}
          variant={variant}
          DANGEROUS_className="text-inherit"
        >
          {children}
        </Text>
      ) : (
        <Text<InlineCopyTextCopyVariant>
          as={as}
          bold={bold}
          size={size}
          truncate={truncate}
          variant={variant}
          DANGEROUS_className="text-inherit"
        >
          {children}
        </Text>
      );

    const button = (
      <button
        {...props}
        ref={ref}
        type="button"
        data-kumo-component="InlineCopyText"
        data-copy-feedback-motion={pointerMotion ? "pointer" : "none"}
        className={cn(
          KUMO_INLINE_COPY_TEXT_STYLING.baseClasses,
          textVariants({ variant, size }),
          textHoverClasses,
          className,
        )}
        onClick={(event) => {
          onClick?.(event);
          if (!event.defaultPrevented) {
            setPointerMotion(event.detail > 0);
            void copy();
          }
        }}
        aria-label={copied ? copiedLabel : copyAction}
      >
        {renderedText}
        {presentation === "tooltip" ? null : (
          <span
            aria-hidden
            className={cn(
              "relative inline-flex shrink-0 items-center justify-center overflow-hidden transition-opacity motion-reduce:transition-none",
              iconSizeClass,
              copied
                ? "opacity-100"
                : "opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 group-hover/inline-copy:opacity-100 group-focus-visible/inline-copy:opacity-100",
            )}
          >
            <span
              data-slot="copy-feedback-check"
              className={cn(
                "absolute inset-0 flex items-center justify-center transition-[translate,opacity] motion-reduce:translate-y-0 motion-reduce:transition-opacity",
                COPY_FEEDBACK_MOTION,
                copied
                  ? COPY_FEEDBACK_SLIDE_ANIMATION.animate
                  : COPY_FEEDBACK_SLIDE_ANIMATION.initial,
              )}
            >
              <CheckIcon className="size-full" />
            </span>
            <span
              data-slot="copy-feedback-copy"
              className={cn(
                "absolute inset-0 flex items-center justify-center transition-[translate,opacity] motion-reduce:translate-y-0 motion-reduce:transition-opacity",
                COPY_FEEDBACK_MOTION,
                copied
                  ? COPY_FEEDBACK_SLIDE_ANIMATION.end
                  : COPY_FEEDBACK_SLIDE_ANIMATION.animate,
              )}
            >
              <CopyControlIcon className="size-full" />
            </span>
          </span>
        )}
        <span className="sr-only" aria-live="polite" aria-atomic="true">
          <span key={announcementKey}>
            {copied ? copiedLabel : failed ? copyFailed : ""}
          </span>
        </span>
      </button>
    );

    return presentation === "tooltip" ? (
      <CopyFeedbackTooltip
        copied={copied}
        failed={failed}
        announcementKey={announcementKey}
        copyLabel={copyAction}
        copiedLabel={copiedLabel}
        failedLabel={copyFailed}
      >
        {button}
      </CopyFeedbackTooltip>
    ) : (
      button
    );
  },
);

InlineCopyText.displayName = "InlineCopyText";
