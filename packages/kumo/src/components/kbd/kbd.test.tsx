import { createRef } from "react";
import { describe, expect, it } from "vite-plus/test";
import { render } from "@testing-library/react";
import { Kbd } from "./kbd";

const text = (ui: React.ReactElement) =>
  render(ui).container.querySelector("kbd")?.textContent;

describe("Kbd", () => {
  it("renders both platform forms for modifiers, typed or passed as props", () => {
    expect(text(<Kbd meta>K</Kbd>)).toBe("⌘Ctrl+K");
    expect(text(<Kbd>⌘K</Kbd>)).toBe("⌘Ctrl+K");
    expect(
      text(
        <Kbd meta shift ctrl alt>
          P
        </Kbd>,
      ),
    ).toBe("⌃⌥⇧⌘Ctrl+Alt+Shift+P");
  });

  it("marks non-Apple platforms on mount, without the platform script", () => {
    document.documentElement.classList.remove("win");
    render(<Kbd meta>K</Kbd>);

    expect(document.documentElement.classList.contains("win")).toBe(true);
  });

  it("draws named keys over their character with a spoken name", () => {
    const { container } = render(<Kbd enter>ignored</Kbd>);
    const symbol = container.querySelector('[data-symbol="⏎"]');

    expect(symbol?.getAttribute("aria-label")).toBe("Return");
    expect(symbol?.textContent).toBe("⏎");
    expect(symbol?.querySelector("svg")).not.toBeNull();
    expect(container.textContent).toBe("⏎");
  });

  it("forwards its ref to the kbd element", () => {
    const ref = createRef<HTMLElement>();
    render(<Kbd ref={ref} esc />);

    expect(ref.current?.tagName).toBe("KBD");
    expect(ref.current?.textContent).toBe("Esc");
  });
});
