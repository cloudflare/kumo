import { useState } from "react";
import { NumberInput } from "@cloudflare/kumo";

export function NumberInputBasicDemo() {
  return (
    <div className="w-60">
      <NumberInput
        label="Seats"
        defaultValue={5}
        min={1}
        max={100}
        description="Number of team seats"
      />
    </div>
  );
}

export function NumberInputSizesDemo() {
  return (
    <div className="flex w-60 flex-col gap-4">
      <NumberInput size="xs" label="Extra Small" defaultValue={1} />
      <NumberInput size="sm" label="Small" defaultValue={5} />
      <NumberInput label="Base" defaultValue={10} />
      <NumberInput size="lg" label="Large" defaultValue={25} />
    </div>
  );
}

export function NumberInputStepBoundsDemo() {
  return (
    <div className="w-60">
      <NumberInput
        label="Timeout (ms)"
        defaultValue={500}
        min={100}
        max={5000}
        step={100}
        largeStep={500}
        description="Step by 100, or hold Shift to step by 500"
      />
    </div>
  );
}

export function NumberInputScrubDemo() {
  return (
    <div className="flex w-60 flex-col gap-4">
      <NumberInput
        label="Padding (px)"
        defaultValue={16}
        min={0}
        max={128}
        scrub
        description="Drag the label left or right to scrub"
      />
      <NumberInput
        aria-label="Opacity"
        defaultValue={80}
        min={0}
        max={100}
        scrub
        hideSteppers
      />
    </div>
  );
}

export function NumberInputFormatDemo() {
  return (
    <div className="flex w-60 flex-col gap-4">
      <NumberInput
        label="Monthly budget"
        defaultValue={50}
        min={0}
        step={5}
        format={{ style: "currency", currency: "USD" }}
      />
      <NumberInput
        label="Sample rate"
        defaultValue={0.25}
        min={0}
        max={1}
        step={0.05}
        format={{ style: "percent" }}
      />
    </div>
  );
}

export function NumberInputStatesDemo() {
  return (
    <div className="flex w-60 flex-col gap-4">
      <NumberInput
        label="Concurrency"
        defaultValue={0}
        min={1}
        error="Must be at least 1"
      />
      <NumberInput label="Disabled" defaultValue={10} disabled />
      <NumberInput label="Read-only" defaultValue={42} readOnly />
      <NumberInput
        label="Optional limit"
        required={false}
        placeholder="Unlimited"
      />
    </div>
  );
}

export function NumberInputHideSteppersDemo() {
  return (
    <div className="w-60">
      <NumberInput
        label="Port"
        defaultValue={8080}
        min={1}
        max={65535}
        format={{ useGrouping: false }}
        hideSteppers
        description="Arrow keys still increment and decrement"
      />
    </div>
  );
}

export function NumberInputControlledDemo() {
  const [value, setValue] = useState<number | null>(3);
  return (
    <div className="w-60">
      <NumberInput
        label="Retries"
        value={value}
        onValueChange={setValue}
        min={0}
        max={10}
        description={value === null ? "Empty" : `Current value: ${value}`}
      />
    </div>
  );
}
