import { Progress as BaseProgress } from "@base-ui/react/progress";
import {
  forwardRef,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import { cn } from "../../utils/cn";

/** Progress variant definitions mapping sizes to track heights. */
export const KUMO_PROGRESS_VARIANTS = {
  size: {
    sm: {
      classes: "h-1",
      description: "Compact progress track for inline or dense layouts",
    },
    base: {
      classes: "h-2",
      description: "Default progress track, aligned with Meter",
    },
    lg: {
      classes: "h-3",
      description: "Prominent progress track for high-visibility tasks",
    },
  },
} as const;

export const KUMO_PROGRESS_DEFAULT_VARIANTS = {
  size: "base",
} as const;

export type KumoProgressSize = keyof typeof KUMO_PROGRESS_VARIANTS.size;

export interface KumoProgressVariantsProps {
  /**
   * Height of the progress track.
   * - `"sm"` — Compact progress track (4px)
   * - `"base"` — Default progress track (8px)
   * - `"lg"` — Prominent progress track (12px)
   * @default "base"
   */
  size?: KumoProgressSize;
}

export function progressVariants({
  size = KUMO_PROGRESS_DEFAULT_VARIANTS.size,
}: KumoProgressVariantsProps = {}) {
  return cn(
    "relative w-full overflow-hidden rounded-full bg-kumo-fill",
    KUMO_PROGRESS_VARIANTS.size[size].classes,
  );
}

type RootProps = Omit<
  ComponentPropsWithoutRef<typeof BaseProgress.Root>,
  "children" | "value"
>;

/**
 * Progress component props.
 *
 * @example
 * ```tsx
 * <Progress label="Uploading files" value={65} />
 * <Progress label="Deploying worker" value={null} />
 * <Progress label="Syncing" value={3} max={5} customValue="3 / 5 files" />
 * ```
 */
export interface ProgressProps extends RootProps, KumoProgressVariantsProps {
  /**
   * Current progress value between `min` and `max`.
   * Pass `null` or omit for an indeterminate progress bar.
   * @default null
   */
  value?: number | null;
  /** Label text displayed above the progress track. */
  label?: ReactNode;
  /** Custom formatted value text (e.g. "3 / 5 files") displayed instead of the percentage. */
  customValue?: string;
  /**
   * Whether to display the formatted value next to the label when determinate.
   * @default true
   */
  showValue?: boolean;
  /** Additional CSS classes for the track (background bar). */
  trackClassName?: string;
  /** Additional CSS classes for the indicator (filled bar). */
  indicatorClassName?: string;
}

/**
 * Progress bar showing completion status of a task.
 * Use `Progress` for ongoing or finite tasks (uploads, builds, deployments);
 * use `Meter` for scalar measurements within a known range (quota, storage).
 *
 * @example
 * ```tsx
 * <Progress label="Uploading" value={65} />
 * <Progress label="Connecting..." />
 * ```
 */
export const Progress = forwardRef<HTMLDivElement, ProgressProps>(
  (
    {
      value = null,
      label,
      customValue,
      showValue = true,
      size = KUMO_PROGRESS_DEFAULT_VARIANTS.size,
      className,
      trackClassName,
      indicatorClassName,
      ...props
    },
    ref,
  ) => {
    const isIndeterminate = value == null || !Number.isFinite(value);
    const hasValueText =
      Boolean(customValue) || (!isIndeterminate && showValue);
    const hasHeader = label != null || hasValueText;

    return (
      <BaseProgress.Root
        ref={ref}
        value={value}
        {...props}
        className={cn("flex w-full flex-col gap-2", className)}
      >
        {hasHeader && (
          <div className="flex items-center justify-between gap-4">
            {label != null && (
              <BaseProgress.Label className="text-xs text-kumo-subtle">
                {label}
              </BaseProgress.Label>
            )}
            {customValue ? (
              <span
                className={cn(
                  "text-sm font-medium text-kumo-default tabular-nums",
                  label == null && "ml-auto",
                )}
              >
                {customValue}
              </span>
            ) : (
              !isIndeterminate &&
              showValue && (
                <BaseProgress.Value
                  className={cn(
                    "text-sm font-medium text-kumo-default tabular-nums",
                    label == null && "ml-auto",
                  )}
                />
              )
            )}
          </div>
        )}
        <BaseProgress.Track
          className={cn(progressVariants({ size }), trackClassName)}
        >
          <BaseProgress.Indicator
            className={cn(
              "absolute inset-y-0 left-0 rounded-full bg-kumo-brand transition-[width] duration-300 ease-out motion-reduce:transition-none",
              "data-indeterminate:w-1/3 data-indeterminate:animate-progress-indeterminate data-indeterminate:transition-none",
              "motion-reduce:data-indeterminate:w-full motion-reduce:data-indeterminate:animate-none motion-reduce:data-indeterminate:opacity-40",
              indicatorClassName,
            )}
          />
        </BaseProgress.Track>
      </BaseProgress.Root>
    );
  },
);

Progress.displayName = "Progress";
