import { Progress } from "@base-ui/react/progress";
import { CheckCircleIcon, CircleDashedIcon } from "@phosphor-icons/react";
import { cn } from "../../utils/cn";
import { resolveVariant } from "../../utils/resolve-variant";

export const KUMO_PROGRESS_CIRCLE_VARIANTS = {
  size: {
    sm: {
      classes: "text-xs [&>svg]:size-3",
      description: "12 px icon for compact layouts",
    },
    base: {
      classes: "text-xs [&>svg]:size-4",
      description: "16 px icon for inline use",
    },
    lg: {
      classes: "text-sm [&>svg]:size-5",
      description: "20 px icon with a larger count",
    },
  },
  variant: {
    "with-count": {
      classes: "gap-1.5",
      showCount: true,
      description: "Shows the icon and step count",
    },
    "icon-only": {
      classes: "",
      showCount: false,
      description:
        "Shows the icon and announces the step count to assistive technology",
    },
  },
} as const;

export const KUMO_PROGRESS_CIRCLE_DEFAULT_VARIANTS = {
  size: "base",
  variant: "with-count",
} as const;

export type KumoProgressCircleSize =
  keyof typeof KUMO_PROGRESS_CIRCLE_VARIANTS.size;
export type KumoProgressCircleVariant =
  keyof typeof KUMO_PROGRESS_CIRCLE_VARIANTS.variant;

const segmentRotations = [0, 60, 120, 180, 240, 300];

interface ProgressCircleBaseProps {
  /** Number of completed steps, capped at the total. */
  completedCount: number;
  /** Total number of steps. A zero total displays the empty state. */
  totalCount: number;
  /** Size of the icon and step count. */
  size?: KumoProgressCircleSize;
  /** Whether to display the visual step count alongside the icon. */
  variant?: KumoProgressCircleVariant;
  /** Additional CSS classes merged via `cn()`. */
  className?: string;
  /** Overrides the spoken step count, for example with a translated string. */
  "aria-valuetext"?: string;
}

type ProgressCircleAccessibleName =
  | {
      /** Accessible name of the task being tracked. */
      "aria-label": string;
      "aria-labelledby"?: string;
    }
  | {
      "aria-label"?: string;
      /** ID of an element that names the task being tracked. */
      "aria-labelledby": string;
    };

export type ProgressCircleProps = ProgressCircleBaseProps &
  ProgressCircleAccessibleName;

function normalizeCount(count: number) {
  return Number.isFinite(count) ? Math.max(0, Math.trunc(count)) : 0;
}

/**
 * Displays completed steps as a six-segment progress circle with a step count.
 *
 * @example
 * ```tsx
 * <ProgressCircle completedCount={3} totalCount={12} aria-label="Onboarding progress" />
 * ```
 */
export function ProgressCircle({
  completedCount,
  totalCount,
  size = KUMO_PROGRESS_CIRCLE_DEFAULT_VARIANTS.size,
  variant = KUMO_PROGRESS_CIRCLE_DEFAULT_VARIANTS.variant,
  className,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-valuetext": ariaValueText,
}: ProgressCircleProps) {
  const total = normalizeCount(totalCount);
  const completed = Math.min(normalizeCount(completedCount), total);
  const segmentCount = segmentRotations.length;
  const sizeConfig = resolveVariant(
    KUMO_PROGRESS_CIRCLE_VARIANTS.size,
    size,
    KUMO_PROGRESS_CIRCLE_DEFAULT_VARIANTS.size,
  );
  const variantConfig = resolveVariant(
    KUMO_PROGRESS_CIRCLE_VARIANTS.variant,
    variant,
    KUMO_PROGRESS_CIRCLE_DEFAULT_VARIANTS.variant,
  );

  let icon;
  if (completed === 0) {
    icon = (
      <CircleDashedIcon
        aria-hidden
        color="currentColor"
        weight="regular"
        className="shrink-0 text-kumo-subtle"
      />
    );
  } else if (completed === total) {
    icon = (
      <CheckCircleIcon
        aria-hidden
        weight="fill"
        className="shrink-0 fill-kumo-brand"
      />
    );
  } else {
    // Keep partial progress visually distinct from both the empty and full states.
    const filled = Math.min(
      segmentCount - 1,
      Math.max(1, Math.round((completed / total) * segmentCount)),
    );

    icon = (
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        fill="none"
        strokeLinecap="round"
        strokeWidth="2"
        className="shrink-0"
      >
        {segmentRotations.map((rotation, index) => (
          <path
            key={rotation}
            d="M13.65 2.64A9.5 9.5 0 0 1 19.28 5.89"
            transform={`rotate(${rotation} 12 12)`}
            className={
              index < filled ? "stroke-kumo-brand" : "stroke-kumo-fill"
            }
          />
        ))}
      </svg>
    );
  }

  return (
    <Progress.Root
      value={completed}
      max={Math.max(1, total)}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      aria-valuetext={
        ariaValueText ??
        `${completed} of ${total} ${total === 1 ? "step" : "steps"} complete`
      }
      className={cn(
        "inline-flex items-center whitespace-nowrap text-kumo-subtle tabular-nums",
        sizeConfig.classes,
        variantConfig.classes,
        className,
      )}
    >
      {icon}
      {variantConfig.showCount ? (
        <span aria-hidden dir="ltr">
          {completed} / {total}
        </span>
      ) : null}
    </Progress.Root>
  );
}
