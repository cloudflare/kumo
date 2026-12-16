import {
  Children,
  forwardRef,
  createContext,
  isValidElement,
  useContext,
  type ReactNode,
  type ReactElement,
  type ForwardedRef,
} from "react";
import { cn } from "../../utils/cn";
import { resolveVariant } from "../../utils/resolve-variant";
import { Fieldset } from "@base-ui/react/fieldset";
import {
  RadioGroup as BaseRadioGroup,
  type RadioGroup as BaseRadioGroupNamespace,
} from "@base-ui/react/radio-group";
import { Radio as BaseRadio } from "@base-ui/react/radio";

/**
 * Event details passed as the second argument to `onValueChange`. Carries the
 * native event and interaction metadata. Re-exported from Base UI.
 */
export type RadioGroupChangeEventDetails =
  BaseRadioGroupNamespace.ChangeEventDetails;

/** Radio variant definitions mapping variant names to their Tailwind classes. */
export const KUMO_RADIO_VARIANTS = {
  variant: {
    default: {
      classes: "ring-kumo-hairline",
      description: "Default radio appearance",
    },
    error: {
      classes: "ring-kumo-danger",
      description: "Error state for validation failures",
    },
  },
  appearance: {
    default: {
      classes: "",
      description: "Standard inline radio item",
    },
    card: {
      classes:
        "rounded-lg border border-kumo-hairline bg-kumo-base p-3 hover:not-has-data-checked:bg-kumo-elevated has-data-checked:border-kumo-interact has-data-checked:bg-kumo-tint",
      description:
        "Choice card appearance with border, padding, and highlighted selection state",
    },
    segmented: {
      classes:
        "group relative z-0 my-0 mr-0 -ml-px first:ml-0 inline-flex h-8.5 shrink-0 cursor-pointer items-center border-r last:border-r-0 border-kumo-line/60 bg-transparent px-3 first:pl-2.75 last:pr-2.75 first:rounded-l-lg last:rounded-r-lg text-sm font-medium whitespace-nowrap text-kumo-default select-none has-data-checked:text-kumo-inverse has-data-disabled:cursor-not-allowed has-data-disabled:opacity-50 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-kumo-brand before:absolute before:-z-10 before:left-0 first:before:-left-px before:-right-px before:-inset-y-px first:before:rounded-l-[9px] last:before:rounded-r-[9px] hover:not-has-data-disabled:not-has-data-checked:before:bg-kumo-contrast/7 has-data-checked:before:bg-kumo-contrast",
      description:
        "Compact grouped-button appearance for short, mutually exclusive options",
    },
  },
} as const;

export const KUMO_RADIO_DEFAULT_VARIANTS = {
  variant: "default",
  appearance: "default",
} as const;

// Derived types from KUMO_RADIO_VARIANTS
export type KumoRadioVariant = keyof typeof KUMO_RADIO_VARIANTS.variant;
export type KumoRadioAppearance = keyof typeof KUMO_RADIO_VARIANTS.appearance;
export type KumoRadioItemAppearance = Exclude<KumoRadioAppearance, "segmented">;

export interface KumoRadioVariantsProps {
  /**
   * Visual variant.
   * - `"default"` — Standard radio appearance
   * - `"error"` — Error state for validation failures
   * @default "default"
   */
  variant?: KumoRadioVariant;
  /**
   * Visual appearance.
   * - `"default"` — Standard inline radio item
   * - `"card"` — Choice card with border, padding, and highlighted selection state
   * - `"segmented"` — Compact grouped-button appearance
   * @default "default"
   */
  appearance?: KumoRadioAppearance;
}

export function radioVariants({
  variant = KUMO_RADIO_DEFAULT_VARIANTS.variant,
  appearance = KUMO_RADIO_DEFAULT_VARIANTS.appearance,
}: KumoRadioVariantsProps = {}) {
  return cn(
    resolveVariant(
      KUMO_RADIO_VARIANTS.variant,
      variant,
      KUMO_RADIO_DEFAULT_VARIANTS.variant,
    ).classes,
    resolveVariant(
      KUMO_RADIO_VARIANTS.appearance,
      appearance,
      KUMO_RADIO_DEFAULT_VARIANTS.appearance,
    ).classes,
  );
}

// Legacy type alias for backwards compatibility
export type RadioVariant = KumoRadioVariant;

/** Position of the radio control relative to its label */
export type RadioControlPosition = "start" | "end";

// Context for passing controlPosition, appearance, and orientation from Group
// to Items. `controlPosition` may be undefined so each item can fall back to an
// appearance-appropriate default (start for default, end for card).
// `orientation` is null outside a Radio.Group.
const RadioGroupContext = createContext<{
  controlPosition: RadioControlPosition | undefined;
  appearance: KumoRadioAppearance;
  orientation: "vertical" | "horizontal" | null;
}>({
  controlPosition: undefined,
  appearance: "default",
  orientation: null,
});

/**
 * Radio group component props (with built-in Fieldset and RadioGroup)
 *
 * @example
 * // Basic usage
 * ```tsx
 * <Radio.Group legend="Notification preference" defaultValue="email">
 *   <Radio.Item label="Email" value="email" />
 *   <Radio.Item label="SMS" value="sms" />
 *   <Radio.Item label="Push" value="push" />
 * </Radio.Group>
 * ```
 *
 * @example
 * // Horizontal layout
 * ```tsx
 * <Radio.Group legend="Size" orientation="horizontal" defaultValue="md">
 *   <Radio.Item label="Small" value="sm" />
 *   <Radio.Item label="Medium" value="md" />
 *   <Radio.Item label="Large" value="lg" />
 * </Radio.Group>
 * ```
 *
 * @example
 * // With error and description
 * ```tsx
 * <Radio.Group
 *   legend="Payment method"
 *   error="Please select a payment method"
 *   description="Choose how you'd like to pay"
 * >
 *   <Radio.Item label="Credit Card" value="card" />
 *   <Radio.Item label="PayPal" value="paypal" />
 * </Radio.Group>
 * ```
 *
 * @example
 * // Controlled
 * ```tsx
 * const [value, setValue] = useState("email");
 * <Radio.Group legend="Contact" value={value} onValueChange={setValue}>
 *   <Radio.Item label="Email" value="email" />
 *   <Radio.Item label="Phone" value="phone" />
 * </Radio.Group>
 * ```
 *
 * @example
 * // Label before radio (controlPosition="end")
 * ```tsx
 * <Radio.Group legend="Options" controlPosition="end" defaultValue="a">
 *   <Radio.Item label="Option A" value="a" />
 *   <Radio.Item label="Option B" value="b" />
 * </Radio.Group>
 * ```
 *
 * @example
 * // Typed values — pass a type parameter to constrain `value`
 * ```tsx
 * <Radio.Group<number> legend="Items per page" defaultValue={10}>
 *   <Radio.Item<number> label="10" value={10} />
 *   <Radio.Item<number> label="25" value={25} />
 * </Radio.Group>
 * ```
 */
/**
 * Props for Radio.Legend — a composable sub-component for labeling a Radio.Group.
 *
 * Place as a direct child of `<Radio.Group>` to provide a styled, accessible legend.
 * Accepts `className` for full styling control (e.g. `className="sr-only"` to visually hide).
 *
 * @example
 * ```tsx
 * <Radio.Group>
 *   <Radio.Legend className="sr-only">Paths</Radio.Legend>
 *   <Radio.Item label="Allow all paths" value="all" />
 * </Radio.Group>
 * ```
 */
export interface RadioLegendProps {
  /** Legend content */
  children: ReactNode;
  /** Additional CSS classes (e.g. "sr-only" to visually hide the legend) */
  className?: string;
}

/**
 * Radio.Group component props.
 *
 * Parameterised by the radio value type `Value` (defaults to `string`). Pass a
 * type argument — e.g. `<Radio.Group<number>>` — to type `value`,
 * `defaultValue`, and the value passed to `onValueChange`.
 *
 * Note: the generic only types the group-level value props. It does **not**
 * guarantee that the `value` of each `Radio.Item` child conforms to `Value`,
 * since children are passed as `ReactNode` and are not cross-checked at compile
 * time. Annotate items (`<Radio.Item<number>>`) for matching inference.
 */
export interface RadioGroupProps<Value = string> {
  /**
   * Legend text for the group (required for accessibility).
   * For more control over legend styling, omit this prop and use `<Radio.Legend>` as a child instead.
   */
  legend?: string;
  /** Child Radio.Item components (and optionally a Radio.Legend) */
  children: ReactNode;
  /** Layout direction of the radio items */
  orientation?: "vertical" | "horizontal";
  /**
   * Visual appearance applied to all Radio.Item children.
   * - `"default"` — Standard inline radio items
   * - `"card"` — Choice card with border, padding, and highlighted selection state
   * - `"segmented"` — Compact single-line group for short options
   *
   * Individual items can override default and card appearances. Segmented is
   * group-only and cannot be overridden by individual items.
   * @default "default"
   */
  appearance?: KumoRadioAppearance;
  /** Error message for the group */
  error?: string;
  /** Helper text for the group */
  description?: ReactNode;
  /** Value of the radio that should be initially selected (uncontrolled) */
  defaultValue?: Value;
  /** Value of the radio that should be selected (controlled) */
  value?: Value;
  /**
   * Event handler called when the radio value changes. The second argument
   * carries native event details about the interaction.
   */
  onValueChange?: (
    value: Value,
    eventDetails: RadioGroupChangeEventDetails,
  ) => void;
  /** Whether all radios in the group are disabled */
  disabled?: boolean;
  /** Position of radio control relative to label: "start" puts radio before label, "end" puts label before radio. Defaults to "start" for default appearance and "end" for card appearance. */
  controlPosition?: RadioControlPosition;
  /** Form submission name for the radio group */
  name?: string;
  /** Whether the user must choose a value before submitting the form. */
  required?: boolean;
  /** Whether the user can see but not change the selected value. */
  readOnly?: boolean;
  /** Id of the form the radio group belongs to, when it sits outside it. */
  form?: BaseRadioGroupNamespace.Props["form"];
  /** Ref to the hidden input that holds the selected value. */
  inputRef?: BaseRadioGroupNamespace.Props["inputRef"];
  /** Additional CSS classes */
  className?: string;
}

/**
 * Individual radio item within a group
 *
 * @example
 * ```tsx
 * <Radio.Item label="Option A" value="a" />
 * ```
 *
 * @example
 * // Disabled item
 * ```tsx
 * <Radio.Item label="Unavailable" value="unavailable" disabled />
 * ```
 */
/**
 * Radio.Item component props.
 *
 * Parameterised by the radio value type `Value` (defaults to `string`). Pass a
 * type argument — e.g. `<Radio.Item<number>>` — to type `value` to match the
 * enclosing `Radio.Group`'s value type.
 */
export type RadioItemProps<Value = string> = {
  /** Visual variant: "default" or "error" for validation failures */
  variant?: RadioVariant;
  /**
   * Visual appearance of the radio item.
   * - `"default"` — Standard inline radio item
   * - `"card"` — Choice card with border, padding, and highlighted selection state
   *
   * When set on an individual item, overrides a default or card group appearance.
   * Segmented is a group-only appearance.
   * @default "default"
   */
  appearance?: KumoRadioItemAppearance;
  /** Label content displayed next to radio (required). Accepts strings or React nodes for rich content. */
  label: ReactNode;
  /** Description text displayed below the label (only visible in card appearance) */
  description?: ReactNode;
  /** Value of the radio (required) */
  value: Value;
  /** Additional CSS classes for the label wrapper */
  className?: string;
  /** Whether the radio is disabled */
  disabled?: boolean;
};

// Radio.Item for use within Radio.Group
function _RadioItem<T = string>(
  {
    className,
    disabled,
    variant = "default",
    appearance: appearanceProp,
    label,
    description,
    value,
  }: RadioItemProps<T>,
  ref: ForwardedRef<HTMLButtonElement>,
) {
  const {
    controlPosition,
    appearance: groupAppearance,
    orientation,
  } = useContext(RadioGroupContext);
  const appearance =
    groupAppearance === "segmented"
      ? groupAppearance
      : (appearanceProp ?? groupAppearance);
  const isCard = appearance === "card";
  // Card items in a card group render as cells of one shared card; the group
  // draws the outer border and each cell draws its own dividers.
  const isJoined = isCard && groupAppearance === "card" && orientation !== null;

  // Fall back to an appearance-appropriate default when controlPosition is
  // not provided: card defaults to "end" (radio on the right), default
  // appearance defaults to "start" (radio on the left).
  const effectiveControlPosition: RadioControlPosition =
    controlPosition ?? (isCard ? "end" : "start");

  if (appearance === "segmented") {
    return (
      <label
        data-kumo-component="Radio"
        data-kumo-part="item-label"
        className={cn(
          "group relative z-0 my-0 mr-0 -ml-px inline-flex h-8.5 shrink-0 cursor-pointer items-center border-r border-kumo-line/60 bg-transparent first:ml-0 last:border-r-0",
          "px-3 text-sm font-medium whitespace-nowrap text-kumo-default select-none first:rounded-l-lg first:pl-2.75 last:rounded-r-lg last:pr-2.75 has-data-checked:text-kumo-inverse has-data-disabled:cursor-not-allowed has-data-disabled:opacity-50",
          "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-kumo-brand",
          "before:absolute before:-inset-y-px before:-right-px before:left-0 before:-z-10 first:before:-left-px first:before:rounded-l-[9px] last:before:rounded-r-[9px] hover:not-has-data-disabled:not-has-data-checked:before:bg-kumo-contrast/7 has-data-checked:before:bg-kumo-contrast",
          variant === "error" &&
            "ring ring-kumo-danger hover:not-has-data-disabled:ring-kumo-danger has-data-checked:ring-kumo-danger",
          className,
        )}
      >
        <BaseRadio.Root
          ref={ref}
          data-kumo-component="Radio"
          data-kumo-part="item"
          value={value}
          disabled={disabled}
          className="sr-only"
        />
        <span>{label}</span>
      </label>
    );
  }

  if (isCard) {
    const controlAtStart = effectiveControlPosition === "start";
    return (
      <label
        data-kumo-component="Radio"
        data-kumo-part="item-label"
        className={cn(
          "group relative m-0 flex items-start gap-3 bg-kumo-base p-3 has-data-checked:bg-kumo-tint",
          isJoined
            ? cn(
                // bg-clip-padding keeps the checked tint from darkening the
                // translucent dividers.
                "border-b border-kumo-line bg-clip-padding last:border-b-0",
                // Two-column grid: the left column draws the column divider
                // (unless it's a lone last item), and the last row drops its
                // bottom divider.
                orientation === "horizontal" &&
                  "odd:border-r [&:last-child:nth-child(odd)]:border-r-0 [&:nth-last-child(2):nth-child(odd)]:border-b-0",
              )
            : "rounded-lg border border-kumo-hairline has-data-checked:border-kumo-interact",
          controlAtStart && "flex-row-reverse",
          variant === "error" &&
            cn(
              "has-data-checked:bg-kumo-base",
              !isJoined &&
                "border-kumo-danger has-data-checked:border-kumo-danger",
            ),
          disabled
            ? "cursor-not-allowed opacity-50"
            : cn(
                "cursor-pointer has-data-disabled:cursor-not-allowed has-data-disabled:opacity-50",
                // The checked row keeps its tint while hovered.
                variant !== "error" &&
                  "hover:not-has-data-disabled:not-has-data-checked:bg-kumo-elevated",
              ),
          className,
        )}
      >
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-base font-medium text-kumo-default">
            {label}
          </span>
          {description && (
            <span className="text-sm leading-snug text-pretty text-kumo-subtle">
              {description}
            </span>
          )}
        </div>
        <BaseRadio.Root
          ref={ref}
          data-kumo-component="Radio"
          data-kumo-part="item"
          value={value}
          disabled={disabled}
          className={cn(
            "relative mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-0 bg-kumo-base ring focus:ring-kumo-focus focus:outline-hidden focus-visible:ring-(length:--kumo-ring-width-focus) focus-visible:ring-kumo-brand",
            variant === "error" ? "ring-kumo-danger" : "ring-kumo-line",
            !disabled &&
              variant !== "error" &&
              "group-hover:ring-kumo-hairline focus-visible:outline-offset-3",
            !disabled &&
              variant === "error" &&
              "focus-visible:outline-offset-3",
            "data-checked:bg-kumo-contrast",
          )}
        >
          <BaseRadio.Indicator
            keepMounted
            className="flex items-center justify-center"
          >
            <span className="h-2 w-2 rounded-full bg-kumo-base" />
          </BaseRadio.Indicator>
        </BaseRadio.Root>
      </label>
    );
  }

  return (
    <label
      data-kumo-component="Radio"
      data-kumo-part="item-label"
      className={cn(
        "group relative m-0 inline-flex items-start gap-2",
        // "start" (default): radio before label
        // "end": label before radio using flex-row-reverse
        effectiveControlPosition === "end" && "flex-row-reverse justify-end",
        disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer",
        className,
      )}
    >
      <BaseRadio.Root
        ref={ref}
        data-kumo-component="Radio"
        data-kumo-part="item"
        value={value}
        disabled={disabled}
        className={cn(
          "relative mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-0 bg-kumo-base ring after:absolute after:-inset-x-3 after:-inset-y-2 focus:outline-hidden",
          variant === "error" ? "ring-kumo-danger" : "ring-kumo-line",
          !disabled &&
            variant !== "error" &&
            "group-hover:ring-kumo-hairline focus:ring-(length:--kumo-ring-width-focus) focus:ring-kumo-focus focus-visible:ring-(length:--kumo-ring-width-focus) focus-visible:ring-kumo-brand focus-visible:outline-offset-3",
          !disabled &&
            variant === "error" &&
            "focus:ring-(length:--kumo-ring-width-focus) focus:ring-kumo-focus focus-visible:ring-(length:--kumo-ring-width-focus) focus-visible:ring-kumo-brand focus-visible:outline-offset-3",
          "data-checked:bg-kumo-contrast",
        )}
      >
        <BaseRadio.Indicator
          keepMounted
          className="flex items-center justify-center"
        >
          <span className="h-2 w-2 rounded-full bg-kumo-base" />
        </BaseRadio.Indicator>
      </BaseRadio.Root>
      <span className="text-base text-kumo-default">{label}</span>
    </label>
  );
}

// React's `forwardRef` erases generic type parameters, so we cast the result
// back to a generic call signature. The cast is required to support React 18
// consumers (where function components can't receive `ref` as a plain prop).
const RadioItem = forwardRef(_RadioItem) as <T = string>(
  props: RadioItemProps<T> & { ref?: ForwardedRef<HTMLButtonElement> },
) => ReactElement;

(RadioItem as unknown as { displayName: string }).displayName = "Radio.Item";

// Radio.Legend — composable legend sub-component for Radio.Group
function RadioLegend({ children, className }: RadioLegendProps) {
  return (
    <Fieldset.Legend
      className={cn("text-base font-medium text-kumo-default", className)}
    >
      {children}
    </Fieldset.Legend>
  );
}

RadioLegend.displayName = "Radio.Legend";

// Radio.Group with built-in Fieldset and RadioGroup
function RadioGroup<Value = string>({
  legend,
  children,
  orientation = "vertical",
  appearance = "default",
  error,
  description,
  defaultValue,
  value,
  onValueChange,
  disabled,
  controlPosition,
  name,
  required,
  readOnly,
  form,
  inputRef,
  className,
}: RadioGroupProps<Value>) {
  // Lift Radio.Legend out of the items container: card and segmented groups
  // draw a border around it, and the legend belongs to the fieldset.
  const childArray = Children.toArray(children);
  const isLegend = (child: ReactNode) =>
    isValidElement(child) && child.type === RadioLegend;
  const composableLegends = childArray.filter(isLegend);
  const itemChildren = childArray.filter((child) => !isLegend(child));

  return (
    <RadioGroupContext.Provider
      value={{ controlPosition, appearance, orientation }}
    >
      {/* The radiogroup renders as the fieldset, so Base UI names it with the
          legend (Fieldset.Root's legendId) instead of nesting a nameless
          radiogroup around a named fieldset. */}
      <Fieldset.Root
        render={
          <BaseRadioGroup<Value>
            render={<fieldset />}
            defaultValue={defaultValue}
            value={value}
            onValueChange={(newValue, eventDetails) =>
              onValueChange?.(newValue, eventDetails)
            }
            disabled={disabled}
            name={name}
            required={required}
            readOnly={readOnly}
            form={form}
            inputRef={inputRef}
          />
        }
        disabled={disabled}
        className={cn(
          "flex flex-col p-0",
          // Card and segmented groups match Field's label-to-control gap.
          appearance === "card" || appearance === "segmented"
            ? "gap-2"
            : "gap-4",
          className,
        )}
      >
        {legend && (
          <Fieldset.Legend className="text-base font-medium text-kumo-default">
            {legend}
          </Fieldset.Legend>
        )}
        {composableLegends}
        <div
          data-kumo-component="Radio"
          data-kumo-part="items"
          className={cn(
            appearance === "segmented"
              ? "inline-flex w-max flex-row flex-nowrap items-center self-start rounded-(--radius-kumo-control) bg-kumo-control shadow-(--shadow-kumo-control) ring ring-kumo-line"
              : orientation === "vertical"
                ? appearance === "card"
                  ? "flex flex-col overflow-hidden rounded-lg ring ring-kumo-line"
                  : "flex flex-col gap-2"
                : appearance === "card"
                  ? "grid grid-cols-2 overflow-hidden rounded-lg bg-kumo-base ring ring-kumo-line"
                  : "flex flex-row flex-wrap gap-2",
          )}
        >
          {itemChildren}
        </div>
        {error && <p className="text-sm text-kumo-danger">{error}</p>}
        {description && (
          <p className="text-sm leading-snug text-pretty text-kumo-subtle">
            {description}
          </p>
        )}
      </Fieldset.Root>
    </RadioGroupContext.Provider>
  );
}

RadioGroup.displayName = "Radio.Group";

// Export RadioGroup directly for external usage
export { RadioGroup };

/**
 * Radio — radio button group for single-select choices.
 *
 * Compound component: `Radio.Group` (with built-in Fieldset), `Radio.Item`, and `Radio.Legend`.
 * Built on `@base-ui/react/radio-group` + `@base-ui/react/radio`.
 *
 * @example
 * ```tsx
 * // Simple: legend as a string prop
 * <Radio.Group legend="Notification preference" defaultValue="email">
 *   <Radio.Item label="Email" value="email" />
 *   <Radio.Item label="SMS" value="sms" />
 *   <Radio.Item label="Push" value="push" />
 * </Radio.Group>
 *
 * // Composable: Radio.Legend for full styling control (e.g. visually hidden)
 * <Radio.Group defaultValue="email">
 *   <Radio.Legend className="sr-only">Notification preference</Radio.Legend>
 *   <Radio.Item label="Email" value="email" />
 *   <Radio.Item label="SMS" value="sms" />
 * </Radio.Group>
 * ```
 */
export const Radio = Object.assign(RadioGroup, {
  Item: RadioItem,
  Group: RadioGroup,
  Legend: RadioLegend,
});
