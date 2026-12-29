// Stub Web Animations API for happy-dom (Base UI ScrollArea calls getAnimations).
if (!HTMLElement.prototype.getAnimations) {
  HTMLElement.prototype.getAnimations = () => [];
}

import {
  act,
  fireEvent,
  render,
  waitFor,
  within,
} from "@testing-library/react";
import { createRef, type ReactNode } from "react";
import { describe, expect, it, vi } from "vite-plus/test";
import { KumoPortalProvider } from "../../utils/portal-provider";
import { KumoLocaleProvider } from "../../utils/locale-provider";
import { DropdownMenu } from "../dropdown/dropdown";
import { Input } from "../input/input";
import {
  KUMO_LAYER_DIALOG_DEFAULT_VARIANTS,
  KUMO_LAYER_DIALOG_VARIANTS,
  LayerDialog,
} from "./layer-dialog";

function mockMatchMedia(desktop: boolean) {
  const original = window.matchMedia;
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: desktop && query.includes("min-width: 640px"),
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
  return () => {
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: original,
    });
  };
}

// The body viewport is a scroll container, so it clips anything painted
// outside its box. Inputs draw their border and focus ring as a box-shadow
// outside the element, so a first-child control needs top padding or the
// top of its outline is cut off. happy-dom has no layout, so assert the
// class contract that prevents the clip.
function renderBodyWithLeadingInput(desktop: boolean) {
  const restore = mockMatchMedia(desktop);
  const result = render(
    <LayerDialog.Root open>
      <LayerDialog.Content>
        <LayerDialog.Title>Search</LayerDialog.Title>
        <LayerDialog.Body>
          <Input aria-label="Search" placeholder="Search" />
        </LayerDialog.Body>
      </LayerDialog.Content>
    </LayerDialog.Root>,
  );

  const input = result.getByRole("textbox", { name: "Search" });
  const viewport = result
    .getByRole("dialog")
    .querySelector<HTMLElement>("[data-id$='-viewport'][style*='overflow']")!;
  const content = viewport.firstElementChild as HTMLElement;

  return {
    content,
    input,
    viewport,
    cleanup: () => {
      result.unmount();
      restore();
    },
  };
}

// Button variants share classes and differ by the inline emphasis token.
function emphasisToken(button: HTMLElement) {
  return button.style.getPropertyValue("--kumo-button-emphasis-gradient-end");
}

describe("LayerDialog", () => {
  it("exports its strict compound component slots", () => {
    expect(LayerDialog.Root).toBeDefined();
    expect(LayerDialog.Alert).toBeDefined();
    expect(LayerDialog.Content).toBeDefined();
    expect(LayerDialog.Title).toBeDefined();
    expect(LayerDialog.Description).toBeDefined();
    expect(LayerDialog.Body).toBeDefined();
    expect(LayerDialog.Separator).toBeDefined();
    expect(LayerDialog.Action).toBeDefined();
    expect(LayerDialog.Actions).toBeDefined();
  });

  it("renders a full-width body separator", () => {
    const { getByRole } = render(
      <LayerDialog.Root open>
        <LayerDialog.Content>
          <LayerDialog.Title>Sections</LayerDialog.Title>
          <LayerDialog.Body>
            <span>First</span>
            <LayerDialog.Separator />
            <span>Second</span>
          </LayerDialog.Body>
        </LayerDialog.Content>
      </LayerDialog.Root>,
    );

    const separator = getByRole("separator");
    expect(separator.className).toContain("-mx-4");
    expect(separator.className).toContain("sm:-mx-4.5");
    expect(separator.className).toContain("bg-kumo-hairline");
  });

  it("uses a larger constrained desktop width by default", () => {
    expect(KUMO_LAYER_DIALOG_DEFAULT_VARIANTS.size).toBe("base");
    expect(KUMO_LAYER_DIALOG_VARIANTS.size.base.classes).toBe("sm:max-w-xl");
    expect(Object.keys(KUMO_LAYER_DIALOG_VARIANTS.size)).toEqual([
      "sm",
      "base",
      "lg",
      "xl",
    ]);
  });

  it("derives the desktop height cap from viewport padding, not a hardcoded calc", () => {
    // Every alignment must reserve vertical padding on the viewport, and the
    // popup must fill that padded box. A hardcoded `calc(100dvh - Nrem)` on
    // the popup can drift from the alignment padding and overflow the screen.
    for (const config of Object.values(
      KUMO_LAYER_DIALOG_VARIANTS.verticalAlign,
    )) {
      expect(config.classes).toMatch(/sm:(py|pb)-\d/);
    }

    const { getByRole, unmount } = render(
      <LayerDialog.Root open>
        <LayerDialog.Content verticalAlign="top">
          <LayerDialog.Title>Tall</LayerDialog.Title>
          <LayerDialog.Body>Body</LayerDialog.Body>
        </LayerDialog.Content>
      </LayerDialog.Root>,
    );

    const popup = getByRole("dialog");
    const viewport = popup.parentElement!;
    expect(viewport.className).toContain("sm:pt-16");
    expect(viewport.className).toContain("sm:pb-6");
    expect(popup.className).toContain("sm:max-h-full");
    expect(popup.className).not.toMatch(/sm:max-h-\[calc/);
    expect(popup.firstElementChild?.className).toContain("sm:max-h-full");
    unmount();
  });

  it("falls back to default variants for unknown size and alignment", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const { getByRole } = render(
      <LayerDialog.Root open>
        <LayerDialog.Content
          size={"huge" as never}
          verticalAlign={"middle" as never}
        >
          <LayerDialog.Title>Fallback</LayerDialog.Title>
          <LayerDialog.Body>Body</LayerDialog.Body>
        </LayerDialog.Content>
      </LayerDialog.Root>,
    );

    expect(getByRole("dialog").className).toContain(
      KUMO_LAYER_DIALOG_VARIANTS.size.base.classes,
    );
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });

  it("rejects more than one description", () => {
    expect(() =>
      render(
        <LayerDialog.Root open>
          <LayerDialog.Content>
            <LayerDialog.Title>Title</LayerDialog.Title>
            <LayerDialog.Description>One</LayerDialog.Description>
            <LayerDialog.Description>Two</LayerDialog.Description>
            <LayerDialog.Body>Body</LayerDialog.Body>
          </LayerDialog.Content>
        </LayerDialog.Root>,
      ),
    ).toThrow("LayerDialog.Content requires");
  });

  it("requires explicit actions for alert dialogs", () => {
    expect(() =>
      render(
        <LayerDialog.Alert open>
          <LayerDialog.Content>
            <LayerDialog.Title>Delete resource</LayerDialog.Title>
            <LayerDialog.Body>This action cannot be undone.</LayerDialog.Body>
          </LayerDialog.Content>
        </LayerDialog.Alert>,
      ),
    ).toThrow("LayerDialog.Alert requires");
  });

  it("accepts a split primary action group for related alternate outcomes", () => {
    const { getByRole } = render(
      <LayerDialog.Root open>
        <LayerDialog.Content>
          <LayerDialog.Title>Save changes</LayerDialog.Title>
          <LayerDialog.Body>
            Review your changes before saving.
          </LayerDialog.Body>
          <LayerDialog.Actions>
            <LayerDialog.Action
              menu={[
                <DropdownMenu.Item key="draft">
                  Save as draft
                </DropdownMenu.Item>,
              ]}
              menuLabel="Save options"
            >
              Save and deploy
            </LayerDialog.Action>
          </LayerDialog.Actions>
        </LayerDialog.Content>
      </LayerDialog.Root>,
    );

    expect(getByRole("group", { name: "Save options" })).toBeDefined();
    const primary = getByRole("button", { name: "Save and deploy" });
    const menu = getByRole("button", { name: "Save options" });
    expect(primary.className).toContain("bg-(--kumo-button-emphasis-bg)");
    expect(menu.className).toContain("bg-(--kumo-button-emphasis-bg)");
    expect(
      primary.style.getPropertyValue("--kumo-button-emphasis-gradient-end"),
    ).toBe("var(--color-kumo-brand)");
    expect(
      menu.style.getPropertyValue("--kumo-button-emphasis-gradient-end"),
    ).toBe("var(--color-kumo-brand)");
  });

  it.each([
    { primaryDisabled: true, itemsDisabled: true, expected: true },
    { primaryDisabled: false, itemsDisabled: true, expected: false },
    { primaryDisabled: true, itemsDisabled: false, expected: false },
    { primaryDisabled: false, itemsDisabled: false, expected: false },
  ])(
    "disables the menu trigger only when the primary and every alternate action are disabled (primary: $primaryDisabled, items: $itemsDisabled)",
    ({ primaryDisabled, itemsDisabled, expected }) => {
      const { getByRole } = render(
        <LayerDialog.Root open>
          <LayerDialog.Content>
            <LayerDialog.Title>Save changes</LayerDialog.Title>
            <LayerDialog.Body>
              Review your changes before saving.
            </LayerDialog.Body>
            <LayerDialog.Actions>
              <LayerDialog.Action
                disabled={primaryDisabled}
                menu={[
                  <DropdownMenu.Item key="draft" disabled>
                    Save as draft
                  </DropdownMenu.Item>,
                  <DropdownMenu.Item key="copy" disabled={itemsDisabled}>
                    Save a copy
                  </DropdownMenu.Item>,
                ]}
                menuLabel="Save options"
              >
                Save and deploy
              </LayerDialog.Action>
            </LayerDialog.Actions>
          </LayerDialog.Content>
        </LayerDialog.Root>,
      );

      const trigger = getByRole("button", {
        name: "Save options",
      }) as HTMLButtonElement;
      expect(trigger.disabled).toBe(expected);
    },
  );

  it("uses Content's portal container for alternate action menus", async () => {
    const portalContainer = document.createElement("div");
    document.body.append(portalContainer);

    const { unmount } = render(
      <LayerDialog.Root open>
        <LayerDialog.Content container={portalContainer}>
          <LayerDialog.Title>Save changes</LayerDialog.Title>
          <LayerDialog.Body>
            Review your changes before saving.
          </LayerDialog.Body>
          <LayerDialog.Actions>
            <LayerDialog.Action
              menu={[
                <DropdownMenu.Item key="draft">
                  Save as draft
                </DropdownMenu.Item>,
              ]}
              menuLabel="Save options"
            >
              Save and deploy
            </LayerDialog.Action>
          </LayerDialog.Actions>
        </LayerDialog.Content>
      </LayerDialog.Root>,
    );

    fireEvent.click(
      within(portalContainer).getByRole("button", { name: "Save options" }),
    );

    await waitFor(() => {
      expect(
        within(portalContainer).getByRole("menuitem", {
          name: "Save as draft",
        }),
      ).toBeDefined();
    });

    unmount();
    portalContainer.remove();
  });

  it("matches a destructive action's variant in its menu trigger", () => {
    const { getByRole } = render(
      <LayerDialog.Alert open>
        <LayerDialog.Content>
          <LayerDialog.Title>Delete deployment</LayerDialog.Title>
          <LayerDialog.Body>This action cannot be undone.</LayerDialog.Body>
          <LayerDialog.Actions>
            <LayerDialog.Action
              menu={[
                <DropdownMenu.Item key="archive">
                  Archive instead
                </DropdownMenu.Item>,
              ]}
              menuLabel="More delete actions"
              variant="destructive"
            >
              Delete deployment
            </LayerDialog.Action>
          </LayerDialog.Actions>
        </LayerDialog.Content>
      </LayerDialog.Alert>,
    );

    const primary = getByRole("button", { name: "Delete deployment" });
    const menu = getByRole("button", { name: "More delete actions" });
    expect(
      primary.style.getPropertyValue("--kumo-button-emphasis-gradient-end"),
    ).toBe("var(--color-kumo-danger)");
    expect(
      menu.style.getPropertyValue("--kumo-button-emphasis-gradient-end"),
    ).toBe("var(--color-kumo-danger)");
  });

  it("uses the portal container from KumoPortalProvider", () => {
    const portalContainer = document.createElement("div");
    document.body.append(portalContainer);

    const { unmount } = render(
      <KumoPortalProvider container={portalContainer}>
        <LayerDialog.Root open>
          <LayerDialog.Content>
            <LayerDialog.Title>Portal title</LayerDialog.Title>
            <LayerDialog.Body>Portal body</LayerDialog.Body>
          </LayerDialog.Content>
        </LayerDialog.Root>
      </KumoPortalProvider>,
    );

    expect(within(portalContainer).getByText("Portal title")).toBeDefined();

    unmount();
    portalContainer.remove();
  });

  it("keeps alert dialogs modal when modal is false", () => {
    const outsideButton = document.createElement("button");
    document.body.append(outsideButton);

    const { unmount } = render(
      <LayerDialog.Alert open modal={false}>
        <LayerDialog.Content>
          <LayerDialog.Title>Delete resource</LayerDialog.Title>
          <LayerDialog.Body>This action cannot be undone.</LayerDialog.Body>
          <LayerDialog.Actions>
            <LayerDialog.Action>Delete</LayerDialog.Action>
          </LayerDialog.Actions>
        </LayerDialog.Content>
      </LayerDialog.Alert>,
    );

    expect(outsideButton.getAttribute("data-base-ui-inert")).toBe("");
    expect(outsideButton.getAttribute("aria-hidden")).toBe("true");

    unmount();
    outsideButton.remove();
  });

  it("defaults the alert dismissal label to Cancel", () => {
    const { getByRole, queryByRole } = render(
      <LayerDialog.Alert open>
        <LayerDialog.Content>
          <LayerDialog.Title>Delete resource</LayerDialog.Title>
          <LayerDialog.Body>This action cannot be undone.</LayerDialog.Body>
          <LayerDialog.Actions>
            <LayerDialog.Action>Delete</LayerDialog.Action>
          </LayerDialog.Actions>
        </LayerDialog.Content>
      </LayerDialog.Alert>,
    );

    expect(getByRole("button", { name: "Cancel" })).toBeDefined();
    expect(queryByRole("button", { name: "Close" })).toBeNull();
  });

  it("uses provider translations for generated dismissal copy", () => {
    const closeDialog = render(
      <KumoLocaleProvider
        translations={{ layerDialog: { close: "Fermer", cancel: "Annuler" } }}
      >
        <LayerDialog.Root open>
          <LayerDialog.Content>
            <LayerDialog.Title>Information</LayerDialog.Title>
            <LayerDialog.Body>Body</LayerDialog.Body>
          </LayerDialog.Content>
        </LayerDialog.Root>
      </KumoLocaleProvider>,
    );

    expect(closeDialog.getByRole("button", { name: "Fermer" })).toBeDefined();
    closeDialog.unmount();

    const alertDialog = render(
      <KumoLocaleProvider
        translations={{ layerDialog: { close: "Fermer", cancel: "Annuler" } }}
      >
        <LayerDialog.Alert open>
          <LayerDialog.Content>
            <LayerDialog.Title>Delete resource</LayerDialog.Title>
            <LayerDialog.Body>This action cannot be undone.</LayerDialog.Body>
            <LayerDialog.Actions>
              <LayerDialog.Action>Delete</LayerDialog.Action>
            </LayerDialog.Actions>
          </LayerDialog.Content>
        </LayerDialog.Alert>
      </KumoLocaleProvider>,
    );

    expect(alertDialog.getByRole("button", { name: "Annuler" })).toBeDefined();
  });

  it("lets explicit labels override provider translations", () => {
    const closeDialog = render(
      <KumoLocaleProvider
        translations={{ layerDialog: { close: "Fermer", cancel: "Annuler" } }}
      >
        <LayerDialog.Root open>
          <LayerDialog.Content closeLabel="Dismiss dialog">
            <LayerDialog.Title>Information</LayerDialog.Title>
            <LayerDialog.Body>Body</LayerDialog.Body>
          </LayerDialog.Content>
        </LayerDialog.Root>
      </KumoLocaleProvider>,
    );

    expect(
      closeDialog.getByRole("button", { name: "Dismiss dialog" }),
    ).toBeDefined();
    closeDialog.unmount();

    const actionsDialog = render(
      <KumoLocaleProvider
        translations={{ layerDialog: { close: "Fermer", cancel: "Annuler" } }}
      >
        <LayerDialog.Root open>
          <LayerDialog.Content>
            <LayerDialog.Title>Information</LayerDialog.Title>
            <LayerDialog.Body>Body</LayerDialog.Body>
            <LayerDialog.Actions dismissLabel="Keep editing">
              <LayerDialog.Action>Save</LayerDialog.Action>
            </LayerDialog.Actions>
          </LayerDialog.Content>
        </LayerDialog.Root>
      </KumoLocaleProvider>,
    );

    expect(
      actionsDialog.getByRole("button", { name: "Keep editing" }),
    ).toBeDefined();
  });

  it("rejects arbitrary extra footer controls", () => {
    expect(() =>
      render(
        <LayerDialog.Root open>
          <LayerDialog.Content>
            <LayerDialog.Title>Save changes</LayerDialog.Title>
            <LayerDialog.Body>
              Review your changes before saving.
            </LayerDialog.Body>
            <LayerDialog.Actions>
              <LayerDialog.Action>Save and deploy</LayerDialog.Action>
              <button type="button">Save as draft</button>
            </LayerDialog.Actions>
          </LayerDialog.Content>
        </LayerDialog.Root>,
      ),
    ).toThrow("exactly one direct LayerDialog.Action");
  });

  it("keeps the deprecated LayerDialog.Actions.Primary alias working", () => {
    expect(LayerDialog.Actions.Primary).toBe(LayerDialog.Action);

    const onClick = vi.fn();
    const { getByRole } = render(
      <LayerDialog.Root open>
        <LayerDialog.Content>
          <LayerDialog.Title>Save changes</LayerDialog.Title>
          <LayerDialog.Body>
            Review your changes before saving.
          </LayerDialog.Body>
          <LayerDialog.Actions>
            <LayerDialog.Actions.Primary onClick={onClick}>
              Save
            </LayerDialog.Actions.Primary>
          </LayerDialog.Actions>
        </LayerDialog.Content>
      </LayerDialog.Root>,
    );

    fireEvent.click(getByRole("button", { name: "Save" }));
    expect(onClick).toHaveBeenCalledOnce();
  });
});

describe("LayerDialog.Body edge clipping", () => {
  it.each([
    ["desktop", true],
    ["mobile", false],
  ])(
    "pads the top of the body so a leading input's ring is not clipped (%s)",
    (_layout, desktop) => {
      const { content, input, cleanup } = renderBodyWithLeadingInput(desktop);

      // Guard the premise: the input is the first thing rendered in the
      // scroll content (possibly inside the body's description wrapper) and
      // draws its border as a ring.
      let first = content.firstElementChild;
      while (first && first !== input && first.firstElementChild) {
        expect(first.previousElementSibling).toBeNull();
        first = first.firstElementChild;
      }
      expect(first).toBe(input);
      expect(input.className).toMatch(/(^|\s)ring(\s|$)/);
      // And the intended layout branch rendered.
      expect(content.className).toContain(desktop ? "px-4.5" : "px-4");

      // Any top padding of at least 0.5 (2px) covers the 1.5px focus ring.
      expect(content.className).toMatch(/(^|\s)(pt|py|p)-(0\.5|[1-9])/);
      expect(content.className).not.toMatch(/(^|\s)(pt|py|p)-0(\s|$)/);

      cleanup();
    },
  );

  it("does not mask the top or bottom edges of the body", () => {
    const { viewport, cleanup } = renderBodyWithLeadingInput(true);

    expect(viewport.className).not.toContain("mask-image");

    cleanup();
  });

  it("hides native scrollbars without Base UI's injected style", () => {
    // Base UI forces `overflow: scroll` on the viewport and hides the native
    // scrollbars only through a <style> it adds to <head> once per document.
    // Head-swapping client routers (Astro's ClientRouter) remove that style,
    // which shows empty scrollbar tracks wherever scrollbars are always
    // visible, so the viewport must carry Kumo's own rule.
    const { viewport, cleanup } = renderBodyWithLeadingInput(true);

    expect(viewport.style.overflow).toBe("scroll");
    expect(viewport.className).toMatch(/(^|\s)no-scrollbar(\s|$)/);

    cleanup();
  });
});

describe("LayerDialog focus", () => {
  it("focuses the popup by default and the initialFocus target when given", async () => {
    const inputRef = createRef<HTMLInputElement>();
    const dialog = (initialFocus?: typeof inputRef) => (
      <LayerDialog.Root open>
        <LayerDialog.Content initialFocus={initialFocus}>
          <LayerDialog.Title>Rename</LayerDialog.Title>
          <LayerDialog.Body>
            <button type="button">Help</button>
            <input ref={inputRef} aria-label="Name" />
          </LayerDialog.Body>
        </LayerDialog.Content>
      </LayerDialog.Root>
    );

    const first = render(dialog());
    await waitFor(() =>
      expect(document.activeElement).toBe(first.getByRole("dialog")),
    );
    first.unmount();

    const second = render(dialog(inputRef));
    await waitFor(() =>
      expect(document.activeElement).toBe(second.getByLabelText("Name")),
    );
  });

  it("moves focus to the finalFocus target when it closes", async () => {
    const targetRef = createRef<HTMLButtonElement>();
    const { getByRole, rerender } = render(
      <>
        <button ref={targetRef} type="button">
          Next step
        </button>
        <LayerDialog.Root open>
          <LayerDialog.Content finalFocus={targetRef}>
            <LayerDialog.Title>Saved</LayerDialog.Title>
            <LayerDialog.Body>Done.</LayerDialog.Body>
          </LayerDialog.Content>
        </LayerDialog.Root>
      </>,
    );
    await waitFor(() =>
      expect(document.activeElement).toBe(getByRole("dialog")),
    );

    rerender(
      <>
        <button ref={targetRef} type="button">
          Next step
        </button>
        <LayerDialog.Root open={false}>
          <LayerDialog.Content finalFocus={targetRef}>
            <LayerDialog.Title>Saved</LayerDialog.Title>
            <LayerDialog.Body>Done.</LayerDialog.Body>
          </LayerDialog.Content>
        </LayerDialog.Root>
      </>,
    );
    await waitFor(() => expect(document.activeElement).toBe(targetRef.current));
  });
});

describe("LayerDialog dismissal", () => {
  it("lets an alert close programmatically after its primary action", async () => {
    const actionsRef = { current: null as null | { close: () => void } };
    const onOpenChange = vi.fn();

    const { queryByRole } = render(
      <LayerDialog.Alert
        actionsRef={actionsRef as never}
        defaultOpen
        onOpenChange={onOpenChange}
      >
        <LayerDialog.Content>
          <LayerDialog.Title>Delete resource</LayerDialog.Title>
          <LayerDialog.Body>This action cannot be undone.</LayerDialog.Body>
          <LayerDialog.Actions>
            <LayerDialog.Action>Delete</LayerDialog.Action>
          </LayerDialog.Actions>
        </LayerDialog.Content>
      </LayerDialog.Alert>,
    );

    expect(queryByRole("alertdialog")).not.toBeNull();
    act(() => actionsRef.current?.close());

    expect(onOpenChange).toHaveBeenCalledWith(
      false,
      expect.objectContaining({ reason: "imperative-action" }),
    );
    await waitFor(() => expect(queryByRole("alertdialog")).toBeNull());
  });

  it("blocks user dismissal but not programmatic closes while dismissDisabled", () => {
    const actionsRef = { current: null as null | { close: () => void } };
    const onOpenChange = vi.fn();

    const { getByRole } = render(
      <LayerDialog.Root
        actionsRef={actionsRef as never}
        defaultOpen
        dismissDisabled
        onOpenChange={onOpenChange}
      >
        <LayerDialog.Content>
          <LayerDialog.Title>Saving</LayerDialog.Title>
          <LayerDialog.Body>Please wait.</LayerDialog.Body>
        </LayerDialog.Content>
      </LayerDialog.Root>,
    );

    fireEvent.keyDown(getByRole("dialog"), { key: "Escape" });
    expect(onOpenChange).not.toHaveBeenCalled();

    act(() => actionsRef.current?.close());
    expect(onOpenChange).toHaveBeenCalledWith(
      false,
      expect.objectContaining({ reason: "imperative-action" }),
    );
  });

  it("keeps nested dialogs distinct and renders a backdrop for each layer", () => {
    const initialBackdropCount = document.querySelectorAll(
      "[data-layer-dialog-backdrop]",
    ).length;
    const { getAllByRole, getByRole } = render(
      <LayerDialog.Alert open>
        <LayerDialog.Content>
          <LayerDialog.Title>Delete resource</LayerDialog.Title>
          <LayerDialog.Body>
            <LayerDialog.Root open>
              <LayerDialog.Content>
                <LayerDialog.Title>What gets deleted</LayerDialog.Title>
                <LayerDialog.Body>Everything.</LayerDialog.Body>
              </LayerDialog.Content>
            </LayerDialog.Root>
          </LayerDialog.Body>
          <LayerDialog.Actions>
            <LayerDialog.Action>Delete</LayerDialog.Action>
          </LayerDialog.Actions>
        </LayerDialog.Content>
      </LayerDialog.Alert>,
    );

    expect(getAllByRole("alertdialog", { hidden: true })).toHaveLength(1);
    expect(getByRole("dialog", { hidden: true })).toBeDefined();
    expect(getByRole("button", { hidden: true, name: "Close" })).toBeDefined();
    expect(
      document.querySelectorAll("[data-layer-dialog-backdrop]"),
    ).toHaveLength(initialBackdropCount + 2);
  });

  it("describes the popup with its Description slot when present", () => {
    const { getByRole } = render(
      <LayerDialog.Root open>
        <LayerDialog.Content>
          <LayerDialog.Title>Configure hostname</LayerDialog.Title>
          <LayerDialog.Description>
            Route requests to your Worker.
          </LayerDialog.Description>
          <LayerDialog.Body>Form fields</LayerDialog.Body>
        </LayerDialog.Content>
      </LayerDialog.Root>,
    );

    const popup = getByRole("dialog");
    const describedBy = popup.getAttribute("aria-describedby");
    expect(describedBy).toBeTruthy();
    const description = document.getElementById(describedBy!);
    expect(description?.textContent).toBe("Route requests to your Worker.");
    // The description lives in the title frame, beside the title, not in the
    // scrollable body.
    const title = document.getElementById(
      popup.getAttribute("aria-labelledby")!,
    );
    expect(title?.parentElement?.contains(description)).toBe(true);
  });

  it("condenses the description on scroll only when enough overflow survives", () => {
    const { getByRole } = render(
      <LayerDialog.Root open>
        <LayerDialog.Content>
          <LayerDialog.Title>Audit log</LayerDialog.Title>
          <LayerDialog.Description>Long list below.</LayerDialog.Description>
          <LayerDialog.Body>Entries</LayerDialog.Body>
        </LayerDialog.Content>
      </LayerDialog.Root>,
    );

    const popup = getByRole("dialog");
    const description = document.getElementById(
      popup.getAttribute("aria-describedby")!,
    )!;
    const collapsible = description.closest("[class*='grid-rows-']")!;
    const clip = collapsible.firstElementChild as HTMLElement;
    const viewport = popup.querySelector<HTMLElement>(
      "[data-id$='-viewport'][style*='overflow']",
    )!;

    // jsdom has no layout, so stub the geometry the scroll handler reads.
    const setGeometry = (
      scrollTop: number,
      scrollHeight: number,
      clientHeight: number,
    ) => {
      Object.defineProperty(viewport, "scrollTop", {
        configurable: true,
        value: scrollTop,
      });
      Object.defineProperty(viewport, "scrollHeight", {
        configurable: true,
        value: scrollHeight,
      });
      Object.defineProperty(viewport, "clientHeight", {
        configurable: true,
        value: clientHeight,
      });
    };
    Object.defineProperty(clip, "offsetHeight", {
      configurable: true,
      value: 24,
    });

    // Barely overflowing: collapsing a 24px description would leave only
    // 6px of scroll range, which clamps scrollTop under the threshold and
    // would re-expand the description in a loop. Stay expanded.
    setGeometry(40, 330, 300);
    fireEvent.scroll(viewport);
    expect(collapsible.className).toContain("grid-rows-[1fr]");
    expect(collapsible.hasAttribute("data-condensed")).toBe(false);

    // Plenty of overflow: condense, and keep the description in the DOM so
    // aria-describedby still resolves.
    setGeometry(40, 900, 300);
    fireEvent.scroll(viewport);
    expect(collapsible.className).toContain("grid-rows-[0fr]");
    expect(collapsible.getAttribute("data-condensed")).toBe("true");
    expect(popup.getAttribute("aria-describedby")).toBe(description.id);

    // Once condensed, any scroll past the threshold keeps it condensed even
    // if the measured clip height is now 0 mid-transition.
    Object.defineProperty(clip, "offsetHeight", {
      configurable: true,
      value: 0,
    });
    setGeometry(20, 900, 324);
    fireEvent.scroll(viewport);
    expect(collapsible.className).toContain("grid-rows-[0fr]");

    // Scrolling back to the top expands again.
    setGeometry(0, 900, 324);
    fireEvent.scroll(viewport);
    expect(collapsible.className).toContain("grid-rows-[1fr]");
  });

  it("keeps the primary action neutral unless destructive is requested", () => {
    const { getByRole, rerender } = render(
      <LayerDialog.Alert open>
        <LayerDialog.Content>
          <LayerDialog.Title>Deploy to production</LayerDialog.Title>
          <LayerDialog.Body>Traffic switches immediately.</LayerDialog.Body>
          <LayerDialog.Actions>
            <LayerDialog.Action>Deploy</LayerDialog.Action>
          </LayerDialog.Actions>
        </LayerDialog.Content>
      </LayerDialog.Alert>,
    );
    expect(emphasisToken(getByRole("button", { name: "Deploy" }))).toBe(
      "var(--color-kumo-brand)",
    );

    rerender(
      <LayerDialog.Alert open>
        <LayerDialog.Content>
          <LayerDialog.Title>Delete resource</LayerDialog.Title>
          <LayerDialog.Body>This cannot be undone.</LayerDialog.Body>
          <LayerDialog.Actions>
            <LayerDialog.Action variant="destructive">
              Delete
            </LayerDialog.Action>
          </LayerDialog.Actions>
        </LayerDialog.Content>
      </LayerDialog.Alert>,
    );
    expect(emphasisToken(getByRole("button", { name: "Delete" }))).toBe(
      "var(--color-kumo-danger)",
    );
  });

  it("takes translated text for the two strings it renders itself", () => {
    const { getByRole, rerender } = render(
      <LayerDialog.Root open>
        <LayerDialog.Content closeLabel="Dialog schließen">
          <LayerDialog.Title>Einstellungen</LayerDialog.Title>
          <LayerDialog.Body>Inhalt</LayerDialog.Body>
        </LayerDialog.Content>
      </LayerDialog.Root>,
    );
    expect(getByRole("button", { name: "Dialog schließen" })).toBeDefined();

    rerender(
      <LayerDialog.Alert open>
        <LayerDialog.Content>
          <LayerDialog.Title>Löschen</LayerDialog.Title>
          <LayerDialog.Body>Unwiderruflich.</LayerDialog.Body>
          <LayerDialog.Actions dismissLabel="Abbrechen">
            <LayerDialog.Action variant="destructive">
              Löschen
            </LayerDialog.Action>
          </LayerDialog.Actions>
        </LayerDialog.Content>
      </LayerDialog.Alert>,
    );
    expect(getByRole("button", { name: "Abbrechen" })).toBeDefined();
  });

  it("describes the popup with its body when no Description is given", () => {
    const { getByRole } = render(
      <LayerDialog.Alert open>
        <LayerDialog.Content>
          <LayerDialog.Title>Delete resource</LayerDialog.Title>
          <LayerDialog.Body>This action cannot be undone.</LayerDialog.Body>
          <LayerDialog.Actions>
            <LayerDialog.Action>Delete</LayerDialog.Action>
          </LayerDialog.Actions>
        </LayerDialog.Content>
      </LayerDialog.Alert>,
    );

    const popup = getByRole("alertdialog");
    const labelledBy = popup.getAttribute("aria-labelledby");
    const describedBy = popup.getAttribute("aria-describedby");
    expect(labelledBy).toBeTruthy();
    expect(describedBy).toBeTruthy();
    expect(document.getElementById(labelledBy!)?.textContent).toBe(
      "Delete resource",
    );
    expect(document.getElementById(describedBy!)?.textContent).toBe(
      "This action cannot be undone.",
    );
  });

  it("applies text-pretty to the dialog title", () => {
    const { getByRole } = render(
      <LayerDialog.Root open>
        <LayerDialog.Content>
          <LayerDialog.Title>
            Delete custom hostname configuration
          </LayerDialog.Title>
          <LayerDialog.Body>Body</LayerDialog.Body>
        </LayerDialog.Content>
      </LayerDialog.Root>,
    );

    const heading = getByRole("heading", {
      name: "Delete custom hostname configuration",
    });
    expect(heading.className).toContain("text-pretty");
  });
});

describe("LayerDialog mobile sheet", () => {
  it("uses a touch-sized close button on mobile sheets and sm on desktop", () => {
    const restoreMobile = mockMatchMedia(false);
    const mobile = render(
      <LayerDialog.Root open>
        <LayerDialog.Content>
          <LayerDialog.Title>Files</LayerDialog.Title>
          <LayerDialog.Body>List</LayerDialog.Body>
        </LayerDialog.Content>
      </LayerDialog.Root>,
    );
    const mobileClose = mobile.getByRole("button", { name: "Close" });
    expect(mobileClose.className).toContain("size-10");
    expect(mobileClose.className).not.toContain("size-6.5");
    mobile.unmount();
    restoreMobile();

    const restoreDesktop = mockMatchMedia(true);
    const desktop = render(
      <LayerDialog.Root open>
        <LayerDialog.Content>
          <LayerDialog.Title>Files</LayerDialog.Title>
          <LayerDialog.Body>List</LayerDialog.Body>
        </LayerDialog.Content>
      </LayerDialog.Root>,
    );
    const desktopClose = desktop.getByRole("button", { name: "Close" });
    expect(desktopClose.className).toContain("size-6.5");
    expect(desktopClose.className).not.toContain("size-10");
    desktop.unmount();
    restoreDesktop();
  });

  it("pads for the home-bar safe area and caps mobile sheet height at 85dvh", () => {
    const restore = mockMatchMedia(false);
    const { getByRole, unmount } = render(
      <LayerDialog.Root open>
        <LayerDialog.Content>
          <LayerDialog.Title>Switch branch</LayerDialog.Title>
          <LayerDialog.Body>Branches</LayerDialog.Body>
        </LayerDialog.Content>
      </LayerDialog.Root>,
    );

    const popup = getByRole("dialog");
    const sheetCard = popup.firstElementChild as HTMLElement;
    const handle = sheetCard.firstElementChild as HTMLElement;
    const scrollViewport = popup.querySelector<HTMLElement>(
      "[data-id$='-viewport'][style*='overflow']",
    )!;

    expect(popup.className).toContain("max-h-[85dvh]");
    expect(sheetCard.className).toContain("max-h-[85dvh]");
    expect(sheetCard.className).toContain(
      "max-sm:pb-[calc(0.375rem+env(safe-area-inset-bottom,0px))]",
    );
    expect(handle.className).toContain("shrink-0");
    expect(scrollViewport.className).toContain("min-h-0");
    expect(scrollViewport.style.overflow).toBe("scroll");

    unmount();
    restore();
  });
});

describe("LayerDialog.Content props", () => {
  function renderOpen(node: ReactNode, desktop = true) {
    const restore = mockMatchMedia(desktop);
    const result = render(node);
    return { ...result, restore };
  }

  it("shows an X and no footer without footer props", () => {
    const { getByRole, restore } = renderOpen(
      <LayerDialog.Root open>
        <LayerDialog.Content title="Shortcuts" description="Navigate faster.">
          Body
        </LayerDialog.Content>
      </LayerDialog.Root>,
    );

    expect(getByRole("dialog")).toBeTruthy();
    expect(getByRole("heading", { name: "Shortcuts" })).toBeTruthy();
    // The X has the accessible name "Close" and no visible text.
    expect(getByRole("button", { name: "Close" }).textContent).toBe("");
    restore();
  });

  it("keeps the header X visible when primaryAction is rendered, without a default footer Close", () => {
    const onClick = vi.fn();
    const { getByRole, restore } = renderOpen(
      <LayerDialog.Root open>
        <LayerDialog.Content
          title="Rename"
          primaryAction={{ label: "Save", onClick }}
        >
          <Input label="Name" />
        </LayerDialog.Content>
      </LayerDialog.Root>,
    );

    // getByRole throws on multiple matches, proving only the header X is named "Close".
    expect(getByRole("button", { name: "Close" }).textContent).toBe("");
    fireEvent.click(getByRole("button", { name: "Save" }));
    expect(onClick).toHaveBeenCalledOnce();
    restore();
  });

  it("renders secondaryAction on the left before primaryAction, and supports button handlers", () => {
    const onBack = vi.fn();
    const onNext = vi.fn();
    const onOpenChange = vi.fn();
    const { getByRole, restore } = renderOpen(
      <LayerDialog.Root open onOpenChange={onOpenChange}>
        <LayerDialog.Content
          title="Step 2"
          secondaryAction={{ label: "Back", onClick: onBack }}
          primaryAction={{ label: "Next", onClick: onNext }}
        >
          Body
        </LayerDialog.Content>
      </LayerDialog.Root>,
    );

    const back = getByRole("button", { name: "Back" });
    const next = getByRole("button", { name: "Next" });
    expect(getByRole("button", { name: "Close" }).textContent).toBe("");
    expect(back.className).not.toContain("--kumo-button-emphasis-bg");
    expect(next.className).toContain("--kumo-button-emphasis-bg");
    expect(
      back.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    fireEvent.click(back);
    expect(onBack).toHaveBeenCalledOnce();
    expect(onOpenChange).not.toHaveBeenCalled();

    fireEvent.click(next);
    expect(onNext).toHaveBeenCalledOnce();
    restore();
  });

  it("supports primaryAction with type close, hides the header X, and runs onClick before closing", () => {
    const onClick = vi.fn();
    const onOpenChange = vi.fn();
    const { getByRole, queryByRole, restore } = renderOpen(
      <LayerDialog.Root open onOpenChange={onOpenChange}>
        <LayerDialog.Content
          title="Welcome"
          primaryAction={{ label: "Got it", type: "close", onClick }}
        >
          Body
        </LayerDialog.Content>
      </LayerDialog.Root>,
    );

    expect(queryByRole("button", { name: "Close" })).toBeNull();
    const gotIt = getByRole("button", { name: "Got it" });
    expect(gotIt.className).toContain("--kumo-button-emphasis-bg");
    fireEvent.click(gotIt);
    expect(onClick).toHaveBeenCalledOnce();
    expect(onOpenChange).toHaveBeenCalledWith(false, expect.anything());
    restore();
  });

  it("supports secondaryAction with type close alone, hides the header X, and runs onClick before closing", () => {
    const onClick = vi.fn();
    const onOpenChange = vi.fn();
    const { getByRole, queryByRole, restore } = renderOpen(
      <LayerDialog.Root open onOpenChange={onOpenChange}>
        <LayerDialog.Content
          title="Secure your account"
          secondaryAction={{
            label: "Remind me later",
            type: "close",
            onClick,
          }}
        >
          Body
        </LayerDialog.Content>
      </LayerDialog.Root>,
    );

    expect(queryByRole("button", { name: "Close" })).toBeNull();
    const remind = getByRole("button", { name: "Remind me later" });
    expect(remind.className).not.toContain("--kumo-button-emphasis-bg");
    fireEvent.click(remind);
    expect(onClick).toHaveBeenCalledOnce();
    expect(onOpenChange).toHaveBeenCalledWith(false, expect.anything());
    restore();
  });

  it("renders secondaryAction type link with new-tab cue and primaryAction type close, hiding the header X", () => {
    const { getByRole, queryByRole, restore } = renderOpen(
      <LayerDialog.Root open>
        <LayerDialog.Content
          title="Configure DNSSEC"
          secondaryAction={{
            label: "Learn more",
            type: "link",
            href: "https://example.com",
            target: "_blank",
          }}
          primaryAction={{ label: "Got it", type: "close" }}
        >
          Body
        </LayerDialog.Content>
      </LayerDialog.Root>,
    );

    expect(queryByRole("button", { name: "Close" })).toBeNull();
    const link = getByRole("link", { name: /Learn more/ });
    const gotIt = getByRole("button", { name: "Got it" });
    expect(link.getAttribute("href")).toBe("https://example.com");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener");
    expect(link.hasAttribute("data-kumo-new-tab-icon")).toBe(true);
    expect(link.textContent).toContain("opens in a new tab");
    expect(
      link.compareDocumentPosition(gotIt) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    restore();
  });

  it("renders data menu items on primaryAction, including links, and hides the header X with a closing secondaryAction", () => {
    const onDraft = vi.fn();
    const { getByRole, queryByRole, restore } = renderOpen(
      <LayerDialog.Root open>
        <LayerDialog.Content
          title="Edit release notes"
          secondaryAction={{ label: "Cancel", type: "close" }}
          primaryAction={{
            label: "Publish",
            menuLabel: "Publish options",
            menu: [
              { label: "Save as draft", onClick: onDraft },
              { label: "Preview", href: "/preview" },
            ],
          }}
        >
          Body
        </LayerDialog.Content>
      </LayerDialog.Root>,
    );

    expect(queryByRole("button", { name: "Close" })).toBeNull();
    fireEvent.click(getByRole("button", { name: "Publish options" }));
    expect(
      getByRole("menuitem", { name: "Preview" }).getAttribute("href"),
    ).toBe("/preview");
    fireEvent.click(getByRole("menuitem", { name: "Save as draft" }));
    expect(onDraft).toHaveBeenCalledOnce();
    restore();
  });

  it("hides the header X in AlertContent, allows description without body, and defaults secondaryAction to Cancel", () => {
    const { getByRole, queryByRole, restore } = renderOpen(
      <LayerDialog.Alert open>
        <LayerDialog.AlertContent
          title="Promote build?"
          description="Traffic switches immediately."
          primaryAction={{ label: "Promote" }}
        />
      </LayerDialog.Alert>,
    );

    const dialog = getByRole("alertdialog");
    expect(dialog.getAttribute("aria-describedby")).toBeTruthy();
    expect(queryByRole("button", { name: "Close" })).toBeNull();
    expect(getByRole("button", { name: "Cancel" })).toBeTruthy();
    restore();
  });

  it("allows AlertContent to customize the close label via secondaryAction and closes on click", () => {
    const onOpenChange = vi.fn();
    const { getByRole, queryByRole, restore } = renderOpen(
      <LayerDialog.Alert open onOpenChange={onOpenChange}>
        <LayerDialog.AlertContent
          title="Delete billing-api?"
          description="This cannot be undone."
          secondaryAction={{ label: "Keep editing" }}
          primaryAction={{ label: "Delete", variant: "destructive" }}
        />
      </LayerDialog.Alert>,
    );

    expect(queryByRole("button", { name: "Close" })).toBeNull();
    expect(queryByRole("button", { name: "Cancel" })).toBeNull();
    fireEvent.click(getByRole("button", { name: "Keep editing" }));
    expect(onOpenChange).toHaveBeenCalledWith(false, expect.anything());
    restore();
  });

  it("renders a navigating primaryAction as a link in AlertContent", () => {
    const { getByRole, restore } = renderOpen(
      <LayerDialog.Alert open>
        <LayerDialog.AlertContent
          title="Finish setup"
          description="Verify your nameservers."
          primaryAction={{
            label: "Go to domains",
            type: "link",
            href: "/domains",
          }}
        />
      </LayerDialog.Alert>,
    );

    expect(
      getByRole("link", { name: "Go to domains" }).getAttribute("href"),
    ).toBe("/domains");
    restore();
  });

  it("forwards name and aria-describedby on button and link actions", () => {
    const buttonDialog = renderOpen(
      <LayerDialog.Root open>
        <LayerDialog.Content
          title="Delete record"
          secondaryAction={{
            label: "Reset",
            "aria-describedby": "reset-notice",
          }}
          primaryAction={{
            label: "Delete",
            type: "submit",
            form: "delete-form",
            name: "confirm-delete",
            "aria-describedby": "permission-notice",
          }}
        >
          <p id="permission-notice">You need edit permission.</p>
          <p id="reset-notice">Resets the draft values.</p>
        </LayerDialog.Content>
      </LayerDialog.Root>,
    );

    const submit = buttonDialog.getByRole("button", { name: "Delete" });
    expect(submit.getAttribute("type")).toBe("submit");
    expect(submit.getAttribute("form")).toBe("delete-form");
    expect(submit.getAttribute("name")).toBe("confirm-delete");
    expect(submit.getAttribute("aria-describedby")).toBe("permission-notice");
    expect(
      buttonDialog
        .getByRole("button", { name: "Reset" })
        .getAttribute("aria-describedby"),
    ).toBe("reset-notice");
    buttonDialog.unmount();
    buttonDialog.restore();

    const linkDialog = renderOpen(
      <LayerDialog.Root open>
        <LayerDialog.Content
          title="Quota limit reached"
          secondaryAction={{
            label: "View quota docs",
            type: "link",
            href: "/docs/quotas",
            "aria-describedby": "quota-docs-hint",
          }}
          primaryAction={{
            label: "Upgrade plan",
            type: "link",
            href: "/billing",
            disabled: true,
            "aria-describedby": "quota-notice",
          }}
        >
          <p id="quota-notice">Ask an account admin to upgrade.</p>
          <p id="quota-docs-hint">Opens quota documentation.</p>
        </LayerDialog.Content>
      </LayerDialog.Root>,
    );

    expect(
      linkDialog
        .getByRole("link", { name: "View quota docs" })
        .getAttribute("aria-describedby"),
    ).toBe("quota-docs-hint");
    expect(
      linkDialog
        .getByRole("button", { name: "Upgrade plan" })
        .getAttribute("aria-describedby"),
    ).toBe("quota-notice");
    linkDialog.unmount();
    linkDialog.restore();
  });

  it("takes a primaryAction that only sometimes closes the dialog", () => {
    const footer = (done: boolean) => (
      <LayerDialog.Root open>
        <LayerDialog.Content
          title="Create Worker"
          description="Name your Worker."
          primaryAction={
            done
              ? { label: "Done", type: "close" }
              : { label: "Create", onClick: vi.fn() }
          }
        />
      </LayerDialog.Root>
    );
    const { getByRole, queryByRole, rerender, restore } = renderOpen(
      footer(false),
    );
    expect(getByRole("button", { name: "Close" })).toBeTruthy();
    rerender(footer(true));
    expect(getByRole("button", { name: "Done" })).toBeTruthy();
    expect(queryByRole("button", { name: "Close" })).toBeNull();
    restore();
  });

  it("stays open as the same dialog when each step has its own Content", () => {
    const onOpenChange = vi.fn();
    const steps = (done: boolean) => (
      <LayerDialog.Root open onOpenChange={onOpenChange}>
        {done ? (
          <LayerDialog.Content
            title="Worker created"
            description="Your Worker is live."
            primaryAction={{ label: "Done", type: "close" }}
          />
        ) : (
          <LayerDialog.Content
            title="Create Worker"
            secondaryAction={{ label: "Cancel", type: "close" }}
            primaryAction={{ label: "Create", onClick: vi.fn() }}
          >
            <Input label="Name" />
          </LayerDialog.Content>
        )}
      </LayerDialog.Root>
    );
    const { getByRole, queryByRole, rerender, restore } = renderOpen(
      steps(false),
    );
    const popup = getByRole("dialog", { name: "Create Worker" });

    rerender(steps(true));
    expect(getByRole("dialog", { name: "Worker created" })).toBe(popup);
    expect(queryByRole("button", { name: "Cancel" })).toBeNull();
    expect(onOpenChange).not.toHaveBeenCalled();
    fireEvent.click(getByRole("button", { name: "Done" }));
    expect(onOpenChange).toHaveBeenCalledWith(false, expect.anything());
    restore();
  });

  describe("invalid shapes don't compile, and warn in development", () => {
    function renderWarning(node: ReactNode) {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const { getByRole, queryByRole, restore } = renderOpen(node);
      const messages = warn.mock.calls.map((call) => String(call[0]));
      warn.mockRestore();
      return { getByRole, queryByRole, messages, restore };
    }

    it("only takes the action props it lists", () => {
      const { restore } = renderWarning(
        <LayerDialog.Root open>
          <LayerDialog.Content
            title="Save"
            primaryAction={{
              label: "Save",
              // @ts-expect-error: no style, className or other button props
              style: { color: "red" },
            }}
          >
            Body
          </LayerDialog.Content>
        </LayerDialog.Root>,
      );
      restore();
    });

    it("takes menu items as data, not elements", () => {
      const { restore } = renderWarning(
        <LayerDialog.Root open>
          <LayerDialog.Content
            title="Save"
            primaryAction={{
              label: "Save",
              // @ts-expect-error: menu items are { label, onClick } or { label, href }
              menu: [<DropdownMenu.Item key="draft">Draft</DropdownMenu.Item>],
            }}
          >
            Body
          </LayerDialog.Content>
        </LayerDialog.Root>,
      );
      restore();
    });

    it("renders a title-only dialog when there's neither description nor body", () => {
      const { getByRole, messages, restore } = renderWarning(
        <LayerDialog.Root open>
          {/* @ts-expect-error: a description or body is required */}
          <LayerDialog.Content title="Empty" />
        </LayerDialog.Root>,
      );
      expect(getByRole("heading", { name: "Empty" })).toBeTruthy();
      expect(messages.join("\n")).toContain(
        "needs a description, body content, or both",
      );
      restore();
    });

    it("warns and drops the duplicate secondary close when both slots have type close", () => {
      const { getByRole, queryByRole, messages, restore } = renderWarning(
        <LayerDialog.Root open>
          {/* @ts-expect-error: both slots cannot have type "close" */}
          <LayerDialog.Content
            title="Welcome"
            secondaryAction={{ label: "Dismiss", type: "close" }}
            primaryAction={{ label: "Got it", type: "close" }}
          >
            Body
          </LayerDialog.Content>
        </LayerDialog.Root>,
      );
      expect(getByRole("button", { name: "Got it" })).toBeTruthy();
      expect(queryByRole("button", { name: "Dismiss" })).toBeNull();
      expect(queryByRole("button", { name: "Close" })).toBeNull();
      expect(messages.join("\n")).toContain("two close actions");
      restore();
    });

    it("rules out a closing secondaryAction when primaryAction might close", () => {
      const done = false as boolean;
      const { messages, restore } = renderWarning(
        <LayerDialog.Root open>
          {/* @ts-expect-error: both slots could have type "close" */}
          <LayerDialog.Content
            title="Create Worker"
            description="Name your Worker."
            secondaryAction={{ label: "Cancel", type: "close" }}
            primaryAction={
              done ? { label: "Done", type: "close" } : { label: "Create" }
            }
          />
        </LayerDialog.Root>,
      );
      expect(messages).toEqual([]);
      restore();
    });

    it("requires primaryAction in AlertContent, and keeps Cancel when it's missing", () => {
      const { getByRole, messages, restore } = renderWarning(
        <LayerDialog.Alert open>
          {/* @ts-expect-error: AlertContent requires primaryAction */}
          <LayerDialog.AlertContent
            title="Heads up"
            description="Something happened."
          />
        </LayerDialog.Alert>,
      );
      expect(getByRole("button", { name: "Cancel" })).toBeTruthy();
      expect(messages.join("\n")).toContain(
        "LayerDialog.Alert requires a primaryAction",
      );
      restore();
    });

    it("rules out type close on AlertContent primaryAction and keeps Cancel as the only close control", () => {
      const onOpenChange = vi.fn();
      const { getByRole, queryByRole, messages, restore } = renderWarning(
        <LayerDialog.Alert open onOpenChange={onOpenChange}>
          <LayerDialog.AlertContent
            title="Heads up"
            description="Something happened."
            // @ts-expect-error: AlertContent primaryAction cannot have type "close"
            primaryAction={{ label: "Got it", type: "close" }}
          />
        </LayerDialog.Alert>,
      );
      expect(messages.join("\n")).toContain('cannot have type "close"');
      expect(queryByRole("button", { name: "Close" })).toBeNull();
      fireEvent.click(getByRole("button", { name: "Got it" }));
      expect(onOpenChange).not.toHaveBeenCalled();
      fireEvent.click(getByRole("button", { name: "Cancel" }));
      expect(onOpenChange).toHaveBeenCalledWith(false, expect.anything());
      restore();
    });

    it("restricts AlertContent secondaryAction to label only, and keeps it closing at runtime", () => {
      const onOpenChange = vi.fn();
      const onSecondary = vi.fn();
      const { getByRole, messages, restore } = renderWarning(
        <LayerDialog.Alert open onOpenChange={onOpenChange}>
          <LayerDialog.AlertContent
            title="Delete Worker"
            description="This cannot be undone."
            secondaryAction={{
              label: "Keep editing",
              // @ts-expect-error: AlertContent secondaryAction cannot set type
              type: "button",
              // @ts-expect-error: AlertContent secondaryAction cannot set onClick
              onClick: onSecondary,
              // @ts-expect-error: AlertContent secondaryAction cannot set aria-describedby
              "aria-describedby": "notice",
            }}
            primaryAction={{ label: "Delete", variant: "destructive" }}
          />
        </LayerDialog.Alert>,
      );
      expect(messages.join("\n")).toContain("only accepts a label");
      fireEvent.click(getByRole("button", { name: "Keep editing" }));
      expect(onSecondary).not.toHaveBeenCalled();
      expect(onOpenChange).toHaveBeenCalledWith(false, expect.anything());
      restore();
    });

    it("rules out closeLabel on AlertContent", () => {
      const { restore } = renderWarning(
        <LayerDialog.Alert open>
          <LayerDialog.AlertContent
            title="Delete Worker"
            description="This cannot be undone."
            // @ts-expect-error: AlertContent has no header X
            closeLabel="Dismiss"
            primaryAction={{ label: "Delete", variant: "destructive" }}
          />
        </LayerDialog.Alert>,
      );
      restore();
    });

    it("throws for props-based Content inside an Alert, even while it's closed", () => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      expect(() =>
        render(
          <LayerDialog.Alert>
            <LayerDialog.Content
              title="Delete Worker"
              description="This cannot be undone."
              secondaryAction={{ label: "Archive instead", onClick: vi.fn() }}
              primaryAction={{ label: "Delete" }}
            />
          </LayerDialog.Alert>,
        ),
      ).toThrow("Replace LayerDialog.Content with LayerDialog.AlertContent");
      error.mockRestore();
    });

    it("throws for AlertContent inside a Root", () => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      expect(() =>
        render(
          <LayerDialog.Root>
            <LayerDialog.AlertContent
              title="Delete Worker"
              description="This cannot be undone."
              primaryAction={{ label: "Delete" }}
            />
          </LayerDialog.Root>,
        ),
      ).toThrow("LayerDialog.Root takes LayerDialog.Content");
      error.mockRestore();
    });

    it("allows props-based Content in a Root nested in an Alert", () => {
      const { getByRole, messages, restore } = renderWarning(
        <LayerDialog.Alert open>
          <LayerDialog.AlertContent
            title="Delete Worker"
            primaryAction={{ label: "Delete" }}
          >
            <LayerDialog.Root open>
              <LayerDialog.Content title="What gets deleted">
                Everything.
              </LayerDialog.Content>
            </LayerDialog.Root>
          </LayerDialog.AlertContent>
        </LayerDialog.Alert>,
      );
      expect(getByRole("dialog", { name: "What gets deleted" })).toBeTruthy();
      expect(messages).toEqual([]);
      restore();
    });

    it("warns when props are mixed with slot children", () => {
      const { messages, restore } = renderWarning(
        <LayerDialog.Root open>
          <LayerDialog.Content title="Mixed">
            <LayerDialog.Body>Body</LayerDialog.Body>
          </LayerDialog.Content>
        </LayerDialog.Root>,
      );
      expect(messages.join("\n")).toContain("not both");
      restore();
    });
  });
});
