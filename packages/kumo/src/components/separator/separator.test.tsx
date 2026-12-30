import { createRef } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { Separator } from "./separator";

describe("Separator", () => {
  it("renders a horizontal solid separator by default", () => {
    render(<Separator />);

    const separator = screen.getByRole("separator");
    expect(separator.getAttribute("aria-orientation")).toBe("horizontal");
    expect(separator.className).toContain("w-full");
    expect(separator.className).toContain("border-t");
    expect(separator.className).toContain("border-solid");
    expect(separator.className).toContain("border-kumo-line");
  });

  it("renders vertical orientation and dashed variant", () => {
    render(<Separator orientation="vertical" variant="dashed" />);

    const separator = screen.getByRole("separator");
    expect(separator.getAttribute("aria-orientation")).toBe("vertical");
    expect(separator.className).toContain("self-stretch");
    expect(separator.className).toContain("border-l");
    expect(separator.className).toContain("border-dashed");
    expect(separator.className).toContain("border-kumo-line");
  });

  it("renders a centered label between two lines when horizontal", () => {
    render(<Separator variant="dashed">or</Separator>);

    const separator = screen.getByRole("separator", { name: "or" });
    expect(separator.getAttribute("aria-orientation")).toBe("horizontal");
    expect(separator.textContent).toBe("or");

    const lines = separator.querySelectorAll('[aria-hidden="true"]');
    expect(lines).toHaveLength(2);
    for (const line of lines) {
      expect(line.className).toContain("border-t");
      expect(line.className).toContain("border-dashed");
      expect(line.className).toContain("border-kumo-line");
    }
  });

  it("lets aria-label replace the visible label as the name", () => {
    render(<Separator aria-label="Alternative sign in">or</Separator>);

    expect(
      screen.getByRole("separator", { name: "Alternative sign in" }),
    ).toBeTruthy();
  });

  it("omits children when orientation is vertical", () => {
    render(<Separator orientation="vertical">or</Separator>);

    const separator = screen.getByRole("separator");
    expect(separator.getAttribute("aria-orientation")).toBe("vertical");
    expect(separator.childNodes).toHaveLength(0);
  });

  it("forwards ref, className, and HTML attributes", () => {
    const ref = createRef<HTMLDivElement>();
    render(
      <Separator
        ref={ref}
        className="my-4"
        aria-label="Section divider"
        data-testid="custom-sep"
      />,
    );

    const separator = screen.getByTestId("custom-sep");
    expect(ref.current).toBe(separator);
    expect(separator.className).toContain("my-4");
    expect(separator.getAttribute("aria-label")).toBe("Section divider");
  });
});
