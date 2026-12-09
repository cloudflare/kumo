import { useEffect, useRef, useState } from "react";
import { Button, OTPInput } from "@cloudflare/kumo";

export function OTPInputBasicDemo() {
  return (
    <OTPInput
      length={6}
      name="code"
      label="Verification code"
      labelTooltip="Codes expire after 10 minutes"
      description="Enter the 6-digit code we emailed you."
    >
      <OTPInput.Slot />
      <OTPInput.Slot />
      <OTPInput.Slot />
      <OTPInput.Separator />
      <OTPInput.Slot />
      <OTPInput.Slot />
      <OTPInput.Slot />
    </OTPInput>
  );
}

const DEMO_CODE = "123456";
const VERIFY_DELAY_MS = 600;

type VerifyStatus = "idle" | "verifying" | "accepted" | "rejected";

export function OTPInputVerifyDemo() {
  const [value, setValue] = useState("");
  const [status, setStatus] = useState<VerifyStatus>("idle");
  const rootRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
    },
    [],
  );

  const verify = (code: string) => {
    setStatus("verifying");
    timerRef.current = setTimeout(() => {
      if (code === DEMO_CODE) {
        setStatus("accepted");
        return;
      }
      setStatus("rejected");
      setValue("");
      rootRef.current?.querySelector("input")?.focus();
    }, VERIFY_DELAY_MS);
  };

  return (
    <form
      className="flex w-fit flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        verify(value);
      }}
    >
      <OTPInput
        ref={rootRef}
        length={6}
        name="verification-code"
        label="Verification code"
        value={value}
        onValueChange={(next) => {
          setValue(next);
          if (status === "rejected") {
            setStatus("idle");
          }
        }}
        onValueComplete={verify}
        readOnly={status === "verifying" || status === "accepted"}
        description={
          status === "accepted"
            ? "Code accepted."
            : "Try 123456 to pass, or any other 6 digits to see the error state."
        }
        error={
          status === "rejected" ? "That code is wrong. Try again." : undefined
        }
      >
        <OTPInput.Slot />
        <OTPInput.Slot />
        <OTPInput.Slot />
        <OTPInput.Separator />
        <OTPInput.Slot />
        <OTPInput.Slot />
        <OTPInput.Slot />
      </OTPInput>
      <Button
        type="submit"
        variant="primary"
        loading={status === "verifying"}
        disabled={value.length < 6 || status === "accepted"}
      >
        Verify
      </Button>
    </form>
  );
}

export function OTPInputRecoveryDemo() {
  return (
    <OTPInput
      length={8}
      name="recovery-code"
      label="Recovery code"
      size="sm"
      validationType="alphanumeric"
      normalizeValue={(value) => value.toUpperCase()}
      description="Use a code from your saved recovery file."
    >
      <OTPInput.Slot />
      <OTPInput.Slot />
      <OTPInput.Slot />
      <OTPInput.Slot />
      <OTPInput.Separator />
      <OTPInput.Slot />
      <OTPInput.Slot />
      <OTPInput.Slot />
      <OTPInput.Slot />
    </OTPInput>
  );
}

export function OTPInputMaskDemo() {
  return (
    <OTPInput
      length={4}
      name="pin"
      label="Preview PIN"
      mask
      description="Visitors enter this PIN to open protected previews."
    />
  );
}

export function OTPInputSizesDemo() {
  return (
    <div className="flex flex-col gap-4">
      <OTPInput
        length={4}
        size="xs"
        label="Extra Small (xs)"
        defaultValue="12"
      />
      <OTPInput length={4} size="sm" label="Small (sm)" defaultValue="12" />
      <OTPInput
        length={4}
        size="base"
        label="Base (default)"
        defaultValue="12"
      />
      <OTPInput length={4} size="lg" label="Large (lg)" defaultValue="12" />
    </div>
  );
}

export function OTPInputStatesDemo() {
  return (
    <div className="flex flex-col gap-4">
      <OTPInput length={6} label="Disabled" defaultValue="123456" disabled />
      <OTPInput length={6} label="Read-only" defaultValue="123456" readOnly />
    </div>
  );
}
