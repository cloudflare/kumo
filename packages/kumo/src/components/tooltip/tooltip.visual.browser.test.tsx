import { describe, expect, test } from "vite-plus/test";
import { render } from "vitest-browser-react";
import { Badge } from "../badge/badge";
import { Text } from "../text/text";
import { Tooltip } from "./tooltip";

const LABEL = "192.0.2.0/24";

function expectTruncated(element: Element) {
  expect(element.scrollWidth).toBeGreaterThan(element.clientWidth);
}

describe("Tooltip visual contracts", () => {
  test("keeps a truncating Text trigger visible", async () => {
    const { getByTestId } = await render(
      // w-16 (64px) is narrower than the label, so the trigger must truncate.
      <div className="w-16" data-testid="tooltip-text-trigger">
        <Tooltip content="Network range details">
          <Text as="span" size="sm" truncate>
            {LABEL}
          </Text>
        </Tooltip>
      </div>,
    );

    expectTruncated(
      getByTestId("tooltip-text-trigger").getByText(LABEL).element(),
    );

    await expect
      .element(getByTestId("tooltip-text-trigger"))
      .toMatchScreenshot("truncating-text-trigger");
  });

  test("truncates a Text trigger between siblings in a flex row", async () => {
    const { getByTestId } = await render(
      // The trigger is a flex item here, so it also needs min-w-0 to shrink.
      <div
        className="flex w-32 items-center gap-1"
        data-testid="tooltip-flex-trigger"
      >
        <span className="size-2 shrink-0 rounded-full bg-kumo-brand" />
        <Tooltip content="Network range details">
          <Text as="span" size="sm" truncate>
            {LABEL}
          </Text>
        </Tooltip>
        <Badge>Active</Badge>
      </div>,
    );

    const row = getByTestId("tooltip-flex-trigger");
    expectTruncated(row.getByText(LABEL).element());
    const rowRight = row.element().getBoundingClientRect().right;
    const badgeRight = row
      .getByText("Active")
      .element()
      .getBoundingClientRect().right;
    expect(badgeRight).toBeLessThanOrEqual(rowRight);

    await expect.element(row).toMatchScreenshot("truncating-flex-trigger");
  });
});
