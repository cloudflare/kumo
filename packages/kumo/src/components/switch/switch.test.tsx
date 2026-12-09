import { describe, expect, it, vi } from "vite-plus/test";
import { fireEvent, render, screen } from "@testing-library/react";
import { Switch } from "./switch";

function renderInForm(ui: React.ReactNode) {
  return render(<form>{ui}</form>).container.querySelector("form")!;
}

describe("Switch", () => {
  it("toggles the named switch and reports its new checked state", () => {
    const onCheckedChange = vi.fn();
    render(<Switch label="Notify" onCheckedChange={onCheckedChange} />);

    const control = screen.getByRole("switch", {
      name: "Notify",
      checked: false,
    });
    fireEvent.click(control);

    expect(control.getAttribute("aria-checked")).toBe("true");
    expect(onCheckedChange.mock.calls.map(([checked]) => checked)).toEqual([
      true,
    ]);
  });

  it("submits name and value through the form", () => {
    const form = renderInForm(
      <Switch label="Notify" name="notify" value="yes" defaultChecked />,
    );
    expect([...new FormData(form).entries()]).toEqual([["notify", "yes"]]);
  });

  it("blocks form submission while a required switch is off", () => {
    const form = renderInForm(<Switch label="Notify" name="notify" required />);
    expect(form.checkValidity()).toBe(false);
  });
});
