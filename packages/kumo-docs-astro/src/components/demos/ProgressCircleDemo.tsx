import { ProgressCircle } from "@cloudflare/kumo";

/** Show how many onboarding steps have been completed. */
export function ProgressCircleBasicDemo() {
  return (
    <ProgressCircle
      completedCount={3}
      totalCount={12}
      aria-label="Onboarding progress"
    />
  );
}

/** Compare the empty, partial, and complete states. */
export function ProgressCircleStatesDemo() {
  return (
    <div className="flex flex-wrap items-start gap-6">
      <div className="flex flex-col gap-2">
        <span className="text-sm text-kumo-subtle">Not started</span>
        <ProgressCircle
          completedCount={0}
          totalCount={6}
          aria-label="Setup not started"
        />
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-sm text-kumo-subtle">In progress</span>
        <ProgressCircle
          completedCount={4}
          totalCount={6}
          aria-label="Setup in progress"
        />
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-sm text-kumo-subtle">Complete</span>
        <ProgressCircle
          completedCount={6}
          totalCount={6}
          aria-label="Setup complete"
        />
      </div>
    </div>
  );
}

/** Compare the small, base, and large sizes. */
export function ProgressCircleSizesDemo() {
  return (
    <div className="flex flex-wrap items-center gap-4">
      <ProgressCircle
        completedCount={4}
        totalCount={6}
        size="sm"
        aria-label="Small progress circle"
      />
      <ProgressCircle
        completedCount={4}
        totalCount={6}
        size="base"
        aria-label="Base progress circle"
      />
      <ProgressCircle
        completedCount={4}
        totalCount={6}
        size="lg"
        aria-label="Large progress circle"
      />
    </div>
  );
}

/** Show the ring alone while keeping the count available to assistive technology. */
export function ProgressCircleIconOnlyDemo() {
  return (
    <ProgressCircle
      completedCount={4}
      totalCount={6}
      variant="icon-only"
      aria-label="Onboarding progress"
    />
  );
}
