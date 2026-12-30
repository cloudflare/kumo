import { describe, expect, it, vi } from "vite-plus/test";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Tabs } from "./tabs";

const baseTabs = [
  { value: "overview", label: "Overview" },
  { value: "metrics", label: "Metrics" },
  { value: "deployments", label: "Deployments" },
  { value: "observability", label: "Observability" },
  { value: "domains", label: "Domains" },
  { value: "access", label: "Access" },
  { value: "settings", label: "Settings" },
];

const extraTabs = [
  { value: "analytics", label: "Analytics" },
  { value: "logs", label: "Logs" },
  { value: "security", label: "Security" },
];

describe("Tabs", () => {
  it("names the tab list and disables a tab", () => {
    render(
      <Tabs
        aria-label="Project sections"
        tabs={[
          { value: "overview", label: "Overview" },
          { value: "billing", label: "Billing", disabled: true },
        ]}
      />,
    );

    expect(
      screen.getByRole("tablist", { name: "Project sections" }),
    ).toBeTruthy();
    const billingTab = screen.getByRole("tab", { name: "Billing" });
    expect(billingTab.getAttribute("aria-disabled")).toBe("true");
    expect(billingTab.hasAttribute("data-disabled")).toBe(true);
    expect(billingTab.className).toContain("data-disabled:cursor-not-allowed");
    expect(billingTab.className).toContain("data-disabled:opacity-50");
  });

  it("skips a disabled first tab when selecting the uncontrolled default", () => {
    render(
      <Tabs
        tabs={[
          { value: "overview", label: "Overview", disabled: true },
          { value: "billing", label: "Billing" },
        ]}
      />,
    );

    expect(
      screen
        .getByRole("tab", { name: "Overview" })
        .getAttribute("aria-selected"),
    ).toBe("false");
    expect(
      screen
        .getByRole("tab", { name: "Billing" })
        .getAttribute("aria-selected"),
    ).toBe("true");
  });

  it("forwards nativeButton=false for link-rendered tabs", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    render(
      <Tabs
        variant="underline"
        selectedValue="overview"
        tabs={[
          {
            value: "overview",
            label: "Overview",
            nativeButton: false,
            render: ({ children, ...props }) => (
              <a {...props} href="/settings/overview">
                {children}
              </a>
            ),
          },
          {
            value: "members",
            label: "Members",
            nativeButton: false,
            render: ({ children, ...props }) => (
              <a {...props} href="/settings/members">
                {children}
              </a>
            ),
          },
        ]}
      />,
    );

    expect(
      screen.getByRole("tab", { name: "Overview" }).getAttribute("href"),
    ).toBe("/settings/overview");
    expect(
      warnSpy.mock.calls.some(([message]) =>
        String(message).includes("nativeButton"),
      ),
    ).toBe(false);

    warnSpy.mockRestore();
  });

  it("hides overflow controls when removed tabs leave the remaining tabs fitting", async () => {
    const { container, rerender } = render(
      <Tabs selectedValue="settings" tabs={[...baseTabs, ...extraTabs]} />,
    );
    const list = screen.getByRole("tablist");

    setTabListSize(list, {
      clientWidth: 600,
      scrollWidth: 800,
    });
    fireEvent.scroll(list);

    const endControl = container.querySelector(
      '[data-kumo-part="overflow-control"][data-side="end"]',
    );

    await waitFor(() =>
      expect(endControl?.getAttribute("aria-hidden")).toBe("false"),
    );

    setTabListSize(list, {
      clientWidth: 588,
      scrollWidth: 588,
    });
    rerender(<Tabs selectedValue="settings" tabs={baseTabs} />);

    await waitFor(() =>
      expect(endControl?.getAttribute("aria-hidden")).toBe("true"),
    );
  });

  it("keeps the segmented tabs at the same offset inside the list when it starts or stops overflowing", async () => {
    render(<Tabs selectedValue="overview" tabs={baseTabs} />);
    const list = screen.getByRole("tablist");
    // Classes that position the tabs inside the list (the indicator's offsets
    // are measured against them and aren't re-measured on a class change).
    const layoutClasses = () =>
      list.className
        .split(/\s+/)
        .filter((c) => /^-?(top|m[xy]?|p[xy]?|h)-/.test(c))
        .sort();

    const fitting = layoutClasses();
    // The padding reaching past the root lets clicks through while the tabs fit.
    expect(list.className).toContain("pointer-events-none");
    expect(screen.getByRole("tab", { name: "Overview" }).className).toContain(
      "pointer-events-auto",
    );
    expect(fitting).toEqual(
      expect.arrayContaining([
        "-top-1",
        "-mx-0.5",
        "px-0.5",
        "py-1",
        "h-[calc(var(--spacing-kumo-control-base)+0.5rem)]",
      ]),
    );

    setTabListSize(list, { clientWidth: 200, scrollWidth: 600 });
    fireEvent.scroll(list);
    await waitFor(() =>
      expect(list.hasAttribute("data-overflowing")).toBe(true),
    );
    expect(layoutClasses()).toEqual(fitting);
    expect(list.className).not.toContain("pointer-events-none");

    setTabListSize(list, { clientWidth: 600, scrollWidth: 600 });
    fireEvent.scroll(list);
    await waitFor(() =>
      expect(list.hasAttribute("data-overflowing")).toBe(false),
    );
    expect(layoutClasses()).toEqual(fitting);
  });

  it("matches Button heights and radii for segmented base and sm sizes with an expanded list viewport", () => {
    const { container, rerender } = render(
      <Tabs
        variant="segmented"
        size="base"
        selectedValue="overview"
        tabs={baseTabs}
      />,
    );
    const list = screen.getByRole("tablist");
    const root = list.parentElement!;
    const track = container.querySelector('[data-kumo-part="track"]')!;
    const indicator = container.querySelector('[data-kumo-part="indicator"]')!;

    for (const el of [root, track]) {
      expect(el.className).toContain("h-(--spacing-kumo-control-base)");
      expect(el.className).toContain("rounded-(--radius-kumo-control)");
    }
    expect(indicator.className).toContain("rounded-(--radius-kumo-control)");
    expect(list.className).toContain(
      "h-[calc(var(--spacing-kumo-control-base)+0.5rem)]",
    );
    expect(list.className).toContain("rounded-(--radius-kumo-control)");
    expect(list.className).toContain("-top-1");
    expect(list.className).toContain("-mx-0.5");
    expect(list.className).toContain("px-0.5");
    expect(list.className).toContain("py-1");

    rerender(
      <Tabs
        variant="segmented"
        size="sm"
        selectedValue="overview"
        tabs={baseTabs}
      />,
    );
    for (const el of [root, track]) {
      expect(el.className).toContain("h-(--spacing-kumo-control-sm)");
      expect(el.className).toContain("rounded-(--radius-kumo-control-sm)");
    }
    expect(indicator.className).toContain("rounded-(--radius-kumo-control-sm)");
    expect(list.className).toContain(
      "h-[calc(var(--spacing-kumo-control-sm)+0.5rem)]",
    );
    expect(list.className).toContain("rounded-(--radius-kumo-control-sm)");
  });

  it("transitions cleanly between empty and non-empty tabs without violating rules of hooks", () => {
    const onValueChange = vi.fn();
    const { container, rerender } = render(
      <Tabs tabs={[]} onValueChange={onValueChange} />,
    );

    expect(container.firstChild).toBeNull();

    rerender(
      <Tabs
        tabs={[
          { value: "overview", label: "Overview" },
          { value: "settings", label: "Settings" },
        ]}
        onValueChange={onValueChange}
      />,
    );

    expect(screen.getByRole("tablist")).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Settings" }));
    expect(onValueChange).toHaveBeenCalledWith("settings");

    rerender(<Tabs tabs={[]} onValueChange={onValueChange} />);
    expect(container.firstChild).toBeNull();
  });

  it("scrolls an overflowing tab horizontally without calling scrollIntoView, respecting reduced motion and RTL", () => {
    const matchMediaSpy = vi.spyOn(window, "matchMedia").mockReturnValue({
      matches: false,
    } as MediaQueryList);

    const { rerender } = render(
      <Tabs selectedValue="overview" tabs={baseTabs} />,
    );
    const list = screen.getByRole("tablist");
    setTabListSize(list, { clientWidth: 200, scrollWidth: 600 });
    list.scrollLeft = 0;

    const scrollToSpy = vi.fn();
    list.scrollTo = scrollToSpy;
    vi.spyOn(list, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 200, 32),
    );

    const settingsTab = screen.getByRole("tab", { name: "Settings" });
    const scrollIntoViewSpy = vi.fn();
    settingsTab.scrollIntoView = scrollIntoViewSpy;
    vi.spyOn(settingsTab, "getBoundingClientRect").mockReturnValue(
      new DOMRect(240, 0, 80, 32),
    );

    fireEvent.click(settingsTab);

    expect(scrollIntoViewSpy).not.toHaveBeenCalled();
    expect(scrollToSpy).toHaveBeenCalledWith({
      left: 120,
      behavior: "smooth",
    });

    // Respects prefers-reduced-motion: reduce
    scrollToSpy.mockClear();
    matchMediaSpy.mockReturnValue({ matches: true } as MediaQueryList);
    fireEvent.click(settingsTab);
    expect(scrollToSpy).toHaveBeenCalledWith({
      left: 120,
      behavior: "auto",
    });

    // Respects RTL direction (overflowing toward the start/right edge)
    scrollToSpy.mockClear();
    list.style.direction = "rtl";
    rerender(<Tabs selectedValue="overview" tabs={baseTabs} />);
    fireEvent.scroll(list);

    const overviewTab = screen.getByRole("tab", { name: "Overview" });
    vi.spyOn(overviewTab, "getBoundingClientRect").mockReturnValue(
      new DOMRect(180, 0, 80, 32),
    );
    fireEvent.click(overviewTab);
    expect(scrollToSpy).toHaveBeenCalledWith({
      left: 60,
      behavior: "auto",
    });

    matchMediaSpy.mockRestore();
  });
});

function setTabListSize(
  list: HTMLElement,
  { clientWidth, scrollWidth }: { clientWidth: number; scrollWidth: number },
) {
  defineReadonlyNumber(list, "clientWidth", clientWidth);
  defineReadonlyNumber(list, "scrollWidth", scrollWidth);
}

function defineReadonlyNumber(
  element: HTMLElement,
  property: "clientWidth" | "scrollWidth",
  value: number,
) {
  Object.defineProperty(element, property, {
    configurable: true,
    value,
  });
}
