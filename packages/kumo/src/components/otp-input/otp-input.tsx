import { OTPField as OTPFieldBase } from "@base-ui/react/otp-field";
import {
  createContext,
  forwardRef,
  useContext,
  useId,
  useMemo,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import { cn } from "../../utils/cn";
import { resolveVariant } from "../../utils/resolve-variant";
import {
  Field,
  normalizeFieldError,
  type FieldErrorMatch,
} from "../field/field";

/** OTPInput size and variant definitions matching Kumo Input sizes. */
export const KUMO_OTP_INPUT_VARIANTS = {
  size: {
    xs: {
      classes: "h-5 w-5 min-w-5 rounded-sm text-xs",
      description: "Extra small OTP slots for compact UIs",
    },
    sm: {
      classes: "h-6.5 w-6.5 min-w-6 rounded-md text-xs",
      description: "Small OTP slots for secondary fields",
    },
    base: {
      classes: "h-9 w-9 min-w-6 rounded-lg text-base",
      description: "Default OTP slot size",
    },
    lg: {
      classes: "h-10 w-10 min-w-6 rounded-lg text-base",
      description: "Large OTP slots for prominent fields",
    },
  },
  variant: {
    default: {
      classes: "focus:ring-kumo-focus/50 focus:ring-[1.5px]",
      description: "Default OTP input appearance",
    },
    error: {
      classes: "!ring-kumo-danger focus:ring-kumo-danger/50 focus:ring-[1.5px]",
      description: "Error state for validation failures",
    },
  },
} as const;

export const KUMO_OTP_INPUT_DEFAULT_VARIANTS = {
  size: "base",
  variant: "default",
} as const;

export type KumoOTPInputSize = keyof typeof KUMO_OTP_INPUT_VARIANTS.size;
export type KumoOTPInputVariant = keyof typeof KUMO_OTP_INPUT_VARIANTS.variant;

export interface KumoOTPInputVariantsProps {
  /**
   * Slot size matching Kumo Input heights.
   * - `"xs"` — 20px square slots
   * - `"sm"` — 26px square slots
   * - `"base"` — 36px square slots (default)
   * - `"lg"` — 40px square slots
   * @default "base"
   */
  size?: KumoOTPInputSize;
  /**
   * Visual variant.
   * - `"default"` — Standard appearance
   * - `"error"` — Error state for validation failures
   * @default "default"
   */
  variant?: KumoOTPInputVariant;
}

export function otpInputVariants({
  size = KUMO_OTP_INPUT_DEFAULT_VARIANTS.size,
  variant = KUMO_OTP_INPUT_DEFAULT_VARIANTS.variant,
}: KumoOTPInputVariantsProps = {}) {
  return cn(
    "shrink border-0 bg-kumo-control text-center font-medium text-kumo-default tabular-nums ring ring-kumo-line outline-none focus:outline-hidden",
    "disabled:cursor-not-allowed disabled:text-kumo-inactive disabled:opacity-50",
    "read-only:bg-kumo-tint",
    resolveVariant(
      KUMO_OTP_INPUT_VARIANTS.size,
      size,
      KUMO_OTP_INPUT_DEFAULT_VARIANTS.size,
    ).classes,
    resolveVariant(
      KUMO_OTP_INPUT_VARIANTS.variant,
      variant,
      KUMO_OTP_INPUT_DEFAULT_VARIANTS.variant,
    ).classes,
  );
}

interface OTPInputContextValue {
  size: KumoOTPInputSize;
  variant: KumoOTPInputVariant;
  invalid: boolean;
  disabled: boolean;
  slotAriaLabelledBy?: string;
}

const OTPInputContext = createContext<OTPInputContextValue>({
  size: KUMO_OTP_INPUT_DEFAULT_VARIANTS.size,
  variant: KUMO_OTP_INPUT_DEFAULT_VARIANTS.variant,
  invalid: false,
  disabled: false,
});

type BaseOTPFieldRootProps = Omit<
  ComponentPropsWithoutRef<typeof OTPFieldBase.Root>,
  "children"
>;

export type OTPInputValidationType = OTPFieldBase.Root.ValidationType;
export type OTPInputChangeEventDetails = OTPFieldBase.Root.ChangeEventDetails;
export type OTPInputCompleteEventDetails =
  OTPFieldBase.Root.CompleteEventDetails;
export type OTPInputInvalidEventDetails = OTPFieldBase.Root.InvalidEventDetails;

/**
 * Props for `OTPInput` (and `OTPInput.Root`).
 *
 * Renders `length` square slots automatically when `children` is omitted, or
 * accepts explicit `OTPInput.Slot` and `OTPInput.Separator` children for
 * grouped layouts (for example, `3 + 3` verification codes).
 */
export interface OTPInputProps
  extends BaseOTPFieldRootProps, KumoOTPInputVariantsProps {
  /**
   * Optional custom slot layout using `OTPInput.Slot` and `OTPInput.Separator`.
   * When omitted, `length` slots are rendered automatically.
   */
  children?: ReactNode;
  /** Label content for the field (enables Kumo `Field` wrapper). */
  label?: ReactNode;
  /** Tooltip content displayed next to the label via an info icon. */
  labelTooltip?: ReactNode;
  /** Helper text displayed below the slots. */
  description?: ReactNode;
  /** Error message or validation error object. Automatically applies error styling. */
  error?: string | { message: ReactNode; match: FieldErrorMatch };
}

/** Props for an individual character slot (`OTPInput.Slot`). */
export type OTPInputSlotProps = ComponentPropsWithoutRef<
  typeof OTPFieldBase.Input
>;

/** Props for a visual divider between slot groups (`OTPInput.Separator`). */
export type OTPInputSeparatorProps = ComponentPropsWithoutRef<
  typeof OTPFieldBase.Separator
>;

const OTPInputSlot = forwardRef<HTMLInputElement, OTPInputSlotProps>(
  (
    {
      className,
      "aria-invalid": ariaInvalidProp,
      "aria-labelledby": ariaLabelledByProp,
      "aria-label": ariaLabelProp,
      ...props
    },
    ref,
  ) => {
    const { size, variant, invalid, disabled, slotAriaLabelledBy } =
      useContext(OTPInputContext);

    return (
      <OTPFieldBase.Input
        ref={ref}
        aria-invalid={
          ariaInvalidProp ?? (!disabled && invalid ? true : undefined)
        }
        aria-label={ariaLabelProp}
        aria-labelledby={
          ariaLabelledByProp ??
          (ariaLabelProp == null ? slotAriaLabelledBy : undefined)
        }
        className={cn(otpInputVariants({ size, variant }), className)}
        {...props}
      />
    );
  },
);
OTPInputSlot.displayName = "OTPInput.Slot";

const OTPInputSeparator = forwardRef<HTMLDivElement, OTPInputSeparatorProps>(
  (
    { className, children, "aria-hidden": ariaHidden = true, ...props },
    ref,
  ) => (
    <OTPFieldBase.Separator
      ref={ref}
      aria-hidden={ariaHidden}
      className={cn(
        "flex shrink-0 items-center justify-center text-kumo-subtle select-none",
        className,
      )}
      {...props}
    >
      {children ?? (
        <span
          aria-hidden="true"
          className="h-0.5 w-2 rounded-full bg-kumo-line"
        />
      )}
    </OTPFieldBase.Separator>
  ),
);
OTPInputSeparator.displayName = "OTPInput.Separator";

const OTPInputRoot = forwardRef<HTMLDivElement, OTPInputProps>(
  (
    {
      length,
      size = KUMO_OTP_INPUT_DEFAULT_VARIANTS.size,
      variant: variantProp,
      label,
      labelTooltip,
      description,
      error,
      required,
      disabled = false,
      className,
      children,
      "aria-label": ariaLabelProp,
      "aria-labelledby": ariaLabelledByProp,
      ...rootProps
    },
    ref,
  ) => {
    const variant: KumoOTPInputVariant =
      variantProp ?? (error ? "error" : "default");
    const invalid = variant === "error" || Boolean(error);
    const srLabelId = useId();

    // When rendered bare with `aria-label` (no Field `label`), Base UI's first
    // slot ignores a direct `aria-label` prop. Wire an sr-only label span via
    // `aria-labelledby` so both the group and every slot share an accessible name.
    const needsSrLabel =
      !label && !ariaLabelledByProp && Boolean(ariaLabelProp);
    const resolvedAriaLabelledBy = needsSrLabel
      ? srLabelId
      : ariaLabelledByProp;

    // Only pass explicit `aria-labelledby` down to slots when we aren't relying
    // on Kumo's `<Field>` (Base UI's Field.Label wires LabelableContext automatically).
    const slotAriaLabelledBy = label ? undefined : resolvedAriaLabelledBy;

    const contextValue = useMemo<OTPInputContextValue>(
      () => ({
        size,
        variant,
        invalid,
        disabled,
        slotAriaLabelledBy,
      }),
      [size, variant, invalid, disabled, slotAriaLabelledBy],
    );

    const slots =
      children ??
      Array.from({ length }, (_, index) => <OTPInputSlot key={index} />);

    const otpField = (
      <OTPInputContext.Provider value={contextValue}>
        {needsSrLabel ? (
          <span id={srLabelId} className="sr-only">
            {ariaLabelProp}
          </span>
        ) : null}
        <OTPFieldBase.Root
          ref={ref}
          dir="ltr"
          length={length}
          required={required}
          disabled={disabled}
          aria-labelledby={resolvedAriaLabelledBy}
          className={cn(
            "flex w-fit max-w-full items-center gap-1.5 sm:gap-2",
            className,
          )}
          {...rootProps}
        >
          {slots}
        </OTPFieldBase.Root>
      </OTPInputContext.Provider>
    );

    if (label || error || description) {
      return (
        <Field
          label={label}
          required={required}
          labelTooltip={labelTooltip}
          description={description}
          error={normalizeFieldError(error)}
        >
          {otpField}
        </Field>
      );
    }

    return otpField;
  },
);
OTPInputRoot.displayName = "OTPInput";

/**
 * One-time passcode input built on Base UI `OTPField`.
 *
 * One square slot per character with paste, `one-time-code` autofill, keyboard
 * navigation, and single-name form submission.
 *
 * @example
 * ```tsx
 * <OTPInput length={6} label="Verification code" name="code" />
 * ```
 *
 * @example
 * ```tsx
 * <OTPInput length={6} label="Verification code" name="code">
 *   <OTPInput.Slot />
 *   <OTPInput.Slot />
 *   <OTPInput.Slot />
 *   <OTPInput.Separator />
 *   <OTPInput.Slot />
 *   <OTPInput.Slot />
 *   <OTPInput.Slot />
 * </OTPInput>
 * ```
 */
export const OTPInput = Object.assign(OTPInputRoot, {
  Root: OTPInputRoot,
  Slot: OTPInputSlot,
  Separator: OTPInputSeparator,
});
