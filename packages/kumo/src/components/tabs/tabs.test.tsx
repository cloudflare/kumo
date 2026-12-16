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
