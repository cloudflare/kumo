import { Tooltip } from "@base-ui/react/tooltip";
import { CheckIcon } from "@phosphor-icons/react";
import { useReducedMotion } from "motion/react";
import { useAnimate } from "motion/react-mini";
import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import {
  TooltipArrow,
  tooltipVariants,
  type KumoTooltipSide,
} from "../components/tooltip/tooltip";
import { cn } from "./cn";
import { usePortalContainer } from "./portal-provider";

export const COPY_FEEDBACK_SLIDE_ANIMATION = {
  initial:
    "pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 translate-y-full",
  animate: "translate-y-0 opacity-100",
  end: "pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 -translate-y-full",
} as const;

export const COPY_FEEDBACK_MOTION =
  "duration-150 ease-kumo-feedback motion-reduce:duration-150 in-data-[copy-feedback-motion=none]:transition-none!";

type ContentSize = { width: number; height: number };
type FeedbackSizes = { label: ContentSize; copied: ContentSize };
const defaultCopiedIcon = (
  <CheckIcon aria-hidden className="size-[calc(1em+1px)] shrink-0" />
);

/** Mounted only inside the client-side portal, so measurement never runs during SSR. */
function CopyFeedbackContent({
  copied: liveCopied,
  label: liveLabel,
  copiedLabel: liveCopiedLabel,
  copiedIcon: liveCopiedIcon,
  onResize,
  size: liveSize,
  pointerMotion,
  popupOpen,
}: {
  copied: boolean;
  label: string;
  copiedLabel: string;
  copiedIcon: ReactNode;
  onResize: (size: FeedbackSizes) => void;
  size: ContentSize | undefined;
  pointerMotion: boolean;
  popupOpen: boolean;
}) {
  const [ref, animate] = useAnimate<HTMLDivElement>();
  const reducedMotion = useReducedMotion();
  const lastOpenFrame = useRef({
    copied: liveCopied,
    label: liveLabel,
    copiedLabel: liveCopiedLabel,
    copiedIcon: liveCopiedIcon,
    size: liveSize,
  });
  const { copied, label, copiedLabel, copiedIcon, size } = popupOpen
    ? {
        copied: liveCopied,
        label: liveLabel,
        copiedLabel: liveCopiedLabel,
        copiedIcon: liveCopiedIcon,
        size: liveSize,
      }
    : lastOpenFrame.current;
  const initialCopied = useRef(copied);
  const initialized = useRef(false);
  const labelRef = useRef<HTMLSpanElement>(null);
  const copiedRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    if (popupOpen) {
      lastOpenFrame.current = { copied, label, copiedLabel, copiedIcon, size };
    }
  }, [copied, label, copiedLabel, copiedIcon, size, popupOpen]);

  useLayoutEffect(() => {
    const element = ref.current;
    const idle = labelRef.current;
    const success = copiedRef.current;
    if (!element || !idle || !success) return undefined;
    const measure = () => {
      const style = getComputedStyle(element);
      const paddingX =
        Number.parseFloat(style.paddingLeft) +
        Number.parseFloat(style.paddingRight);
      const paddingY =
        Number.parseFloat(style.paddingTop) +
        Number.parseFloat(style.paddingBottom);
      const dimensions = (node: HTMLElement) => {
        const computed = getComputedStyle(node);
        return {
          width: Number.parseFloat(computed.width) + paddingX,
          height: Number.parseFloat(computed.height) + paddingY,
        };
      };
      const labelSize = dimensions(idle);
      const copiedSize = dimensions(success);
      if (
        labelSize.width > 0 &&
        labelSize.height > 0 &&
        copiedSize.width > 0 &&
        copiedSize.height > 0
      ) {
        onResize({ label: labelSize, copied: copiedSize });
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(idle);
    observer.observe(success);
    return () => observer.disconnect();
  }, [label, copiedLabel, copiedIcon, onResize]);

  useLayoutEffect(() => {
    if (!popupOpen) return undefined;
    const element = ref.current;
    const surface = element?.closest<HTMLElement>(
      '[data-slot="copy-feedback-surface"]',
    );
    if (!element || !surface || !size) return undefined;
    // Resolve the shared CSS token so Motion and the button icons stay in sync.
    const points = getComputedStyle(element)
      .getPropertyValue("--ease-kumo-feedback")
      .match(/-?\d*\.?\d+/g)
      ?.map(Number);
    const ease: [number, number, number, number] | "easeInOut" =
      points?.length === 4
        ? [points[0], points[1], points[2], points[3]]
        : "easeInOut";
    const duration = pointerMotion && initialized.current ? 0.15 : 0;
    const playback: Array<ReturnType<typeof animate>> = [];
    const update = (
      target: HTMLElement,
      styles: Record<string, string>,
      seconds: number,
    ) => {
      const animation = animate(target, styles, { duration: seconds, ease });
      if (seconds === 0) {
        animation.cancel();
        Object.assign(target.style, styles);
      } else {
        playback.push(animation);
      }
    };
    update(
      surface,
      {
        width: `${size.width}px`,
        height: `${size.height}px`,
      },
      reducedMotion ? 0 : duration,
    );
    const labels = element.querySelectorAll<HTMLElement>(
      '[data-slot="copy-feedback-label"]',
    );
    labels.forEach((node, index) => {
      const visible = index === (copied ? 1 : 0);
      const y = reducedMotion
        ? -50
        : index === 0
          ? copied
            ? -150
            : -50
          : copied
            ? -50
            : 50;
      update(
        node,
        { transform: `translate(-50%, ${y}%)` },
        reducedMotion ? 0 : duration,
      );
      update(
        node,
        { opacity: visible ? "1" : "0" },
        reducedMotion && duration ? 0.15 : duration,
      );
    });
    initialized.current = true;
    return () => {
      // Freeze only feedback; Base UI's native scale/fade must keep running.
      for (const animation of playback) animation.stop();
    };
  }, [animate, copied, pointerMotion, popupOpen, reducedMotion, ref, size]);

  const contentClasses =
    "flex w-max max-w-[calc(var(--available-width)-1.25rem)] items-center justify-center gap-1.5 text-center";
  const labelClasses = cn(contentClasses, "absolute top-1/2 left-1/2");
  return (
    <div
      ref={ref}
      className="relative top-1/2 left-1/2 box-border w-max max-w-[var(--available-width)] -translate-1/2 px-2.5 py-1.5"
    >
      {/* Measure both labels independently so resizing never reflows the visible text. */}
      <span
        aria-hidden
        className="invisible grid items-center justify-items-center"
      >
        <span
          ref={labelRef}
          className={cn(contentClasses, "col-start-1 row-start-1")}
        >
          <span>{label}</span>
        </span>
        <span
          ref={copiedRef}
          className={cn(contentClasses, "col-start-1 row-start-1")}
        >
          <span>{copiedLabel}</span>
          {copiedIcon}
        </span>
      </span>
      <span
        data-slot="copy-feedback-label"
        aria-hidden={copied}
        className={cn(labelClasses, copied && "pointer-events-none")}
        style={{
          transform: `translate(-50%, ${initialCopied.current ? -150 : -50}%)`,
          opacity: initialCopied.current ? 0 : 1,
        }}
      >
        <span>{label}</span>
      </span>
      <span
        data-slot="copy-feedback-label"
        aria-hidden={!copied}
        className={cn(labelClasses, !copied && "pointer-events-none")}
        style={{
          transform: `translate(-50%, ${initialCopied.current ? -50 : 50}%)`,
          opacity: initialCopied.current ? 1 : 0,
        }}
      >
        <span>{copiedLabel}</span>
        {copiedIcon}
      </span>
    </div>
  );
}

/** Shares tooltip feedback without adding a wrapper or changing the action's native events/ref. */
export function CopyFeedbackTooltip({
  children,
  copied,
  failed,
  announcementKey,
  copyLabel,
  copiedLabel,
  copiedIcon = defaultCopiedIcon,
  failedLabel,
  side = "top",
}: {
  children: ReactElement;
  copied: boolean;
  failed: boolean;
  announcementKey: number;
  copyLabel: string;
  copiedLabel: string;
  copiedIcon?: ReactNode;
  failedLabel: string;
  side?: KumoTooltipSide;
}) {
  const container = usePortalContainer() ?? undefined;
  const [open, setOpen] = useState(false);
  const [dismissedFeedback, setDismissedFeedback] = useState(-1);
  const [pointerMotion, setPointerMotion] = useState(false);
  const [sizes, setSizes] = useState<FeedbackSizes | null>(null);
  const resize = useCallback((next: FeedbackSizes) => {
    setSizes((previous) =>
      previous?.label.width === next.label.width &&
      previous.label.height === next.label.height &&
      previous.copied.width === next.copied.width &&
      previous.copied.height === next.copied.height
        ? previous
        : next,
    );
  }, []);
  const activeSize = copied ? sizes?.copied : sizes?.label;
  const tooltipOpen = open || (copied && dismissedFeedback !== announcementKey);

  return (
    <Tooltip.Root
      open={tooltipOpen}
      onOpenChange={(nextOpen, details) => {
        if (details.reason === "trigger-press") {
          details.cancel();
          return;
        }
        // Delay groups use "none" when a neighboring tooltip takes over.
        if (
          !nextOpen &&
          (details.reason === "escape-key" ||
            details.reason === "outside-press" ||
            details.reason === "none")
        ) {
          setDismissedFeedback(announcementKey);
        }
        setOpen(nextOpen);
      }}
    >
      <Tooltip.Trigger
        delay={0}
        render={children}
        data-copy-feedback-motion={pointerMotion ? "pointer" : "none"}
        onPointerDownCapture={() => setPointerMotion(true)}
        onKeyDownCapture={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            setPointerMotion(false);
          }
        }}
      />
      <Tooltip.Portal container={container}>
        <Tooltip.Positioner
          side={side}
          sideOffset={10}
          className="max-w-[var(--available-width)]"
        >
          <Tooltip.Popup
            role="tooltip"
            data-slot="copy-feedback-surface"
            data-copy-feedback-motion={pointerMotion ? "pointer" : "none"}
            className={cn(
              tooltipVariants({ side }),
              "kumo-tooltip-popup p-0 wrap-anywhere",
              "motion-reduce:scale-100! motion-reduce:transition-opacity motion-reduce:duration-150",
            )}
            render={(popupProps, state) => (
              <div {...popupProps}>
                <TooltipArrow />
                <div
                  data-slot="copy-feedback-viewport"
                  className="h-full w-full overflow-hidden rounded-md"
                >
                  <CopyFeedbackContent
                    copied={copied}
                    label={failed ? failedLabel : copyLabel}
                    copiedLabel={copiedLabel}
                    copiedIcon={copiedIcon}
                    onResize={resize}
                    size={activeSize}
                    pointerMotion={pointerMotion}
                    popupOpen={state.open && tooltipOpen}
                  />
                </div>
              </div>
            )}
          />
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
