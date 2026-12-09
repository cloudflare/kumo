import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { CopyIcon, GearIcon } from "@phosphor-icons/react";
import { ContextMenu } from "./context-menu";
import { DropdownMenu } from "../dropdown";

function renderMenu(children: React.ReactNode) {
  return render(
    <ContextMenu open>
      <ContextMenu.Trigger>Right-click area</ContextMenu.Trigger>
      <ContextMenu.Content>{children}</ContextMenu.Content>
    </ContextMenu>,
  );
}

function part(name: string) {
  const el = document.querySelector(`[data-kumo-part="${name}"]`);
  expect(el).toBeTruthy();
  return el as HTMLElement;
}

describe("ContextMenu", () => {
  it("opens on right-click (contextmenu event) and invokes item onClick", () => {
    const onDuplicate = vi.fn();
    render(
      <ContextMenu>
        <ContextMenu.Trigger>Right-click here</ContextMenu.Trigger>
        <ContextMenu.Content>
          <ContextMenu.Item onClick={onDuplicate}>Duplicate</ContextMenu.Item>
        </ContextMenu.Content>
      </ContextMenu>,
    );

    expect(screen.queryByRole("menu")).toBeNull();
    fireEvent.contextMenu(screen.getByText("Right-click here"));

    const item = screen.getByRole("menuitem", { name: "Duplicate" });
    expect(item).toBeTruthy();
    fireEvent.click(item);
    expect(onDuplicate).toHaveBeenCalledTimes(1);
  });

  it("shares identical popup, row, separator, label, and shortcut classes with DropdownMenu", () => {
    const { unmount } = render(
      <DropdownMenu open>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Content>
          <DropdownMenu.Group>
            <DropdownMenu.Label>Actions</DropdownMenu.Label>
            <DropdownMenu.Item icon={CopyIcon}>
              Copy
              <DropdownMenu.Shortcut>⌘C</DropdownMenu.Shortcut>
            </DropdownMenu.Item>
            <DropdownMenu.LinkItem href="/x">Link</DropdownMenu.LinkItem>
            <DropdownMenu.CheckboxItem checked>
              Checkbox
            </DropdownMenu.CheckboxItem>
            <DropdownMenu.RadioGroup value="a">
              <DropdownMenu.RadioItem value="a">Radio</DropdownMenu.RadioItem>
            </DropdownMenu.RadioGroup>
            <DropdownMenu.Sub>
              <DropdownMenu.SubTrigger icon={GearIcon}>
                More
              </DropdownMenu.SubTrigger>
            </DropdownMenu.Sub>
            <DropdownMenu.Separator />
            <DropdownMenu.Item variant="danger">Delete</DropdownMenu.Item>
          </DropdownMenu.Group>
        </DropdownMenu.Content>
      </DropdownMenu>,
    );

    const dropdownClasses = {
      popup: screen.getByRole("menu").className,
      label: screen.getByText("Actions").className,
      item: screen.getByRole("menuitem", { name: /Copy/ }).className,
      dangerItem: screen.getByRole("menuitem", { name: "Delete" }).className,
      linkItem: part("link-item").className,
      checkboxItem: part("checkbox-item").className,
      radioItem: part("radio-item").className,
      subTrigger: part("submenu-trigger").className,
      separator: screen.getByRole("separator").className,
      shortcut: screen.getByText("⌘C").className,
    };
    unmount();

    renderMenu(
      <ContextMenu.Group>
        <ContextMenu.Label>Actions</ContextMenu.Label>
        <ContextMenu.Item icon={CopyIcon}>
          Copy
          <ContextMenu.Shortcut>⌘C</ContextMenu.Shortcut>
        </ContextMenu.Item>
        <ContextMenu.LinkItem href="/x">Link</ContextMenu.LinkItem>
        <ContextMenu.CheckboxItem checked>Checkbox</ContextMenu.CheckboxItem>
        <ContextMenu.RadioGroup value="a">
          <ContextMenu.RadioItem value="a">Radio</ContextMenu.RadioItem>
        </ContextMenu.RadioGroup>
        <ContextMenu.Sub>
          <ContextMenu.SubTrigger icon={GearIcon}>More</ContextMenu.SubTrigger>
        </ContextMenu.Sub>
        <ContextMenu.Separator />
        <ContextMenu.Item variant="danger">Delete</ContextMenu.Item>
      </ContextMenu.Group>,
    );

    expect(screen.getByRole("menu").className).toBe(dropdownClasses.popup);
    expect(screen.getByText("Actions").className).toBe(dropdownClasses.label);
    expect(screen.getByRole("menuitem", { name: /Copy/ }).className).toBe(
      dropdownClasses.item,
    );
    expect(screen.getByRole("menuitem", { name: "Delete" }).className).toBe(
      dropdownClasses.dangerItem,
    );
    expect(part("link-item").className).toBe(dropdownClasses.linkItem);
    expect(part("checkbox-item").className).toBe(dropdownClasses.checkboxItem);
    expect(part("radio-item").className).toBe(dropdownClasses.radioItem);
    expect(part("submenu-trigger").className).toBe(dropdownClasses.subTrigger);
    expect(screen.getByRole("separator").className).toBe(
      dropdownClasses.separator,
    );
    expect(screen.getByText("⌘C").className).toBe(dropdownClasses.shortcut);
  });

  it("supports nested submenus and custom Portal/Positioner/Popup composition", () => {
    const { unmount } = render(
      <ContextMenu open>
        <ContextMenu.Trigger>Area</ContextMenu.Trigger>
        <ContextMenu.Content>
          <ContextMenu.Sub open>
            <ContextMenu.SubTrigger>More</ContextMenu.SubTrigger>
            <ContextMenu.SubContent>
              <ContextMenu.Item>Nested</ContextMenu.Item>
            </ContextMenu.SubContent>
          </ContextMenu.Sub>
        </ContextMenu.Content>
      </ContextMenu>,
    );

    expect(part("submenu-trigger").hasAttribute("data-popup-open")).toBe(true);
    expect(screen.getByRole("menuitem", { name: "Nested" })).toBeTruthy();
    unmount();

    render(
      <ContextMenu open>
        <ContextMenu.Trigger>Area</ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner className="custom-positioner">
            <ContextMenu.Popup className="custom-popup">
              <ContextMenu.Item>Composed</ContextMenu.Item>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu>,
    );

    expect(part("positioner").className).toContain("custom-positioner");
    const popup = screen.getByRole("menu");
    expect(popup.dataset.kumoComponent).toBe("ContextMenu");
    expect(popup.className).toContain("custom-popup");
    expect(screen.getByRole("menuitem", { name: "Composed" })).toBeTruthy();
  });
});
