import { act, fireEvent, render, screen } from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { ClipboardText } from "./clipboard-text";
import { createRef } from "react";
import { InputGroup } from "../input-group/input-group";

describe("ClipboardText", () => {
  let writeText: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText,
      },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  const clickCopyButton = async (
    button = screen.getByRole("button", { name: "Copy to clipboard" }),
  ) => {
    fireEvent.click(button);
    await act(() => Promise.resolve());
  };

  it("should be defined", () => {
    expect(ClipboardText).toBeDefined();
  });

  it("renders the text and a copy button", () => {
    render(<ClipboardText text="sk_live_abc123" />);
    expect(screen.getByText("sk_live_abc123")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Copy to clipboard" }),
    ).toBeTruthy();
  });

  it("copies text and announces copied state without tooltip", async () => {
    render(<ClipboardText text="token-value" />);

    await clickCopyButton();

    expect(writeText).toHaveBeenCalledWith("token-value");
    expect(screen.getByText("Copied!")).toBeTruthy();
  });

  it("keeps the check state while spam-clicking and resets after the last click settles", async () => {
    vi.useFakeTimers();
    render(<ClipboardText text="token-value" />);
    const button = screen.getByRole("button", { name: "Copy to clipboard" });

    await clickCopyButton(button);
    expect(screen.getByText("Copied!")).toBeTruthy();

    // Advance partway through the feedback window, then click again
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByText("Copied!")).toBeTruthy();

    await clickCopyButton(button);
    expect(screen.getByText("Copied!")).toBeTruthy();

    // Previous timeout must have been cleared — still copied after 1000ms
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByText("Copied!")).toBeTruthy();

    // Full window after the *last* click clears the feedback
    await act(async () => {
      vi.advanceTimersByTime(500);
    });
    expect(screen.queryByText("Copied!")).toBeNull();
  });

  it("copies textToCopy when provided instead of text", async () => {
    render(
      <ClipboardText text="visible-text" textToCopy="hidden-secret-value" />,
    );

    await clickCopyButton();

    expect(writeText).toHaveBeenCalledWith("hidden-secret-value");
  });

  it("masks the text initially and allows toggling its visibility", () => {
    render(<ClipboardText text="sk_live_abc123" masked />);

    expect(screen.getByText("••••••••")).toBeTruthy();
    expect(screen.queryByText("sk_live_abc123")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Reveal value" }));
    expect(screen.getByText("sk_live_abc123")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Hide value" }));
    expect(screen.getByText("••••••••")).toBeTruthy();
  });

  it("copies the original text while it is masked", async () => {
    render(<ClipboardText text="sk_live_abc123" masked />);

    await clickCopyButton();

    expect(writeText).toHaveBeenCalledWith("sk_live_abc123");
  });

  it("hides a revealed default value when the displayed value changes", () => {
    const { rerender } = render(
      <ClipboardText text="first-synthetic-value" masked />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Reveal value" }));
    expect(screen.getByText("first-synthetic-value")).toBeTruthy();
    rerender(<ClipboardText text="next-synthetic-value" masked />);
    expect(screen.queryByText("next-synthetic-value")).toBeNull();
    expect(screen.getByText("••••••••")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Reveal value" })).toBeTruthy();
  });

  it.each(["default", "simple"] as const)(
    "extends %s tooltip feedback from the latest copy without creating toasts",
    async (variant) => {
      vi.useFakeTimers();
      const { container } = render(
        <ClipboardText
          text="npx kumo add button"
          variant={variant}
          tooltip={{ text: "Copy", copiedText: "Copied!", side: "top" }}
        />,
      );
      const button = screen.getByRole("button", { name: "Copy to clipboard" });
      const liveRegion = container.querySelector(
        '.sr-only[aria-live="polite"]',
      );

      await clickCopyButton(button);

      expect(liveRegion?.textContent).toBe("Copied!");
      expect(document.querySelector("[data-toast-root]")).toBeNull();

      await act(async () => {
        vi.advanceTimersByTime(1000);
      });

      await clickCopyButton(button);

      expect(liveRegion?.textContent).toBe("Copied!");

      await clickCopyButton(button);

      expect(
        document.querySelectorAll('[data-slot="copy-feedback-surface"]'),
      ).toHaveLength(1);

      await act(async () => {
        vi.advanceTimersByTime(2999);
      });
      expect(liveRegion?.textContent).toBe("Copied!");

      await act(async () => {
        vi.advanceTimersByTime(1);
      });
      expect(liveRegion?.textContent).toBe("");
    },
  );

  it("calls onCopy after a successful copy", async () => {
    const onCopy = vi.fn();
    render(<ClipboardText text="token-value" onCopy={onCopy} />);

    await clickCopyButton();

    expect(onCopy).toHaveBeenCalledTimes(1);
  });

  it.each(["sm", "base", "lg"] as const)(
    "renders a selectable %s input with a stable div ref and caller-owned actions",
    async (size) => {
      const ref = createRef<HTMLDivElement>();
      const action = vi.fn();
      const { container } = render(
        <ClipboardText
          ref={ref}
          text="visible-synthetic-value"
          textToCopy="complete-synthetic-value"
          variant="simple"
          size={size}
          label="Resource ID"
          actions={
            <InputGroup.Button
              shape="square"
              aria-label="Inspect resource"
              onClick={action}
            >
              ?
            </InputGroup.Button>
          }
        />,
      );
      const input = screen.getByRole("textbox", {
        name: "Resource ID",
      }) as HTMLInputElement;
      expect(input.readOnly).toBe(true);
      expect(input.value).toBe("visible-synthetic-value");
      expect(ref.current?.tagName).toBe("DIV");
      expect(ref.current?.contains(input)).toBe(true);
      input.focus();
      input.setSelectionRange(0, input.value.length);
      expect(input.selectionEnd).toBe(input.value.length);
      fireEvent.click(screen.getByRole("button", { name: "Inspect resource" }));
      expect(action).toHaveBeenCalledOnce();
      expect(writeText).not.toHaveBeenCalled();
      await clickCopyButton();
      expect(writeText).toHaveBeenCalledWith("complete-synthetic-value");
      expect(container.querySelector('[aria-live="polite"]')?.textContent).toBe(
        "Copied!",
      );
      expect(document.querySelector("[data-toast-root]")).toBeNull();
    },
  );

  it("preserves masked reveal/hide and copies the original value in simple mode", async () => {
    const { rerender } = render(
      <ClipboardText
        text="synthetic-key"
        masked
        variant="simple"
        labels={{ value: "Synthetic key" }}
      />,
    );
    const input = screen.getByLabelText("Synthetic key") as HTMLInputElement;
    expect(input.type).toBe("password");
    await clickCopyButton();
    expect(writeText).toHaveBeenCalledWith("synthetic-key");
    fireEvent.click(screen.getByRole("button", { name: "Reveal value" }));
    expect(input.type).toBe("text");
    fireEvent.click(screen.getByRole("button", { name: "Hide value" }));
    expect(input.type).toBe("password");
    fireEvent.click(screen.getByRole("button", { name: "Reveal value" }));
    rerender(
      <ClipboardText
        text="new-synthetic-key"
        masked
        variant="simple"
        labels={{ value: "Synthetic key" }}
      />,
    );
    expect(input.type).toBe("password");
    expect(input.value).toBe("new-synthetic-key");
  });

  it.each(["default", "simple"] as const)(
    "announces localized failure, retries, and clears stale %s feedback on value changes",
    async (variant) => {
      writeText.mockRejectedValueOnce(new Error("Permission denied"));
      const onCopy = vi.fn();
      const control = (value: string) => (
        <ClipboardText
          text={value}
          variant={variant}
          onCopy={onCopy}
          labels={{
            copyAction: "Copy ID",
            copyFailed: "Unable to copy. Retry.",
          }}
          tooltip={{ copiedText: "ID copied!" }}
        />
      );
      const { container, rerender } = render(control("first-synthetic-id"));
      const button = screen.getByRole("button", { name: "Copy ID" });
      const status = container.querySelector('[aria-live="polite"]')!;
      await clickCopyButton(button);
      expect(onCopy).not.toHaveBeenCalled();
      expect(status.textContent).toBe("Unable to copy. Retry.");
      await clickCopyButton(button);
      expect(status.textContent).toBe("ID copied!");
      expect(onCopy).toHaveBeenCalledOnce();
      rerender(control("next-synthetic-id"));
      expect(status.textContent).toBe("");
    },
  );
});
