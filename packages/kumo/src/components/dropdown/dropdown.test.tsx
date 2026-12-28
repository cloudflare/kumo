import { forwardRef, version } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { CopyIcon, GearIcon } from "@phosphor-icons/react";
import { DropdownMenu } from "./dropdown";
import { LinkProvider, type RouterLinkProps } from "../../utils/link-provider";

function renderMenu(children: React.ReactNode) {
  return render(
    <DropdownMenu open>
      <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
      <DropdownMenu.Content>{children}</DropdownMenu.Content>
    </DropdownMenu>,
  );
}

function part(name: string) {
  const el = document.querySelector(`[data-kumo-part="${name}"]`);
  expect(el).toBeTruthy();
  return el as HTMLElement;
}

describe("DropdownMenu", () => {
  describe("row styling", () => {
    it("uses the same highlight colour, radius and state for every row", () => {
      renderMenu(
        <>
          <DropdownMenu.Item>Item</DropdownMenu.Item>
          <DropdownMenu.LinkItem href="/x">Link</DropdownMenu.LinkItem>
          <DropdownMenu.CheckboxItem>Checkbox</DropdownMenu.CheckboxItem>
          <DropdownMenu.RadioGroup value="a">
            <DropdownMenu.RadioItem value="a">Radio</DropdownMenu.RadioItem>
          </DropdownMenu.RadioGroup>
          <DropdownMenu.Sub>
            <DropdownMenu.SubTrigger>More</DropdownMenu.SubTrigger>
          </DropdownMenu.Sub>
        </>,
      );

      for (const name of [
        "item",
        "link-item",
        "checkbox-item",
        "radio-item",
        "submenu-trigger",
      ]) {
        const classes = part(name).className.split(" ");
        expect(classes, name).toContain("data-highlighted:bg-kumo-tint");
        expect(classes, name).toContain("rounded-md");
        expect(classes, name).toContain("gap-2");
        expect(
          classes.filter((c) => /^(focus:)?bg-|^data-highlighted:bg-/.test(c)),
          name,
        ).toEqual(["data-highlighted:bg-kumo-tint"]);
      }
    });

    it("keeps the danger highlight on danger items", () => {
      renderMenu(
        <DropdownMenu.Item variant="danger">Delete</DropdownMenu.Item>,
      );
      const classes = part("item").className.split(" ");
      expect(classes).toContain("data-highlighted:bg-kumo-danger/5");
      expect(classes).not.toContain("data-highlighted:bg-kumo-tint");
    });
  });

  describe("Content alignment", () => {
    it("aligns to the end by default, accepts overrides, and keeps submenus at start", () => {
      const { unmount } = render(
        <DropdownMenu open>
          <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
          <DropdownMenu.Content>
            <DropdownMenu.Sub open>
              <DropdownMenu.SubTrigger>More</DropdownMenu.SubTrigger>
              <DropdownMenu.SubContent>
                <DropdownMenu.Item>Nested</DropdownMenu.Item>
              </DropdownMenu.SubContent>
            </DropdownMenu.Sub>
          </DropdownMenu.Content>
        </DropdownMenu>,
      );
      const [menu, submenu] = document.querySelectorAll(
        '[data-kumo-part="positioner"]',
      );
      expect(menu.getAttribute("data-align")).toBe("end");
      expect(submenu.getAttribute("data-align")).toBe("start");
      unmount();

      render(
        <DropdownMenu open>
          <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
          <DropdownMenu.Content align="start">
            <DropdownMenu.Item>Item</DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu>,
      );
      expect(part("positioner").getAttribute("data-align")).toBe("start");
    });
  });

  describe("SubTrigger", () => {
    it("stays highlighted while its submenu is open", () => {
      render(
        <DropdownMenu open>
          <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
          <DropdownMenu.Content>
            <DropdownMenu.Sub open>
              <DropdownMenu.SubTrigger>More</DropdownMenu.SubTrigger>
              <DropdownMenu.SubContent>
                <DropdownMenu.Item>Nested</DropdownMenu.Item>
              </DropdownMenu.SubContent>
            </DropdownMenu.Sub>
          </DropdownMenu.Content>
        </DropdownMenu>,
      );

      const trigger = part("submenu-trigger");
      expect(trigger.hasAttribute("data-popup-open")).toBe(true);
      expect(trigger.className).toContain("data-popup-open:bg-kumo-tint");
      expect(trigger.className).not.toContain("data-[state=open]");
      expect(screen.getByText("Nested")).toBeTruthy();
    });

    it("accepts a Phosphor icon component", () => {
      renderMenu(
        <DropdownMenu.Sub>
          <DropdownMenu.SubTrigger icon={GearIcon}>
            More
          </DropdownMenu.SubTrigger>
        </DropdownMenu.Sub>,
      );
      const svg = part("submenu-trigger").querySelector("svg");
      expect(svg?.getAttribute("class")).toContain("h-4 w-4");
    });

    it("accepts an icon element", () => {
      renderMenu(
        <DropdownMenu.Sub>
          <DropdownMenu.SubTrigger icon={<span data-testid="custom-icon" />}>
            More
          </DropdownMenu.SubTrigger>
        </DropdownMenu.Sub>,
      );
      expect(screen.getByTestId("custom-icon").className).toContain("h-4 w-4");
    });

    // React Flight (RSC) can deliver an element prop as a lazy reference whose
    // resolved value is an element, not a component (#891).
    it.skipIf(version.startsWith("18."))(
      "accepts an icon element delivered as an RSC lazy reference",
      () => {
        const lazyElement = {
          $$typeof: Symbol.for("react.lazy"),
          _payload: <span data-testid="custom-icon" />,
          _init: (payload: React.ReactElement) => payload,
        } as unknown as React.ReactNode;

        renderMenu(
          <DropdownMenu.Item icon={lazyElement}>Item</DropdownMenu.Item>,
        );
        expect(screen.getByTestId("custom-icon").className).toContain(
          "h-4 w-4",
        );
      },
    );
  });

  describe("icon spacing", () => {
    it("spaces component and element icons the same way via the row gap", () => {
      renderMenu(
        <>
          <DropdownMenu.Item icon={CopyIcon}>Component</DropdownMenu.Item>
          <DropdownMenu.LinkItem
            href="/x"
            icon={
              <span data-testid="element-icon" className="text-kumo-danger" />
            }
          >
            Element
          </DropdownMenu.LinkItem>
        </>,
      );

      const componentIcon = part("item").querySelector("svg");
      const elementIcon = screen.getByTestId("element-icon");

      for (const icon of [componentIcon, elementIcon]) {
        const classes = (icon?.getAttribute("class") ?? "").split(" ");
        expect(classes).toEqual(expect.arrayContaining(["h-4", "w-4"]));
        expect(classes).not.toContain("mr-2");
        // Both icon types sit in the same non-shrinking slot.
        const slot = icon?.parentElement;
        expect(slot?.dataset.kumoPart).toBe("icon");
        expect(slot?.className).toContain("shrink-0");
        expect(slot?.className).not.toContain("mr-2");
      }
      // Custom classes on element icons are preserved.
      expect(elementIcon.className).toContain("text-kumo-danger");
    });
  });

  describe("auto inset", () => {
    it("wraps icons in an icon slot and gives every row the auto-inset rule", () => {
      renderMenu(
        <>
          <DropdownMenu.Group>
            <DropdownMenu.Label>Actions</DropdownMenu.Label>
          </DropdownMenu.Group>
          <DropdownMenu.Item icon={CopyIcon}>Copy</DropdownMenu.Item>
          <DropdownMenu.Item>Move</DropdownMenu.Item>
          <DropdownMenu.Sub>
            <DropdownMenu.SubTrigger>More</DropdownMenu.SubTrigger>
          </DropdownMenu.Sub>
        </>,
      );

      const autoInset =
        "group-has-[[data-kumo-part=icon]]/menu:not-has-[[data-kumo-part=icon]]:pl-8";
      expect(screen.getByRole("menu").className).toContain("group/menu");
      expect(screen.getByText("Actions").className).toContain(autoInset);
      for (const name of ["item", "submenu-trigger"]) {
        expect(part(name).className).toContain(autoInset);
      }

      const copy = screen.getByRole("menuitem", { name: "Copy" });
      const slot = copy.querySelector('[data-kumo-part="icon"]');
      expect(slot?.querySelector("svg")).toBeTruthy();
      expect(
        screen
          .getByRole("menuitem", { name: "Move" })
          .querySelector('[data-kumo-part="icon"]'),
      ).toBeNull();
    });
  });

  describe("popup", () => {
    it("animates with Base UI's starting and ending style attributes", () => {
      renderMenu(<DropdownMenu.Item>Item</DropdownMenu.Item>);
      const classes = screen.getByRole("menu").className.split(" ");
      expect(classes).toEqual(
        expect.arrayContaining([
          "origin-(--transform-origin)",
          "data-starting-style:opacity-0",
          "data-ending-style:opacity-0",
          "data-instant:duration-0",
          // Base UI focuses the popup when the pointer leaves the items.
          "outline-hidden",
        ]),
      );
      expect(classes.some((c) => c.includes("data-[state="))).toBe(false);
    });

    it("can be composed from Portal, Positioner and Popup", () => {
      render(
        <DropdownMenu open>
          <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Positioner className="custom-positioner">
              <DropdownMenu.Popup className="custom-popup">
                <DropdownMenu.Item>Item</DropdownMenu.Item>
              </DropdownMenu.Popup>
            </DropdownMenu.Positioner>
          </DropdownMenu.Portal>
        </DropdownMenu>,
      );

      expect(part("positioner").className).toContain("custom-positioner");
      const popup = screen.getByRole("menu");
      expect(popup.dataset.kumoPart).toBe("popup");
      expect(popup.className).toContain("custom-popup");
      expect(popup.className).toContain("bg-kumo-control");
      expect(screen.getByRole("menuitem", { name: "Item" })).toBeTruthy();
    });
  });
});

const RouterLink = forwardRef<HTMLAnchorElement, RouterLinkProps>(
  function RouterLink(props, ref) {
    // oxlint-disable-next-line anchor-has-content
    return <a ref={ref} data-router="" {...props} />;
  },
);

describe("DropdownMenu.LinkItem with LinkProvider", () => {
  it("renders internal hrefs through the router with href", () => {
    render(
      <LinkProvider router={RouterLink}>
        <DropdownMenu open>
          <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
          <DropdownMenu.Content>
            <DropdownMenu.LinkItem href="/settings">
              Settings
            </DropdownMenu.LinkItem>
          </DropdownMenu.Content>
        </DropdownMenu>
      </LinkProvider>,
    );

    const link = screen.getByText("Settings").closest("a");
    expect(link?.hasAttribute("data-router")).toBe(true);
    expect(link?.getAttribute("href")).toBe("/settings");
    expect(link?.getAttribute("data-kumo-part")).toBe("link-item");
  });

  it("applies the new-tab policy to external hrefs", () => {
    render(
      <LinkProvider router={RouterLink} externalLinks="new-tab">
        <DropdownMenu open>
          <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
          <DropdownMenu.Content>
            <DropdownMenu.LinkItem href="https://developers.cloudflare.com">
              Docs
            </DropdownMenu.LinkItem>
          </DropdownMenu.Content>
        </DropdownMenu>
      </LinkProvider>,
    );

    const link = screen.getByText("Docs").closest("a");
    expect(link?.hasAttribute("data-router")).toBe(false);
    expect(link?.getAttribute("target")).toBe("_blank");
    expect(link?.getAttribute("rel")).toBe("noopener");
    expect(link?.textContent).toContain("(opens in a new tab)");
  });

  it("closes the menu when a link item is clicked", () => {
    const onOpenChange = vi.fn();
    render(
      <LinkProvider router={RouterLink}>
        <DropdownMenu defaultOpen onOpenChange={onOpenChange}>
          <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
          <DropdownMenu.Content>
            <DropdownMenu.LinkItem
              href="/settings"
              onClick={(event) => event.preventDefault()}
            >
              Settings
            </DropdownMenu.LinkItem>
          </DropdownMenu.Content>
        </DropdownMenu>
      </LinkProvider>,
    );

    fireEvent.click(screen.getByRole("menuitem", { name: "Settings" }));

    expect(onOpenChange).toHaveBeenCalledWith(false, expect.anything());
  });

  it("keeps the menu open when closeOnClick is false", () => {
    const onOpenChange = vi.fn();
    render(
      <DropdownMenu defaultOpen onOpenChange={onOpenChange}>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Content>
          <DropdownMenu.LinkItem
            href="/settings"
            closeOnClick={false}
            onClick={(event) => event.preventDefault()}
          >
            Settings
          </DropdownMenu.LinkItem>
        </DropdownMenu.Content>
      </DropdownMenu>,
    );

    fireEvent.click(screen.getByRole("menuitem", { name: "Settings" }));

    expect(onOpenChange).not.toHaveBeenCalled();
  });
});
