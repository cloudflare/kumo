import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import { render } from "vitest-browser-react";
import { LayerDialog } from "./layer-dialog";
import { Button } from "../button/button";

afterEach(async () => {
  document.documentElement.removeAttribute("data-mode");
  document.documentElement.style.removeProperty("font-size");
  await page.viewport(1280, 720);
});

describe("LayerDialog dismiss-only footer in a real browser", () => {
  test.each([
    [1024, "light", false],
    [1024, "dark", true],
    [390, "light", false],
    [390, "dark", true],
    [320, "light", true],
  ] as const)(
    "aligns controls and contains keyboard focus at %spx in %s mode (link: %s)",
    async (width, mode, withLink) => {
      await page.viewport(width, 720);
      document.documentElement.setAttribute("data-mode", mode);
      const onOpenChange = vi.fn();
      const screen = await render(
        <LayerDialog.Root onOpenChange={onOpenChange}>
          <LayerDialog.Trigger render={<Button />}>Open</LayerDialog.Trigger>
          <LayerDialog.Content>
            <LayerDialog.Title>Explore features</LayerDialog.Title>
            <LayerDialog.Body>
              <div style={{ height: 1200 }}>Long content</div>
            </LayerDialog.Body>
            <LayerDialog.Actions dismissLabel="Got it">
              {withLink ? (
                <LayerDialog.Link
                  href="/docs"
                  onClick={(event) => event.preventDefault()}
                >
                  Learn more
                </LayerDialog.Link>
              ) : null}
            </LayerDialog.Actions>
          </LayerDialog.Content>
        </LayerDialog.Root>,
      );
      const trigger = screen.getByRole("button", { name: "Open" });
      await trigger.click();
      const dismiss = screen.getByRole("button", { name: "Got it" });
      await expect.element(dismiss).toBeVisible();
      const dialog = screen.getByRole("dialog").element();
      // Wait for the bottom-sheet entry transform before checking geometry.
      await Promise.all(
        dialog.getAnimations().map((animation) => animation.finished),
      );
      await expect
        .poll(() => dialog.getBoundingClientRect().bottom)
        .toBeLessThanOrEqual(720);
      expect(dialog.querySelectorAll("button")).toHaveLength(1);
      const footer = dismiss.element().parentElement!;
      const bounds = footer.getBoundingClientRect();
      expect(
        Math.abs(
          dismiss.element().getBoundingClientRect().right - bounds.right,
        ),
      ).toBeLessThan(1);
      expect(bounds.bottom).toBeLessThanOrEqual(720);
      expect(footer.scrollWidth).toBe(footer.clientWidth);

      if (withLink) {
        const link = screen.getByRole("link", { name: "Learn more" });
        expect(
          Math.abs(link.element().getBoundingClientRect().left - bounds.left),
        ).toBeLessThan(1);
        await link.click();
        expect(onOpenChange).toHaveBeenCalledTimes(1); // Opening only.
        await expect.element(link).toHaveFocus();
        await userEvent.tab();
        await expect.element(dismiss).toHaveFocus();
        await userEvent.tab();
        expect(dialog.contains(document.activeElement)).toBe(true);
        await userEvent.tab();
        await expect.element(link).toHaveFocus();
        await userEvent.tab({ shift: true });
        expect(dialog.contains(document.activeElement)).toBe(true);
        await userEvent.tab({ shift: true });
        await expect.element(dismiss).toHaveFocus();
      }

      const scrollViewport = dialog.querySelector<HTMLElement>(
        "[data-id$='-viewport'][style*='overflow']",
      )!;
      scrollViewport.scrollTop = scrollViewport.scrollHeight;
      await expect.poll(() => scrollViewport.scrollTop).toBeGreaterThan(0);
      expect(footer.getBoundingClientRect().bottom).toBe(bounds.bottom);
      await dismiss.click();
      expect(onOpenChange).toHaveBeenLastCalledWith(
        false,
        expect.objectContaining({ reason: "close-press" }),
      );
      await expect.element(trigger).toHaveFocus();
    },
  );

  test.each([
    [1024, "light"],
    [320, "dark"],
  ] as const)(
    "wraps long translations at %spx in %s mode with enlarged text",
    async (width, mode) => {
      await page.viewport(width, 720);
      document.documentElement.setAttribute("data-mode", mode);
      document.documentElement.style.fontSize = "32px";
      const screen = await render(
        <LayerDialog.Root defaultOpen>
          <LayerDialog.Content>
            <LayerDialog.Title>Feature information</LayerDialog.Title>
            <LayerDialog.Body>Review the available features.</LayerDialog.Body>
            <LayerDialog.Actions dismissLabel="Close this information and remind me about these features another time">
              <LayerDialog.Link href="/docs">
                Read documentation about the latest available features and
                configuration options
              </LayerDialog.Link>
            </LayerDialog.Actions>
          </LayerDialog.Content>
        </LayerDialog.Root>,
      );
      const link = screen.getByRole("link").element();
      const dismiss = screen.getByRole("button").element();
      const footer = dismiss.parentElement!;
      await expect
        .poll(() => link.getBoundingClientRect().width)
        .toBeGreaterThan(0);
      for (const element of [link, dismiss, footer]) {
        expect(element.scrollWidth).toBeLessThanOrEqual(
          element.clientWidth + 1,
        );
        const bounds = element.getBoundingClientRect();
        expect(bounds.left).toBeGreaterThanOrEqual(0);
        expect(bounds.right).toBeLessThanOrEqual(width);
      }
      expect(link.getBoundingClientRect().height).toBeGreaterThanOrEqual(36);
      expect(dismiss.getBoundingClientRect().height).toBeGreaterThanOrEqual(36);
      expect(link.getBoundingClientRect().bottom).toBeLessThanOrEqual(
        dismiss.getBoundingClientRect().top,
      );
      await expect
        .poll(() => footer.getBoundingClientRect().bottom)
        .toBeLessThanOrEqual(720);
    },
  );
});
