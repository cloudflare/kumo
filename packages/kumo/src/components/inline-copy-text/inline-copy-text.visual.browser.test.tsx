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
import { InlineCopyText } from "./inline-copy-text";
import { Button } from "../button/button";
import { TooltipProvider } from "../tooltip/tooltip";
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
function dismissalExample(_presentation: "inline") {
  return (
    <div style={{ padding: 80 }}>
      {
        <InlineCopyText presentation="tooltip">
          synthetic-dismissal
        </InlineCopyText>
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
  test.each(["icon", "tooltip"] as const)(
    "keeps %s triggers content-sized in a stretching grid",
    async (presentation) => {
      const screen = await render(
        <div style={{ display: "grid", width: 300, margin: "80px auto" }}>
          <InlineCopyText presentation={presentation}>
            synthetic-anchor
          </InlineCopyText>
        </div>,
      );
      const button = screen.getByRole("button");
      const text = screen.getByText("synthetic-anchor").element();
      expect(button.element().getBoundingClientRect().width).toBeLessThan(250);
      if (presentation === "tooltip") {
        expect(button.element().getBoundingClientRect().width).toBeCloseTo(
          text.getBoundingClientRect().width,
          1,
        );
        await button.hover();
        const popup = screen.getByRole("tooltip");
        await expect
          .poll(() => {
            const bubble = popup.element().getBoundingClientRect();
            const label = text.getBoundingClientRect();
            return Math.abs(
              bubble.left + bubble.width / 2 - label.left - label.width / 2,
            );
          })
          .toBeLessThan(1.5);
      }
    },
  );
  test.each(["light", "dark"])(
    "shares currentColor between inline text and both icons in %s mode",
    async (mode) => {
      document.documentElement.setAttribute("data-mode", mode);
      const variants = [
        { variant: "body" },
        { variant: "secondary" },
        { variant: "success" },
        { variant: "error" },
        { variant: "mono" },
        { variant: "mono-secondary" },
      ] as const;
      const screen = await render(
        <div className="grid gap-4 text-kumo-danger">
          {variants.map((props) => (
            <InlineCopyText key={props.variant} {...props}>
              {`synthetic-${props.variant}`}
            </InlineCopyText>
          ))}
          <InlineCopyText variant="secondary" className="text-kumo-danger">
            synthetic-custom
          </InlineCopyText>
        </div>,
      );
      for (const name of [
        ...variants.map((props) => props.variant),
        "custom",
      ]) {
        const text = screen
          .getByText(`synthetic-${name}`, { exact: true })
          .element();
        const button = text.closest("button")!;
        const expectColors = () => {
          const color = getComputedStyle(text).color;
          const copy = button.querySelector(
            '[data-slot="copy-feedback-copy"] svg',
          )!;
          const check = button.querySelector(
            '[data-slot="copy-feedback-check"] svg',
          )!;
          expect(getComputedStyle(copy).color).toBe(color);
          expect(getComputedStyle(copy.querySelector("path")!).stroke).toBe(
            color,
          );
          expect(getComputedStyle(check).color).toBe(color);
          expect(getComputedStyle(check.querySelector("path")!).fill).toBe(
            color,
          );
        };
        expectColors();
        await userEvent.hover(button);
        expectColors();
        await userEvent.click(button);
        expectColors();
      }
    },
  );
  test.each([
    { variant: "mono-secondary" },
    { variant: "mono-secondary", size: "lg" },
    { variant: "mono" },
    { variant: "mono", size: "lg" },
    { variant: "body", size: "xs" },
    { variant: "body", size: "sm" },
    { variant: "body", size: "base" },
    { variant: "body", size: "lg" },
  ] as const)(
    "optically sizes both inline icons for $variant ($size)",
    async (props) => {
      const screen = await render(
        <InlineCopyText {...props}>synthetic-inline-size</InlineCopyText>,
      );
      const button = screen.getByRole("button");
      const text = screen.getByText("synthetic-inline-size").element();
      const fontSize = Number.parseFloat(getComputedStyle(text).fontSize);
      const iconSize =
        fontSize +
        (props.variant === "mono" || props.variant === "mono-secondary"
          ? 2
          : 1);
      await button.hover();
      const copy = button
        .element()
        .querySelector('[data-slot="copy-feedback-copy"] svg')!
        .getBoundingClientRect();
      expect(copy.width).toBeCloseTo(iconSize, 1);
      expect(copy.height).toBeCloseTo(iconSize, 1);
      await button.click();
      await expect.element(button).toHaveAccessibleName("Copied!");
      const check = button
        .element()
        .querySelector('[data-slot="copy-feedback-check"] svg')!
        .getBoundingClientRect();
      expect(check.width).toBeCloseTo(iconSize, 1);
      expect(check.height).toBeCloseTo(iconSize, 1);
    },
  );
  test.each([
    { variant: "mono-secondary" },
    { variant: "body", size: "lg" },
  ] as const)(
    "slides inline icons vertically in both directions without moving $variant text",
    async (props) => {
      const screen = await render(
        <InlineCopyText {...props}>synthetic-inline-motion</InlineCopyText>,
      );
      const button = screen.getByRole("button");
      await button.hover();
      await Promise.all(
        button
          .element()
          .getAnimations({ subtree: true })
          .map((animation) => animation.finished),
      );
      const copy = button
        .element()
        .querySelector<HTMLElement>('[data-slot="copy-feedback-copy"]')!;
      const check = button
        .element()
        .querySelector<HTMLElement>('[data-slot="copy-feedback-check"]')!;
      const slot = copy.parentElement!;
      const initialSlot = slot.getBoundingClientRect();
      const text = screen.getByText("synthetic-inline-motion").element();
      const initialText = text.getBoundingClientRect();
      const sample = async (direction: "up" | "down") => {
        await expect
          .poll(() =>
            copy
              .getAnimations()
              .some(
                (animation) =>
                  animation instanceof CSSTransition &&
                  animation.transitionProperty === "translate",
              ),
          )
          .toBe(true);
        const animations = [copy, check].flatMap((layer) =>
          layer.getAnimations(),
        );
        expect(
          animations.every(
            (animation) =>
              animation instanceof CSSTransition &&
              ["translate", "opacity"].includes(animation.transitionProperty),
          ),
        ).toBe(true);
        for (const animation of animations) {
          expect(animation.effect!.getTiming().duration).toBe(150);
          animation.pause();
        }
        const positions: number[][] = [];
        for (const time of [0, 75, 150]) {
          for (const animation of animations) animation.currentTime = time;
          const bounds = slot.getBoundingClientRect();
          expect(bounds.width).toBeCloseTo(initialSlot.width, 1);
          expect(bounds.height).toBeCloseTo(initialSlot.height, 1);
          expect(text.getBoundingClientRect().left).toBeCloseTo(
            initialText.left,
            1,
          );
          expect(text.getBoundingClientRect().width).toBeCloseTo(
            initialText.width,
            1,
          );
          const layers = [copy, check].map((layer) =>
            layer.getBoundingClientRect(),
          );
          for (const layer of layers)
            expect(layer.left).toBeCloseTo(initialSlot.left, 1);
          positions.push(layers.map((layer) => layer.top));
        }
        for (const index of [0, 1]) {
          if (direction === "up") {
            expect(positions[0][index]).toBeGreaterThan(positions[1][index]);
            expect(positions[1][index]).toBeGreaterThan(positions[2][index]);
          } else {
            expect(positions[0][index]).toBeLessThan(positions[1][index]);
            expect(positions[1][index]).toBeLessThan(positions[2][index]);
          }
        }
        for (const animation of animations) animation.finish();
      };
      await button.click();
      await expect.element(button).toHaveAccessibleName("Copied!");
      await sample("up");
      await expect.element(button).toHaveAccessibleName("Copy to clipboard");
      await sample("down");
    },
  );
  test("updates inline icons immediately for keyboard copying", async () => {
    const screen = await render(
      <InlineCopyText>synthetic-keyboard-icons</InlineCopyText>,
    );
    const button = screen.getByRole("button");
    button.element().focus();
    await Promise.all(
      button
        .element()
        .getAnimations({ subtree: true })
        .map((animation) => animation.finished),
    );
    await userEvent.keyboard("{Enter}");
    await expect.element(button).toHaveAccessibleName("Copied!");
    for (const name of ["copy", "check"]) {
      const layer = button
        .element()
        .querySelector(`[data-slot="copy-feedback-${name}"]`)!;
      expect(getComputedStyle(layer).transitionProperty).toBe("none");
      expect(layer.getAnimations()).toHaveLength(0);
    }
    await expect.element(button).toHaveFocus();
  });
  test("does not report pending writes as success and pins icon-free copied feedback after leaving", async () => {
    let resolve!: () => void;
    writeText.mockReturnValueOnce(
      new Promise<void>((accept) => {
        resolve = accept;
      }),
    );
    const screen = await render(
      <div style={{ padding: 80 }}>
        <InlineCopyText
          presentation="tooltip"
          value={longValue}
          variant="body"
          className="max-w-48"
        >
          synthetic-resource
        </InlineCopyText>
        <Button>Other action</Button>
      </div>,
    );
    const button = screen.getByRole("button", {
      name: /^(Copy to clipboard|Copied!)$/,
    });
    const bounds = button.element().getBoundingClientRect();
    expect(button.element().querySelector("svg")).toBeNull();
    await button.hover();
    const tooltip = screen.getByRole("tooltip");
    await expect.element(tooltip).toHaveAccessibleName("Copy to clipboard");
    await expectTooltipTail(tooltip.element());
    await button.click();
    expect(writeText).toHaveBeenCalledOnce();
    expect(writeText).toHaveBeenCalledWith(longValue);
    expect(button.element().getAttribute("aria-label")).toBe(
      "Copy to clipboard",
    );
    resolve();
    await expect.element(tooltip).toHaveAccessibleName("Copied!");
    await screen.getByRole("button", { name: "Other action" }).hover();
    await expect.element(tooltip).toBeVisible();
    expect(button.element().querySelector("svg")).toBeNull();
    expect(button.element().getBoundingClientRect().width).toBe(bounds.width);
    expect(button.element().getBoundingClientRect().height).toBe(bounds.height);
    await userEvent.keyboard("{Escape}");
    await expect.element(tooltip).not.toBeInTheDocument();
  });
  test.each(["inline"] as const)(
    "preserves the native %s tooltip scale/fade on pointer open and close",
    async (_presentation) => {
      const screen = await render(
        <div style={{ padding: 100 }}>
          {
            <InlineCopyText presentation="tooltip">
              synthetic-animation-id
            </InlineCopyText>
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
  test.each(["inline"] as const)(
    "opens %s on keyboard focus and copies instantly without moving focus",
    async (_presentation) => {
      const screen = await render(
        <div style={{ padding: 80 }}>
          {
            <InlineCopyText presentation="tooltip" variant="body">
              synthetic-keyboard-id
            </InlineCopyText>
          }
          <Button>Next action</Button>
        </div>,
      );
      const button = screen.getByRole("button", {
        name: /^(Copy to clipboard|Copied!)$/,
      });
      await userEvent.tab();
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
  test.each(["inline"] as const)(
    "hands off %s copied feedback to neighboring tooltips without another hover delay",
    async (_presentation) => {
      const screen = await render(
        <TooltipProvider delay={1000}>
          <div className="flex items-center gap-4" style={{ padding: 100 }}>
            {
              <InlineCopyText presentation="tooltip">
                synthetic-grouped-id
              </InlineCopyText>
            }
            <Button title="External action">External action</Button>
          </div>
        </TooltipProvider>,
      );
      const copy = screen.getByRole("button", { name: "Copy to clipboard" });
      const destinations = ["External action"];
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
  test("expires pinned feedback while keeping the text geometry stable", async () => {
    const screen = await render(
      <div style={{ padding: 80 }}>
        <InlineCopyText presentation="tooltip" variant="body">
          synthetic-expiring-id
        </InlineCopyText>
        <Button>Other action</Button>
      </div>,
    );
    const button = screen.getByRole("button", {
      name: /^(Copy to clipboard|Copied!)$/,
    });
    const width = button.element().getBoundingClientRect().width;
    await button.hover();
    await button.click();
    const tooltip = screen.getByRole("tooltip");
    await expect.element(tooltip).toHaveAccessibleName("Copied!");
    await screen.getByRole("button", { name: "Other action" }).hover();
    await expect.element(tooltip).toBeVisible();
    await expect.element(tooltip).not.toBeInTheDocument();
    expect(button.element().getBoundingClientRect().width).toBe(width);
  }, 5000);
  test("wraps long translated tooltip labels within a narrow viewport", async () => {
    await page.viewport(320, 720);
    const copiedLabel =
      "The resource identifier was copied. You can paste it into the configuration.";
    const screen = await render(
      <div style={{ padding: "80px 40px" }}>
        <InlineCopyText
          presentation="tooltip"
          variant="body"
          labels={{
            copyAction:
              "Copy this resource identifier to the clipboard for later reference",
            copied: copiedLabel,
          }}
        >
          synthetic-id
        </InlineCopyText>
      </div>,
    );
    const button = screen.getByRole("button");
    await button.hover();
    const tooltip = screen.getByRole("tooltip");
    await expect.element(tooltip).toBeVisible();
    await button.click();
    await expect.element(tooltip).toHaveAccessibleName(copiedLabel);
    await expectTooltipTail(tooltip.element());
    const popup = tooltip.element();
    await Promise.all(
      popup
        .getAnimations({ subtree: true })
        .map((animation) => animation.finished),
    );
    const bounds = tooltipBounds(popup);
    expect(bounds.left).toBeGreaterThanOrEqual(0);
    expect(bounds.right).toBeLessThanOrEqual(320);
    const viewport = popup.querySelector(
      '[data-slot="copy-feedback-viewport"]',
    )!;
    expect(viewport.scrollWidth).toBeLessThanOrEqual(viewport.clientWidth);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      document.documentElement.clientWidth,
    );
    await page.screenshot({
      path: ".vitest/attachments/copy-tooltip-320-light.png",
    });
  });
  test.each([
    ["inline", "grows"],
    ["inline", "shrinks"],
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
            <InlineCopyText
              presentation="tooltip"
              variant="body"
              labels={{ copyAction: copyLabel, copied: copiedLabel }}
            >
              synthetic-id
            </InlineCopyText>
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
  test.each(["inline"] as const)(
    "returns %s copied feedback without a high-speed label jump",
    async (_presentation) => {
      const example = (value: string) => (
        <div style={{ width: 280, margin: "80px auto" }}>
          {
            <InlineCopyText presentation="tooltip" value={value}>
              synthetic-return
            </InlineCopyText>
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
    ["inline", false],
    ["inline", true],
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
  test.each(["inline"] as const)(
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
    ["inline", 45],
    ["inline", 105],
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
});
