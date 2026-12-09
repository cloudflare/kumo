import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { Collapsible } from "./collapsible";

describe("Collapsible", () => {
  it("opens and closes the default panel through its named trigger", async () => {
    render(
      <Collapsible.Root>
        <Collapsible.DefaultTrigger>Details</Collapsible.DefaultTrigger>
        <Collapsible.DefaultPanel>More information</Collapsible.DefaultPanel>
      </Collapsible.Root>,
    );

    const trigger = screen.getByRole("button", {
      name: "Details",
      expanded: false,
    });
    expect(screen.queryByText("More information")).toBeNull();

    fireEvent.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("More information")).toBeTruthy();

    fireEvent.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    await waitFor(() =>
      expect(screen.queryByText("More information")).toBeNull(),
    );
  });
});
