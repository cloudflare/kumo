import { Field as FieldBase } from "@base-ui/react/field";
import { NumberField as BaseNumberField } from "@base-ui/react/number-field";
import {
  ArrowsHorizontalIcon,
  ArrowsVerticalIcon,
  MinusIcon,
  PlusIcon,
} from "@phosphor-icons/react";
import {
  forwardRef,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import { cn } from "../../utils/cn";
import {
  Field,
  fieldVariants,
  normalizeFieldError,
  type FieldErrorMatch,
} from "../field/field";
import {
  inputVariants,
  KUMO_INPUT_VARIANTS,
  type KumoInputSize,
  type KumoInputVariant,
} from "../input/input";
import { Label } from "../label";

/** NumberInput size and variant definitions — mirrors Kumo `Input` exactly. */
export const KUMO_NUMBER_INPUT_VARIANTS = KUMO_INPUT_VARIANTS;

export const KUMO_NUMBER_INPUT_DEFAULT_VARIANTS = {
  size: "base",
  variant: "default",
} as const;

export type KumoNumberInputSize = KumoInputSize;
export type KumoNumberInputVariant = KumoInputVariant;

export interface KumoNumberInputVariantsProps {
  /**
   * Input size. Matches `Input` sizes exactly.
   * - `"xs"` — Extra small for compact UIs
   * - `"sm"` — Small for secondary fields
   * - `"base"` — Default size
   * - `"lg"` — Large for prominent fields
   * @default "base"
   */
  size?: KumoNumberInputSize;
  /**
   * Visual variant. Automatically set to `"error"` when `error` is truthy.
   * - `"default"` — Standard input
   * - `"error"` — Error state for validation failures
   * @default "default"
   */
  variant?: KumoNumberInputVariant;
}

const STEPPER_SIZE: Record<
  KumoNumberInputSize,
  { button: string; icon: number; inputPadding: string }
> = {
  xs: { button: "w-5", icon: 10, inputPadding: "px-1.5" },
  sm: { button: "w-6.5", icon: 12, inputPadding: "px-2" },
  base: { button: "w-9", icon: 14, inputPadding: "px-3" },
  lg: { button: "w-10", icon: 16, inputPadding: "px-4" },
};

const STEPPER_BUTTON_CLASSES =
  "flex shrink-0 items-center justify-center text-kumo-subtle transition-colors select-none hover:bg-kumo-tint hover:text-kumo-default active:bg-kumo-interact disabled:pointer-events-none disabled:opacity-40 aria-disabled:pointer-events-none aria-disabled:opacity-40 data-disabled:pointer-events-none data-disabled:opacity-40";

export function numberInputVariants({
  size = KUMO_NUMBER_INPUT_DEFAULT_VARIANTS.size,
  variant = KUMO_NUMBER_INPUT_DEFAULT_VARIANTS.variant,
}: KumoNumberInputVariantsProps = {}) {
  return cn(
    inputVariants({ size, variant, parentFocusIndicator: true }),
    "inline-flex w-full items-stretch gap-0 overflow-hidden px-0 data-disabled:opacity-50",
  );
}

export type NumberInputChangeEventDetails =
  BaseNumberField.Root.ChangeEventDetails;
export type NumberInputCommitEventDetails =
  BaseNumberField.Root.CommitEventDetails;

type BaseNumberFieldRootProps = Pick<
  BaseNumberField.Root.Props,
  | "id"
  | "min"
  | "max"
  | "step"
  | "smallStep"
  | "largeStep"
  | "snapOnStep"
  | "allowOutOfRange"
  | "allowWheelScrub"
  | "format"
  | "locale"
  | "value"
  | "defaultValue"
  | "onValueChange"
  | "onValueCommitted"
  | "required"
  | "disabled"
  | "readOnly"
  | "name"
  | "form"
>;

type BaseNumberFieldInputProps = Omit<
  ComponentPropsWithoutRef<typeof BaseNumberField.Input>,
  | "size"
  | "value"
  | "defaultValue"
  | "min"
  | "max"
  | "step"
  | "required"
  | "disabled"
  | "readOnly"
  | "name"
  | "form"
  | "id"
  | "className"
  | "render"
>;

/**
 * Numeric input built on Base UI's `NumberField` with Kumo `Input` sizing,
 * states, stepper buttons, optional scrub-to-adjust, and built-in `Field`
 * label/description/error wiring.
 *
 * @example
 * ```tsx
 * <NumberInput label="Seats" defaultValue={5} min={1} max={100} />
 * ```
 *
 * @example
 * ```tsx
 * <NumberInput
 *   label="Timeout (ms)"
 *   defaultValue={500}
 *   step={50}
 *   scrub
 *   description="Drag the label or use the arrow keys to adjust"
 * />
 * ```
 */
export interface NumberInputProps
  extends
    KumoNumberInputVariantsProps,
    BaseNumberFieldRootProps,
    BaseNumberFieldInputProps {
  /** Custom className applied to the visible input group container. */
  className?: string;
  /** Label content for the field (enables Field wrapper) — string or ReactNode. */
  label?: ReactNode;
  /** Tooltip content displayed next to the label via an info icon. */
  labelTooltip?: ReactNode;
  /** Helper text displayed below the input (hidden when `error` is present). */
  description?: ReactNode;
  /** Error message or validation error object. */
  error?: string | { message: ReactNode; match: FieldErrorMatch };
  /**
   * Hide the decrement and increment stepper buttons.
   * Keyboard stepping (ArrowUp/ArrowDown, PageUp/PageDown, Home/End) still works.
   * @default false
   */
  hideSteppers?: boolean;
  /**
   * Enable click-and-drag scrubbing to adjust the value.
   * When `label` is set, dragging the label scrubs the value; without a label,
   * an inline scrub grip is rendered inside the control.
   * @default false
   */
  scrub?: boolean;
  /**
   * Pointer movement axis for scrubbing when `scrub` is enabled.
   * @default "horizontal"
   */
  scrubDirection?: "horizontal" | "vertical";
  /**
   * Pixels of pointer travel required per step while scrubbing.
   * @default 2
   */
  scrubPixelSensitivity?: number;
  /** Accessible label for the decrement button. Defaults to Base UI's `"Decrease"`. */
  decrementLabel?: string;
  /** Accessible label for the increment button. Defaults to Base UI's `"Increase"`. */
  incrementLabel?: string;
}

export const NumberInput = forwardRef<HTMLInputElement, NumberInputProps>(
  (
    {
      className,
      size = KUMO_NUMBER_INPUT_DEFAULT_VARIANTS.size,
      variant: variantProp,
      label,
      labelTooltip,
      description,
      error,
      hideSteppers = false,
      scrub = false,
      scrubDirection = "horizontal",
      scrubPixelSensitivity = 2,
      decrementLabel,
      incrementLabel,
      // BaseNumberField.Root props
      id,
      min,
      max,
      step,
      smallStep,
      largeStep,
      snapOnStep,
      allowOutOfRange,
      allowWheelScrub,
      format,
      locale,
      value,
      defaultValue,
      onValueChange,
      onValueCommitted,
      required,
      disabled,
      readOnly,
      name,
      form,
      // Remaining input props
      "aria-invalid": ariaInvalid,
      ...inputProps
    },
    ref,
  ) => {
    const variant = variantProp ?? (error ? "error" : "default");
    const sizeConfig = STEPPER_SIZE[size];
    const normalizedError = normalizeFieldError(error);
    const ScrubIcon =
      scrubDirection === "vertical" ? ArrowsVerticalIcon : ArrowsHorizontalIcon;
    const scrubCursorClass =
      scrubDirection === "vertical" ? "cursor-ns-resize" : "cursor-ew-resize";

    const rootProps: BaseNumberFieldRootProps = {
      id,
      min,
      max,
      step,
      smallStep,
      largeStep,
      snapOnStep,
      allowOutOfRange,
      allowWheelScrub,
      format,
      locale,
      value,
      defaultValue,
      onValueChange,
      onValueCommitted,
      required,
      disabled,
      readOnly,
      name,
      form,
    };

    const group = (
      <BaseNumberField.Group
        className={cn(numberInputVariants({ size, variant }), className)}
      >
        {scrub && !label && (
          <BaseNumberField.ScrubArea
            direction={scrubDirection}
            pixelSensitivity={scrubPixelSensitivity}
            aria-hidden="true"
            className={cn(
              "flex shrink-0 items-center justify-center border-r border-kumo-hairline text-kumo-subtle select-none",
              sizeConfig.button,
              scrubCursorClass,
              disabled && "pointer-events-none opacity-40",
            )}
          >
            <ScrubIcon size={sizeConfig.icon} aria-hidden="true" />
            <BaseNumberField.ScrubAreaCursor className="text-kumo-default drop-shadow-sm">
              <ScrubIcon size={16} weight="bold" aria-hidden="true" />
            </BaseNumberField.ScrubAreaCursor>
          </BaseNumberField.ScrubArea>
        )}

        {!hideSteppers && (
          <BaseNumberField.Decrement
            {...(decrementLabel ? { "aria-label": decrementLabel } : {})}
            className={cn(
              STEPPER_BUTTON_CLASSES,
              "border-r border-kumo-hairline",
              sizeConfig.button,
            )}
          >
            <MinusIcon size={sizeConfig.icon} aria-hidden="true" />
          </BaseNumberField.Decrement>
        )}

        <BaseNumberField.Input
          ref={ref}
          aria-invalid={ariaInvalid ?? (variant === "error" ? true : undefined)}
          className={cn(
            "kumo-input-placeholder min-w-0 flex-1 border-0 bg-transparent text-kumo-default tabular-nums outline-none disabled:cursor-not-allowed disabled:text-kumo-inactive",
            sizeConfig.inputPadding,
            !hideSteppers && "text-center",
          )}
          {...inputProps}
        />

        {!hideSteppers && (
          <BaseNumberField.Increment
            {...(incrementLabel ? { "aria-label": incrementLabel } : {})}
            className={cn(
              STEPPER_BUTTON_CLASSES,
              "border-l border-kumo-hairline",
              sizeConfig.button,
            )}
          >
            <PlusIcon size={sizeConfig.icon} aria-hidden="true" />
          </BaseNumberField.Increment>
        )}
      </BaseNumberField.Group>
    );

    // ScrubArea must live inside NumberField.Root to read its context, so when
    // scrubbing a labeled field we place NumberField.Root inside FieldBase.Root
    // and wrap FieldBase.Label with ScrubArea.
    if (scrub && label) {
      const showOptional = required === false;
      return (
        <FieldBase.Root className={fieldVariants()}>
          <BaseNumberField.Root {...rootProps} className="grid gap-2">
            <BaseNumberField.ScrubArea
              direction={scrubDirection}
              pixelSensitivity={scrubPixelSensitivity}
              className={cn(
                "inline-flex w-fit items-center gap-1 select-none",
                scrubCursorClass,
                disabled && "cursor-not-allowed opacity-50",
              )}
            >
              <FieldBase.Label className="m-0 cursor-[inherit] text-base font-medium text-kumo-default select-none">
                <Label
                  showOptional={showOptional}
                  tooltip={labelTooltip}
                  asContent
                >
                  {label}
                </Label>
              </FieldBase.Label>
              <BaseNumberField.ScrubAreaCursor className="text-kumo-default drop-shadow-sm">
                <ScrubIcon size={16} weight="bold" aria-hidden="true" />
              </BaseNumberField.ScrubAreaCursor>
            </BaseNumberField.ScrubArea>
            {group}
          </BaseNumberField.Root>
          {normalizedError ? (
            <FieldBase.Error
              className="col-span-full basis-full text-sm leading-snug text-kumo-danger"
              match={normalizedError.match}
            >
              {normalizedError.message}
            </FieldBase.Error>
          ) : (
            description && (
              <FieldBase.Description className="col-span-full basis-full text-sm leading-snug text-kumo-subtle">
                {description}
              </FieldBase.Description>
            )
          )}
        </FieldBase.Root>
      );
    }

    const control = (
      <BaseNumberField.Root {...rootProps}>{group}</BaseNumberField.Root>
    );

    if (label || error || description) {
      return (
        <Field
          label={label}
          required={required}
          labelTooltip={labelTooltip}
          description={description}
          error={normalizedError}
        >
          {control}
        </Field>
      );
    }

    return control;
  },
);

NumberInput.displayName = "NumberInput";
