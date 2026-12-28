import {
  cleanup,
  fireEvent,
  render,
  screen,
  act,
} from "@testing-library/react";
import { createRef } from "react";
import { afterEach, describe, it, expect, vi } from "vite-plus/test";
import { FileTree, type FileTreeHandle } from "./file-tree";
import { indexFileTree } from "./file-tree-model";

afterEach(cleanup);
const item = (name: string) => screen.getByRole("treeitem", { name });
describe("FileTree", () => {
  it("keeps one tab stop and moves focus without changing selection", () => {
    const select = vi.fn();
    render(
      <FileTree
        paths={["src/a.ts", "src/b.ts", "README.md"]}
        selectedPath="README.md"
        onSelect={select}
      />,
    );
    const go = (name: string, key: string) =>
      fireEvent.keyDown(item(name), { key });
    go("README.md", "Home");
    expect(document.activeElement).toBe(item("src"));
    go("src", "ArrowRight");
    go("src", "ArrowRight");
    expect(document.activeElement).toBe(item("a.ts"));
    go("a.ts", "b");
    expect(document.activeElement).toBe(item("b.ts"));
    expect(item("README.md").getAttribute("aria-selected")).toBe("true");
    expect(
      screen.getAllByRole("treeitem").filter((el) => el.tabIndex === 0),
    ).toEqual([item("b.ts")]);
    expect(select).not.toHaveBeenCalled();
    go("b.ts", "ArrowLeft");
    expect(document.activeElement).toBe(item("src"));
    go("src", "ArrowLeft");
    expect(item("src").getAttribute("aria-expanded")).toBe("false");
  });
  it("compacts single-folder chains and preserves paths through a shared index", () => {
    const paths = indexFileTree([
      "src/lib/a.ts",
      "src/lib/b.ts",
      "src/lib/b.ts",
      "tests/",
    ]);
    const fn = vi.fn();
    render(<FileTree paths={paths} onSelect={fn} compactFolders />);
    fireEvent.click(item("src/lib"));
    fireEvent.click(item("a.ts"));
    expect(fn).toHaveBeenCalledWith("src/lib/a.ts");
    expect(item("a.ts").getAttribute("aria-setsize")).toBe("2");
    expect(item("tests")).toBeTruthy();
  });
  it("reveals distant rows without mounting the entire folder or changing the active file", () => {
    const ref = createRef<FileTreeHandle>();
    render(
      <FileTree
        ref={ref}
        paths={Array.from({ length: 10000 }, (_, i) => i + ".ts")}
        selectedPath="9999.ts"
      />,
    );
    expect(item("9999.ts").getAttribute("aria-current")).toBe("page");
    expect(screen.getAllByRole("treeitem").length).toBeLessThan(40);
    act(() => ref.current!.reveal("5000.ts"));
    expect(document.activeElement).toBe(item("5000.ts"));
    fireEvent.keyDown(item("5000.ts"), { key: "End" });
    expect(document.activeElement).toBe(item("9999.ts"));
  });
  it("renders trailing content on rows without breaking selection", () => {
    const select = vi.fn();
    render(
      <FileTree
        paths={["src/a.ts", "README.md"]}
        defaultExpandAll
        onSelect={select}
        renderTrailing={({ directory, path }) =>
          directory ? null : <span>{path === "src/a.ts" ? "+4 −1" : "+2"}</span>
        }
      />,
    );
    expect(item("a.ts").textContent).toContain("+4 −1");
    expect(item("README.md").textContent).toContain("+2");
    expect(item("src").textContent).toBe("src");
    fireEvent.click(item("a.ts"));
    expect(select).toHaveBeenCalledWith("src/a.ts");
  });
  it("stretches button rows and gives custom renderLabel flexible width", () => {
    render(
      <FileTree
        paths={["src/CheckoutSummary.tsx"]}
        defaultExpandAll
        renderLabel={({ directory, label }) =>
          directory ? undefined : <span data-testid="custom">{label}</span>
        }
        renderTrailing={({ directory }) =>
          directory ? null : <span>+12 −4</span>
        }
      />,
    );
    const row = item("CheckoutSummary.tsx");
    expect(row.tagName).toBe("BUTTON");
    expect(row.className).toContain("w-[calc(100%-0.75rem)]");
    const custom = screen.getByTestId("custom");
    expect(custom.parentElement?.className).toContain("min-w-0");
    expect(custom.parentElement?.className).toContain("flex-1");
    expect(item("src").textContent).toBe("src");
  });
});
