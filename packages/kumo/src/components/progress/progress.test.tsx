import { describe, it, expect } from "vite-plus/test";
import { render, screen } from "@testing-library/react";
import { createRef } from "react";
import { Progress } from "./progress";

describe("Progress", () => {
  it("renders determinate progress with label, percentage, and ARIA attributes", () => {
    render(<Progress label="Uploading files" value={65} />);

    const bar = screen.getByRole("progressbar", { name: "Uploading files" });
    expect(bar.getAttribute("aria-valuenow")).toBe("65");
    expect(bar.getAttribute("aria-valuemin")).toBe("0");
    expect(bar.getAttribute("aria-valuemax")).toBe("100");
    expect(bar.hasAttribute("data-progressing")).toBe(true);
    expect(screen.getByText("65%")).toBeTruthy();

    const indicator = bar.querySelector(
      ":scope > [data-progressing] > [data-progressing]",
    ) as HTMLElement;
    expect(indicator.style.width).toBe("65%");
  });

  it("marks progress complete when value reaches max", () => {
    render(<Progress label="Deploy" value={100} />);

    const bar = screen.getByRole("progressbar", { name: "Deploy" });
    expect(bar.hasAttribute("data-complete")).toBe(true);
    expect(screen.getByText("100%")).toBeTruthy();
  });

  it("renders indeterminate progress when value is null or omitted and respects reduced motion", () => {
    const { rerender } = render(<Progress label="Connecting" value={null} />);

    const bar = screen.getByRole("progressbar", { name: "Connecting" });
    expect(bar.hasAttribute("data-indeterminate")).toBe(true);
    expect(bar.getAttribute("aria-valuenow")).toBeNull();
    expect(screen.queryByText(/%/)).toBeNull();

    const indicator = bar.querySelector(
      ":scope > [data-indeterminate] > [data-indeterminate]",
    );
    expect(indicator?.className).toContain(
      "data-indeterminate:animate-progress-indeterminate",
    );
    expect(indicator?.className).toContain(
      "motion-reduce:data-indeterminate:animate-none",
    );

    rerender(<Progress label="Connecting" />);
    expect(
      screen
        .getByRole("progressbar", { name: "Connecting" })
        .hasAttribute("data-indeterminate"),
    ).toBe(true);
  });

  it("supports customValue, showValue={false}, and label-less bars", () => {
    const { rerender } = render(
      <Progress label="Syncing" value={3} max={5} customValue="3 / 5 files" />,
    );
    expect(screen.getByText("3 / 5 files")).toBeTruthy();
    expect(screen.queryByText("60%")).toBeNull();

    rerender(<Progress label="Background job" value={40} showValue={false} />);
    expect(screen.queryByText("40%")).toBeNull();

    rerender(
      <Progress aria-label="Compact loading" value={50} showValue={false} />,
    );
    const bar = screen.getByRole("progressbar", { name: "Compact loading" });
    expect(bar.querySelector("div.justify-between")).toBeNull();
  });

  it("applies size variants, custom class overrides, and forwards ref", () => {
    const ref = createRef<HTMLDivElement>();
    const { rerender } = render(
      <Progress
        ref={ref}
        label="Build"
        value={50}
        size="sm"
        trackClassName="custom-track"
        indicatorClassName="bg-kumo-success"
      />,
    );

    expect(ref.current).toBeInstanceOf(HTMLDivElement);
    const track = ref.current?.querySelector(".custom-track");
    expect(track?.className).toContain("h-1");
    expect(track?.firstElementChild?.className).toContain("bg-kumo-success");

    rerender(
      <Progress
        ref={ref}
        label="Build"
        value={50}
        size="lg"
        trackClassName="custom-track"
      />,
    );
    expect(ref.current?.querySelector(".custom-track")?.className).toContain(
      "h-3",
    );
  });
});
