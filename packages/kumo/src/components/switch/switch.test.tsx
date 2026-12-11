import { describe, expect, it } from "vite-plus/test";
import { render, screen } from "@testing-library/react";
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

describe("Switch.Group", () => {
  it("keeps a composable legend outside the items", () => {
    const { container } = render(
      <Switch.Group>
        <Switch.Legend>Notification settings</Switch.Legend>
        <Switch.Item label="Email" />
        <Switch.Item label="SMS" />
      </Switch.Group>,
    );

    const legend = screen.getByText("Notification settings");
    const items = container.querySelector('[data-kumo-part="items"]');

    expect(
      screen.getByRole("group", { name: "Notification settings" }),
    ).toBeTruthy();
    expect(items?.contains(legend)).toBe(false);
    expect(items?.contains(screen.getByText("Email"))).toBe(true);
  });

  it("submits Switch.Item name and value with defaultChecked", () => {
    const form = renderInForm(
      <Switch.Group legend="Notifications">
        <Switch.Item label="Email" name="email" value="yes" defaultChecked />
      </Switch.Group>,
    );

    expect([...new FormData(form).entries()]).toEqual([["email", "yes"]]);
  });

  it("blocks form submission while a required Switch.Item is off", () => {
    const form = renderInForm(
      <Switch.Group legend="Notifications">
        <Switch.Item label="Email" name="email" required />
      </Switch.Group>,
    );

    expect(form.checkValidity()).toBe(false);
  });
});
