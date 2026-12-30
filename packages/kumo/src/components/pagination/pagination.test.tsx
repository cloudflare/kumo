import { describe, it, expect, vi } from "vite-plus/test";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { Pagination } from "./pagination";

function renderPagination(
  options: {
    page?: number;
    perPage?: number;
    totalCount?: number;
    hasNextPage?: boolean;
    setPage?: (page: number) => void;
    controls?: "full" | "simple";
    pageSelector?: "input" | "dropdown";
  } = {},
) {
  const {
    page = 1,
    perPage = 10,
    hasNextPage,
    setPage = vi.fn(),
    controls = "full" as const,
    pageSelector,
  } = options;
  const totalCount = "totalCount" in options ? options.totalCount : 100;

  return render(
    <Pagination
      page={page}
      setPage={setPage}
      perPage={perPage}
      totalCount={totalCount}
      hasNextPage={hasNextPage}
    >
      <Pagination.Info />
      <Pagination.Controls controls={controls} pageSelector={pageSelector} />
    </Pagination>,
  );
}

const noop = () => {};

/** hideOnSinglePage pagination with a page size selector. */
function WithPageSize({
  perPage,
  totalCount,
  options,
}: {
  perPage: number;
  totalCount: number;
  options?: number[];
}) {
  return (
    <Pagination
      hideOnSinglePage
      page={1}
      setPage={noop}
      perPage={perPage}
      totalCount={totalCount}
    >
      <Pagination.Info />
      <Pagination.PageSize value={perPage} onChange={noop} options={options} />
      <Pagination.Controls />
    </Pagination>
  );
}

/** Consumes object children itself, as react-i18next's Trans does. */
function ObjectChildren({ children }: { children: { count: number } }) {
  return <span>Total: {children.count}</span>;
}

describe("Pagination", () => {
  describe("Controls", () => {
    it("renders navigation buttons", () => {
      renderPagination();

      expect(screen.getByLabelText("First page")).toBeTruthy();
      expect(screen.getByLabelText("Previous page")).toBeTruthy();
      expect(screen.getByLabelText("Next page")).toBeTruthy();
      expect(screen.getByLabelText("Last page")).toBeTruthy();
    });

    it("renders page number input by default", () => {
      renderPagination();

      expect(screen.getByLabelText("Page number")).toBeTruthy();
      expect(screen.getByLabelText("Page number").tagName.toLowerCase()).toBe(
        "input",
      );
    });

    it("disables first/previous buttons on first page", () => {
      renderPagination({ page: 1 });

      expect(screen.getByLabelText("First page").hasAttribute("disabled")).toBe(
        true,
      );
      expect(
        screen.getByLabelText("Previous page").hasAttribute("disabled"),
      ).toBe(true);
    });

    it("disables next/last buttons on last page", () => {
      renderPagination({ page: 10, perPage: 10, totalCount: 100 });

      expect(screen.getByLabelText("Next page").hasAttribute("disabled")).toBe(
        true,
      );
      expect(screen.getByLabelText("Last page").hasAttribute("disabled")).toBe(
        true,
      );
    });

    it("calls setPage when clicking next", () => {
      const setPage = vi.fn();
      renderPagination({ page: 1, setPage });

      fireEvent.click(screen.getByLabelText("Next page"));
      expect(setPage).toHaveBeenCalledWith(2);
    });

    it("calls setPage when clicking previous", () => {
      const setPage = vi.fn();
      renderPagination({ page: 3, setPage });

      fireEvent.click(screen.getByLabelText("Previous page"));
      expect(setPage).toHaveBeenCalledWith(2);
    });

    it("calls setPage when clicking first page", () => {
      const setPage = vi.fn();
      renderPagination({ page: 5, setPage });

      fireEvent.click(screen.getByLabelText("First page"));
      expect(setPage).toHaveBeenCalledWith(1);
    });

    it("calls setPage when clicking last page", () => {
      const setPage = vi.fn();
      renderPagination({ page: 5, perPage: 10, totalCount: 100, setPage });

      fireEvent.click(screen.getByLabelText("Last page"));
      expect(setPage).toHaveBeenCalledWith(10);
    });

    // Regression: <label> wrapper made "First page" appear hovered on sibling hover.
    it("InputGroup wrapper around controls is a <div>, not a <label>", () => {
      const { container } = renderPagination({
        page: 5,
        perPage: 10,
        totalCount: 100,
      });
      const group = container.querySelector(
        "[data-slot='input-group']",
      ) as HTMLElement;
      expect(group).toBeTruthy();
      expect(group.tagName).toBe("DIV");
      expect(group.tagName).not.toBe("LABEL");
      expect(group.getAttribute("data-focus-mode")).toBe("individual");
    });
  });

  describe("Enter key navigation (input mode)", () => {
    it("navigates to the typed page on Enter", async () => {
      const user = userEvent.setup();
      const setPage = vi.fn();
      renderPagination({ page: 1, setPage });

      const input = screen.getByLabelText("Page number");
      await user.clear(input);
      await user.type(input, "5");
      await user.keyboard("{Enter}");

      expect(setPage).toHaveBeenCalledWith(5);
    });

    it("clamps value to maxPage on Enter when input exceeds max", async () => {
      const user = userEvent.setup();
      const setPage = vi.fn();
      renderPagination({ page: 1, perPage: 10, totalCount: 100, setPage });

      const input = screen.getByLabelText("Page number");
      await user.clear(input);
      await user.type(input, "999");
      await user.keyboard("{Enter}");

      // maxPage is 10, so it should clamp to 10
      expect(setPage).toHaveBeenCalledWith(10);
    });

    it("clamps value to 1 on Enter when input is 0 or negative", async () => {
      const user = userEvent.setup();
      const setPage = vi.fn();
      renderPagination({ page: 5, setPage });

      const input = screen.getByLabelText("Page number");
      await user.clear(input);
      await user.type(input, "0");
      await user.keyboard("{Enter}");

      expect(setPage).toHaveBeenCalledWith(1);
    });

    it("still navigates on blur (existing behavior preserved)", async () => {
      const user = userEvent.setup();
      const setPage = vi.fn();
      renderPagination({ page: 1, setPage });

      const input = screen.getByLabelText("Page number");
      await user.clear(input);
      await user.type(input, "3");
      await user.tab(); // triggers blur

      expect(setPage).toHaveBeenCalledWith(3);
    });

    it("ignores non-numeric input on Enter and restores the current page", async () => {
      const user = userEvent.setup();
      const setPage = vi.fn();
      renderPagination({ page: 4, setPage });

      const input = screen.getByLabelText("Page number") as HTMLInputElement;
      await user.clear(input);
      await user.type(input, "abc");
      await user.keyboard("{Enter}");

      expect(setPage).not.toHaveBeenCalled();
      expect(input.value).toBe("4");
    });

    it("ignores non-numeric input on blur and restores the current page", async () => {
      const user = userEvent.setup();
      const setPage = vi.fn();
      renderPagination({ page: 4, setPage });

      const input = screen.getByLabelText("Page number") as HTMLInputElement;
      await user.clear(input);
      await user.type(input, "abc");
      await user.tab();

      expect(setPage).not.toHaveBeenCalled();
      expect(input.value).toBe("4");
    });

    it("ignores fractional page numbers and restores the current page", async () => {
      const user = userEvent.setup();
      const setPage = vi.fn();
      renderPagination({ page: 4, setPage });

      const input = screen.getByLabelText("Page number") as HTMLInputElement;
      await user.clear(input);
      await user.click(input);
      await user.paste("2.5");
      await user.keyboard("{Enter}");

      expect(setPage).not.toHaveBeenCalled();
      expect(input.value).toBe("4");
    });
  });

  describe("empty result set", () => {
    it("disables next/last buttons when totalCount is 0", () => {
      renderPagination({ page: 1, perPage: 10, totalCount: 0 });

      expect(screen.getByLabelText("Next page").hasAttribute("disabled")).toBe(
        true,
      );
      expect(screen.getByLabelText("Last page").hasAttribute("disabled")).toBe(
        true,
      );
    });

    it("never requests page 0 from the page input when totalCount is 0", async () => {
      const user = userEvent.setup();
      const setPage = vi.fn();
      renderPagination({ page: 1, perPage: 10, totalCount: 0, setPage });

      const input = screen.getByLabelText("Page number");
      await user.clear(input);
      await user.type(input, "3");
      await user.keyboard("{Enter}");

      expect(setPage).not.toHaveBeenCalledWith(0);
      expect(setPage).toHaveBeenCalledWith(1);
    });
  });

  describe("simple controls mode", () => {
    it("does not render page number input in simple mode", () => {
      renderPagination({ controls: "simple" });

      expect(screen.queryByLabelText("Page number")).toBeNull();
    });

    it("does not render first/last page buttons in simple mode", () => {
      renderPagination({ controls: "simple" });

      expect(screen.queryByLabelText("First page")).toBeNull();
      expect(screen.queryByLabelText("Last page")).toBeNull();
    });

    it("still renders previous/next buttons in simple mode", () => {
      renderPagination({ controls: "simple" });

      expect(screen.getByLabelText("Previous page")).toBeTruthy();
      expect(screen.getByLabelText("Next page")).toBeTruthy();
    });

    it("uses hasNextPage when the total count is unknown", () => {
      const setPage = vi.fn();
      renderPagination({
        page: 3,
        totalCount: undefined,
        hasNextPage: true,
        controls: "simple",
        setPage,
      });

      fireEvent.click(screen.getByLabelText("Next page"));

      expect(setPage).toHaveBeenCalledWith(4);
    });

    it("disables next when an unknown-total list has no following page", () => {
      renderPagination({
        page: 3,
        totalCount: undefined,
        hasNextPage: false,
        controls: "simple",
      });

      expect(screen.getByLabelText("Next page").hasAttribute("disabled")).toBe(
        true,
      );
    });

    it("limits unknown-total pagination to sequential controls", () => {
      renderPagination({ totalCount: undefined, hasNextPage: true });

      expect(screen.queryByLabelText("First page")).toBeNull();
      expect(screen.queryByLabelText("Page number")).toBeNull();
      expect(screen.queryByLabelText("Last page")).toBeNull();
    });
  });

  describe("dropdown mode", () => {
    it("renders a select dropdown instead of an input when pageSelector='dropdown'", () => {
      renderPagination({ pageSelector: "dropdown" });

      // Should have a combobox (Select renders as combobox role)
      const combobox = screen.getByRole("combobox", { name: "Page number" });
      expect(combobox).toBeTruthy();

      // Should NOT have a text input for page number
      expect(screen.queryByRole("textbox", { name: "Page number" })).toBeNull();
    });

    it("calls setPage when selecting a page from dropdown", async () => {
      const user = userEvent.setup();
      const setPage = vi.fn();
      renderPagination({
        page: 1,
        perPage: 10,
        totalCount: 100,
        pageSelector: "dropdown",
        setPage,
      });

      const combobox = screen.getByRole("combobox", { name: "Page number" });
      await user.click(combobox);

      // Base UI Select renders options in a portal; query from document
      const option = await screen.findByRole("option", { name: "5" });
      await user.click(option);

      expect(setPage).toHaveBeenCalledWith(5);
    });

    it("does not render dropdown in simple controls mode even if pageSelector is dropdown", () => {
      renderPagination({ controls: "simple", pageSelector: "dropdown" });

      expect(
        screen.queryByRole("combobox", { name: "Page number" }),
      ).toBeNull();
    });
  });

  describe("Info", () => {
    it("shows page range info", () => {
      renderPagination({ page: 2, perPage: 10, totalCount: 100 });

      expect(screen.getByText("11-20")).toBeTruthy();
      expect(screen.getByText("100")).toBeTruthy();
    });
  });

  describe("hideOnSinglePage", () => {
    it("still renders a single page by default", () => {
      const { container } = renderPagination({ perPage: 10, totalCount: 5 });

      expect(container.querySelector('[data-slot="pagination"]')).toBeTruthy();
      expect(screen.getByLabelText("Next page").hasAttribute("disabled")).toBe(
        true,
      );
    });

    it("renders nothing when every item fits on one page", () => {
      const { container } = render(
        <Pagination
          hideOnSinglePage
          page={1}
          setPage={noop}
          perPage={10}
          totalCount={10}
        >
          <Pagination.Info />
          <Pagination.Controls />
        </Pagination>,
      );

      expect(container.firstChild).toBeNull();
    });

    it("renders nothing for an empty result set", () => {
      const { container } = render(
        <Pagination
          hideOnSinglePage
          page={1}
          setPage={noop}
          perPage={10}
          totalCount={0}
        >
          <Pagination.Controls />
        </Pagination>,
      );

      expect(container.firstChild).toBeNull();
    });

    it("renders when there is more than one page", () => {
      render(
        <Pagination
          hideOnSinglePage
          page={1}
          setPage={noop}
          perPage={10}
          totalCount={11}
        >
          <Pagination.Controls />
        </Pagination>,
      );

      expect(screen.getByLabelText("Next page")).toBeTruthy();
    });

    it("supports the legacy API", () => {
      const { container, rerender } = render(
        <Pagination
          hideOnSinglePage
          page={1}
          setPage={noop}
          perPage={10}
          totalCount={10}
        />,
      );
      expect(container.firstChild).toBeNull();

      rerender(
        <Pagination
          hideOnSinglePage
          page={1}
          setPage={noop}
          perPage={10}
          totalCount={11}
        />,
      );
      expect(screen.getByLabelText("Next page")).toBeTruthy();
    });

    it("never hides when the total count is unknown", () => {
      const { rerender } = render(
        <Pagination
          hideOnSinglePage
          page={1}
          setPage={noop}
          perPage={10}
          hasNextPage={false}
        >
          <Pagination.Controls />
        </Pagination>,
      );
      expect(screen.getByLabelText("Next page")).toBeTruthy();

      rerender(<Pagination hideOnSinglePage page={1} setPage={noop} />);
      expect(screen.getByLabelText("Next page")).toBeTruthy();
    });

    it("stays visible past the first page so users can go back", () => {
      render(
        <Pagination
          hideOnSinglePage
          page={2}
          setPage={noop}
          perPage={10}
          totalCount={5}
        >
          <Pagination.Controls />
        </Pagination>,
      );

      expect(
        screen.getByLabelText("Previous page").hasAttribute("disabled"),
      ).toBe(false);
    });

    describe("with Pagination.PageSize", () => {
      it("keeps the selector when a larger page size makes everything fit", () => {
        // 30 rows: two pages at 25 per page, one page at 100.
        const { container, rerender } = render(
          <WithPageSize perPage={25} totalCount={30} />,
        );
        expect(screen.getByLabelText("Page size")).toBeTruthy();

        rerender(<WithPageSize perPage={100} totalCount={30} />);
        expect(screen.getByLabelText("Page size")).toBeTruthy();
        expect(
          container.querySelector('[data-slot="pagination"]'),
        ).toBeTruthy();
      });

      it("hides when everything fits at the smallest default option", () => {
        const { container } = render(
          <WithPageSize perPage={100} totalCount={25} />,
        );

        expect(container.firstChild).toBeNull();
      });

      it("uses the smallest custom option", () => {
        const { container, rerender } = render(
          <WithPageSize perPage={50} totalCount={11} options={[10, 20, 50]} />,
        );
        expect(screen.getByLabelText("Page size")).toBeTruthy();

        rerender(
          <WithPageSize perPage={50} totalCount={10} options={[10, 20, 50]} />,
        );
        expect(container.firstChild).toBeNull();
      });

      it("uses perPage when it is smaller than every option", () => {
        render(
          <WithPageSize perPage={5} totalCount={8} options={[10, 20, 50]} />,
        );

        expect(screen.getByLabelText("Page size")).toBeTruthy();
      });

      it("ignores an empty options list", () => {
        const { container } = render(
          <WithPageSize perPage={10} totalCount={10} options={[]} />,
        );

        expect(container.firstChild).toBeNull();
      });

      it("finds a selector nested in wrapper elements and fragments", () => {
        render(
          <Pagination
            hideOnSinglePage
            page={1}
            setPage={noop}
            perPage={100}
            totalCount={30}
          >
            <Pagination.Info>
              {({ totalCount }) => `${totalCount} results`}
            </Pagination.Info>
            <div>
              <>
                <Pagination.Controls />
                <Pagination.PageSize value={100} onChange={noop} />
              </>
            </div>
          </Pagination>,
        );

        expect(screen.getByLabelText("Page size")).toBeTruthy();
      });
    });

    describe("with children that are not React nodes", () => {
      it("hides without throwing on object children under a wrapper", () => {
        const { container } = render(
          <Pagination
            hideOnSinglePage
            page={1}
            setPage={noop}
            perPage={10}
            totalCount={3}
          >
            <div>
              <ObjectChildren>{{ count: 3 }}</ObjectChildren>
            </div>
            <Pagination.Controls />
          </Pagination>,
        );

        expect(container.firstChild).toBeNull();
      });

      it("still finds a selector next to object children", () => {
        render(
          <Pagination
            hideOnSinglePage
            page={1}
            setPage={noop}
            perPage={100}
            totalCount={30}
          >
            <div>
              <ObjectChildren>{{ count: 30 }}</ObjectChildren>
              <Pagination.PageSize value={100} onChange={noop} />
            </div>
            <Pagination.Controls />
          </Pagination>,
        );

        expect(screen.getByText("Total: 30")).toBeTruthy();
        expect(screen.getByLabelText("Page size")).toBeTruthy();
      });
    });

    describe("server rendering", () => {
      it("renders no markup when hidden", () => {
        expect(
          renderToString(
            <Pagination
              hideOnSinglePage
              page={1}
              setPage={noop}
              perPage={10}
              totalCount={3}
            >
              <Pagination.Controls />
            </Pagination>,
          ),
        ).toBe("");
      });

      it("accounts for Pagination.PageSize options in the first render", () => {
        const html = renderToString(
          <Pagination
            hideOnSinglePage
            page={1}
            setPage={noop}
            perPage={100}
            totalCount={30}
          >
            <Pagination.PageSize value={100} onChange={noop} />
            <Pagination.Controls />
          </Pagination>,
        );

        expect(html).toContain('data-slot="pagination-page-size"');
      });
    });
  });

  describe("backward compatibility", () => {
    it("defaults to input mode when pageSelector is not specified", () => {
      renderPagination();

      const input = screen.getByLabelText("Page number");
      expect(input.tagName.toLowerCase()).toBe("input");
    });

    it("defaults to full controls when controls is not specified", () => {
      render(
        <Pagination page={1} setPage={vi.fn()} perPage={10} totalCount={100}>
          <Pagination.Controls />
        </Pagination>,
      );

      expect(screen.getByLabelText("First page")).toBeTruthy();
      expect(screen.getByLabelText("Page number")).toBeTruthy();
      expect(screen.getByLabelText("Last page")).toBeTruthy();
    });
  });
});
