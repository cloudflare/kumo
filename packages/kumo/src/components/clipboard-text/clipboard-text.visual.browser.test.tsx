import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import { render } from "vitest-browser-react";
import { ArrowClockwiseIcon, TrashIcon } from "@phosphor-icons/react";
import { ClipboardText } from "./clipboard-text";
import { InputGroup } from "../input-group/input-group";
import { Button } from "../button/button";
import { Tooltip, TooltipProvider } from "../tooltip/tooltip";
const writeText = vi.fn();
const longValue = `synthetic-resource-${"0123456789abcdef".repeat(12)}`;
function tooltipBounds(popup: Element) {
  return popup.getBoundingClientRect();
}
function animationFor(element: Element, property: string) {
  return element
    .getAnimations()
    .find(
      (animation) =>
        animation.effect instanceof KeyframeEffect &&
        animation.effect.getKeyframes().some((frame) => property in frame),
    );
}
function dismissalExample(presentation: "default" | "simple") {
  return (
    <div style={{ padding: 80 }}>
      {
        <ClipboardText
          variant={presentation}
          tooltip={{}}
          text="synthetic-dismissal"
        />
      }
      <Button>Other action</Button>
    </div>
  );
}
function feedbackFrame(popup: Element) {
  return {
    width: Number.parseFloat(getComputedStyle(popup).width),
    labels: [
      ...popup.querySelectorAll('[data-slot="copy-feedback-label"]'),
    ].map((label) => ({
      transform: getComputedStyle(label).transform,
      opacity: Number.parseFloat(getComputedStyle(label).opacity),
      hidden: label.getAttribute("aria-hidden"),
    })),
  };
}
function pauseTooltipClosing(popup: Element) {
  return new Promise<{
    native: Animation[];
    feedback: Animation[];
    frame: ReturnType<typeof feedbackFrame>;
  }>((resolve) => {
    const observer = new MutationObserver(() => {
      if (!popup.hasAttribute("data-ending-style")) return;
      observer.disconnect();
      const animations = popup.getAnimations({ subtree: true });
      const native = animations.filter(
        (animation) => animation instanceof CSSTransition,
      );
      for (const animation of native) animation.pause();
      resolve({
        native,
        feedback: animations.filter(
          (animation) => !(animation instanceof CSSTransition),
        ),
        frame: feedbackFrame(popup),
      });
    });
    observer.observe(popup, {
      attributes: true,
      attributeFilter: ["data-ending-style"],
    });
  });
}
function tailOffset(popup: Element, body: DOMRect) {
  const tail = popup
    .querySelector("svg[viewBox='0 0 20 10']")!
    .getBoundingClientRect();
  switch (popup.getAttribute("data-side")) {
    case "top":
      return tail.top - body.bottom;
    case "bottom":
      return tail.bottom - body.top;
    case "left":
      return tail.left - body.right;
    case "right":
      return tail.right - body.left;
    default:
      throw new Error("Unexpected tooltip side");
  }
}
async function expectTooltipTail(popup: Element) {
  const arrow = popup.querySelector("svg[viewBox='0 0 20 10']");
  expect(arrow).not.toBeNull();
  await expect
    .poll(() => {
      const tail = arrow!.getBoundingClientRect();
      const bubble = tooltipBounds(popup);
      if (tail.width === 0 || tail.height === 0) return false;
      switch (popup.getAttribute("data-side")) {
        case "top":
          return tail.top <= bubble.bottom && tail.bottom > bubble.bottom;
        case "bottom":
          return tail.bottom >= bubble.top && tail.top < bubble.top;
        case "left":
          return tail.left <= bubble.right && tail.right > bubble.right;
        case "right":
          return tail.right >= bubble.left && tail.left < bubble.left;
        default:
          return false;
      }
    })
    .toBe(true);
}
beforeEach(() => {
  writeText.mockReset().mockResolvedValue(undefined);
  vi.spyOn(navigator.clipboard, "writeText").mockImplementation(writeText);
});
afterEach(async () => {
  vi.restoreAllMocks();
  document.documentElement.removeAttribute("data-mode");
  window.scrollTo(0, 0);
  await page.viewport(1280, 720);
});
describe("Copy presentations in a real browser", () => {
  test.each([
    ["default", false],
    ["default", true],
    ["simple", false],
    ["simple", true],
  ] as const)(
    "keeps %s aesthetics independent of tooltip=%s",
    async (presentation, enabled) => {
      const screen = await render(
        <div style={{ width: 280, margin: "80px auto" }}>
          <ClipboardText
            variant={presentation}
            text="synthetic-independent-feedback"
            tooltip={enabled ? {} : undefined}
          />
        </div>,
      );
      const button = screen.getByRole("button", { name: "Copy to clipboard" });
      const borderWidth = getComputedStyle(button.element()).borderLeftWidth;
      expect(Number.parseFloat(borderWidth)).toBe(
        presentation === "default" ? 1 : 0,
      );
      await button.hover();
      if (enabled) {
        await expect
          .element(screen.getByRole("tooltip"))
          .toHaveAccessibleName("Copy to clipboard");
        await expectTooltipTail(screen.getByRole("tooltip").element());
      } else {
        expect(document.querySelector('[role="tooltip"]')).toBeNull();
      }
      await button.click();
      await expect.poll(() => writeText.mock.calls.length).toBe(1);
      expect(writeText).toHaveBeenCalledWith("synthetic-independent-feedback");
      await expect
        .poll(
          () =>
            document.querySelector('.sr-only[aria-live="polite"]')?.textContent,
        )
        .toBe("Copied!");
      if (enabled) {
        await expect
          .element(screen.getByRole("tooltip"))
          .toHaveAccessibleName("Copied!");
        expect(
          document.querySelectorAll('[data-slot="copy-feedback-surface"]'),
        ).toHaveLength(1);
      } else {
        expect(document.querySelector('[role="tooltip"]')).toBeNull();
      }
      expect(getComputedStyle(button.element()).borderLeftWidth).toBe(
        borderWidth,
      );
    },
  );
  test.each([
    ["default", false],
    ["default", true],
    ["simple", false],
    ["simple", true],
  ] as const)(
    "respects %s tooltip=%s on reveal and hide controls",
    async (variant, enabled) => {
      const screen = await render(
        <div style={{ width: 280, margin: "80px auto" }}>
          <ClipboardText
            variant={variant}
            text="synthetic-masked-value"
            masked
            tooltip={enabled ? {} : undefined}
          />
        </div>,
      );
      const reveal = screen.getByRole("button", { name: "Reveal value" });
      await reveal.hover();
      if (enabled) {
        await expect
          .poll(
            () => document.querySelector(".kumo-tooltip-popup")?.textContent,
          )
          .toBe("Reveal value");
      } else {
        // Wait past Tooltip's default 600ms delay to catch accidental opt-ins.
        await new Promise((resolve) => setTimeout(resolve, 700));
        expect(
          document.querySelector('.kumo-tooltip-popup, [role="tooltip"]'),
        ).toBeNull();
      }
      await reveal.click();
      const hide = screen.getByRole("button", { name: "Hide value" });
      await expect.element(hide).toHaveAttribute("aria-pressed", "true");
      if (enabled) {
        await userEvent.hover(document.body);
        await hide.hover();
        await expect
          .poll(
            () => document.querySelector(".kumo-tooltip-popup")?.textContent,
          )
          .toBe("Hide value");
      } else {
        expect(
          document.querySelector('.kumo-tooltip-popup, [role="tooltip"]'),
        ).toBeNull();
      }
      await hide.click();
      await expect.element(reveal).toHaveAttribute("aria-pressed", "false");
      expect(writeText).not.toHaveBeenCalled();
    },
  );
  test.each([
    [1024, "light", "sm", 26],
    [1024, "dark", undefined, 40],
    [320, "light", "lg", 40],
    [320, "light", "base", 36],
    [320, "dark", "base", 36],
  ] as const)(
    "keeps integrated actions inside one outline and bridges pointer gaps at %spx in %s mode with size=%s",
    async (width, mode, size, height) => {
      await page.viewport(width, 720);
      document.documentElement.setAttribute("data-mode", mode);
      const refresh = vi.fn();
      const remove = vi.fn();
      const screen = await render(
        <div style={{ width: 280, maxWidth: "100%", margin: "80px auto 0" }}>
          <ClipboardText
            variant="simple"
            tooltip={{}}
            size={size}
            label="Example value"
            text={longValue}
            actions={
              <>
                <InputGroup.Button
                  aria-label="Refresh example"
                  shape="square"
                  tooltip="Refresh example"
                  tooltipSide="top"
                  className="text-kumo-default opacity-50 hover:opacity-100 focus:opacity-100"
                  icon={<ArrowClockwiseIcon size={16} />}
                  onClick={refresh}
                />
                <InputGroup.Button
                  aria-label="Remove example"
                  shape="square"
                  tooltip="Remove example"
                  tooltipSide="top"
                  className="text-kumo-danger"
                  icon={<TrashIcon size={16} />}
                  onClick={remove}
                />
              </>
            }
          />
        </div>,
      );
      const input = screen
        .getByRole("textbox", { name: "Example value" })
        .element() as HTMLInputElement;
      const control = input.closest("[data-slot=input-group]")!;
      expect(Math.round(control.getBoundingClientRect().height)).toBe(height);
      const addon = control.querySelector(
        '[data-slot="input-group-addon-end"]',
      )!;
      expect(getComputedStyle(addon).paddingRight).toBe(
        size === "sm" ? "3px" : "5px",
      );
      expect(control.scrollWidth).toBeLessThanOrEqual(control.clientWidth);
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
      expect(input.value).toBe(longValue);
      expect(input.readOnly).toBe(true);
      const buttons = [
        screen.getByRole("button", { name: "Copy to clipboard" }),
        screen.getByRole("button", { name: "Refresh example" }),
        screen.getByRole("button", { name: "Remove example" }),
      ];
      for (let index = 0; index < buttons.length; index++) {
        const button = buttons[index].element();
        const bounds = button.getBoundingClientRect();
        expect(bounds.width).toBe(bounds.height);
        expect(getComputedStyle(button).padding).toBe("0px");
        expect(getComputedStyle(button).flexShrink).toBe("0");
        if (size === "sm") {
          expect(bounds.width).toBe(20);
          expect(bounds.height).toBe(20);
          for (const icon of button.querySelectorAll("svg")) {
            expect(icon.getBoundingClientRect().width).toBe(12);
            expect(icon.getBoundingClientRect().height).toBe(12);
          }
        } else if (size === "lg" || size === undefined) {
          expect(bounds.width).toBe(30);
          expect(bounds.height).toBe(30);
        } else {
          expect(bounds.width).toBeGreaterThanOrEqual(24);
          expect(bounds.height).toBeGreaterThanOrEqual(24);
        }
        expect(getComputedStyle(button).borderLeftWidth).toBe("0px");
        if (index === buttons.length - 1) break;
        const nextBounds = buttons[index + 1].element().getBoundingClientRect();
        expect(nextBounds.left - bounds.right).toBeCloseTo(1, 1);
        // Chromium can round a fractional hit into either adjacent button.
        for (const offset of [0.125, 0.375, 0.625, 0.875]) {
          const gapTarget = document
            .elementFromPoint(
              bounds.right + offset,
              bounds.top + bounds.height / 2,
            )
            ?.closest("button");
          expect([button, buttons[index + 1].element()]).toContain(gapTarget);
          expect(getComputedStyle(gapTarget!).cursor).toBe("pointer");
        }
        const nextTarget = document
          .elementFromPoint(
            nextBounds.left + 0.5,
            nextBounds.top + nextBounds.height / 2,
          )
          ?.closest("button");
        expect(nextTarget).toBe(buttons[index + 1].element());
      }
      await buttons[1].click();
      await buttons[2].click();
      expect(refresh).toHaveBeenCalledOnce();
      expect(remove).toHaveBeenCalledOnce();
      expect(writeText).not.toHaveBeenCalled();
      window.scrollTo(0, 0);
      await buttons[0].hover();
      const tooltip = screen.getByRole("tooltip");
      await expect.element(tooltip).toHaveAccessibleName("Copy to clipboard");
      await expectTooltipTail(tooltip.element());
      await expect
        .poll(
          () =>
            tooltip.element().getBoundingClientRect().bottom -
            buttons[0].element().getBoundingClientRect().top,
        )
        .toBeLessThanOrEqual(0);
      await buttons[0].click();
      expect(writeText).toHaveBeenCalledWith(longValue);
      await expect.element(buttons[0]).toHaveFocus();
      await expect.element(tooltip).toHaveAccessibleName("Copied!");
      expect(
        tooltip.element().querySelector('[aria-hidden="false"] svg'),
      ).toBeNull();
      expect(buttons[0].element().querySelector("svg")).not.toBeNull();
      if (width === 320 && mode === "dark") {
        await Promise.all(
          tooltip
            .element()
            .getAnimations({ subtree: true })
            .map((animation) => animation.finished),
        );
        await page.screenshot({
          path: ".vitest/attachments/copy-input-320-dark.png",
        });
      }
    },
  );
  test.each(["default", "simple"] as const)(
    "preserves the native %s tooltip scale/fade on pointer open and close",
    async (presentation) => {
      const screen = await render(
        <div style={{ padding: 100 }}>
          {
            <ClipboardText
              variant={presentation}
              tooltip={{}}
              text="synthetic-animation-id"
            />
          }
          <Button>Other action</Button>
        </div>,
      );
      await screen.getByRole("button", { name: "Copy to clipboard" }).hover();
      const tooltip = screen.getByRole("tooltip");
      await expect.element(tooltip).toBeVisible();
      const popup = tooltip.element();
      for (const direction of ["opening", "closing"] as const) {
        if (direction === "closing") {
          await screen.getByRole("button", { name: "Other action" }).hover();
        }
        await expect
          .poll(() =>
            popup
              .getAnimations()
              .some(
                (animation) =>
                  animation instanceof CSSTransition &&
                  animation.transitionProperty === "scale",
              ),
          )
          .toBe(true);
        const animations = popup.getAnimations();
        expect(
          animations.some(
            (animation) =>
              animation instanceof CSSTransition &&
              animation.transitionProperty === "opacity",
          ),
        ).toBe(true);
        for (const animation of animations) animation.pause();
        const samples: Array<{
          scale: number;
          opacity: number;
        }> = [];
        for (const time of [0, 75, 150]) {
          for (const animation of animations) animation.currentTime = time;
          const style = getComputedStyle(popup);
          samples.push({
            scale: style.scale === "none" ? 1 : Number.parseFloat(style.scale),
            opacity: Number.parseFloat(style.opacity),
          });
        }
        const opening = direction === "opening";
        expect(samples[0].scale).toBeCloseTo(opening ? 0.9 : 1, 2);
        expect(samples[0].opacity).toBeCloseTo(opening ? 0 : 1, 2);
        expect(samples[1].scale).toBeGreaterThan(0.9);
        expect(samples[1].scale).toBeLessThan(1);
        expect(samples[1].opacity).toBeGreaterThan(0);
        expect(samples[1].opacity).toBeLessThan(1);
        expect(samples[2].scale).toBeCloseTo(opening ? 1 : 0.9, 2);
        expect(samples[2].opacity).toBeCloseTo(opening ? 1 : 0, 2);
        for (const animation of animations) animation.finish();
      }
      await expect.poll(() => popup.isConnected).toBe(false);
    },
  );
  test.each(["default", "simple"] as const)(
    "opens %s on keyboard focus and copies instantly without moving focus",
    async (presentation) => {
      const screen = await render(
        <div style={{ padding: 80 }}>
          {
            <ClipboardText
              variant={presentation}
              tooltip={{}}
              text="synthetic-keyboard-id"
            />
          }
          <Button>Next action</Button>
        </div>,
      );
      const button = screen.getByRole("button", {
        name: /^(Copy to clipboard|Copied!)$/,
      });
      await userEvent.tab();
      if (presentation === "simple") {
        await expect.element(screen.getByRole("textbox")).toHaveFocus();
        await userEvent.tab();
      }
      await expect.element(button).toHaveFocus();
      const tooltip = screen.getByRole("tooltip");
      await expect.element(tooltip).toHaveAccessibleName("Copy to clipboard");
      expect(button.element().matches(":focus-visible")).toBe(true);
      expect(getComputedStyle(button.element()).boxShadow).not.toBe("none");
      await userEvent.keyboard("{Enter}");
      await expect.poll(() => writeText.mock.calls.length).toBe(1);
      await expect.element(tooltip).toHaveAccessibleName("Copied!");
      expect(tooltip.element().getAnimations({ subtree: true })).toHaveLength(
        0,
      );
      expect(button.element().getAnimations({ subtree: true })).toHaveLength(0);
      await userEvent.keyboard(" ");
      await expect.poll(() => writeText.mock.calls.length).toBe(2);
      await expect.element(button).toHaveFocus();
      await expect.element(tooltip).toHaveAccessibleName("Copied!");
      await userEvent.keyboard("{Escape}");
      await expect.element(tooltip).not.toBeInTheDocument();
      await userEvent.tab();
      await expect
        .element(screen.getByRole("button", { name: "Next action" }))
        .toHaveFocus();
    },
  );
  test.each(["default", "simple"] as const)(
    "hands off %s copied feedback to neighboring tooltips without another hover delay",
    async (presentation) => {
      const screen = await render(
        <TooltipProvider delay={1000}>
          <div className="flex items-center gap-4" style={{ padding: 100 }}>
            {
              <ClipboardText
                variant={presentation}
                tooltip={{}}
                text="synthetic-grouped-id"
                actions={
                  presentation === "simple" ? (
                    <InputGroup.Button
                      tooltip="Refresh example"
                      tooltipSide="top"
                      icon={<ArrowClockwiseIcon size={16} />}
                    />
                  ) : undefined
                }
              />
            }
            <Button title="External action">External action</Button>
          </div>
        </TooltipProvider>,
      );
      const copy = screen.getByRole("button", { name: "Copy to clipboard" });
      const destinations =
        presentation === "simple"
          ? ["Refresh example", "External action"]
          : ["External action"];
      await copy.hover();
      await expect
        .element(screen.getByRole("tooltip"))
        .toHaveAccessibleName("Copy to clipboard");
      await copy.click();
      await expect
        .element(screen.getByRole("tooltip"))
        .toHaveAccessibleName("Copied!");
      const copiedPopup = screen.getByRole("tooltip").element();
      for (const label of destinations) {
        await screen.getByRole("button", { name: label }).hover();
        await expect
          .poll(
            () =>
              Array.from(
                document.querySelectorAll(".kumo-tooltip-popup[data-open]"),
              ).some((popup) => popup.textContent === label),
            { timeout: 300 },
          )
          .toBe(true);
        await expect
          .poll(() => copiedPopup.isConnected, { timeout: 300 })
          .toBe(false);
        expect(writeText).toHaveBeenCalledTimes(1);
      }
    },
  );
  test("shows failure/retry in the tooltip, preserves selection, and never spawns a copied toast", async () => {
    writeText.mockRejectedValueOnce(new Error("Clipboard permission denied"));
    const onCopy = vi.fn();
    const screen = await render(
      <div style={{ width: 280, margin: "80px auto 0" }}>
        <ClipboardText
          variant="simple"
          tooltip={{}}
          size="base"
          label="Example value"
          text={longValue}
          onCopy={onCopy}
        />
      </div>,
    );
    const input = screen.getByRole("textbox").element() as HTMLInputElement;
    input.focus();
    input.setSelectionRange(4, 20);
    const button = screen.getByRole("button", { name: "Copy to clipboard" });
    await button.hover();
    await button.click();
    const tooltip = screen.getByRole("tooltip");
    await expect
      .element(tooltip)
      .toHaveAccessibleName("Could not copy. Try again.");
    expect(onCopy).not.toHaveBeenCalled();
    expect(input.selectionStart).toBe(4);
    expect(input.selectionEnd).toBe(20);
    await button.click();
    await expect.element(tooltip).toHaveAccessibleName("Copied!");
    expect(onCopy).toHaveBeenCalledOnce();
    await expect.element(button).toHaveFocus();
    expect(document.querySelector("[data-toast-root]")).toBeNull();
  });
  test.each([
    ["default", "grows"],
    ["simple", "grows"],
    ["default", "shrinks"],
    ["simple", "shrinks"],
  ] as const)(
    "keeps %s labels centered and vertical while the bubble %s from its center",
    async (presentation, direction) => {
      const copyLabel =
        direction === "grows" ? "Copy" : "Copy resource identifier";
      const copiedLabel =
        direction === "grows" ? "Resource identifier copied!" : "Copied!";
      const screen = await render(
        <div style={{ padding: 80, width: 480 }}>
          {
            <ClipboardText
              variant={presentation}
              size="base"
              text="synthetic-id"
              tooltip={{ text: copyLabel, copiedText: copiedLabel }}
            />
          }
        </div>,
      );
      const button = screen.getByRole("button");
      await button.hover();
      const tooltip = screen.getByRole("tooltip");
      await expect.element(tooltip).toHaveAccessibleName(copyLabel);
      const popup = tooltip.element();
      await Promise.all(
        popup
          .getAnimations({ subtree: true })
          .map((animation) => animation.finished),
      );
      const surface = popup;
      const viewport = popup.querySelector(
        '[data-slot="copy-feedback-viewport"]',
      )!;
      const labels = [
        ...popup.querySelectorAll('[data-slot="copy-feedback-label"]'),
      ];
      const initialLabels = labels.map((label) =>
        label.getBoundingClientRect(),
      );
      const initialBounds = tooltipBounds(surface);
      const frameBounds = popup.getBoundingClientRect();
      const centerX = initialBounds.left + initialBounds.width / 2;
      await button.click();
      await expect.element(tooltip).toHaveAccessibleName(copiedLabel);
      const sizeTransition = () => animationFor(surface, "width");
      await expect.poll(() => Boolean(sizeTransition())).toBe(true);
      const sizeAnimation = sizeTransition()!;
      expect(sizeAnimation).not.toBeInstanceOf(CSSTransition);
      expect(sizeAnimation.effect!.getTiming().easing).toBe(
        "cubic-bezier(0.37, 0, 0.63, 1)",
      );
      const labelAnimation = animationFor(labels[1], "transform");
      expect(labelAnimation).toBeDefined();
      expect(labelAnimation).not.toBeInstanceOf(CSSTransition);
      const checkIcon = button
        .element()
        .querySelector('[data-slot="copy-feedback-check"]');
      {
        expect(
          checkIcon
            ?.getAnimations()
            .some(
              (animation) =>
                animation instanceof CSSTransition &&
                animation.transitionProperty === "translate",
            ),
        ).toBe(true);
      }
      const animations = [
        ...popup.getAnimations({ subtree: true }),
        ...button.element().getAnimations({ subtree: true }),
      ];
      for (const animation of animations) animation.pause();
      const effect = sizeAnimation.effect;
      if (!(effect instanceof KeyframeEffect))
        throw new Error("Expected a width keyframe effect");
      const frames = effect.getKeyframes();
      const finalWidth = Number.parseFloat(
        String(frames[frames.length - 1].width),
      );
      const samples: Array<{
        width: number;
        outgoingY: number;
        incomingY: number;
      }> = [];
      let initialIconTop = 0;
      for (const time of [0, 30, 60, 90, 120, 150]) {
        for (const animation of animations) animation.currentTime = time;
        // Let Base UI place the sought frame before inspecting its painted geometry.
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        );
        const bubble = tooltipBounds(surface);
        const text = labels.map((label) => label.getBoundingClientRect());
        // Floating UI rounds each placement to device pixels.
        expect(Math.abs(bubble.left + bubble.width / 2 - centerX)).toBeLessThan(
          1,
        );
        expect(
          Math.abs(viewport.getBoundingClientRect().width - bubble.width),
        ).toBeLessThan(0.5);
        expect(
          animations.every(
            (animation) =>
              !(animation instanceof CSSTransition) ||
              ["width", "height", "translate", "opacity"].includes(
                animation.transitionProperty,
              ),
          ),
        ).toBe(true);
        for (const [index, rect] of text.entries()) {
          expect(
            Math.abs(
              rect.left + rect.width / 2 - bubble.left - bubble.width / 2,
            ),
          ).toBeLessThan(0.05);
          expect(
            Math.abs(rect.width - initialLabels[index].width),
          ).toBeLessThan(0.5);
        }
        if (checkIcon) {
          const icon = checkIcon.getBoundingClientRect();
          const action = button.element().getBoundingClientRect();
          const style = getComputedStyle(button.element());
          // The default aesthetic's divider occupies only its left border.
          const borderOffset =
            (Number.parseFloat(style.borderLeftWidth) -
              Number.parseFloat(style.borderRightWidth)) /
            2;
          expect(
            Math.abs(
              icon.left +
                icon.width / 2 -
                action.left -
                action.width / 2 -
                borderOffset,
            ),
          ).toBeLessThan(0.05);
          if (time === 0) initialIconTop = icon.top;
          if (time === 150) expect(icon.top).toBeLessThan(initialIconTop);
        }
        samples.push({
          width: bubble.width,
          outgoingY: text[0].top,
          incomingY: text[1].top,
        });
      }
      expect(samples[2].width).toBeGreaterThan(
        Math.min(initialBounds.width, finalWidth),
      );
      expect(samples[2].width).toBeLessThan(
        Math.max(initialBounds.width, finalWidth),
      );
      expect(samples[0].outgoingY).toBeGreaterThan(samples[5].outgoingY);
      expect(samples[0].incomingY).toBeGreaterThan(samples[5].incomingY);
      for (const animation of animations) animation.finish();
      await expectTooltipTail(popup);
      const painted = tooltipBounds(surface);
      const hit = document.elementFromPoint(
        painted.left + painted.width / 2,
        painted.top + painted.height / 2,
      );
      expect(hit?.closest('[role="tooltip"]')).toBe(popup);
      if (painted.left - frameBounds.left > 2) {
        const empty = document.elementFromPoint(
          (painted.left + frameBounds.left) / 2,
          painted.top + painted.height / 2,
        );
        expect(empty?.closest('[role="tooltip"]')).not.toBe(popup);
      }
      await expect
        .poll(() => Math.abs(tooltipBounds(surface).width - finalWidth))
        .toBeLessThan(1);
    },
  );
  test.each(["grows", "shrinks"] as const)(
    "keeps the bubble and tail inside a narrow viewport as its width %s near the edge",
    async (direction) => {
      await page.viewport(320, 720);
      const copiedLabel =
        direction === "grows" ? "Resource identifier copied!" : "Copied!";
      const screen = await render(
        <div style={{ width: 280, margin: "80px auto 0" }}>
          <ClipboardText
            variant="simple"
            size="base"
            text="synthetic-id"
            tooltip={{
              text: direction === "grows" ? "Copy" : "Copy resource identifier",
              copiedText: copiedLabel,
            }}
          />
        </div>,
      );
      const button = screen.getByRole("button");
      await button.hover();
      const tooltip = screen.getByRole("tooltip");
      await expect.element(tooltip).toBeVisible();
      const popup = tooltip.element();
      await Promise.all(
        popup
          .getAnimations({ subtree: true })
          .map((animation) => animation.finished),
      );
      await button.click();
      await expect.element(tooltip).toHaveAccessibleName(copiedLabel);
      await expect.poll(() => Boolean(animationFor(popup, "width"))).toBe(true);
      const animations = popup.getAnimations({ subtree: true });
      for (const animation of animations) animation.pause();
      for (const time of [0, 30, 60, 90, 120, 150]) {
        for (const animation of animations) animation.currentTime = time;
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        );
        const bubble = tooltipBounds(popup);
        const tail = popup
          .querySelector('svg[viewBox="0 0 20 10"]')!
          .getBoundingClientRect();
        expect(bubble.left).toBeGreaterThanOrEqual(0);
        expect(bubble.right).toBeLessThanOrEqual(320);
        expect(tail.left).toBeGreaterThanOrEqual(bubble.left - 1);
        expect(tail.right).toBeLessThanOrEqual(bubble.right + 1);
      }
      for (const animation of animations) animation.finish();
    },
  );
  test.each([
    ["top", "light"],
    ["bottom", "light"],
    ["left", "light"],
    ["right", "light"],
    ["top", "dark"],
    ["bottom", "dark"],
    ["left", "dark"],
    ["right", "dark"],
  ] as const)(
    "matches the standard tooltip tail join on the %s side in %s mode",
    async (side, mode) => {
      document.documentElement.setAttribute("data-mode", mode);
      const screen = await render(
        <div style={{ width: 280, margin: "64px auto 0" }}>
          <Tooltip
            side={side}
            delay={0}
            content="Copy resource ID"
            render={<Button />}
          >
            Reference tooltip
          </Tooltip>
          <div style={{ marginTop: 16 }}>
            <ClipboardText
              variant="simple"
              text="synthetic-side"
              tooltip={{
                text: "Copy resource ID",
                copiedText: "Resource identifier copied!",
                side,
              }}
            />
          </div>
        </div>,
      );
      await screen.getByRole("button", { name: "Reference tooltip" }).hover();
      await expect
        .poll(() => document.querySelector(".kumo-tooltip-popup"))
        .not.toBeNull();
      const referencePopup = document.querySelector<HTMLElement>(
        ".kumo-tooltip-popup",
      )!;
      await expect.element(referencePopup).toBeVisible();
      await Promise.all(
        referencePopup
          .getAnimations({ subtree: true })
          .map((animation) => animation.finished),
      );
      await expect
        .poll(() => getComputedStyle(referencePopup).opacity)
        .toBe("1");
      expect(referencePopup.getAttribute("data-side")).toBe(side);
      const referenceBody = referencePopup.getBoundingClientRect();
      const expectedTailOffset = tailOffset(referencePopup, referenceBody);
      const referenceStyle = getComputedStyle(referencePopup);
      const expectedOutline = {
        width: referenceStyle.outlineWidth,
        offset: referenceStyle.outlineOffset,
        radius: referenceStyle.borderRadius,
        color: referenceStyle.outlineColor,
      };
      if (side === "top")
        await page.screenshot({
          path: `.vitest/attachments/copy-tail-reference-${mode}.png`,
          fullPage: false,
        });
      const button = screen.getByRole("button", { name: "Copy to clipboard" });
      await button.hover();
      await expect.poll(() => referencePopup.isConnected).toBe(false);
      const popup = screen.getByRole("tooltip");
      await expect.element(popup).toBeVisible();
      await Promise.all(
        popup
          .element()
          .getAnimations({ subtree: true })
          .map((animation) => animation.finished),
      );
      await expect
        .poll(() => getComputedStyle(popup.element()).opacity)
        .toBe("1");
      expect(popup.element().getAttribute("data-side")).toBe(side);
      await expectTooltipTail(popup.element());
      for (const phase of ["idle", "copied"] as const) {
        if (phase === "copied") {
          await button.click();
          await expect
            .element(popup)
            .toHaveAccessibleName("Resource identifier copied!");
          await expectTooltipTail(popup.element());
          await Promise.all(
            popup
              .element()
              .getAnimations({ subtree: true })
              .map((animation) => animation.finished),
          );
          await expectTooltipTail(popup.element());
        }
        const body = tooltipBounds(popup.element());
        const style = getComputedStyle(popup.element());
        expect({
          width: style.outlineWidth,
          offset: style.outlineOffset,
          radius: style.borderRadius,
          color: style.outlineColor,
        }).toEqual(expectedOutline);
        expect(tailOffset(popup.element(), body)).toBeCloseTo(
          expectedTailOffset,
          1,
        );
        if (side === "top" && phase === "idle") {
          await page.screenshot({
            path: `.vitest/attachments/copy-tail-feedback-${mode}.png`,
            fullPage: false,
          });
        }
      }
    },
  );
  test.each(["simple", "default"] as const)(
    "returns %s copied feedback without a high-speed label jump",
    async (presentation) => {
      const example = (value: string) => (
        <div style={{ width: 280, margin: "80px auto" }}>
          {
            <ClipboardText
              variant={presentation}
              tooltip={{}}
              text="synthetic-return"
              textToCopy={value}
            />
          }
        </div>
      );
      const screen = await render(example("synthetic-first"));
      const button = screen.getByRole("button");
      await button.hover();
      const popup = screen.getByRole("tooltip");
      await expect.element(popup).toHaveAccessibleName("Copy to clipboard");
      const finish = () =>
        Promise.all(
          popup
            .element()
            .getAnimations({ subtree: true })
            .map((animation) => {
              animation.finish();
              return animation.finished;
            }),
        );
      await finish();
      await button.click();
      await expect.element(popup).toHaveAccessibleName("Copied!");
      await finish();
      // A value change resets feedback without waiting for the real timeout.
      await screen.rerender(example("synthetic-next"));
      await expect.element(popup).toHaveAccessibleName("Copy to clipboard");
      const label = popup
        .element()
        .querySelector('[data-slot="copy-feedback-label"]')!;
      await expect
        .poll(() => Boolean(animationFor(label, "transform")))
        .toBe(true);
      const animations = popup.element().getAnimations({ subtree: true });
      for (const animation of animations) animation.pause();
      const tops: number[] = [];
      for (let frame = 0; frame <= 12; frame++) {
        for (const animation of animations)
          animation.currentTime = (frame * 150) / 12;
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        );
        tops.push(label.getBoundingClientRect().top);
      }
      const height = label.getBoundingClientRect().height;
      expect(tops.at(-1)! - tops[0]).toBeCloseTo(height, 1);
      for (let frame = 1; frame < tops.length; frame++) {
        expect(tops[frame]).toBeGreaterThanOrEqual(tops[frame - 1] - 0.05);
        expect(tops[frame] - tops[frame - 1]).toBeLessThan(height * 0.22);
      }
      for (const animation of animations) animation.finish();
      await expectTooltipTail(popup.element());
    },
  );
  test.each([
    ["default", false],
    ["simple", false],
    ["default", true],
    ["simple", true],
  ] as const)(
    "freezes %s feedback on actual expiry, reopening during dismissal=%s",
    async (presentation, reopen) => {
      const screen = await render(dismissalExample(presentation));
      const button = screen.getByRole("button", {
        name: /^(Copy to clipboard|Copied!)$/,
      });
      await button.hover();
      const tooltip = screen.getByRole("tooltip");
      await expect.element(tooltip).toHaveAccessibleName("Copy to clipboard");
      await button.click();
      await expect.element(tooltip).toHaveAccessibleName("Copied!");
      const popup = tooltip.element();
      await Promise.all(
        popup
          .getAnimations({ subtree: true })
          .map((animation) => animation.finished),
      );
      const before = feedbackFrame(popup);
      const closing = pauseTooltipClosing(popup);
      await screen.getByRole("button", { name: "Other action" }).hover();
      const capture = await closing;
      expect(capture.feedback).toHaveLength(0);
      expect(capture.frame.width).toBeCloseTo(before.width, 1);
      expect(capture.frame.labels).toEqual(before.labels);
      expect(
        capture.native.some(
          (animation) =>
            animation instanceof CSSTransition &&
            animation.transitionProperty === "scale",
        ),
      ).toBe(true);
      expect(
        capture.native.some(
          (animation) =>
            animation instanceof CSSTransition &&
            animation.transitionProperty === "opacity",
        ),
      ).toBe(true);
      for (const animation of capture.native) {
        expect(animation.effect!.getTiming().duration).toBe(150);
      }
      if (reopen) {
        for (const animation of capture.native) animation.currentTime = 75;
        await button.hover();
        await expect.element(tooltip).toHaveAccessibleName("Copy to clipboard");
        expect(tooltip.element()).toBe(popup);
        await expect
          .poll(() => Boolean(animationFor(popup, "width")))
          .toBe(true);
        await Promise.allSettled(
          popup
            .getAnimations({ subtree: true })
            .map((animation) => animation.finished),
        );
        expect(feedbackFrame(popup).width).toBeGreaterThan(before.width);
        await expectTooltipTail(popup);
      } else {
        for (const animation of capture.native) animation.finish();
        await expect.poll(() => popup.isConnected).toBe(false);
        await button.hover();
        await expect.element(tooltip).toHaveAccessibleName("Copy to clipboard");
      }
    },
    6000,
  );
  test.each(["default", "simple"] as const)(
    "returns %s feedback on actual hovered expiry",
    async (presentation) => {
      const screen = await render(dismissalExample(presentation));
      const button = screen.getByRole("button", {
        name: /^(Copy to clipboard|Copied!)$/,
      });
      await button.hover();
      const tooltip = screen.getByRole("tooltip");
      await expect.element(tooltip).toHaveAccessibleName("Copy to clipboard");
      await button.click();
      await expect.element(tooltip).toHaveAccessibleName("Copied!");
      const popup = tooltip.element();
      const label = popup.querySelector('[data-slot="copy-feedback-label"]')!;
      await expect
        .poll(() => label.getAttribute("aria-hidden") !== "true", {
          timeout: 4000,
        })
        .toBe(true);
      expect(popup.hasAttribute("data-ending-style")).toBe(false);
      expect(animationFor(popup, "width")!.effect!.getTiming().duration).toBe(
        150,
      );
      expect(
        animationFor(label, "transform")!.effect!.getTiming().duration,
      ).toBe(150);
      await expect.element(tooltip).toHaveAccessibleName("Copy to clipboard");
    },
    6000,
  );
  test.each([
    ["default", 45],
    ["simple", 45],
    ["default", 105],
    ["simple", 105],
  ] as const)(
    "freezes interrupted %s feedback at %sms on Escape",
    async (presentation, time) => {
      const screen = await render(dismissalExample(presentation));
      const button = screen.getByRole("button", {
        name: /^(Copy to clipboard|Copied!)$/,
      });
      await button.hover();
      const tooltip = screen.getByRole("tooltip");
      await expect.element(tooltip).toHaveAccessibleName("Copy to clipboard");
      const popup = tooltip.element();
      await Promise.all(
        popup
          .getAnimations({ subtree: true })
          .map((animation) => animation.finished),
      );
      await button.click();
      await expect.element(tooltip).toHaveAccessibleName("Copied!");
      for (const animation of popup.getAnimations({ subtree: true })) {
        animation.pause();
        animation.currentTime = time;
      }
      const before = feedbackFrame(popup);
      const closing = pauseTooltipClosing(popup);
      await userEvent.keyboard("{Escape}");
      const capture = await closing;
      expect(capture.feedback).toHaveLength(0);
      expect(capture.frame.width).toBeCloseTo(before.width, 1);
      expect(capture.frame.labels).toEqual(before.labels);
      for (const animation of capture.native) animation.finish();
      await expect.poll(() => popup.isConnected).toBe(false);
    },
  );
  test("retargets an interrupted copy animation from its current frame", async () => {
    const screen = await render(
      <div style={{ width: 280, margin: "80px auto 0" }}>
        <ClipboardText
          variant="simple"
          tooltip={{}}
          text="synthetic-interrupted"
        />
      </div>,
    );
    const button = screen.getByRole("button");
    await button.hover();
    const popup = screen.getByRole("tooltip");
    await expect.element(popup).toHaveAccessibleName("Copy to clipboard");
    await Promise.all(
      popup
        .element()
        .getAnimations({ subtree: true })
        .map((animation) => animation.finished),
    );
    await button.click();
    await expect.element(popup).toHaveAccessibleName("Copied!");
    const surface = popup.element();
    const transition = () => animationFor(surface, "width");
    await expect.poll(() => Boolean(transition())).toBe(true);
    const animation = transition()!;
    for (const current of [
      ...popup.element().getAnimations({ subtree: true }),
      ...button.element().getAnimations({ subtree: true }),
    ]) {
      current.pause();
      current.currentTime = 75;
    }
    const before = tooltipBounds(surface).width;
    let finishCopy!: () => void;
    writeText.mockReturnValueOnce(
      new Promise<void>((resolve) => {
        finishCopy = resolve;
      }),
    );
    await button.click();
    await expect.element(popup).toHaveAccessibleName("Copy to clipboard");
    await expect
      .poll(() => Boolean(transition() && transition() !== animation))
      .toBe(true);
    const effect = transition()!.effect;
    if (!(effect instanceof KeyframeEffect))
      throw new Error("Expected a width keyframe effect");
    const start = Number.parseFloat(String(effect.getKeyframes()[0].width));
    expect(Math.abs(start - before)).toBeLessThan(0.5);
    finishCopy();
    await expect.element(popup).toHaveAccessibleName("Copied!");
    await Promise.all(
      popup
        .element()
        .getAnimations({ subtree: true })
        .map((current) => current.finished),
    );
    await expect.element(button).toHaveFocus();
    expect(writeText).toHaveBeenCalledTimes(2);
    await expectTooltipTail(popup.element());
  });
});
