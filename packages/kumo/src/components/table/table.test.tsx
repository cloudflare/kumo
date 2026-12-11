import { describe, expect, it, vi } from "vite-plus/test";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Table } from "./table";

describe("Table styling", () => {
  it("uses alternating row backgrounds without body row borders", () => {
    const { container } = render(
      <Table>
        <Table.Body>
          <Table.Row data-testid="default-row">
            <Table.Cell>Default</Table.Cell>
          </Table.Row>
          <Table.Row data-testid="selected-row" variant="selected">
            <Table.Cell>Selected</Table.Cell>
          </Table.Row>
        </Table.Body>
      </Table>,
    );

    expect(screen.getByTestId("default-row").className).toContain(
      "even:bg-kumo-elevated",
    );
    expect(screen.getByTestId("selected-row").className).not.toContain(
      "even:bg-kumo-elevated",
    );
    expect(container.querySelector("table")?.className).not.toContain(
      "[&_td]:border",
    );
  });
});

describe("Table.CheckCell / Table.CheckHead", () => {
  it("calls onCheckedChange with the new checked state", async () => {
    const onCheckedChange = vi.fn();
    render(
      <table>
        <tbody>
          <tr>
            <Table.CheckCell
              checked={false}
              onCheckedChange={onCheckedChange}
            />
          </tr>
        </tbody>
      </table>,
    );

    const checkbox = screen.getByRole("checkbox");
    checkbox.click();

    expect(onCheckedChange).toHaveBeenCalledTimes(1);
    expect(onCheckedChange.mock.calls[0][0]).toBe(true);
    // second arg is optional event details object
    expect(onCheckedChange.mock.calls[0][1]).toBeDefined();
  });

  it("still calls the deprecated onValueChange for backward compatibility", () => {
    const onValueChange = vi.fn();
    render(
      <table>
        <tbody>
          <tr>
            <Table.CheckCell checked={false} onValueChange={onValueChange} />
          </tr>
        </tbody>
      </table>,
    );

    screen.getByRole("checkbox").click();

    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith(true);
  });

  it("calls both onCheckedChange and onValueChange when both are provided", () => {
    const onCheckedChange = vi.fn();
    const onValueChange = vi.fn();
    render(
      <table>
        <thead>
          <tr>
            <Table.CheckHead
              checked={false}
              onCheckedChange={onCheckedChange}
              onValueChange={onValueChange}
            />
          </tr>
        </thead>
      </table>,
    );

    screen.getByRole("checkbox").click();

    expect(onCheckedChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });
});

describe("Table.CopyCell", () => {
  it("copies value to clipboard, stops row click propagation, and announces status", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    const onCopy = vi.fn();
    const onRowClick = vi.fn();

    render(
      <Table>
        <Table.Body>
          <Table.Row onClick={onRowClick}>
            <Table.CopyCell
              value="cf_live_12345"
              mono
              copyLabel="Copy API key"
              copiedLabel="API key copied"
              onCopy={onCopy}
            />
          </Table.Row>
        </Table.Body>
      </Table>,
    );

    expect(screen.getByText("cf_live_12345")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Copy API key" }));

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith("cf_live_12345");
      expect(onCopy).toHaveBeenCalledTimes(1);
      expect(screen.getByText("API key copied")).toBeTruthy();
    });
    expect(onRowClick).not.toHaveBeenCalled();
  });
});

describe("Table.EmptyCell", () => {
  it("renders a muted em-dash with an accessible label by default and accepts custom children", () => {
    render(
      <Table>
        <Table.Body>
          <Table.Row>
            <Table.EmptyCell />
            <Table.EmptyCell>N/A</Table.EmptyCell>
          </Table.Row>
        </Table.Body>
      </Table>,
    );

    expect(screen.getByLabelText("No value")).toBeTruthy();
    expect(screen.getByText("N/A")).toBeTruthy();
  });
});

describe("Table.EmptyRow", () => {
  it("spans the requested columns for structured and children-only empty states", () => {
    const { rerender } = render(
      <Table>
        <Table.Body>
          <Table.EmptyRow
            colSpan={4}
            title="No records found"
            description="Try adjusting your filters."
            actions={<button type="button">Reset</button>}
          />
        </Table.Body>
      </Table>,
    );

    const cell = screen.getByRole("cell");
    expect(cell.getAttribute("colspan")).toBe("4");
    expect(screen.getByText("No records found")).toBeTruthy();
    expect(screen.getByText("Try adjusting your filters.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Reset" })).toBeTruthy();

    rerender(
      <Table>
        <Table.Body>
          <Table.EmptyRow colSpan={3}>Nothing here yet.</Table.EmptyRow>
        </Table.Body>
      </Table>,
    );

    expect(screen.getByRole("cell").getAttribute("colspan")).toBe("3");
    expect(screen.getByText("Nothing here yet.")).toBeTruthy();
  });
});

describe("Table.SkeletonRows", () => {
  it("renders the requested rows and columns for both numeric and width-array inputs", () => {
    const { container, rerender } = render(
      <Table>
        <Table.Body>
          <Table.SkeletonRows rows={3} columns={4} />
        </Table.Body>
      </Table>,
    );

    const rows = container.querySelectorAll("tbody tr");
    expect(rows).toHaveLength(3);
    expect(rows[0].getAttribute("aria-hidden")).toBe("true");
    expect(rows[0].querySelectorAll("td")).toHaveLength(4);

    rerender(
      <Table>
        <Table.Body>
          <Table.SkeletonRows rows={2} columns={["w-32", null, "w-16"]} />
        </Table.Body>
      </Table>,
    );

    const customRows = container.querySelectorAll("tbody tr");
    expect(customRows).toHaveLength(2);
    const cells = customRows[0].querySelectorAll("td");
    expect(cells).toHaveLength(3);
    expect(cells[0].querySelector(".w-32")).toBeTruthy();
    expect(cells[2].querySelector(".w-16")).toBeTruthy();
  });
});
