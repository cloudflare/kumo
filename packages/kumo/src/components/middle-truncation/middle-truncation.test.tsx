import { createRef } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { MiddleTruncation } from "./middle-truncation";

const LONG_HOST = "very-long-subdomain.example-origin.example.com";
const LONG_PATH = "logs-acme/cloudflare/account/2026/audit";
const LONG_UUID = "f86b3f10-32e9-4db7-ae95-84a1b2c3d4e5";

describe("MiddleTruncation", () => {
  it.each([
    ["keeps short values unsplit", "README.md", "README.md", null],
    [
      "keeps the trailing domain of a long hostname",
      LONG_HOST,
      "very-long-subdomain.example-origin.e",
      "xample.com",
    ],
    [
      "keeps the last short path segment",
      LONG_PATH,
      "logs-acme/cloudflare/account/2026",
      "/audit",
    ],
    [
      "keeps a trailing slash with the last path segment",
      "logs-acme/cloudflare/http/{DATE}/",
      "logs-acme/cloudflare/http",
      "/{DATE}/",
    ],
    [
      "falls back to trailing characters when the last segment is long",
      "apps/dashboard/src/components/settings/billing/invoice-history-table.tsx",
      "apps/dashboard/src/components/settings/billing/invoice-history",
      "-table.tsx",
    ],
    [
      "keeps the end of a UUID",
      LONG_UUID,
      "f86b3f10-32e9-4db7-ae95-84",
      "a1b2c3d4e5",
    ],
    [
      "never splits multi-code-point graphemes",
      "👨‍👩‍👧‍👦".repeat(18),
      "👨‍👩‍👧‍👦".repeat(12),
      "👨‍👩‍👧‍👦".repeat(6),
    ],
  ])("%s", (_label, value, expectedHead, expectedTail) => {
    const { container } = render(<MiddleTruncation>{value}</MiddleTruncation>);
    const root = container.firstElementChild as HTMLElement;
    const spans = Array.from(root.children) as HTMLSpanElement[];

    if (expectedTail === null) {
      expect(spans).toHaveLength(1);
      expect(spans[0].textContent).toBe(expectedHead);
      expect(spans[0].getAttribute("aria-hidden")).toBeNull();
    } else {
      expect(spans).toHaveLength(3);
      expect(spans[0].textContent).toBe(expectedHead);
      expect(spans[0].getAttribute("aria-hidden")).toBe("true");
      expect(spans[1].textContent).toBe(expectedTail);
      expect(spans[1].getAttribute("aria-hidden")).toBe("true");
      expect(spans[2].textContent).toBe(value);
      expect(spans[2].classList.contains("sr-only")).toBe(true);
      expect(spans[2].classList.contains("select-none")).toBe(true);
    }
  });

  it("respects a custom endLength", () => {
    const { container } = render(
      <MiddleTruncation endLength={6}>{LONG_UUID}</MiddleTruncation>,
    );
    const root = container.firstElementChild as HTMLElement;
    const spans = Array.from(root.children) as HTMLSpanElement[];

    expect(spans[0].textContent).toBe("f86b3f10-32e9-4db7-ae95-84a1b2");
    expect(spans[1].textContent).toBe("c3d4e5");
  });

  it("renders a plain span without a tooltip when tooltip={false}", () => {
    const ref = createRef<HTMLSpanElement>();
    render(
      <MiddleTruncation ref={ref} tooltip={false} data-testid="mt">
        {LONG_HOST}
      </MiddleTruncation>,
    );

    const el = screen.getByTestId("mt");
    expect(ref.current).toBe(el);
    expect(el.tagName).toBe("SPAN");
    expect(el.getAttribute("dir")).toBe("auto");
    expect(el.getAttribute("tabindex")).toBeNull();
    expect(el.getAttribute("data-base-ui-tooltip-trigger")).toBeNull();
  });

  it("strips synthetic newlines when copying across split flex parts", () => {
    render(
      <MiddleTruncation tooltip={false} data-testid="mt">
        {LONG_HOST}
      </MiddleTruncation>,
    );
    const root = screen.getByTestId("mt");
    const [headSpan, tailSpan] = Array.from(root.children);

    const getSelectionSpy = vi.spyOn(window, "getSelection").mockReturnValue({
      rangeCount: 1,
      anchorNode: headSpan.firstChild,
      focusNode: tailSpan.firstChild,
      toString: () => "very-long-subdomain.example-origin\n.example.com",
    } as unknown as Selection);

    const setData = vi.fn();
    fireEvent.copy(root, {
      clipboardData: { setData },
    });

    expect(setData).toHaveBeenCalledWith("text/plain", LONG_HOST);
    getSelectionSpy.mockRestore();
  });
});
