import { ClipboardText, InputGroup, TooltipProvider } from "@cloudflare/kumo";
import { InfoIcon } from "@phosphor-icons/react";
import { useId, useState } from "react";

/** Selectable, truncated text with ghost actions and no built-in tooltips. */
export function ClipboardTextSimpleDemo() {
  return (
    <div className="w-full max-w-sm">
      <ClipboardText
        variant="simple"
        size="base"
        label="Resource ID"
        text="synthetic-resource-0123456789abcdef0123456789abcdef0123456789abcdef"
        labels={{ copyAction: "Copy resource ID" }}
      />
    </div>
  );
}

/** Small, base, and large simple controls with size-matched ghost actions. */
export function ClipboardTextSizesDemo() {
  return (
    <div className="grid w-full max-w-sm gap-4">
      <ClipboardText
        variant="simple"
        size="sm"
        label="Small (sm)"
        text="synthetic-resource-small"
      />
      <ClipboardText
        variant="simple"
        size="base"
        label="Base (base)"
        text="synthetic-resource-base"
      />
      <ClipboardText
        variant="simple"
        size="lg"
        label="Large (lg)"
        text="synthetic-resource-large"
      />
    </div>
  );
}

/** Caller-owned actions share the input's outline and tooltip delay group. */
export function ClipboardTextActionsDemo() {
  const [version, setVersion] = useState(1);
  const [showDetails, setShowDetails] = useState(false);
  const detailsId = useId();
  return (
    <TooltipProvider>
      <div className="grid w-full max-w-sm gap-2">
        <ClipboardText
          variant="simple"
          tooltip={{}}
          size="base"
          label="Example value"
          text={`synthetic-resource-${version}-0123456789abcdef`}
          actions={
            <>
              <InputGroup.Button
                shape="square"
                aria-label="Refresh example"
                tooltip="Refresh example"
                tooltipSide="top"
                icon={
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width={16}
                    height={16}
                    className="shrink-0"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <path d="M19.2617 20.25V16.25H15.2617" />
                    <path d="M4.75 3.75V7.75H8.75" />
                    <path d="M3.81383 10.9688C3.7717 11.3066 3.75 11.6508 3.75 12C3.75 16.5563 7.44365 20.25 12 20.25C14.6766 20.25 17.1111 18.9754 18.6322 17" />
                    <path d="M20.186 13.0312C20.2281 12.6934 20.2498 12.3492 20.2498 12C20.2498 7.44365 16.5562 3.75 11.9998 3.75C9.32326 3.75 6.88871 5.02463 5.36768 7" />
                  </svg>
                }
                className="text-kumo-default opacity-50 hover:opacity-100 focus:opacity-100"
                onClick={() => setVersion((previous) => previous + 1)}
              />
              <InputGroup.Button
                shape="square"
                aria-label="Show example details"
                aria-expanded={showDetails}
                aria-controls={detailsId}
                tooltip="Show example details"
                tooltipSide="top"
                className="text-kumo-default opacity-50 hover:opacity-100 focus:opacity-100"
                icon={<InfoIcon size={16} />}
                onClick={() => setShowDetails((previous) => !previous)}
              />
            </>
          }
        />
        <p
          id={detailsId}
          hidden={!showDetails}
          className="text-sm text-kumo-subtle"
        >
          This synthetic value and these actions belong to the example. Copying
          never refreshes it.
        </p>
      </div>
    </TooltipProvider>
  );
}

/** Simple masking retains full-value copying and an independent reveal toggle. */
export function ClipboardTextMaskedSimpleDemo() {
  return (
    <div className="w-full max-w-sm">
      <ClipboardText
        variant="simple"
        tooltip={{}}
        size="base"
        text="synthetic-sensitive-value"
        label="Example secret"
        masked
      />
    </div>
  );
}

export function ClipboardTextBasicDemo() {
  return <ClipboardText text="0c239dd2" />;
}

export function ClipboardTextShortDemo() {
  return <ClipboardText text="abc123" />;
}

export function ClipboardTextApiKeyDemo() {
  return <ClipboardText text="sk_live_51H8..." />;
}

/** Masks a sensitive value until the reveal button is pressed. */
export function ClipboardTextMaskedDemo() {
  return (
    <div className="w-full max-w-xs">
      <ClipboardText className="w-full" text="sk_live_51H8_abc123" masked />
    </div>
  );
}

export function ClipboardTextAlternateTextToCopyDemo() {
  return (
    <ClipboardText
      text="sk_live_***********"
      textToCopy="sk_live_51H8_abc123"
    />
  );
}

export function ClipboardTextLongDemo() {
  return (
    <ClipboardText
      className="w-full max-w-sm"
      text="https://example.com/synthetic/resources/0123456789abcdef0123456789abcdef"
    />
  );
}

/** Animated tooltip instructions and success feedback in the divided aesthetic. */
export function ClipboardTextWithTooltipDemo() {
  return (
    <ClipboardText
      text="npx kumo add button"
      tooltip={{ text: "Copy", copiedText: "Copied!", side: "top" }}
    />
  );
}
