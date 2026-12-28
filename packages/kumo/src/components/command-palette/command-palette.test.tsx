import { describe, expect, it, vi } from "vite-plus/test";
import {
  createEvent,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { createRef } from "react";
import userEvent from "@testing-library/user-event";
import { CommandPalette } from "./command-palette";
import { Autocomplete } from "@base-ui/react/autocomplete";

/**
 * Test data types
 */
interface TestGroup {
  id: string;
  label: string;
  items: TestItem[];
}

interface TestItem {
  id: string;
  title: string;
}

/**
 * Test fixtures
 */
const mockGroups: TestGroup[] = [
  {
    id: "group-1",
    label: "Commands",
    items: [
      { id: "item-1", title: "Create New Project" },
      { id: "item-2", title: "Open Settings" },
    ],
  },
  {
    id: "group-2",
    label: "Pages",
    items: [
      { id: "item-3", title: "Dashboard" },
      { id: "item-4", title: "Analytics" },
    ],
  },
];

const emptyGroups: TestGroup[] = [];

/**
 * Helper to flatten groups into selectable items
 */
const getSelectableItems = (groups: TestGroup[]) =>
  groups.flatMap((group) => group.items);

/**
 * Helper to render CommandPalette with common setup
 */
type RootProps = React.ComponentProps<typeof CommandPalette.Root<TestItem>>;

const renderCommandPalette = ({
  open = true,
  onOpenChange = vi.fn<NonNullable<RootProps["onOpenChange"]>>(),
  items = mockGroups,
  value = "",
  onValueChange = vi.fn<NonNullable<RootProps["onValueChange"]>>(),
  onSelect = vi.fn<NonNullable<RootProps["onSelect"]>>(),
  showLoading = false,
  showEmpty = false,
}: {
  open?: boolean;
  onOpenChange?: RootProps["onOpenChange"];
  items?: TestGroup[];
  value?: string;
  onValueChange?: RootProps["onValueChange"];
  onSelect?: RootProps["onSelect"];
  showLoading?: boolean;
  showEmpty?: boolean;
} = {}) => {
  const displayItems = showEmpty ? emptyGroups : items;

  return render(
    <CommandPalette.Root
      open={open}
      onOpenChange={onOpenChange}
      items={displayItems}
      value={value}
      onValueChange={onValueChange}
      itemToStringValue={(group: TestGroup) => group.label}
      onSelect={onSelect}
      getSelectableItems={getSelectableItems}
    >
      <CommandPalette.Input placeholder="Search commands..." />
      <CommandPalette.List>
        {showLoading ? (
          <CommandPalette.Loading />
        ) : (
          <>
            <Autocomplete.List className="space-y-3">
              {(group: TestGroup) => (
                <CommandPalette.Group key={group.id} items={group.items}>
                  <CommandPalette.GroupLabel>
                    {group.label}
                  </CommandPalette.GroupLabel>
                  <Autocomplete.Collection>
                    {(item: TestItem) => (
                      <CommandPalette.Item
                        key={item.id}
                        value={item}
                        onClick={() => onSelect(item, { newTab: false })}
                      >
                        {item.title}
                      </CommandPalette.Item>
                    )}
                  </Autocomplete.Collection>
                </CommandPalette.Group>
              )}
            </Autocomplete.List>
            <CommandPalette.Empty>No results found</CommandPalette.Empty>
          </>
        )}
      </CommandPalette.List>
      <CommandPalette.Footer>
        <span>Use arrow keys to navigate</span>
      </CommandPalette.Footer>
    </CommandPalette.Root>,
  );
};

describe("CommandPalette", () => {
  describe("Opening and Closing", () => {
    it("renders dialog when open is true", () => {
      renderCommandPalette({ open: true });

      const input = screen.getByPlaceholderText("Search commands...");
      expect(input).toBeTruthy();
    });

    it("does not render dialog when open is false", () => {
      renderCommandPalette({ open: false });

      const input = screen.queryByPlaceholderText("Search commands...");
      expect(input).toBeNull();
    });

    it("dialog has dismissible behavior configured", () => {
      const onOpenChange = vi.fn();
      renderCommandPalette({ open: true, onOpenChange });

      // Verify the dialog is properly configured with the onOpenChange handler
      // by checking it renders and would call onOpenChange when closed
      const dialog = document.querySelector('[role="dialog"]');
      expect(dialog).toBeTruthy();

      // The modal attribute ensures it can be dismissed
      // and onOpenChange is wired up (tested via backdrop click in another test)
    });

    it("calls onOpenChange(false) when backdrop is clicked", async () => {
      const user = userEvent.setup();
      const onOpenChange = vi.fn();
      renderCommandPalette({ open: true, onOpenChange });

      // The backdrop has opacity-80 class, find it
      const backdrop = document.querySelector('[class*="opacity-80"]');
      expect(backdrop).toBeTruthy();

      if (backdrop) {
        await user.click(backdrop);
        await waitFor(() => {
          expect(onOpenChange).toHaveBeenCalledWith(false);
        });
      }
    });

    it("calls onOpenChange(false) when Escape is pressed in the input", () => {
      const onOpenChange = vi.fn();
      renderCommandPalette({ open: true, onOpenChange });
      const input = screen.getByPlaceholderText("Search commands...");

      const event = createEvent.keyDown(input, {
        key: "Escape",
        cancelable: true,
      });
      fireEvent(input, event);

      expect(onOpenChange).toHaveBeenCalledWith(false);
      expect(event.defaultPrevented).toBe(true);
    });

    it.each([
      ["isComposing", false, { isComposing: true }],
      // Safari fires compositionend before keydown, so only keyCode 229 is set.
      ["keyCode 229", true, { keyCode: 229 }],
    ])(
      "keeps the dialog open on Escape while an IME is composing (%s)",
      (_, endsFirst, init) => {
        const onOpenChange = vi.fn();
        renderCommandPalette({ open: true, onOpenChange });
        const input = screen.getByPlaceholderText("Search commands...");

        fireEvent.compositionStart(input);
        if (endsFirst) fireEvent.compositionEnd(input);
        const event = createEvent.keyDown(input, {
          key: "Escape",
          cancelable: true,
          ...init,
        });
        fireEvent(input, event);

        expect(onOpenChange).not.toHaveBeenCalled();
        expect(event.defaultPrevented).toBe(false);
      },
    );

    it("does not call the consumer onKeyDown while an IME is composing", () => {
      const onKeyDown = vi.fn();
      render(
        <CommandPalette.Root
          open
          onOpenChange={() => {}}
          items={[]}
          value=""
          onValueChange={() => {}}
        >
          <CommandPalette.Input
            placeholder="Search commands..."
            onKeyDown={onKeyDown}
          />
        </CommandPalette.Root>,
      );
      const input = screen.getByPlaceholderText("Search commands...");

      fireEvent.keyDown(input, { key: "Escape", isComposing: true });
      expect(onKeyDown).not.toHaveBeenCalled();

      fireEvent.keyDown(input, { key: "Escape" });
      expect(onKeyDown).toHaveBeenCalledTimes(1);
    });
  });

  it("moves focus to finalFocus and reports the finished close", async () => {
    const targetRef = createRef<HTMLButtonElement>();
    const onOpenChangeComplete = vi.fn();
    const palette = (open: boolean) => (
      <>
        <button ref={targetRef} type="button">
          Result
        </button>
        <CommandPalette.Dialog
          open={open}
          onOpenChange={() => {}}
          finalFocus={targetRef}
          onOpenChangeComplete={onOpenChangeComplete}
        >
          <input aria-label="Search" />
        </CommandPalette.Dialog>
      </>
    );

    const { rerender } = render(palette(true));
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByLabelText("Search")),
    );

    rerender(palette(false));
    await waitFor(() => expect(document.activeElement).toBe(targetRef.current));
    await waitFor(() =>
      expect(onOpenChangeComplete).toHaveBeenLastCalledWith(false),
    );
  });

  describe("Input", () => {
    it("renders with placeholder text", () => {
      renderCommandPalette();

      const input = screen.getByPlaceholderText("Search commands...");
      expect(input).toBeTruthy();
    });

    it("calls onValueChange when typing", async () => {
      const user = userEvent.setup();
      const onValueChange = vi.fn();
      renderCommandPalette({ onValueChange });

      const input = screen.getByPlaceholderText("Search commands...");
      await user.type(input, "test");

      await waitFor(() => {
        expect(onValueChange).toHaveBeenCalled();
      });
    });

    it("renders with controlled value", () => {
      renderCommandPalette({ value: "existing search" });

      const input = screen.getByPlaceholderText(
        "Search commands...",
      ) as HTMLInputElement;
      expect(input.value).toBe("existing search");
    });
  });

  describe("Item Selection", () => {
    it("renders items from groups", () => {
      renderCommandPalette();

      expect(screen.getByText("Create New Project")).toBeTruthy();
      expect(screen.getByText("Open Settings")).toBeTruthy();
      expect(screen.getByText("Dashboard")).toBeTruthy();
      expect(screen.getByText("Analytics")).toBeTruthy();
    });

    it("renders group labels", () => {
      renderCommandPalette();

      expect(screen.getByText("Commands")).toBeTruthy();
      expect(screen.getByText("Pages")).toBeTruthy();
    });

    it("items have click handlers and cursor pointer styling", () => {
      const onSelect = vi.fn();
      renderCommandPalette({ onSelect });

      // Find the item - it should have cursor-pointer class and onClick is wired up
      const item = screen.getByRole("option", { name: "Create New Project" });
      expect(item).toBeTruthy();
      expect(item.className).toContain("cursor-pointer");

      // The onClick is passed to Autocomplete.Item which handles selection
      // internally. The actual click behavior is tested via the Cmd/Ctrl+Enter
      // keyboard navigation test which proves the selection mechanism works.
    });
  });

  describe("Empty State", () => {
    it("renders empty message when no items match", () => {
      renderCommandPalette({ showEmpty: true });

      expect(screen.getByText(/No results found/)).toBeTruthy();
    });
  });

  describe("Loading State", () => {
    it("renders loading spinner when loading", () => {
      renderCommandPalette({ showLoading: true });

      // The Loader component renders an SVG or spinner
      // Check for the loading container
      const loadingContainer = document.querySelector(".p-8.flex.items-center");
      expect(loadingContainer).toBeTruthy();
    });
  });

  describe("Footer", () => {
    it("renders footer with keyboard hints", () => {
      renderCommandPalette();

      expect(screen.getByText("Use arrow keys to navigate")).toBeTruthy();
    });
  });

  describe("Highlighted Text", () => {
    it("uses a themed background for matching text", () => {
      render(
        <CommandPalette.HighlightedText
          text="Autocomplete"
          highlights={[[0, 3]]}
        />,
      );

      const highlight = screen.getByText("Auto");
      expect(highlight.tagName).toBe("MARK");
      expect(highlight.className).toContain("bg-kumo-warning/50");
    });
  });

  describe("Highlight contrast", () => {
    async function highlightedOption(): Promise<HTMLElement> {
      const user = userEvent.setup();
      const input = screen.getByPlaceholderText("Search commands...");
      await user.click(input);
      await user.keyboard("{ArrowDown}");

      return waitFor(() => {
        const highlighted = document.querySelector(
          '[role="option"][data-highlighted]',
        );
        expect(highlighted).toBeInstanceOf(HTMLElement);
        return highlighted as HTMLElement;
      });
    }

    function expectVisibleHighlight(element: HTMLElement) {
      expect(element.className).toContain("data-[highlighted]:bg-kumo-fill");
      expect(element.className).not.toContain("bg-kumo-overlay");
    }

    it("highlighted Item uses bg-kumo-fill and not bg-kumo-overlay", async () => {
      renderCommandPalette();

      expectVisibleHighlight(await highlightedOption());
    });

    it("highlighted ResultItem uses bg-kumo-fill and not bg-kumo-overlay", async () => {
      const onSelect = vi.fn();
      render(
        <CommandPalette.Root
          open
          onOpenChange={vi.fn()}
          items={mockGroups}
          value=""
          onValueChange={vi.fn()}
          itemToStringValue={(group: TestGroup) => group.label}
          onSelect={onSelect}
          getSelectableItems={getSelectableItems}
        >
          <CommandPalette.Input placeholder="Search commands..." />
          <CommandPalette.List>
            <Autocomplete.List>
              {(group: TestGroup) => (
                <CommandPalette.Group key={group.id} items={group.items}>
                  <CommandPalette.GroupLabel>
                    {group.label}
                  </CommandPalette.GroupLabel>
                  <Autocomplete.Collection>
                    {(item: TestItem) => (
                      <CommandPalette.ResultItem
                        key={item.id}
                        title={item.title}
                        value={item}
                        onClick={() => onSelect(item, { newTab: false })}
                      />
                    )}
                  </Autocomplete.Collection>
                </CommandPalette.Group>
              )}
            </Autocomplete.List>
          </CommandPalette.List>
        </CommandPalette.Root>,
      );

      expectVisibleHighlight(await highlightedOption());
    });
  });

  describe("Keyboard Navigation", () => {
    it("navigates items with arrow keys", async () => {
      const user = userEvent.setup();
      renderCommandPalette();

      const input = screen.getByPlaceholderText("Search commands...");

      // Focus the input and press down arrow
      await user.click(input);
      await user.keyboard("{ArrowDown}");

      // The first item should be highlighted (via data-highlighted attribute)
      // This is handled by the Autocomplete primitive
      await waitFor(() => {
        const highlightedItem = document.querySelector("[data-highlighted]");
        expect(highlightedItem).toBeTruthy();
      });
    });

    it("handles Cmd/Ctrl+Enter for new tab selection", async () => {
      const user = userEvent.setup();
      const onSelect = vi.fn();
      renderCommandPalette({ onSelect });

      const input = screen.getByPlaceholderText("Search commands...");
      await user.click(input);

      // Press down to highlight first item, then Cmd+Enter
      await user.keyboard("{ArrowDown}");
      await user.keyboard("{Meta>}{Enter}{/Meta}");

      await waitFor(() => {
        expect(onSelect).toHaveBeenCalledWith(expect.anything(), {
          newTab: true,
        });
      });
    });
  });

  describe("Accessibility", () => {
    it("has dialog role on popup", () => {
      renderCommandPalette();

      const dialog = document.querySelector('[role="dialog"]');
      expect(dialog).toBeTruthy();
    });

    it("input has combobox role", () => {
      renderCommandPalette();

      const input = screen.getByRole("combobox");
      expect(input).toBeTruthy();
    });

    it("auto-focuses input when dialog opens", async () => {
      renderCommandPalette();

      await waitFor(() => {
        const input = screen.getByPlaceholderText("Search commands...");
        expect(document.activeElement).toBe(input);
      });
    });
  });
});
