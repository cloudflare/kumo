import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { Grid, GridItem } from "./grid";

describe("Grid", () => {
  it("applies the requested gap and limits mobile dividers to the four-column preset", () => {
    const { rerender } = render(
      <Grid data-testid="grid" variant="4up" gap="sm" mobileDivider>
        <GridItem>First cell</GridItem>
      </Grid>,
    );

    const grid = screen.getByTestId("grid");
    expect(grid.classList.contains("xl:grid-cols-4")).toBe(true);
    expect(grid.classList.contains("gap-3")).toBe(true);
    expect(screen.getByText("First cell").classList.contains("border-b")).toBe(
      true,
    );

    rerender(
      <Grid variant="2up" mobileDivider>
        <GridItem>First cell</GridItem>
      </Grid>,
    );
    expect(screen.getByText("First cell").classList.contains("border-b")).toBe(
      false,
    );
  });
});
