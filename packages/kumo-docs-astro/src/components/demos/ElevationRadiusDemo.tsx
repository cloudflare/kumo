import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  Badge,
  Button,
  Checkbox,
  Dialog,
  Input,
  KumoPortalProvider,
  LayerCard,
  Popover,
  cn,
} from "@cloudflare/kumo";
import {
  BellIcon,
  CopyIcon,
  GearIcon,
  SlidersHorizontalIcon,
  TrashIcon,
  XIcon,
} from "@phosphor-icons/react";

const RADIUS_PRESETS = [
  { label: "Sharp", value: 0 },
  { label: "Tight", value: 4 },
  { label: "Default", value: 6 },
  { label: "Soft", value: 12 },
  { label: "Pill", value: 24 },
] as const;

function computeCorner(base: number, step: number): number {
  const clamped = Math.max(0, Math.min(100, base));
  if (step < 6) {
    return Math.max((clamped * step) / 6, clamped - (6 - step));
  }
  if (step > 6) {
    return Math.min((clamped * step) / 6, clamped + (step - 6));
  }
  return clamped;
}

function formatPx(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return `${rounded}px`;
}

export function ElevationRadiusPlaygroundDemo() {
  const [radius, setRadius] = useState<number>(6);
  const [keepLinks, setKeepLinks] = useState<boolean>(true);
  const [projectName, setProjectName] = useState<string>("cloudflare-workers");
  const scopedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const param = params.get("radius");
    if (param !== null) {
      const parsed = Number(param);
      if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= 100) {
        setRadius(parsed);
      }
    }
  }, []);

  const c4 = computeCorner(radius, 4);
  const c6 = computeCorner(radius, 6);
  const cCheck = Math.min(computeCorner(radius, 3), 5);
  const box6 = Math.min(c6, 16);
  const box8 = Math.min(computeCorner(radius, 8), 24);
  const box10 = Math.min(computeCorner(radius, 10), 28);
  const box8Inset = Math.max(0, box8 - 4);

  const radiusStyle = {
    "--kumo-radius": `${radius}px`,
  } as CSSProperties;

  return (
    <div className="flex w-full flex-col gap-5">
      {/* Radius Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-kumo-hairline bg-kumo-elevated px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs font-medium text-kumo-subtle">
            --kumo-radius
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {RADIUS_PRESETS.map((preset) => (
              <Button
                key={preset.value}
                size="sm"
                variant={radius === preset.value ? "primary" : "secondary"}
                onClick={() => setRadius(preset.value)}
              >
                {preset.label} ({preset.value}px)
              </Button>
            ))}
          </div>
        </div>
        <label className="flex items-center gap-2.5 text-xs text-kumo-subtle">
          <input
            type="range"
            min={0}
            max={24}
            step={1}
            value={radius}
            onChange={(e) => setRadius(Number(e.target.value))}
            aria-label="Base border radius in pixels"
            className="w-28 accent-kumo-brand"
          />
          <span className="w-10 text-right font-mono font-medium text-kumo-default">
            {radius}px
          </span>
        </label>
      </div>

      {/* Scoped Concentric Radius & Elevation Canvas */}
      <div
        ref={scopedRef}
        data-kumo-radius=""
        style={radiusStyle}
        className="rounded-xl border border-kumo-hairline bg-kumo-canvas p-6"
      >
        <KumoPortalProvider container={scopedRef}>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* 1. Nested LayerCard with concentric inner panel & controls */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs text-kumo-subtle">
                <span className="font-medium text-kumo-default">
                  Nested LayerCard
                </span>
                <span className="font-mono">
                  box-8 ({formatPx(box8)}) → inset ({formatPx(box8Inset)})
                </span>
              </div>
              <LayerCard className="shadow-kumo-subtle-no-inset rounded-(--kumo-corner-box-8) bg-kumo-elevated p-1 ring-0">
                <div className="flex items-center justify-between px-3 py-2 text-xs font-medium text-kumo-subtle">
                  <span>Project settings</span>
                  <Badge
                    variant="outline"
                    className="rounded-(--kumo-corner-4)"
                  >
                    Pro
                  </Badge>
                </div>
                <div className="rounded-kumo-box-8-inset shadow-kumo-subtle flex flex-col gap-3 bg-kumo-base p-4">
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="exp-project-name"
                      className="text-xs font-medium text-kumo-default"
                    >
                      Project slug
                    </label>
                    <Input
                      id="exp-project-name"
                      aria-label="Project slug"
                      value={projectName}
                      onChange={(e) => setProjectName(e.target.value)}
                      className="rounded-(--kumo-corner-6)"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-3 pt-1">
                    <Checkbox
                      label="Keep old redirects"
                      checked={keepLinks}
                      onCheckedChange={setKeepLinks}
                      className="[&_[role=checkbox]]:rounded-(--kumo-corner-check)"
                    />
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        className="rounded-(--kumo-corner-6)"
                      >
                        Cancel
                      </Button>
                      <Button
                        size="sm"
                        variant="primary"
                        className="rounded-(--kumo-corner-6)"
                      >
                        Save
                      </Button>
                    </div>
                  </div>
                </div>
              </LayerCard>
            </div>

            {/* 2. Floating Popover & Dialog surfaces (static preview + live triggers) */}
            <div className="flex flex-col gap-5">
              {/* Popover Surface Preview + Live Popover */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs text-kumo-subtle">
                  <span className="font-medium text-kumo-default">
                    Popover surface
                  </span>
                  <span className="font-mono">
                    box-6 ({formatPx(box6)}) · shadow-kumo-base
                  </span>
                </div>
                <div className="flex flex-wrap items-start gap-4">
                  {/* Static visual preview so light/dark & radius feel is immediately visible */}
                  <div className="rounded-kumo-box-6 min-w-52 flex-1 bg-kumo-base p-1 shadow-kumo-base">
                    <div className="rounded-kumo-box-6-inset flex items-center gap-2 bg-kumo-tint px-2.5 py-1.5 text-sm text-kumo-default">
                      <GearIcon className="size-4 text-kumo-subtle" />
                      <span>Workspace settings</span>
                    </div>
                    <div className="rounded-kumo-box-6-inset flex items-center gap-2 px-2.5 py-1.5 text-sm text-kumo-default">
                      <CopyIcon className="size-4 text-kumo-subtle" />
                      <span>Duplicate worker</span>
                    </div>
                    <div className="my-1 border-t border-kumo-hairline" />
                    <div className="rounded-kumo-box-6-inset flex items-center gap-2 px-2.5 py-1.5 text-sm text-kumo-danger">
                      <TrashIcon className="size-4" />
                      <span>Delete project</span>
                    </div>
                  </div>

                  {/* Interactive Popover using KumoPortalProvider */}
                  <Popover.Root>
                    <Popover.Trigger
                      render={
                        <Button
                          variant="secondary"
                          size="sm"
                          icon={BellIcon}
                          className="rounded-(--kumo-corner-6)"
                        >
                          Live Popover
                        </Button>
                      }
                    />
                    <Popover.Portal>
                      <Popover.Positioner sideOffset={8}>
                        <Popover.Popup className="w-64 rounded-(--kumo-corner-box-6) border-0 bg-kumo-base p-3 ring-0 shadow-kumo-base">
                          <Popover.Title className="text-sm font-semibold text-kumo-default">
                            Scoped Popover
                          </Popover.Title>
                          <Popover.Description className="mt-1 text-xs text-kumo-subtle">
                            Portaled via KumoPortalProvider so it inherits{" "}
                            <span className="font-mono">
                              --kumo-radius: {radius}px
                            </span>
                            .
                          </Popover.Description>
                          <div className="mt-3 flex justify-end">
                            <Popover.Close
                              render={
                                <Button
                                  size="sm"
                                  variant="primary"
                                  className="rounded-(--kumo-corner-6)"
                                >
                                  Done
                                </Button>
                              }
                            />
                          </div>
                        </Popover.Popup>
                      </Popover.Positioner>
                    </Popover.Portal>
                  </Popover.Root>
                </div>
              </div>

              {/* Dialog Surface Preview + Live Dialog */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs text-kumo-subtle">
                  <span className="font-medium text-kumo-default">
                    Dialog surface
                  </span>
                  <span className="font-mono">
                    box-10 ({formatPx(box10)}) · shadow-kumo-strong
                  </span>
                </div>
                <div className="rounded-kumo-box-10 shadow-kumo-strong bg-kumo-base p-2">
                  <div className="rounded-kumo-box-10-inset-md bg-kumo-elevated p-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-kumo-default">
                          Deploy to production?
                        </p>
                        <p className="mt-0.5 text-xs text-kumo-subtle">
                          Nested inset panel stays parallel to the outer dialog
                          corner at every radius setting.
                        </p>
                      </div>
                      <Dialog.Root>
                        <Dialog.Trigger
                          render={(props) => (
                            <Button
                              {...props}
                              size="sm"
                              variant="secondary"
                              icon={SlidersHorizontalIcon}
                              className="shrink-0 rounded-(--kumo-corner-6)"
                            >
                              Open Dialog
                            </Button>
                          )}
                        />
                        <Dialog className="shadow-kumo-strong rounded-(--kumo-corner-box-10) border-0 p-2 ring-0">
                          <div className="rounded-kumo-box-10-inset-md bg-kumo-elevated p-5">
                            <div className="mb-3 flex items-start justify-between gap-4">
                              <Dialog.Title className="text-lg font-semibold text-kumo-default">
                                Scoped Dialog ({radius}px)
                              </Dialog.Title>
                              <Dialog.Close
                                aria-label="Close"
                                render={(props) => (
                                  <Button
                                    {...props}
                                    variant="ghost"
                                    shape="square"
                                    size="sm"
                                    icon={<XIcon />}
                                    aria-label="Close"
                                    className="rounded-(--kumo-corner-6)"
                                  />
                                )}
                              />
                            </div>
                            <Dialog.Description className="text-sm text-kumo-subtle">
                              Outer shell uses{" "}
                              <span className="font-mono">
                                rounded-kumo-box-10
                              </span>{" "}
                              and{" "}
                              <span className="font-mono">
                                shadow-kumo-strong
                              </span>
                              ; inner panel uses{" "}
                              <span className="font-mono">
                                rounded-kumo-box-10-inset-md
                              </span>
                              .
                            </Dialog.Description>
                            <div className="mt-5 flex justify-end gap-2">
                              <Dialog.Close
                                render={(props) => (
                                  <Button
                                    {...props}
                                    variant="secondary"
                                    className="rounded-(--kumo-corner-6)"
                                  >
                                    Cancel
                                  </Button>
                                )}
                              />
                              <Dialog.Close
                                render={(props) => (
                                  <Button
                                    {...props}
                                    variant="primary"
                                    className="rounded-(--kumo-corner-6)"
                                  >
                                    Deploy
                                  </Button>
                                )}
                              />
                            </div>
                          </div>
                        </Dialog>
                      </Dialog.Root>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Live Computed Scale Readout */}
          <div className="mt-6 grid grid-cols-2 gap-2 border-t border-kumo-hairline pt-4 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { name: "corner-4", value: c4, role: "Badges" },
              { name: "corner-6", value: c6, role: "Buttons / Inputs" },
              { name: "corner-check", value: cCheck, role: "Checkbox (cap 5)" },
              { name: "box-6", value: box6, role: "Popover (cap 16)" },
              { name: "box-8", value: box8, role: "Card (cap 24)" },
              { name: "box-10", value: box10, role: "Dialog (cap 28)" },
            ].map((item) => (
              <div
                key={item.name}
                className="rounded-kumo-box-4 shadow-kumo-subtle flex flex-col gap-0.5 bg-kumo-base px-3 py-2"
              >
                <span className="font-mono text-xs font-medium text-kumo-default">
                  {item.name}
                </span>
                <span className="font-mono text-sm font-semibold text-kumo-brand">
                  {formatPx(item.value)}
                </span>
                <span className="text-xs text-kumo-subtle">{item.role}</span>
              </div>
            ))}
          </div>
        </KumoPortalProvider>
      </div>
    </div>
  );
}

const ELEVATION_STEPS = [
  {
    name: "shadow-kumo-subtle",
    role: "Cards & controls at rest",
    layers: "inset + hairline + layer 1",
    className: "shadow-kumo-subtle",
  },
  {
    name: "shadow-kumo-base",
    role: "Popovers, menus & selects",
    layers: "inset + hairline + layers 1–2",
    className: "shadow-kumo-base",
  },
  {
    name: "shadow-kumo-strong",
    role: "Dialogs & command palettes",
    layers: "inset + hairline + layers 1–3",
    className: "shadow-kumo-strong",
  },
  {
    name: "shadow-kumo-stronger",
    role: "Drawers & large overlays",
    layers: "inset + hairline + layers 1–4",
    className: "shadow-kumo-stronger",
  },
  {
    name: "shadow-kumo-toast",
    role: "Floating toast notifications",
    layers: "inset + hairline + layers 1–4",
    className: "shadow-kumo-toast",
  },
] as const;

const STATE_SHADOWS = [
  {
    name: "shadow-kumo-subtle-focus",
    role: "Focused raised control (keeps lift, swaps ring)",
    className: "shadow-kumo-subtle-focus",
  },
  {
    name: "shadow-kumo-subtle-danger",
    role: "Invalid field or destructive focus ring",
    className: "shadow-kumo-subtle-danger",
  },
  {
    name: "shadow-kumo-subtle-no-inset",
    role: "Frame whose children cover the top inner edge",
    className: "shadow-kumo-subtle-no-inset",
  },
] as const;

export function ElevationLadderDemo() {
  return (
    <div className="flex w-full flex-col gap-6 rounded-xl border border-kumo-hairline bg-kumo-canvas p-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {ELEVATION_STEPS.map((step) => (
          <div
            key={step.name}
            className={cn(
              "flex flex-col justify-between gap-3 rounded-xl bg-kumo-base p-4",
              step.className,
            )}
          >
            <div>
              <p className="font-mono text-xs font-semibold text-kumo-default">
                {step.name}
              </p>
              <p className="mt-1 text-xs text-kumo-subtle">{step.role}</p>
            </div>
            <p className="font-mono text-[11px] text-kumo-subtle">
              {step.layers}
            </p>
          </div>
        ))}
      </div>

      <div className="border-t border-kumo-hairline pt-5">
        <p className="mb-3 text-xs font-medium text-kumo-subtle">
          State shadow swaps (preserve elevation lift without layout jump)
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {STATE_SHADOWS.map((step) => (
            <div
              key={step.name}
              className={cn("rounded-lg bg-kumo-base p-3.5", step.className)}
            >
              <p className="font-mono text-xs font-semibold text-kumo-default">
                {step.name}
              </p>
              <p className="mt-1 text-xs text-kumo-subtle">{step.role}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
