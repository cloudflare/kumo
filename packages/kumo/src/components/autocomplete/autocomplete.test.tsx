import { createRef } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import {
  Autocomplete,
  KUMO_AUTOCOMPLETE_VARIANTS,
  KUMO_AUTOCOMPLETE_DEFAULT_VARIANTS,
} from "./autocomplete";

const countries = ["Argentina", "Brazil", "Canada"];

/** Helper that renders a minimal Autocomplete. */
function renderAutocomplete(
  props: Partial<React.ComponentProps<typeof Autocomplete>> = {},
) {
  return render(
    <Autocomplete items={countries} {...props}>
      <Autocomplete.InputGroup placeholder="Search countries…" />
      <Autocomplete.Content>
        <Autocomplete.List>
          {(item: string) => (
            <Autocomplete.Item key={item} value={item}>
              {item}
            </Autocomplete.Item>
          )}
        </Autocomplete.List>
      </Autocomplete.Content>
    </Autocomplete>,
  );
}

describe("Autocomplete", () => {
  // Rendering

  it("renders without crashing", () => {
    renderAutocomplete();
    expect(screen.getByRole("combobox")).toBeTruthy();
  });

  it("renders input with placeholder text", () => {
    renderAutocomplete();
    expect(screen.getByPlaceholderText("Search countries…")).toBeTruthy();
  });

  // Variants export

  it("forwards input props to the input", () => {
    render(
      <Autocomplete items={countries}>
        <Autocomplete.InputGroup aria-label="Country" name="country" disabled />
      </Autocomplete>,
    );

    const input = screen.getByRole("combobox", { name: "Country" });
    expect(input.getAttribute("name")).toBe("country");
    expect((input as HTMLInputElement).disabled).toBe(true);
  });

  it("forwards ref to the input element", () => {
    const ref = createRef<HTMLInputElement>();
    render(
      <Autocomplete items={countries}>
        <Autocomplete.InputGroup ref={ref} aria-label="Country" />
      </Autocomplete>,
    );

    expect(ref.current).toBeInstanceOf(HTMLInputElement);
    expect(ref.current).toBe(screen.getByRole("combobox", { name: "Country" }));
  });

  it("forwards positioning props to the positioner", async () => {
    render(
      <Autocomplete items={countries} defaultOpen>
        <Autocomplete.InputGroup aria-label="Country" />
        <Autocomplete.Content positionMethod="fixed">
          <Autocomplete.List>
            {(item: string) => (
              <Autocomplete.Item key={item} value={item}>
                {item}
              </Autocomplete.Item>
            )}
          </Autocomplete.List>
        </Autocomplete.Content>
      </Autocomplete>,
    );

    // Base UI renders the positioner fixed until it has measured, then
    // switches to the position method. Wait for the measured transform.
    const positioner = screen
      .getByRole("listbox")
      .closest<HTMLElement>('[style*="position"]');
    await waitFor(() => expect(positioner?.style.transform).not.toBe(""));
    expect(positioner?.style.position).toBe("fixed");
  });

  it("exports KUMO_AUTOCOMPLETE_VARIANTS with size axis", () => {
    expect(KUMO_AUTOCOMPLETE_VARIANTS.size.xs).toBeDefined();
    expect(KUMO_AUTOCOMPLETE_VARIANTS.size.sm).toBeDefined();
    expect(KUMO_AUTOCOMPLETE_VARIANTS.size.base).toBeDefined();
    expect(KUMO_AUTOCOMPLETE_VARIANTS.size.lg).toBeDefined();
  });

  it("exports KUMO_AUTOCOMPLETE_DEFAULT_VARIANTS with correct defaults", () => {
    expect(KUMO_AUTOCOMPLETE_DEFAULT_VARIANTS.size).toBe("base");
  });

  // displayName

  it("sets displayName on sub-components", () => {
    expect(Autocomplete.displayName).toBe("Autocomplete.Root");
    expect(Autocomplete.InputGroup.displayName).toBe("Autocomplete.InputGroup");
    expect(Autocomplete.Content.displayName).toBe("Autocomplete.Content");
    expect(Autocomplete.Item.displayName).toBe("Autocomplete.Item");
    expect(Autocomplete.GroupLabel.displayName).toBe("Autocomplete.GroupLabel");
    expect(Autocomplete.Group.displayName).toBe("Autocomplete.Group");
    expect(Autocomplete.Separator.displayName).toBe("Autocomplete.Separator");
  });

  // Field wrapper integration

  describe("label and Field wrapper", () => {
    it("renders with Field wrapper when label is provided", () => {
      renderAutocomplete({ label: "Country" });
      expect(screen.getByText("Country")).toBeTruthy();
    });

    it("renders description text when description prop is set", () => {
      renderAutocomplete({
        label: "Country",
        description: "Select your country of residence",
      });
      expect(screen.getByText("Select your country of residence")).toBeTruthy();
    });
  });

  // Form validation

  it("blocks form submission while a required field is empty", () => {
    const { container } = render(
      <form>
        <Autocomplete label="Country" name="country" required items={countries}>
          <Autocomplete.InputGroup />
        </Autocomplete>
      </form>,
    );

    expect(screen.getByRole("combobox").getAttribute("aria-required")).toBe(
      "true",
    );
    expect(container.querySelector("form")?.checkValidity()).toBe(false);
  });

  // Error states

  describe("error styling", () => {
    it("applies error border to InputGroup when error prop is truthy", () => {
      renderAutocomplete({ error: "Country is required" });

      const input = screen.getByRole("combobox");
      expect(input.className).toContain("ring-kumo-danger");
    });

    it("renders error message string with label", () => {
      renderAutocomplete({
        label: "Country",
        error: "Please select a country",
      });
      expect(screen.getByText("Please select a country")).toBeTruthy();
    });

    it("renders error object with label", () => {
      renderAutocomplete({
        label: "Country",
        error: { message: "Country is required", match: true },
      });
      expect(screen.getByText("Country is required")).toBeTruthy();
    });
  });

  // Input structure

  describe("input", () => {
    it("has aria-haspopup listbox on the combobox input", () => {
      renderAutocomplete();

      const input = screen.getByRole("combobox");
      expect(input.getAttribute("aria-haspopup")).toBe("listbox");
    });

    it("has aria-autocomplete list attribute", () => {
      renderAutocomplete();

      const input = screen.getByRole("combobox");
      expect(input.getAttribute("aria-autocomplete")).toBe("list");
    });
  });
});
