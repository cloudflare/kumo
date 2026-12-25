import { createRef } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it } from "vite-plus/test";
import { render, screen } from "@testing-library/react";
import { Kbd, KUMO_KBD_VARIANTS } from "./kbd";

const originalPlatform = Object.getOwnPropertyDescriptor(
  window.navigator,
  "platform",
);
const originalUserAgent = Object.getOwnPropertyDescriptor(
  window.navigator,
  "userAgent",
);
const originalUserAgentData = Object.getOwnPropertyDescriptor(
  window.navigator,
  "userAgentData",
);

function mockNavigatorPlatform(platform: string, userAgent = "") {
  Object.defineProperty(window.navigator, "userAgentData", {
    value: undefined,
    configurable: true,
  });
  Object.defineProperty(window.navigator, "platform", {
    value: platform,
    configurable: true,
  });
  Object.defineProperty(window.navigator, "userAgent", {
    value: userAgent,
    configurable: true,
  });
}

afterEach(() => {
  if (originalPlatform) {
    Object.defineProperty(window.navigator, "platform", originalPlatform);
  }
  if (originalUserAgent) {
    Object.defineProperty(window.navigator, "userAgent", originalUserAgent);
  }
  if (originalUserAgentData) {
    Object.defineProperty(
      window.navigator,
      "userAgentData",
      originalUserAgentData,
    );
  } else {
    delete (window.navigator as { userAgentData?: unknown }).userAgentData;
  }
});

describe("Kbd", () => {
  it("renders a semantic <kbd> element with children and forwards ref", () => {
    const ref = createRef<HTMLElement>();
    render(
      <Kbd ref={ref} className="custom-class">
        Esc
      </Kbd>,
    );

    const el = screen.getByText("Esc");
    expect(el.tagName).toBe("KBD");
    expect(el.getAttribute("data-kumo-component")).toBe("Kbd");
    expect(el.getAttribute("dir")).toBe("ltr");
    expect(el.className).toContain("custom-class");
    expect(ref.current).toBe(el);
  });

  it("applies variant and size classes", () => {
    render(
      <Kbd variant="subtle" size="base" data-testid="kbd">
        K
      </Kbd>,
    );

    const el = screen.getByTestId("kbd");
    expect(el.className).toContain("bg-kumo-control");
    expect(el.className).toContain("text-sm");
    expect(Object.keys(KUMO_KBD_VARIANTS.variant)).toEqual([
      "default",
      "subtle",
      "ghost",
    ]);
  });

  it("renders macOS symbols with accessible labels for modifiers", () => {
    render(
      <Kbd meta shift alt ctrl platform="mac" data-testid="kbd">
        P
      </Kbd>,
    );

    const el = screen.getByTestId("kbd");
    expect(el.textContent).toBe("⌃⌥⇧⌘P");
    expect(screen.getByRole("img", { name: "Control" }).textContent).toBe("⌃");
    expect(screen.getByRole("img", { name: "Option" }).textContent).toBe("⌥");
    expect(screen.getByRole("img", { name: "Shift" }).textContent).toBe("⇧");
    expect(screen.getByRole("img", { name: "Command" }).textContent).toBe("⌘");
  });

  it("renders Windows/Linux key names joined with + and deduplicates meta+ctrl", () => {
    render(
      <Kbd meta ctrl shift platform="other" data-testid="kbd">
        P
      </Kbd>,
    );

    expect(screen.getByTestId("kbd").textContent).toBe("Ctrl+Shift+P");
  });

  it("omits trailing + when modifiers are rendered without children", () => {
    render(<Kbd meta platform="other" data-testid="kbd" />);
    expect(screen.getByTestId("kbd").textContent).toBe("Ctrl");
  });

  it("auto-detects client platform via navigator", () => {
    mockNavigatorPlatform("Win32", "Mozilla/5.0 (Windows NT 10.0; Win64)");
    const { rerender } = render(
      <Kbd meta data-testid="kbd">
        K
      </Kbd>,
    );
    expect(screen.getByTestId("kbd").textContent).toBe("Ctrl+K");

    mockNavigatorPlatform("MacIntel", "Mozilla/5.0 (Macintosh)");
    rerender(
      <Kbd meta data-testid="kbd">
        K
      </Kbd>,
    );
    expect(screen.getByTestId("kbd").textContent).toBe("⌘K");
  });

  it("renders SSR HTML cleanly with macOS default snapshot", () => {
    const html = renderToString(<Kbd meta>K</Kbd>);
    expect(html).toContain("<kbd");
    expect(html).toContain("⌘");
    expect(html).toContain("K");
  });
});
