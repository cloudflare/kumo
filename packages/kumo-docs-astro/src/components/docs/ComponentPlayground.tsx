import { useMemo, useState, type ReactNode } from "react";
import { Button, Select, Switch, Tabs } from "@cloudflare/kumo";
import {
  ArrowCounterClockwiseIcon,
  CheckIcon,
  CopyIcon,
} from "@phosphor-icons/react";
import {
  getDefaultValues,
  type PlaygroundControl,
  type PlaygroundEnumControl,
  type PlaygroundValues,
} from "~/lib/playground-variants";

export interface ComponentPlaygroundProps {
  /** Controls rendered below the preview canvas. */
  controls: readonly PlaygroundControl[];
  /** Render the live component for the current control values. */
  renderPreview: (values: PlaygroundValues) => ReactNode;
  /** Generate the live JSX snippet for the current control values. */
  renderCode: (values: PlaygroundValues, defaults: PlaygroundValues) => string;
  /** Optional className for the preview canvas container. */
  previewClassName?: string;
}

function EnumControl({
  control,
  value,
  onChange,
}: {
  control: PlaygroundEnumControl;
  value: string;
  onChange: (next: string) => void;
}) {
  // Use compact segmented buttons for up to 4 short options, Select for longer lists.
  const useSegmented =
    control.options.length <= 4 &&
    control.options.every((opt) => (opt.label ?? opt.value).length <= 12);

  if (useSegmented) {
    return (
      <Tabs
        variant="segmented"
        size="sm"
        value={value}
        onValueChange={onChange}
        tabs={control.options.map((opt) => ({
          value: opt.value,
          label: opt.label ?? opt.value,
        }))}
      />
    );
  }

  const items = Object.fromEntries(
    control.options.map((opt) => [opt.value, opt.label ?? opt.value]),
  );

  return (
    <div className="flex justify-end">
      <Select
        size="sm"
        className="w-44"
        aria-label={control.label ?? control.name}
        value={value}
        onValueChange={(next) => {
          if (typeof next === "string") onChange(next);
        }}
        items={items}
      />
    </div>
  );
}

/**
 * Interactive prop playground for component documentation pages.
 *
 * Driven by `KUMO_*_VARIANTS` (directly via `extractVariantControls` or via
 * registry metadata generated from `KUMO_*_VARIANTS`) plus optional boolean
 * state toggles.
 */
export function ComponentPlayground({
  controls,
  renderPreview,
  renderCode,
  previewClassName,
}: ComponentPlaygroundProps) {
  const defaults = useMemo(() => getDefaultValues(controls), [controls]);
  const [values, setValues] = useState<PlaygroundValues>(() => ({
    ...defaults,
  }));
  const [copied, setCopied] = useState(false);

  const isDirty = useMemo(
    () => controls.some((c) => values[c.name] !== defaults[c.name]),
    [controls, values, defaults],
  );

  const code = useMemo(
    () => renderCode(values, defaults),
    [renderCode, values, defaults],
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard API unavailable in non-secure contexts
    }
  };

  return (
    <div
      className="not-prose overflow-hidden rounded-lg border border-kumo-hairline bg-kumo-base"
      data-component-playground=""
    >
      {/* Live preview canvas with subtle dot grid */}
      <div
        className={`relative flex min-h-[180px] items-center justify-center bg-kumo-canvas p-8 ${previewClassName ?? ""}`}
        style={{
          backgroundImage:
            "radial-gradient(color-mix(in srgb, var(--color-kumo-hairline) 85%, transparent) 1px, transparent 1px)",
          backgroundSize: "16px 16px",
        }}
      >
        {isDirty && (
          <div className="absolute top-3 right-3">
            <Button
              variant="ghost"
              size="xs"
              icon={ArrowCounterClockwiseIcon}
              onClick={() => setValues({ ...defaults })}
            >
              Reset
            </Button>
          </div>
        )}
        <div className="flex w-full items-center justify-center">
          {renderPreview(values)}
        </div>
      </div>

      {/* Prop controls */}
      {controls.length > 0 && (
        <div className="divide-y divide-kumo-hairline border-t border-kumo-hairline bg-kumo-base">
          {controls.map((control) => (
            <div
              key={control.name}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5"
            >
              <span className="font-mono text-xs font-medium text-kumo-default">
                {control.label ?? control.name}
              </span>
              {control.type === "boolean" ? (
                <Switch
                  size="sm"
                  aria-label={control.label ?? control.name}
                  checked={Boolean(values[control.name])}
                  onCheckedChange={(checked) =>
                    setValues((prev) => ({
                      ...prev,
                      [control.name]: checked,
                    }))
                  }
                />
              ) : (
                <EnumControl
                  control={control}
                  value={String(values[control.name] ?? control.defaultValue)}
                  onChange={(next) =>
                    setValues((prev) => ({
                      ...prev,
                      [control.name]: next,
                    }))
                  }
                />
              )}
            </div>
          ))}
        </div>
      )}

      {/* Live JSX snippet */}
      <div className="relative border-t border-kumo-hairline bg-kumo-canvas">
        <pre className="m-0 overflow-x-auto p-4 pr-12 font-mono text-xs leading-relaxed text-kumo-default">
          <code>{code}</code>
        </pre>
        <div className="absolute top-2.5 right-2.5">
          <Button
            variant="ghost"
            size="xs"
            shape="square"
            icon={copied ? CheckIcon : CopyIcon}
            aria-label={copied ? "Copied code" : "Copy code"}
            onClick={handleCopy}
          />
        </div>
      </div>
    </div>
  );
}
