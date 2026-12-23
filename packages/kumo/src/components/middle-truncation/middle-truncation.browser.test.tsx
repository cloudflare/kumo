import { useState } from "react";
import { describe, expect, test, vi } from "vite-plus/test";
import { render } from "vitest-browser-react";
import { MiddleTruncation } from "./middle-truncation";

const LONG_VALUE =
  "apps/dashboard/src/components/settings/billing/invoice-history-table.tsx";

describe("MiddleTruncation (browser)", () => {
  test("detects truncation, updates on container resize, and shows tooltip only while truncated", async () => {
    const onTruncatedChange = vi.fn();

    function ResizableHarness() {
      const [width, setWidth] = useState(160);
      return (
        <div>
          <button type="button" onClick={() => setWidth(800)}>
            Widen
          </button>
          <button type="button" onClick={() => setWidth(160)}>
            Narrow
          </button>
          <div style={{ width }}>
            <MiddleTruncation
              data-testid="mt"
              className="font-mono text-sm"
              onTruncatedChange={onTruncatedChange}
            >
              {LONG_VALUE}
            </MiddleTruncation>
          </div>
        </div>
      );
    }

    const screen = await render(<ResizableHarness />);
    const mt = screen.getByTestId("mt").element() as HTMLElement;

    // Narrow width: truncated, keyboard-focusable for tooltip
    await expect.poll(() => mt.hasAttribute("data-truncated")).toBe(true);
    expect(mt.getAttribute("tabindex")).toBe("0");
    expect(onTruncatedChange).toHaveBeenLastCalledWith(true);

    // Focus opens the tooltip with the full text
    mt.focus();
    await expect
      .poll(() => document.querySelector(".kumo-tooltip-popup")?.textContent)
      .toBe(LONG_VALUE);

    // Widen container: no longer truncated, tab stop removed, tooltip disabled
    await screen.getByRole("button", { name: "Widen" }).click();
    await expect.poll(() => mt.hasAttribute("data-truncated")).toBe(false);
    expect(mt.getAttribute("tabindex")).toBeNull();
    expect(onTruncatedChange).toHaveBeenLastCalledWith(false);

    // Narrow again: truncates again
    await screen.getByRole("button", { name: "Narrow" }).click();
    await expect.poll(() => mt.hasAttribute("data-truncated")).toBe(true);
    expect(onTruncatedChange).toHaveBeenLastCalledWith(true);
  });

  test("selecting the truncated text does not duplicate the sr-only value", async () => {
    const screen = await render(
      <div style={{ width: 160 }}>
        <MiddleTruncation data-testid="mt" className="font-mono text-sm">
          {LONG_VALUE}
        </MiddleTruncation>
      </div>,
    );

    const mt = screen.getByTestId("mt").element() as HTMLElement;
    await expect.poll(() => mt.hasAttribute("data-truncated")).toBe(true);

    const range = document.createRange();
    range.selectNodeContents(mt);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);

    // `sr-only select-none` prevents duplicating the string; removing any
    // flex-item newline matches the exact full value once.
    const normalized = selection?.toString().replace(/\r?\n/g, "");
    expect(normalized).toBe(LONG_VALUE);
  });
});
