import { describe, expect, it, vi } from "vite-plus/test";
import { createRef } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import {
  NumberInput,
  KUMO_NUMBER_INPUT_VARIANTS,
  KUMO_NUMBER_INPUT_DEFAULT_VARIANTS,
} from "./number-input";

describe("NumberInput", () => {
  it("renders input with increment/decrement buttons, forwards ref, and sets displayName", () => {
    const ref = createRef<HTMLInputElement>();
    render(<NumberInput ref={ref} aria-label="Quantity" defaultValue={5} />);

    const input = screen.getByRole("textbox", { name: "Quantity" });
    expect(ref.current).toBeInstanceOf(HTMLInputElement);
    expect(ref.current).toBe(input);
    expect((input as HTMLInputElement).value).toBe("5");
    expect(screen.getByRole("button", { name: "Decrease" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Increase" })).toBeTruthy();
    expect(NumberInput.displayName).toBe("NumberInput");
  });

  it("matches Kumo Input sizes and error variant styling", () => {
    const { rerender, container } = render(
      <NumberInput aria-label="Count" size="xs" />,
    );
    const getGroup = () => container.querySelector("[role='group']")!;

    expect(getGroup().className).toContain("h-5");

    rerender(<NumberInput aria-label="Count" size="sm" />);
    expect(getGroup().className).toContain("h-6.5");

    rerender(<NumberInput aria-label="Count" size="base" />);
    expect(getGroup().className).toContain("h-9");

    rerender(<NumberInput aria-label="Count" size="lg" />);
    expect(getGroup().className).toContain("h-10");

    rerender(<NumberInput aria-label="Count" error="Out of range" />);
    expect(getGroup().className).toContain("ring-kumo-danger");
    expect(screen.getByRole("textbox").getAttribute("aria-invalid")).toBe(
      "true",
    );
  });

  it("steps with increment/decrement buttons and respects min, max, and step", () => {
    const onValueChange = vi.fn();
    render(
      <NumberInput
        aria-label="Seats"
        defaultValue={4}
        min={2}
        max={6}
        step={2}
        onValueChange={onValueChange}
      />,
    );

    const input = screen.getByRole("textbox") as HTMLInputElement;
    const inc = screen.getByRole("button", { name: "Increase" });
    const dec = screen.getByRole("button", { name: "Decrease" });

    fireEvent.click(inc);
    expect(input.value).toBe("6");
    expect(onValueChange).toHaveBeenLastCalledWith(6, expect.anything());
    expect(inc.getAttribute("aria-disabled")).toBe("true");

    fireEvent.click(dec);
    fireEvent.click(dec);
    expect(input.value).toBe("2");
    expect(dec.getAttribute("aria-disabled")).toBe("true");
  });

  it("supports keyboard stepping with ArrowUp, ArrowDown, Home, and End", () => {
    render(
      <NumberInput
        aria-label="Retries"
        defaultValue={5}
        min={0}
        max={10}
        step={1}
      />,
    );

    const input = screen.getByRole("textbox") as HTMLInputElement;
    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(input.value).toBe("6");

    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(input.value).toBe("5");

    fireEvent.keyDown(input, { key: "End" });
    expect(input.value).toBe("10");

    fireEvent.keyDown(input, { key: "Home" });
    expect(input.value).toBe("0");
  });

  it("hides stepper buttons when hideSteppers is true", () => {
    render(<NumberInput aria-label="Port" defaultValue={80} hideSteppers />);

    expect(screen.queryByRole("button", { name: "Increase" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Decrease" })).toBeNull();
    const input = screen.getByRole("textbox") as HTMLInputElement;
    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(input.value).toBe("81");
  });

  it("wires Field label, optional indicator, description, and error", () => {
    const { rerender } = render(
      <NumberInput
        label="Concurrency"
        required={false}
        description="Max parallel jobs"
        defaultValue={4}
      />,
    );

    expect(screen.getByText("Concurrency")).toBeTruthy();
    expect(screen.getByText("(optional)")).toBeTruthy();
    expect(screen.getByText("Max parallel jobs")).toBeTruthy();
    expect(screen.getByRole("textbox", { name: /Concurrency/ })).toBeTruthy();

    rerender(
      <NumberInput
        label="Concurrency"
        description="Max parallel jobs"
        error="Must be at least 1"
        defaultValue={0}
      />,
    );
    expect(screen.getByText("Must be at least 1")).toBeTruthy();
    expect(screen.queryByText("Max parallel jobs")).toBeNull();
  });

  it("keeps aria-label when rendering error or description without a visible label", () => {
    const { container } = render(
      <NumberInput aria-label="Timeout" error="Too low" defaultValue={0} />,
    );

    expect(container.querySelector("label")).toBeNull();
    expect(screen.getByRole("textbox", { name: "Timeout" })).toBeTruthy();
    expect(screen.getByText("Too low")).toBeTruthy();
  });

  it("supports scrub mode with label and without label", () => {
    const { rerender, container } = render(
      <NumberInput label="Padding" scrub defaultValue={16} />,
    );

    expect(screen.getByRole("textbox", { name: "Padding" })).toBeTruthy();
    expect(container.querySelector(".cursor-ew-resize")).toBeTruthy();

    rerender(
      <NumberInput
        aria-label="Padding"
        scrub
        scrubDirection="vertical"
        defaultValue={16}
      />,
    );
    expect(container.querySelector(".cursor-ns-resize")).toBeTruthy();
  });

  it("formats values with Intl.NumberFormat options and exports variant constants", () => {
    render(
      <NumberInput
        aria-label="Discount"
        defaultValue={0.25}
        locale="en-US"
        format={{ style: "percent" }}
      />,
    );

    expect((screen.getByRole("textbox") as HTMLInputElement).value).toBe("25%");
    expect(KUMO_NUMBER_INPUT_DEFAULT_VARIANTS).toEqual({
      size: "base",
      variant: "default",
    });
    expect(Object.keys(KUMO_NUMBER_INPUT_VARIANTS.size)).toEqual([
      "xs",
      "sm",
      "base",
      "lg",
    ]);
  });
});
