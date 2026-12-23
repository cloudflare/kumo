import { describe, expect, it, vi } from "vite-plus/test";
import { createRef } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import {
  OTPInput,
  KUMO_OTP_INPUT_VARIANTS,
  KUMO_OTP_INPUT_DEFAULT_VARIANTS,
} from "./otp-input";

describe("OTPInput", () => {
  it("renders `length` slots automatically with `one-time-code` on the first slot", () => {
    render(<OTPInput length={6} label="Verification code" name="code" />);
    const inputs = screen.getAllByRole("textbox");
    expect(inputs).toHaveLength(6);
    expect(inputs[0].getAttribute("autocomplete")).toBe("one-time-code");
    expect(inputs[1].getAttribute("autocomplete")).toBe("off");
    expect(inputs[0].getAttribute("tabindex")).toBe("0");
    expect(inputs[1].getAttribute("tabindex")).toBe("-1");
  });

  it("forwards ref and sets displayNames", () => {
    const rootRef = createRef<HTMLDivElement>();
    const slotRef = createRef<HTMLInputElement>();
    render(
      <OTPInput ref={rootRef} length={2} aria-label="Code">
        <OTPInput.Slot ref={slotRef} />
        <OTPInput.Slot />
      </OTPInput>,
    );
    expect(rootRef.current).toBeInstanceOf(HTMLDivElement);
    expect(slotRef.current).toBeInstanceOf(HTMLInputElement);
    expect(OTPInput.displayName).toBe("OTPInput");
    expect(OTPInput.Slot.displayName).toBe("OTPInput.Slot");
    expect(OTPInput.Separator.displayName).toBe("OTPInput.Separator");
  });

  it("supports typing, paste across slots, backspace across cells, and onValueComplete", () => {
    const onValueChange = vi.fn();
    const onValueComplete = vi.fn();

    render(
      <OTPInput
        length={4}
        label="Verification code"
        onValueChange={onValueChange}
        onValueComplete={onValueComplete}
      />,
    );

    const inputs = screen.getAllByRole("textbox") as HTMLInputElement[];

    // Paste a full code with a separator dash — should strip non-digits and complete
    fireEvent.paste(inputs[0], {
      clipboardData: { getData: () => "12-34" },
    });

    expect(inputs.map((i) => i.value)).toEqual(["1", "2", "3", "4"]);
    expect(onValueChange).toHaveBeenCalledWith("1234", expect.anything());
    expect(onValueComplete).toHaveBeenCalledWith("1234", expect.anything());

    // Backspace from the last slot removes its character, then backspace again removes previous
    fireEvent.keyDown(inputs[3], { key: "Backspace" });
    expect(inputs.map((i) => i.value)).toEqual(["1", "2", "3", ""]);

    fireEvent.keyDown(inputs[2], { key: "Backspace" });
    expect(inputs.map((i) => i.value)).toEqual(["1", "2", "", ""]);
  });

  it("matches Kumo Input sizes and applies error styling and aria-invalid when error is set", () => {
    const { rerender } = render(
      <OTPInput length={4} size="sm" aria-label="Code" />,
    );
    let inputs = screen.getAllByRole("textbox");
    expect(inputs[0].className).toContain("h-6.5");
    expect(inputs[0].className).toContain("w-6.5");
    expect(inputs[0].getAttribute("aria-invalid")).toBeNull();

    rerender(
      <OTPInput
        length={4}
        size="lg"
        label="Code"
        error="That code is wrong."
      />,
    );
    inputs = screen.getAllByRole("textbox");
    expect(inputs[0].className).toContain("h-10");
    expect(inputs[0].className).toContain("ring-kumo-danger");
    expect(inputs[0].getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText("That code is wrong.")).toBeTruthy();
  });

  it("supports alphanumeric recovery codes with normalizeValue and masked PINs", () => {
    const onValueChange = vi.fn();
    const { rerender } = render(
      <OTPInput
        length={4}
        label="Recovery code"
        validationType="alphanumeric"
        normalizeValue={(value) => value.toUpperCase()}
        onValueChange={onValueChange}
      >
        <OTPInput.Slot />
        <OTPInput.Slot />
        <OTPInput.Separator />
        <OTPInput.Slot />
        <OTPInput.Slot />
      </OTPInput>,
    );

    const inputs = screen.getAllByRole("textbox") as HTMLInputElement[];
    fireEvent.paste(inputs[0], {
      clipboardData: { getData: () => "ab-12" },
    });
    expect(inputs.map((i) => i.value)).toEqual(["A", "B", "1", "2"]);
    expect(onValueChange).toHaveBeenCalledWith("AB12", expect.anything());

    rerender(<OTPInput length={4} label="PIN" mask />);
    const passwordInputs = document.querySelectorAll('input[type="password"]');
    expect(passwordInputs).toHaveLength(4);
  });

  it("labels bare OTPInput via aria-label on both the group and every slot", () => {
    render(<OTPInput length={4} aria-label="Security code" />);
    expect(screen.getByRole("group", { name: "Security code" })).toBeTruthy();
    const inputs = screen.getAllByRole("textbox", { name: "Security code" });
    expect(inputs).toHaveLength(4);
  });

  it("exports KUMO_OTP_INPUT_VARIANTS and KUMO_OTP_INPUT_DEFAULT_VARIANTS", () => {
    expect(Object.keys(KUMO_OTP_INPUT_VARIANTS.size)).toEqual([
      "xs",
      "sm",
      "base",
      "lg",
    ]);
    expect(KUMO_OTP_INPUT_DEFAULT_VARIANTS).toEqual({
      size: "base",
      variant: "default",
    });
  });
});
