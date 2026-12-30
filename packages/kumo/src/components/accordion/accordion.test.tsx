import { describe, it, expect, vi } from "vite-plus/test";
import { fireEvent, render, screen } from "@testing-library/react";
import { Accordion } from "./accordion";

function renderBasicAccordion(
  props: React.ComponentProps<typeof Accordion.Root> = {},
) {
  return render(
    <Accordion.Root {...props}>
      <Accordion.Item value="one">
        <Accordion.Header>
          <Accordion.Trigger>First question</Accordion.Trigger>
        </Accordion.Header>
        <Accordion.Panel>First answer</Accordion.Panel>
      </Accordion.Item>
      <Accordion.Item value="two">
        <Accordion.Header>
          <Accordion.Trigger>Second question</Accordion.Trigger>
        </Accordion.Header>
        <Accordion.Panel>Second answer</Accordion.Panel>
      </Accordion.Item>
    </Accordion.Root>,
  );
}

describe("Accordion", () => {
  it("sets display names on all compound parts", () => {
    expect(Accordion.displayName).toBe("Accordion");
    expect(Accordion.Root.displayName).toBe("Accordion");
    expect(Accordion.Item.displayName).toBe("Accordion.Item");
    expect(Accordion.Header.displayName).toBe("Accordion.Header");
    expect(Accordion.Trigger.displayName).toBe("Accordion.Trigger");
    expect(Accordion.Panel.displayName).toBe("Accordion.Panel");
  });

  it("opens and closes one item at a time by default", () => {
    renderBasicAccordion({ defaultValue: ["one"] });

    const first = screen.getByRole("button", { name: "First question" });
    const second = screen.getByRole("button", { name: "Second question" });

    expect(first.getAttribute("aria-expanded")).toBe("true");
    expect(second.getAttribute("aria-expanded")).toBe("false");
    expect(screen.getByText("First answer")).toBeTruthy();

    fireEvent.click(second);

    expect(first.getAttribute("aria-expanded")).toBe("false");
    expect(second.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("Second answer")).toBeTruthy();
  });

  it("allows multiple items open when multiple is set", () => {
    renderBasicAccordion({ defaultValue: ["one"], multiple: true });

    const first = screen.getByRole("button", { name: "First question" });
    const second = screen.getByRole("button", { name: "Second question" });

    fireEvent.click(second);

    expect(first.getAttribute("aria-expanded")).toBe("true");
    expect(second.getAttribute("aria-expanded")).toBe("true");
  });

  it("supports controlled value and onValueChange", () => {
    const onValueChange = vi.fn();
    renderBasicAccordion({ value: ["one"], onValueChange });

    fireEvent.click(screen.getByRole("button", { name: "Second question" }));

    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange.mock.calls[0]?.[0]).toEqual(["two"]);
  });

  it("prevents toggling disabled items", () => {
    render(
      <Accordion.Root>
        <Accordion.Item value="locked" disabled>
          <Accordion.Header>
            <Accordion.Trigger>Locked section</Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel>Locked content</Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>,
    );

    const trigger = screen.getByRole("button", { name: "Locked section" });
    expect(trigger.hasAttribute("disabled")).toBe(true);
    fireEvent.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
  });

  it("applies variant and size styling from Root", () => {
    const { container } = renderBasicAccordion({
      variant: "card",
      size: "sm",
    });

    const root = container.querySelector('[data-kumo-part="root"]');
    expect(root?.getAttribute("data-variant")).toBe("card");
    expect(root?.getAttribute("data-size")).toBe("sm");
    expect(root?.className).toContain("bg-kumo-base");
    expect(root?.className).toContain("text-sm");
  });

  it("allows omitting or replacing the trigger indicator", () => {
    render(
      <Accordion.Root>
        <Accordion.Item value="none">
          <Accordion.Header>
            <Accordion.Trigger indicator={null}>No icon</Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel>Body</Accordion.Panel>
        </Accordion.Item>
        <Accordion.Item value="custom">
          <Accordion.Header>
            <Accordion.Trigger
              indicator={<span data-testid="custom-icon">+</span>}
            >
              Custom icon
            </Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel>Body</Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>,
    );

    const noIconTrigger = screen.getByRole("button", { name: "No icon" });
    expect(noIconTrigger.querySelector("svg")).toBeNull();
    expect(screen.getByTestId("custom-icon")).toBeTruthy();
  });
});
