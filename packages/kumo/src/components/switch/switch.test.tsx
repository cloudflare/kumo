import { describe, expect, it } from "vite-plus/test";
import { render } from "@testing-library/react";
import { Switch } from "./switch";

function renderInForm(ui: React.ReactNode) {
  return render(<form>{ui}</form>).container.querySelector("form")!;
}

describe("Switch", () => {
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
