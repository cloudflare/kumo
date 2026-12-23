import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { Meter } from "./meter";

describe("Meter", () => {
  it("displays, replaces, or hides the percentage without losing the accessible value", () => {
    const { rerender } = render(
      <Meter label="Storage used" value={65} locale="en-US" />,
    );
    const meter = screen.getByRole("meter", { name: "Storage used" });

    expect(screen.getByText("65%")).toBeTruthy();

    rerender(
      <Meter
        label="Storage used"
        value={65}
        locale="en-US"
        customValue="65 GB"
      />,
    );
    expect(screen.getByText("65 GB")).toBeTruthy();
    expect(screen.queryByText("65%")).toBeNull();

    rerender(
      <Meter
        label="Storage used"
        value={65}
        locale="en-US"
        showValue={false}
      />,
    );
    expect(screen.queryByText("65%")).toBeNull();
    expect(meter.getAttribute("aria-valuenow")).toBe("65");
  });
});
