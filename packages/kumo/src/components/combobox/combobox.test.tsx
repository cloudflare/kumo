import { render, screen, waitFor } from "@testing-library/react";
import { createRef } from "react";
import { describe, expect, it } from "vite-plus/test";
import {
  Combobox,
  KUMO_COMBOBOX_VARIANTS,
  KUMO_COMBOBOX_DEFAULT_VARIANTS,
} from "./combobox";

const fruits = ["Apple", "Banana", "Cherry"];

/** Helper that renders a minimal Combobox with TriggerInput. */
function renderComboboxWithInput(
  props: Partial<React.ComponentProps<typeof Combobox>> = {},
) {
  return render(
    <Combobox items={fruits} {...props}>
      <Combobox.TriggerInput placeholder="Pick a fruit…" />
      <Combobox.Content>
        <Combobox.List>
          {(item: string) => (
            <Combobox.Item key={item} value={item}>
              {item}
            </Combobox.Item>
          )}
        </Combobox.List>
      </Combobox.Content>
    </Combobox>,
  );
}

describe("Combobox", () => {
  // Rendering

  it("creates item collections from application data", () => {
    const collection = Combobox.createItems([{ id: "apple", label: "Apple" }], {
      getValue: (fruit) => fruit.id,
      getLabel: (fruit) => fruit.label,
    });

    render(
      <Combobox items={collection}>
        <Combobox.TriggerInput placeholder="Pick a fruit" />
        <Combobox.Content>
          <Combobox.List>
            {(fruit) => (
              <Combobox.Item key={fruit.id} value={fruit}>
                {fruit.label}
              </Combobox.Item>
            )}
          </Combobox.List>
        </Combobox.Content>
      </Combobox>,
    );

    expect(screen.getByRole("combobox")).toBeTruthy();
  });

  it("renders without crashing", () => {
    renderComboboxWithInput();
    expect(screen.getByRole("combobox")).toBeTruthy();
  });

  it("renders a combobox input with placeholder text", () => {
    renderComboboxWithInput();
    expect(screen.getByPlaceholderText("Pick a fruit…")).toBeTruthy();
  });

  it("styles an input inside content flush with the popup edges", () => {
    render(
      <Combobox items={fruits} defaultOpen>
        <Combobox.TriggerValue placeholder="Select a fruit" />
        <Combobox.Content>
          <Combobox.Input placeholder="Search fruits…" />
          <Combobox.List>
            {(item: string) => (
              <Combobox.Item key={item} value={item}>
                {item}
              </Combobox.Item>
            )}
          </Combobox.List>
        </Combobox.Content>
      </Combobox>,
    );

    const input = screen.getByPlaceholderText("Search fruits…");
    expect(input.classList.contains("mx-0")).toBe(true);
    expect(input.classList.contains("-mt-1.5")).toBe(true);
    expect(input.classList.contains("rounded-b-none")).toBe(true);
  });

  it("accepts positioner props on content", () => {
    render(
      <Combobox items={fruits}>
        <Combobox.TriggerInput placeholder="Pick a fruit…" />
        <Combobox.Content
          side="bottom"
          positionMethod="fixed"
          collisionAvoidance={{
            side: "none",
            align: "shift",
            fallbackAxisSide: "none",
          }}
          collisionBoundary="clipping-ancestors"
          collisionPadding={10}
          sticky={false}
          disableAnchorTracking={false}
        >
          <Combobox.List>
            {(item: string) => (
              <Combobox.Item key={item} value={item}>
                {item}
              </Combobox.Item>
            )}
          </Combobox.List>
        </Combobox.Content>
      </Combobox>,
    );

    expect(screen.getByPlaceholderText("Pick a fruit…")).toBeTruthy();
  });

  // Variants export

  it("focuses the initialFocus target when content opens", async () => {
    const searchRef = createRef<HTMLButtonElement>();
    render(
      <Combobox items={fruits} defaultOpen>
        <Combobox.TriggerValue aria-label="Fruit" />
        <Combobox.Content initialFocus={searchRef}>
          <button type="button">First</button>
          <button ref={searchRef} type="button">
            Target
          </button>
          <Combobox.List>
            {(item: string) => (
              <Combobox.Item value={item}>{item}</Combobox.Item>
            )}
          </Combobox.List>
        </Combobox.Content>
      </Combobox>,
    );

    await waitFor(() => expect(document.activeElement).toBe(searchRef.current));
  });

  it("exports KUMO_COMBOBOX_VARIANTS with size and inputSide axes", () => {
    expect(KUMO_COMBOBOX_VARIANTS.size.xs).toBeDefined();
    expect(KUMO_COMBOBOX_VARIANTS.size.base).toBeDefined();
    expect(KUMO_COMBOBOX_VARIANTS.inputSide.right).toBeDefined();
    expect(KUMO_COMBOBOX_VARIANTS.inputSide.top).toBeDefined();
  });

  it("exports KUMO_COMBOBOX_DEFAULT_VARIANTS with correct defaults", () => {
    expect(KUMO_COMBOBOX_DEFAULT_VARIANTS.size).toBe("base");
    expect(KUMO_COMBOBOX_DEFAULT_VARIANTS.inputSide).toBe("right");
  });

  // displayName

  it("sets displayName on sub-components", () => {
    expect(Combobox.displayName).toBe("Combobox.Root");
    expect(Combobox.Content.displayName).toBe("Combobox.Content");
    expect(Combobox.TriggerInput.displayName).toBe("Combobox.TriggerInput");
    expect(Combobox.TriggerValue.displayName).toBe("Combobox.TriggerValue");
    expect(Combobox.Item.displayName).toBe("Combobox.Item");
    expect(Combobox.Chip.displayName).toBe("Combobox.Chip");
  });

  // Field wrapper integration

  describe("label and Field wrapper", () => {
    it("renders with Field wrapper when label is provided", () => {
      renderComboboxWithInput({ label: "Fruit" });
      expect(screen.getByText("Fruit")).toBeTruthy();
    });

    it("renders description text when description prop is set", () => {
      renderComboboxWithInput({
        label: "Fruit",
        description: "Choose your favorite fruit",
      });
      expect(screen.getByText("Choose your favorite fruit")).toBeTruthy();
    });
  });

  // Error states

  describe("error styling", () => {
    it("applies error border to TriggerInput when error prop is truthy", () => {
      renderComboboxWithInput({ error: "Selection required" });

      const input = screen.getByRole("combobox");
      expect(input.className).toContain("ring-kumo-danger");
    });

    it("applies error border to TriggerValue when error prop is truthy", () => {
      render(
        <Combobox
          items={fruits}
          error="Selection required"
          defaultValue="Apple"
        >
          <Combobox.TriggerValue placeholder="Select a fruit" />
          <Combobox.Content>
            <Combobox.List>
              {(item: string) => (
                <Combobox.Item key={item} value={item}>
                  {item}
                </Combobox.Item>
              )}
            </Combobox.List>
          </Combobox.Content>
        </Combobox>,
      );

      const trigger = screen.getByRole("combobox");
      expect(trigger.className).toContain("ring-kumo-danger");
    });

    it("renders error message string with label", () => {
      renderComboboxWithInput({
        label: "Fruit",
        error: "Please select a fruit",
      });
      expect(screen.getByText("Please select a fruit")).toBeTruthy();
    });

    it("renders error object with label", () => {
      renderComboboxWithInput({
        label: "Fruit",
        error: { message: "Fruit is required", match: true },
      });
      expect(screen.getByText("Fruit is required")).toBeTruthy();
    });
  });

  // Trigger structure

  describe("trigger", () => {
    it("has aria-haspopup listbox on the combobox input", () => {
      renderComboboxWithInput();

      const input = screen.getByRole("combobox");
      expect(input.getAttribute("aria-haspopup")).toBe("listbox");
    });

    it("renders a show-options trigger button for TriggerInput", () => {
      renderComboboxWithInput();

      const trigger = screen.getByRole("button", { name: "Show options" });
      expect(trigger).toBeTruthy();
    });

    it("names the TriggerValue trigger from aria-label", () => {
      render(
        <Combobox items={fruits}>
          <Combobox.TriggerValue
            aria-label="Fruit"
            placeholder="Select a fruit"
          />
        </Combobox>,
      );

      expect(screen.getByRole("combobox", { name: "Fruit" })).toBeTruthy();
    });

    it("names the TriggerValue trigger from aria-labelledby", () => {
      render(
        <>
          <span id="fruit-label">Fruit</span>
          <Combobox items={fruits}>
            <Combobox.TriggerValue
              aria-labelledby="fruit-label"
              placeholder="Select a fruit"
            />
          </Combobox>
        </>,
      );

      const trigger = screen.getByRole("combobox", { name: "Fruit" });
      expect(trigger.getAttribute("aria-labelledby")).toBe("fruit-label");
    });

    it("keeps the root label on TriggerValue", () => {
      render(
        <Combobox items={fruits} label="Fruit">
          <Combobox.TriggerValue placeholder="Select a fruit" />
        </Combobox>,
      );

      const trigger = screen.getByRole("combobox", { name: "Fruit" });
      const label = screen.getByText("Fruit").closest("label");
      expect(trigger.getAttribute("aria-labelledby")).toBe(label?.id);
    });

    it("keeps the root label when aria-labelledby is explicitly undefined", () => {
      render(
        <Combobox items={fruits} label="Fruit">
          <Combobox.TriggerValue
            aria-labelledby={undefined}
            placeholder="Select a fruit"
          />
        </Combobox>,
      );

      const trigger = screen.getByRole("combobox", { name: "Fruit" });
      const label = screen.getByText("Fruit").closest("label");
      expect(trigger.getAttribute("aria-labelledby")).toBe(label?.id);
    });

    it("lets an explicit aria-labelledby replace the root label", () => {
      render(
        <>
          <span id="custom-label">Favorite fruit</span>
          <Combobox items={fruits} label="Fruit">
            <Combobox.TriggerValue
              aria-labelledby="custom-label"
              placeholder="Select a fruit"
            />
          </Combobox>
        </>,
      );

      expect(
        screen.getByRole("combobox", { name: "Favorite fruit" }),
      ).toBeTruthy();
    });

    it("forwards other trigger props such as aria-describedby", () => {
      render(
        <>
          <span id="fruit-hint">Pick one</span>
          <Combobox items={fruits}>
            <Combobox.TriggerValue
              aria-label="Fruit"
              aria-describedby="fruit-hint"
              placeholder="Select a fruit"
            />
          </Combobox>
        </>,
      );

      const trigger = screen.getByRole("combobox", { name: "Fruit" });
      expect(trigger.getAttribute("aria-describedby")).toBe("fruit-hint");
    });

    it("accepts a ReactNode placeholder on TriggerValue", () => {
      render(
        <Combobox items={fruits}>
          <Combobox.TriggerValue
            aria-label="Fruit"
            placeholder={<span data-testid="rich-placeholder">Pick one</span>}
          />
        </Combobox>,
      );

      expect(screen.getByTestId("rich-placeholder").textContent).toBe(
        "Pick one",
      );
    });

    it("still renders the placeholder and children through Value", () => {
      render(
        <Combobox items={fruits} defaultValue="Apple">
          <Combobox.TriggerValue aria-label="Fruit">
            {(value: string) => `Picked: ${value}`}
          </Combobox.TriggerValue>
        </Combobox>,
      );

      expect(
        screen.getByRole("combobox", { name: "Fruit" }).textContent,
      ).toContain("Picked: Apple");
    });

    it("names the TriggerMultipleWithInput input from aria-label", () => {
      render(
        <Combobox items={fruits} multiple>
          <Combobox.TriggerMultipleWithInput
            aria-label="Fruits"
            placeholder="Add fruits"
            renderItem={(item: string) => (
              <Combobox.Chip key={item}>{item}</Combobox.Chip>
            )}
          />
        </Combobox>,
      );

      expect(screen.getByRole("combobox", { name: "Fruits" })).toBeTruthy();
    });

    it("applies focus-within styling to the TriggerMultipleWithInput container and suppresses inner input outline", () => {
      const { rerender } = render(
        <Combobox items={fruits} multiple>
          <Combobox.TriggerMultipleWithInput
            aria-label="Fruits"
            placeholder="Add fruits"
            renderItem={(item: string) => (
              <Combobox.Chip key={item}>{item}</Combobox.Chip>
            )}
          />
        </Combobox>,
      );

      const container = screen.getByRole("group");
      const input = screen.getByRole("combobox", { name: "Fruits" });

      expect(container.className).toContain("focus-within:ring-kumo-focus/50");
      expect(container.className).toContain(
        "focus-within:ring-(length:--kumo-ring-width-input)",
      );
      expect(input.className).toContain("outline-none");

      rerender(
        <Combobox items={fruits} multiple error="Required">
          <Combobox.TriggerMultipleWithInput
            aria-label="Fruits"
            inputSide="top"
            placeholder="Add fruits"
            renderItem={(item: string) => (
              <Combobox.Chip key={item}>{item}</Combobox.Chip>
            )}
          />
        </Combobox>,
      );

      const errorContainer = screen.getByRole("group");
      const topInput = screen.getByRole("combobox", { name: "Fruits" });

      expect(errorContainer.className).toContain("ring-kumo-danger");
      expect(errorContainer.className).toContain(
        "focus-within:ring-kumo-danger/50",
      );
      expect(topInput.className).toContain("outline-none");
    });
  });
});
