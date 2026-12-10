import { CheckCircleIcon, CircleDashedIcon } from "@phosphor-icons/react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { ProgressCircle } from "./progress-circle";

describe("ProgressCircle", () => {
  it("announces the exact step counts while filling the nearest number of segments", () => {
    render(
      <ProgressCircle
        completedCount={3}
        totalCount={12}
        aria-label="Onboarding progress"
      />,
    );

    const progress = screen.getByRole("progressbar", {
      name: "Onboarding progress",
    });
    expect(progress.getAttribute("aria-valuemin")).toBe("0");
    expect(progress.getAttribute("aria-valuenow")).toBe("3");
    expect(progress.getAttribute("aria-valuemax")).toBe("12");
    expect(progress.getAttribute("aria-valuetext")).toBe(
      "3 of 12 steps complete",
    );
    expect(screen.getByText("3 / 12")).toBeTruthy();

    const icon = progress.querySelector("svg");
    expect(icon?.getAttribute("aria-hidden")).toBe("true");
    expect(icon?.querySelectorAll("path.stroke-kumo-brand")).toHaveLength(2);
    expect(icon?.querySelectorAll("path.stroke-kumo-fill")).toHaveLength(4);
  });

  it("keeps the completed count before the total in right-to-left layouts", () => {
    render(
      <div dir="rtl">
        <ProgressCircle
          completedCount={3}
          totalCount={12}
          aria-label="Onboarding progress"
        />
      </div>,
    );

    expect(screen.getByText("3 / 12").getAttribute("dir")).toBe("ltr");
  });

  it.each([
    [1, 1],
    [99, 5],
  ])("keeps %i percent visibly in progress", (completedCount, segments) => {
    render(
      <ProgressCircle
        completedCount={completedCount}
        totalCount={100}
        aria-label="Onboarding progress"
      />,
    );

    const progress = screen.getByRole("progressbar");
    expect(progress.querySelectorAll("path.stroke-kumo-brand")).toHaveLength(
      segments,
    );
    expect(progress.hasAttribute("data-complete")).toBe(false);
  });

  it("switches from a dashed circle to a filled check when all steps are complete", () => {
    const { container: icons } = render(
      <>
        <CircleDashedIcon />
        <CheckCircleIcon weight="fill" />
      </>,
    );
    const [dashedCircle, filledCheck] = icons.querySelectorAll("svg");
    const { rerender } = render(
      <ProgressCircle
        completedCount={0}
        totalCount={12}
        aria-label="Onboarding progress"
      />,
    );

    const progress = screen.getByRole("progressbar");
    expect(progress.querySelector("svg")?.innerHTML).toBe(
      dashedCircle?.innerHTML,
    );
    expect(screen.getByText("0 / 12")).toBeTruthy();

    rerender(
      <ProgressCircle
        completedCount={12}
        totalCount={12}
        aria-label="Onboarding progress"
      />,
    );
    expect(progress.querySelector("svg")?.innerHTML).toBe(
      filledCheck?.innerHTML,
    );
    expect(progress.hasAttribute("data-complete")).toBe(true);
    expect(screen.getByText("12 / 12")).toBeTruthy();
  });

  it("keeps a zero-step checklist empty with a valid accessible range", () => {
    render(
      <ProgressCircle
        completedCount={1}
        totalCount={0}
        aria-label="Onboarding progress"
      />,
    );

    const progress = screen.getByRole("progressbar");
    expect(screen.getByText("0 / 0")).toBeTruthy();
    expect(progress.getAttribute("aria-valuenow")).toBe("0");
    expect(progress.getAttribute("aria-valuemax")).toBe("1");
    expect(progress.getAttribute("aria-valuetext")).toBe(
      "0 of 0 steps complete",
    );
    expect(progress.hasAttribute("data-complete")).toBe(false);
  });

  it.each([
    [-2, 12, "0 / 12"],
    [Infinity, 12, "0 / 12"],
    [2, NaN, "0 / 0"],
    [3.9, 12.9, "3 / 12"],
    [14, 12, "12 / 12"],
  ])("normalizes counts %s / %s to %s", (completedCount, totalCount, count) => {
    render(
      <ProgressCircle
        completedCount={completedCount}
        totalCount={totalCount}
        aria-label="Onboarding progress"
      />,
    );

    expect(screen.getByText(count)).toBeTruthy();
  });

  it.each([
    [undefined, "[&>svg]:size-4", "text-xs"],
    ["sm", "[&>svg]:size-3", "text-xs"],
    ["lg", "[&>svg]:size-5", "text-sm"],
  ] as const)("applies the size option %s", (size, iconSize, textSize) => {
    render(
      <ProgressCircle
        completedCount={3}
        totalCount={12}
        size={size}
        aria-label="Onboarding progress"
      />,
    );

    const progress = screen.getByRole("progressbar");
    expect(progress.classList.contains(iconSize)).toBe(true);
    expect(progress.classList.contains(textSize)).toBe(true);
  });

  it("keeps the accessible count when the visible count is hidden", () => {
    render(
      <ProgressCircle
        completedCount={3}
        totalCount={12}
        variant="icon-only"
        aria-label="Onboarding progress"
      />,
    );

    const progress = screen.getByRole("progressbar", {
      name: "Onboarding progress",
    });
    expect(screen.queryByText("3 / 12")).toBeNull();
    expect(progress.querySelector("svg")).toBeTruthy();
    expect(progress.getAttribute("aria-valuetext")).toBe(
      "3 of 12 steps complete",
    );
  });

  it("supports an external label and a translated value announcement", () => {
    render(
      <>
        <span id="onboarding-progress">Progression</span>
        <ProgressCircle
          completedCount={3}
          totalCount={12}
          size="lg"
          aria-labelledby="onboarding-progress"
          aria-valuetext="3 étapes sur 12 terminées"
          className="custom-progress [&>svg]:size-6"
        />
      </>,
    );

    const progress = screen.getByRole("progressbar", { name: "Progression" });
    expect(progress.getAttribute("aria-valuetext")).toBe(
      "3 étapes sur 12 terminées",
    );
    expect(progress.classList.contains("custom-progress")).toBe(true);
    expect(progress.classList.contains("[&>svg]:size-6")).toBe(true);
    expect(progress.classList.contains("[&>svg]:size-5")).toBe(false);
  });
});
