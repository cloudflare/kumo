import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import { render } from "vitest-browser-react";
import { Artifacts } from "./tests/fixture";
import { AuthorDirectory } from "./artifacts-authors";
import {
  ArtifactsDiff,
  computeFileDiff,
  formatUnifiedPatch,
} from "./artifacts-diff";

test("the default code view highlights syntax in both themes without widening the phone", async () => {
  await page.viewport(390, 800);
  const contents =
    'export const title = "<section>example</section>";\n' +
    "const values = [" +
    "123, ".repeat(40) +
    "];\n";
  const screen = await render(
    <div data-mode="light">
      <Artifacts
        defaultLocation={{ repo: "docs", file: "src/config.TS" }}
        file={async ({ path }) => ({ path, file: { contents } })}
      />
    </div>,
  );
  const view = screen.getByRole("region", { name: "Contents of config.TS" });
  await expect.element(view).toBeVisible();
  const region = view.element();
  const tokenColors = () =>
    Array.from(
      region.querySelectorAll(".kumo-shiki code span[style]"),
      (token) => getComputedStyle(token).color,
    );
  await expect.poll(() => new Set(tokenColors()).size).toBeGreaterThan(2);
  const light = tokenColors();
  expect(region.querySelector("code")?.textContent).toBe(contents.trimEnd());
  expect(region.querySelector("code section")).toBeNull();
  expect(region.querySelectorAll(".kumo-line-numbers > div")).toHaveLength(2);
  expect(region.getBoundingClientRect().right).toBeLessThanOrEqual(390);
  region.closest("[data-mode]")!.setAttribute("data-mode", "dark");
  await expect.poll(tokenColors).not.toEqual(light);
  expect(new Set(tokenColors()).size).toBeGreaterThan(2);
}, 10000);

test("a PDF at the preview limit opens in the browser with a PDF object URL", async () => {
  await page.viewport(640, 960);
  const screen = await render(
    <Artifacts
      defaultLocation={{ repo: "docs", file: "guide.pdf" }}
      file={async ({ path }) => ({
        path,
        size: 50 * 1024 * 1024,
        isBinary: true,
        file: { contents: "" },
        url: "data:application/octet-stream,%25PDF-1.7",
      })}
    />,
  );
  const pane = screen.getByRole("region", { name: "Contents of guide.pdf" });
  await expect.element(pane).toBeVisible();
  const frame = () => pane.element().querySelector("iframe");
  await expect.poll(() => frame()?.src).toMatch(/^blob:/);
  const response = await fetch(frame()!.src);
  expect(response.headers.get("content-type")).toBe("application/pdf");
  expect(await response.text()).toEqual("%PDF-1.7");
});

for (const [filename, contents, width] of [
  ["orders.tsv", "id\tname\n" + "123\tItem\n".repeat(1001), 390],
  ["prices.json", JSON.stringify(Array(1001).fill(12)), 1280],
] as const) {
  test(`the ${filename} limit and Download stay in the file pane while scrolling`, async () => {
    await page.viewport(width, 800);
    const screen = await render(
      <Artifacts
        defaultLocation={{ repo: "docs", file: filename }}
        file={async ({ path }) => ({ path, file: { contents } })}
      />,
    );
    const pane = screen.getByRole("region", {
      name: "Contents of " + filename,
    });
    const action = pane.getByRole("button", { name: "Download" });
    await expect.element(action).toBeVisible();
    const view = pane.element();
    const count = pane.getByText(/1,000 of 1,001/).element();
    const before = action.element().getBoundingClientRect();
    expect(before.bottom).toBeLessThanOrEqual(
      view.getBoundingClientRect().bottom,
    );
    expect(count.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      before.bottom,
    );
    view.scrollTop = view.scrollHeight;
    expect(view.scrollTop).toBeGreaterThan(0);
    expect(action.element().getBoundingClientRect().top).toBeCloseTo(
      before.top,
      0,
    );
    expect(count.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      before.top,
    );
  });
}

for (const width of [390, 1280]) {
  test(`the file scrolls between the path and line limit at ${width}px`, async () => {
    await page.viewport(width, 800);
    const screen = await render(
      <Artifacts
        defaultLocation={{ repo: "logs", file: "requests.log" }}
        file={async ({ path }) => ({
          path,
          file: { contents: "request\n".repeat(5000) + "last request" },
        })}
      />,
    );
    const region = screen.getByRole("region", {
      name: "Contents of requests.log",
    });
    await expect.element(region).toBeVisible();
    const code = region.element();
    const card = code.closest('[data-artifacts-part="repo-browser"]')!;
    const path = card.querySelector('[data-artifacts-part="path-bar"]')!;
    const more = screen.getByRole("button", { name: /Show all 5,?001 lines/ });
    const bounds = code.getBoundingClientRect();
    const button = more.element().getBoundingClientRect();
    expect(bounds.top).toBeCloseTo(path.getBoundingClientRect().bottom);
    expect(bounds.bottom).toBeLessThanOrEqual(button.top);
    expect(button.bottom).toBeLessThanOrEqual(
      card.getBoundingClientRect().bottom,
    );
    expect(card.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      window.innerHeight,
    );
    expect(card.scrollHeight).toBe(card.clientHeight);

    code.scrollTop = 2400;
    expect(code.scrollTop).toBe(2400);
    expect(more.element().getBoundingClientRect().top).toBe(button.top);
    await more.click();
    await expect.element(more).not.toBeInTheDocument();
    await expect.element(region).toHaveFocus();
    expect(region.element().scrollTop).toBe(2400);
    expect(code.getBoundingClientRect().top).toBe(bounds.top);
    expect(code.getBoundingClientRect().bottom).toBeCloseTo(
      card.getBoundingClientRect().bottom,
    );
    code.scrollTop = code.scrollHeight;
    expect(code.textContent).toContain("last request");
    expect(card.scrollHeight).toBe(card.clientHeight);
  });
}

test("a short host bounds the preview and the tree scrolls independently", async () => {
  await page.viewport(1280, 800);
  const paths = Array.from({ length: 80 }, (_, i) => `file-${i}.txt`);
  const screen = await render(
    <div style={{ height: 480 }}>
      <Artifacts
        defaultLocation={{ repo: "docs", file: "guide.md" }}
        paths={async () => ["guide.md", ...paths]}
        file={async ({ path }) => ({
          path,
          file: { contents: "A paragraph.\n\n".repeat(150) },
        })}
      />
    </div>,
  );
  const article = screen.getByRole("article");
  await expect.element(article).toBeVisible();
  const pane = article.element().closest('[data-artifacts-part="file-view"]')!;
  const tree = screen
    .getByRole("navigation", { name: "Files" })
    .element()
    .querySelector("[data-artifacts-rows]")!;
  const card = pane.closest('[data-artifacts-part="repo-browser"]')!;
  expect(card.clientHeight).toBe(480);
  expect(tree.clientHeight).toBe(pane.clientHeight);
  // The tree may have scrolled to reveal the selected file.
  const treePosition = tree.scrollTop;
  pane.scrollTop = 300;
  expect(pane.scrollTop).toBe(300);
  expect(tree.scrollTop).toBe(treePosition);
  tree.scrollTop = 100;
  expect(tree.scrollTop).toBe(100);
  expect(pane.scrollTop).toBe(300);
  expect(card.scrollHeight).toBe(card.clientHeight);
});

test("switching between highlighted code, plain files, and JSON source keeps the current file", async () => {
  await page.viewport(1024, 780);
  const files: Record<string, string> = {
    "app.ts": "const answer = 42;",
    "notes.txt": "Unformatted text",
    "data.json": '{"answer": 42}',
  };
  const screen = await render(
    <Artifacts
      defaultLocation={{ repo: "docs", file: "app.ts" }}
      paths={async () => Object.keys(files)}
      file={async ({ path }) => ({ path, file: { contents: files[path]! } })}
    />,
  );
  const tree = screen.getByRole("navigation", { name: "Files" });
  const root = tree.element().closest("[data-artifacts-root]")!;
  const source = () =>
    root.querySelector('[data-artifacts-part="file-view"] .kumo-shiki code')
      ?.textContent;
  await expect.poll(source).toBe(files["app.ts"]);
  await tree.getByRole("treeitem", { name: "notes.txt" }).click();
  await expect.element(screen.getByText("Unformatted text")).toBeVisible();
  expect(source()).toBeUndefined();
  await tree.getByRole("treeitem", { name: "data.json" }).click();
  await screen.getByRole("tab", { name: "Code" }).click();
  await expect.poll(source).toBe(files["data.json"]);
  await screen.getByRole("tab", { name: "Preview" }).click();
  await expect.poll(source).toBeUndefined();
}, 10000);

test("the desktop file sidebar gives its width to the open file and restores expanded folders", async () => {
  await page.viewport(1280, 780);
  const paths = vi.fn(async () => ["src/main.ts", "docs/guide.md"]);
  const file = vi.fn(async () => ({
    path: "src/main.ts",
    file: { contents: "export const value = 1;" },
  }));
  const screen = await render(
    <Artifacts
      defaultLocation={{ repo: "site", file: "src/main.ts" }}
      paths={paths}
      file={file}
    />,
  );
  const sidebar = screen.getByRole("navigation", { name: "Files" });
  const viewer = screen.getByRole("region", { name: "Contents of main.ts" });
  const collapse = screen.getByRole("button", {
    name: "Collapse file sidebar",
  });
  const expand = screen.getByRole("button", { name: "Expand file sidebar" });
  await sidebar.getByRole("treeitem", { name: "docs" }).click();
  await expect.element(sidebar.getByText("guide.md")).toBeVisible();
  const before = viewer.element().getBoundingClientRect();
  const column = document.getElementById(
    collapse.element().getAttribute("aria-controls")!,
  )!;
  expect(column.contains(sidebar.element())).toBe(true);
  const width = column.getBoundingClientRect().width;
  await expect.element(collapse).toHaveAttribute("aria-expanded", "true");
  await collapse.click();
  expect(column).not.toBeVisible();
  await expect.element(expand).toHaveAttribute("aria-expanded", "false");
  await expect.element(expand).toHaveFocus();
  expect(viewer.element().getBoundingClientRect().width).toBeCloseTo(
    before.width + width,
    0,
  );
  await userEvent.keyboard("{Enter}");
  await expect.element(sidebar.getByText("guide.md")).toBeVisible();
  expect(viewer.element().getBoundingClientRect().width).toBe(before.width);
  expect(paths).toHaveBeenCalledTimes(1);
  expect(file).toHaveBeenCalledTimes(1);
});

function expectPrettyWrap(element: Element) {
  expect(getComputedStyle(element).getPropertyValue("text-wrap-style")).toBe(
    "pretty",
  );
}

function expectNoInnerCard(
  heading: Element,
  part: "repo-list" | "repo-browser",
) {
  const pane = heading.closest(`[data-artifacts-part="${part}"]`);
  expect(pane).toBeTruthy();
  for (
    let node = heading.parentElement;
    node && node !== pane;
    node = node.parentElement
  ) {
    const style = getComputedStyle(node);
    expect(style.borderInlineStartWidth).toBe("0px");
    expect(style.borderInlineEndWidth).toBe("0px");
  }
}

test("an empty repository list has no inner card", async () => {
  await page.viewport(390, 800);
  const screen = await render(
    <Artifacts repos={async () => ({ items: [] })} />,
  );
  const heading = screen.getByRole("heading", { name: "No repositories yet" });
  await expect.element(heading).toBeVisible();
  expectNoInnerCard(heading.element(), "repo-list");
  expectPrettyWrap(screen.getByText(/Repositories you can access/).element());
});

test("an empty repository search has no inner card", async () => {
  await page.viewport(1024, 800);
  const screen = await render(
    <Artifacts
      repos={async ({ query }) => ({ items: query ? [] : [{ name: "shop" }] })}
    />,
  );
  await screen.getByRole("button", { name: "Search repositories" }).click();
  await screen.getByRole("searchbox").fill("missing");
  const heading = screen.getByRole("heading", {
    name: "No repositories match “missing”",
  });
  await expect.element(heading).toBeVisible();
  expectNoInnerCard(heading.element(), "repo-list");
});

for (const [name, place] of [
  ["This repository is empty", {}],
  ["This folder is empty", { path: "docs" }],
  ["This is a binary file", { file: "data.bin" }],
  ["No commits yet", { tab: "commits" }],
  ["No tokens yet", { tab: "tokens" }],
] as const) {
  test(`the repository displays “${name}” without an inner card`, async () => {
    await page.viewport(640, 750);
    const screen = await render(
      <Artifacts
        defaultLocation={{ repo: "shop", ...place }}
        refs={async () => ({
          defaultBranch: name === "This repository is empty" ? null : "main",
          branches: [],
          tags: [],
        })}
        tree={async () => []}
        file={async ({ path }) => ({
          path,
          isBinary: true,
          file: { contents: "" },
        })}
        commits={async () => ({ items: [] })}
        tokens={async () => ({ items: [] })}
      />,
    );
    const heading = screen.getByRole("heading", { name });
    await expect.element(heading).toBeVisible();
    expectNoInnerCard(heading.element(), "repo-browser");
  });
}

test("the file view switches between tabs and one inverse menu action at 768px", async () => {
  await page.viewport(1152, 820);
  const file = vi.fn(async () => ({
    path: "/README.md",
    file: { contents: "# Notes" },
  }));
  const screen = await render(
    <div style={{ width: 768 }}>
      <Artifacts
        defaultLocation={{ repo: "site" }}
        paths={async () => ["README.md"]}
        tree={async () => [{ name: "README.md", type: "blob" }]}
        file={file}
      />
    </div>,
  );
  const heading = screen.getByRole("heading", { name: "Notes" });
  await expect.element(heading).toBeVisible();
  const panel = heading
    .element()
    .closest("[data-artifacts-root]")!.parentElement!;
  const tabs = screen.getByRole("tablist", { name: "View" });
  const preview = screen.getByRole("tab", { name: "Preview" });
  const code = screen.getByRole("tab", { name: "Code" });
  const search = screen.getByRole("button", { name: "Find a file by name" });
  const trigger = screen.getByRole("button", { name: "File actions" });
  const menu = page.getByRole("menu");
  const action = (name: string) => menu.getByRole("menuitem", { name });
  await expect.element(preview).toHaveAttribute("aria-selected", "true");
  const searchBox = search.element().getBoundingClientRect();
  const dots = trigger.element().getBoundingClientRect();
  expect(tabs.element().getBoundingClientRect().right).toBeLessThan(
    searchBox.left,
  );
  expect(dots.left).toBeGreaterThan(searchBox.right);
  expect([dots.width, dots.height, dots.top]).toEqual([
    searchBox.width,
    searchBox.height,
    searchBox.top,
  ]);
  expect(
    trigger.element().querySelector("svg")!.getBoundingClientRect().width,
  ).toBe(search.element().querySelector("svg")!.getBoundingClientRect().width);
  await trigger.click();
  await expect.element(menu.getByText("README.md")).toBeVisible();
  await expect.element(menu.getByText("1 line · 7 B")).toBeVisible();
  await expect.element(action("Copy path")).toBeVisible();
  await expect.element(action("Download")).toBeVisible();
  await expect.element(action("Show code")).not.toBeInTheDocument();
  await expect.element(action("Show preview")).not.toBeInTheDocument();
  await userEvent.keyboard("{Escape}");
  await code.click();
  await expect.element(code).toHaveAttribute("aria-selected", "true");

  panel.style.width = "767.75px";
  await expect.element(tabs).not.toBeInTheDocument();
  await trigger.click();
  await expect.element(action("Show preview")).toBeVisible();
  await expect.element(action("Show code")).not.toBeInTheDocument();
  await action("Show preview").click();
  await expect.element(menu).not.toBeInTheDocument();
  await expect.element(heading).toBeVisible();
  await expect.element(trigger).toHaveFocus();

  panel.style.width = "640px";
  await trigger.click();
  await expect.element(action("Show preview")).not.toBeInTheDocument();
  await action("Show code").click();
  await expect.element(menu).not.toBeInTheDocument();
  await expect
    .element(screen.getByRole("region", { name: "Contents of README.md" }))
    .toBeVisible();
  panel.style.width = "768px";
  await expect.element(code).toHaveAttribute("aria-selected", "true");
  await preview.click();
  await expect.element(heading).toBeVisible();
  expect(file).toHaveBeenCalledOnce();
});

test("resizing closes portaled file actions when the trigger changes", async () => {
  await page.viewport(1080, 780);
  const screen = await render(
    <div style={{ width: 768 }}>
      <Artifacts
        defaultLocation={{ repo: "site", file: "guide.md" }}
        file={async () => ({ path: "guide.md", file: { contents: "# Guide" } })}
      />
    </div>,
  );
  const file = screen.getByRole("button", { name: "File actions" });
  const repo = screen.getByRole("button", { name: "Repository actions" });
  const menu = page.getByRole("menu");
  const sheet = page.getByRole("dialog", { name: "Repository actions" });
  await file.click();
  const panel = file.element().closest("[data-artifacts-root]")!.parentElement!;
  await expect.element(menu.getByText("Copy path")).toBeVisible();
  panel.style.width = "767px";
  await expect.element(menu.getByText("Show code")).toBeVisible();
  panel.style.width = "639px";
  await expect.element(menu).not.toBeInTheDocument();
  await repo.click();
  await expect.element(sheet.getByText("Show code")).toBeVisible();
  panel.style.width = "640px";
  await expect.element(sheet).not.toBeInTheDocument();
  await expect.element(file).toBeVisible();
}, 10000);

test("a phone can switch a folder README in both directions with only the repository sheet", async () => {
  await page.viewport(390, 800);
  const screen = await render(
    <Artifacts
      defaultLocation={{ repo: "site" }}
      paths={async () => ["README.md"]}
      tree={async () => [{ name: "README.md", type: "blob" }]}
      file={async () => ({
        path: "README.md",
        file: { contents: "# Milestones" },
      })}
    />,
  );
  const trigger = screen.getByRole("button", { name: "Repository actions" });
  const sheet = page.getByRole("dialog", { name: "Repository actions" });
  const heading = screen.getByRole("heading", { name: "Milestones" });
  await expect.element(heading).toBeVisible();
  await expect
    .element(screen.getByRole("tab", { name: "Code" }))
    .not.toBeInTheDocument();
  await expect
    .element(screen.getByRole("button", { name: "File actions" }))
    .not.toBeInTheDocument();
  for (const [target, current] of [
    ["Show code", "Show preview"],
    ["Show preview", "Show code"],
  ] as const) {
    await trigger.click();
    await expect.element(sheet).toBeVisible();
    await expect.element(sheet.getByText(current)).not.toBeInTheDocument();
    await sheet.getByRole("button", { name: target }).click({ timeout: 2000 });
    await expect.element(sheet).not.toBeInTheDocument();
    await expect.element(trigger).toHaveFocus();
  }
  await expect.element(heading).toBeVisible();
}, 10000);

test("plain source keeps file actions available and omits the latest commit", async () => {
  await page.viewport(1080, 780);
  const path = "a/b/c/d/e/src/index.ts";
  const screen = await render(
    <div style={{ width: 640 }}>
      <Artifacts
        defaultLocation={{ repo: "site", file: path }}
        file={async () => ({ path, file: { contents: "export {};" } })}
        commits={async () => ({
          items: [
            {
              hash: "a".repeat(40),
              message:
                "A very long commit subject that cannot push the actions off the screen",
              author: { name: "Maya Chen", email: "maya@example.com" },
              committedAt: "2026-01-01T00:00:00Z",
            },
          ],
        })}
      />
    </div>,
  );
  const latest = screen.getByRole("button", { name: /Latest on main/ });
  await expect.element(latest).not.toBeInTheDocument();
  await expect
    .element(screen.getByRole("tab", { name: "Commits" }))
    .toBeVisible();
  await screen.getByRole("button", { name: "File actions" }).click();
  await expect
    .element(page.getByRole("menuitem", { name: "Copy path" }))
    .toBeVisible();
  expect(page.getByRole("menuitem").elements()).toHaveLength(2);
});

for (const width of [390, 1024]) {
  test(`long repository descriptions expand from two lines at ${width}px`, async () => {
    await page.viewport(width, 800);
    const description = "Checkout flow for the storefront. ".repeat(10).trim();
    const screen = await render(
      <Artifacts
        defaultLocation={{ repo: "shop" }}
        repo={async () => ({ name: "shop", description })}
        tree={async () => []}
      />,
    );
    const summary = screen.getByText(description);
    const more = screen.getByRole("button", { name: "Show more" });
    const less = screen.getByRole("button", { name: "Show less" });
    await expect.element(more).toBeVisible();
    const text = summary.element();
    expectPrettyWrap(text);
    const twoLines = Math.round(
      2 * parseFloat(getComputedStyle(text).lineHeight),
    );
    expect(text.clientHeight).toBe(twoLines);
    await expect.element(more).toHaveAttribute("aria-controls", text.id);
    await more.click();
    await expect.element(less).toHaveAttribute("aria-expanded", "true");
    expect(text.clientHeight).toBeGreaterThan(twoLines);
    expect(text.clientHeight).toBe(text.scrollHeight);
    await less.click();
    await expect.element(more).toHaveAttribute("aria-expanded", "false");
    expect(text.clientHeight).toBe(twoLines);
  });
}

test("the mobile repository description stays in place from Files through commit detail", async () => {
  await page.viewport(390, 800);
  const description = "Checkout flow for the storefront, built by an agent";
  const screen = await render(
    <Artifacts
      defaultLocation={{ repo: "shop" }}
      repo={async () => ({ name: "shop", description })}
      tree={async () => [{ name: "src", type: "tree" }]}
      commit={async ({ hash }) => ({
        files: [],
        commit: {
          hash,
          author: { name: "Maya Chen", email: "maya@example.com" },
          committedAt: "2026-01-01T00:00:00Z",
          message: "Update checkout",
        },
      })}
      commits={async () => ({
        items: [
          {
            hash: "b".repeat(40),
            message: "Update checkout",
            author: { name: "Maya Chen", email: "maya@example.com" },
            committedAt: "2026-01-01T00:00:00Z",
          },
        ],
      })}
    />,
  );
  const summary = screen.getByText(description);
  const commits = screen.getByRole("tab", { name: "Commits" });
  const branch = screen.getByRole("button", { name: "Branch or tag: main" });
  await expect.element(summary).toBeVisible();
  await expect
    .element(screen.getByRole("button", { name: "Show more" }))
    .not.toBeInTheDocument();
  const top = commits.element().getBoundingClientRect().top;
  await commits.click();
  const entry = screen.getByRole("button", { name: "Update checkout" });
  await expect.element(entry).toBeVisible();
  await expect
    .poll(() => branch.element().getBoundingClientRect().width)
    .toBe(358);
  await expect.element(summary).toBeVisible();
  expect(commits.element().getBoundingClientRect().top).toBe(top);
  await entry.click();
  await expect
    .element(screen.getByRole("heading", { name: "Update checkout" }))
    .toBeVisible();
  expect(branch.element().getBoundingClientRect().width).toBe(358);
  await expect.element(summary).toBeVisible();
  expect(commits.element().getBoundingClientRect().top).toBe(top);

  const back = screen.getByRole("button", { name: "Back", exact: true });
  expect(back.element().querySelector('svg[aria-hidden="true"]')).toBeTruthy();
  await back.click();
  await expect.element(entry).toBeVisible();
  await expect.element(branch).toBeVisible();
});

for (const width of [390, 639, 640, 767]) {
  test(
    "the branch picker expands on Commits and contracts on Files at " +
      width +
      "px",
    async () => {
      await page.viewport(920, 780);
      const mobile = width < 640;
      const ref = "feature/" + "nested-".repeat(20) + "STAGING";
      const screen = await render(
        <div style={{ width }}>
          <Artifacts
            defaultLocation={{ repo: "shop", ref }}
            tree={async () => [{ name: "src", type: "tree" }]}
            refs={async () => ({
              defaultBranch: "main",
              branches: [ref, "main"].map((name) => ({
                name,
                hash: "a".repeat(40),
              })),
              tags: [],
            })}
            commits={async () => ({ items: [] })}
          />
        </div>,
      );
      const picker = screen.getByRole(mobile ? "button" : "combobox", {
        name: /Branch or tag:/,
      });
      const fileControl = screen.getByRole("button", {
        name: mobile ? "Files: shop" : "Expand file sidebar",
      });
      await expect.element(fileControl).toBeVisible();
      await expect.element(picker).toBeVisible();
      const button = picker.element() as HTMLElement;
      const bar = button.closest('[data-artifacts-part="path-bar"]')!;
      const bounds = () => button.getBoundingClientRect();
      const before = bounds();
      const control = fileControl.element().getBoundingClientRect();
      expect(before.width).toBe(before.height);
      expect(button.innerText).toBe("");
      if (
        mobile &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        expect(getComputedStyle(button).transitionProperty).toContain("width");
      }
      await screen.getByRole("tab", { name: "Commits" }).click();
      if (mobile) {
        await expect
          .poll(() => bounds().width)
          .toBe(control.right - before.left);
      } else {
        expect(bounds().width).toBe(176);
        expect(bar.getAnimations({ subtree: true })).toHaveLength(0);
      }
      await expect.element(fileControl).not.toBeInTheDocument();
      expect(picker.element()).toBe(button);
      expect(bounds().left).toBe(mobile ? before.left : control.left);
      await expect.poll(() => filenameFits(button, "STAGING")).toBe(true);
      await picker.click();
      await page
        .getByRole(mobile ? "button" : "option", { name: /^main/ })
        .click();
      await expect.element(picker).toHaveAccessibleName("Branch or tag: main");
      await expect
        .element(screen.getByRole("tab", { name: "Commits" }))
        .toHaveAttribute("aria-selected", "true");
      await screen.getByRole("tab", { name: "Files" }).click();
      if (mobile) {
        await expect.poll(() => bounds().width).toBe(before.width);
        await expect.element(fileControl).toBeVisible();
      } else {
        expect(bounds().width).toBe(before.width);
        expect(bar.getAnimations({ subtree: true })).toHaveLength(0);
        expect(fileControl.element()).toBeVisible();
      }
      expect(bounds().left).toBe(before.left);
      expect(button.innerText).toBe("");
      expect(picker.element()).toBe(button);
      expect(fileControl.element().getBoundingClientRect().width).toBe(
        control.width,
      );
    },
  );
}

test("history rows show dates from 640px and keep them in the compact commit detail", async () => {
  await page.viewport(900, 720);
  const screen = await render(
    <div style={{ width: 640 }}>
      <Artifacts
        defaultLocation={{ repo: "site", tab: "commits" }}
        commit={async ({ hash }) => ({
          files: [],
          commit: {
            hash,
            author: { name: "Maya Chen", email: "maya@example.com" },
            committedAt: "2026-01-01T00:00:00Z",
            message: "Fix navigation",
          },
        })}
        commits={async () => ({
          items: [
            {
              hash: "a".repeat(40),
              message: "Fix navigation",
              author: { name: "Maya Chen", email: "maya@example.com" },
              committedAt: "2026-01-01T00:00:00Z",
            },
          ],
        })}
      />
    </div>,
  );
  const date = screen.getByText(/ ago$/);
  await expect.element(date).toBeVisible();
  const panel = date.element().closest("[data-artifacts-root]")!.parentElement!;
  panel.style.width = "639px";
  await expect.element(date).not.toBeVisible();
  await screen.getByRole("button", { name: "Fix navigation" }).click();
  await expect
    .element(screen.getByRole("heading", { name: "Fix navigation" }))
    .toBeVisible();
  await expect.element(screen.getByText(/^committed /)).toBeVisible();
});

const checkAvatar = (avatar: Element, size: number) => {
  const box = avatar.getBoundingClientRect();
  expect(box.width).toBe(size);
  expect(box.height).toBe(size);
  expect(getComputedStyle(avatar).borderRadius).toBe("4px");
  expect(getComputedStyle(avatar).overflow).toBe("hidden");
};

test("author photos and initials use rounded squares and the agent role survives long names", async () => {
  await page.viewport(1024, 740);
  const logo =
    "data:image/svg+xml," +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><rect width="16" height="16"/></svg>',
    );
  const agent = {
    name: "Checkout integration and payments reconciliation".repeat(2),
    email: "ci@example.com",
  };
  const human = { name: "Maya Chen", email: "maya@example.com" };
  const screen = await render(
    <div style={{ width: 320 }}>
      <AuthorDirectory.Provider
        value={{
          getAuthor: (person) =>
            person.email === agent.email
              ? { agent: true, avatarUrl: logo }
              : undefined,
        }}
      >
        <Artifacts
          defaultLocation={{ repo: "site", tab: "commits" }}
          commit={async ({ hash }) => ({
            files: [],
            commit: {
              hash,
              author: agent,
              committedAt: "2026-01-01T00:00:00Z",
              message: "Update checkout",
            },
          })}
          commits={async () => ({
            items: [agent, human].map((author, index) => ({
              hash: String(index + 1).repeat(40),
              message: index ? "Add tests" : "Update checkout",
              author,
              committedAt: "2026-01-01T00:00:00Z",
            })),
          })}
        />
      </AuthorDirectory.Provider>
    </div>,
  );
  const subject = screen.getByRole("button", { name: "Update checkout" });
  await expect.element(subject).toBeVisible();
  const panel = subject
    .element()
    .closest("[data-artifacts-root]")!.parentElement!;
  const photo = () => panel.querySelector("img")?.parentElement;
  const checkRole = () => {
    const role = panel.querySelector<HTMLElement>("[data-artifacts-agent]")!;
    expect(role.innerText).toContain("Agent");
    expect(role.getBoundingClientRect().width).toBeGreaterThan(20);
    expect(role.getBoundingClientRect().right).toBeLessThanOrEqual(
      panel.getBoundingClientRect().right,
    );
    expect(panel.scrollWidth).toBe(panel.clientWidth);
  };
  await expect.poll(() => Boolean(photo())).toBe(true);
  for (const width of [320, 639, 640, 1024]) {
    panel.style.width = width + "px";
    checkRole();
    checkAvatar(photo()!, 16);
    checkAvatar(screen.getByText("M", { exact: true }).element(), 16);
  }
  panel.style.width = "320px";
  await subject.click();
  await expect
    .element(screen.getByRole("heading", { name: "Update checkout" }))
    .toBeVisible();
  checkRole();
  checkAvatar(photo()!, 18);
  expect(
    panel.querySelector("time")!.getBoundingClientRect().top,
  ).toBeGreaterThan(photo()!.getBoundingClientRect().bottom);
});

test("an unavailable file index stays quiet in the sidebar and retries inline from Find", async () => {
  await page.viewport(1100, 780);
  const paths = vi
    .fn()
    .mockRejectedValueOnce(new Error("The file index is offline."))
    .mockResolvedValue(["README.md", "src/index.ts"]);
  const screen = await render(
    <Artifacts
      defaultLocation={{ repo: "docs" }}
      tree={async () => [
        { name: "src", type: "tree" },
        { name: "README.md", type: "blob" },
        ...Array.from({ length: 40 }, (_, i) => ({
          name: `file-${i}.txt`,
          type: "blob" as const,
        })),
      ]}
      file={async () => ({
        path: "README.md",
        file: { contents: "# Build notes" },
      })}
      paths={paths}
    />,
  );
  const sidebar = screen.getByRole("navigation", { name: "Files" });
  const heading = screen.getByRole("heading", { name: "Build notes" });
  // The virtual tree starts at the selected README near the end.
  await expect
    .element(sidebar.getByRole("treeitem", { name: "README.md" }))
    .toBeVisible();
  sidebar.getByRole("tree").element().scrollTop = 0;
  await expect.element(sidebar.getByText("src")).toBeVisible();
  await expect.element(heading).toBeVisible();
  expect(
    sidebar.element().querySelector("[data-artifacts-part=tree-toast]"),
  ).toBeNull();
  const before = heading.element().getBoundingClientRect();
  const rows = sidebar.element().querySelector("[data-artifacts-rows]")!;
  rows.scrollTop = rows.scrollHeight;
  expect(rows.scrollTop).toBeGreaterThan(0);
  expect(sidebar.element().scrollWidth).toBe(sidebar.element().clientWidth);
  await screen.getByRole("button", { name: "Find a file by name" }).click();
  await expect
    .element(screen.getByText("Couldn’t read the file list."))
    .toBeVisible();
  await screen.getByRole("button", { name: "Try again" }).click();
  await expect
    .element(screen.getByText("Couldn’t read the file list."))
    .not.toBeInTheDocument();
  await screen.getByRole("button", { name: "Cancel search" }).click();
  await expect.element(heading).toBeVisible();
  await expect.element(sidebar.getByText("src")).toBeVisible();
  const after = heading.element().getBoundingClientRect();
  expect([after.x, after.y]).toEqual([before.x, before.y]);
});

test("an unavailable file index stays quiet in the mobile sheet and leaves the folder list usable", async () => {
  await page.viewport(390, 844);
  const screen = await render(
    <Artifacts
      defaultLocation={{ repo: "docs" }}
      tree={async () =>
        Array.from({ length: 40 }, (_, i) => ({
          name: `file-${i}.txt`,
          type: "blob" as const,
        }))
      }
      paths={async () => {
        throw Object.assign(new Error("Too many folders"), { status: 413 });
      }}
    />,
  );
  await screen.getByRole("button", { name: "Files: docs" }).click();
  const sheet = page.getByRole("dialog", { name: "Files", exact: true });
  await expect
    .element(sheet.getByText("file-1.txt", { exact: true }))
    .toBeVisible();
  expect(
    sheet.element().querySelector("[data-artifacts-part=tree-toast]"),
  ).toBeNull();
  const rows = sheet
    .element()
    .querySelector("[data-artifacts-rows]")!.parentElement!;
  await expect
    .poll(() => sheet.element().getAnimations({ subtree: true }).length)
    .toBe(0);
  rows.scrollTop = rows.scrollHeight;
  expect(rows.scrollTop).toBeGreaterThan(0);
  await expect.element(sheet.getByText("file-39.txt")).toBeVisible();
});

test("a folder failure offers its own retry in the sidebar toast slot", async () => {
  await page.viewport(1100, 780);
  const paths = vi.fn().mockRejectedValue(new Error("Index offline"));
  const src = vi
    .fn()
    .mockRejectedValueOnce(new Error("Folder offline"))
    .mockResolvedValue([{ name: "index.ts", type: "blob" }]);
  const screen = await render(
    <Artifacts
      defaultLocation={{ repo: "docs" }}
      paths={paths}
      tree={async ({ path }) =>
        path === "src" ? src() : [{ name: "src", type: "tree" }]
      }
    />,
  );
  const sidebar = screen.getByRole("navigation", { name: "Files" });
  await expect
    .element(sidebar.getByRole("treeitem", { name: "src" }))
    .toBeVisible();
  expect(
    sidebar.element().querySelector("[data-artifacts-part=tree-toast]"),
  ).toBeNull();
  await sidebar.getByRole("treeitem", { name: "src" }).click();
  const folderError = sidebar.getByRole("heading", {
    name: "Couldn’t open src",
  });
  await expect.element(folderError).toBeVisible();
  const toast = folderError
    .element()
    .closest("[data-artifacts-part=tree-toast]")!;
  await expect.poll(() => toast.getAnimations().length).toBe(0);
  const rows = sidebar.element().querySelector("[data-artifacts-rows]")!;
  expect(toast.getBoundingClientRect().top).toBeGreaterThanOrEqual(
    rows.getBoundingClientRect().bottom,
  );
  await sidebar.getByRole("button", { name: "Try again" }).click();
  await expect.element(sidebar.getByText("index.ts")).toBeVisible();
  await expect.element(folderError).not.toBeInTheDocument();
  expect(paths).toHaveBeenCalledTimes(1);
  expect(src).toHaveBeenCalledTimes(2);
});

test("opening a repository keeps list navigation, Clone and the action menu", async () => {
  await page.viewport(1100, 780);
  const screen = await render(
    <Artifacts
      defaultLocation={{ repo: "docs" }}
      repo={async () => ({
        name: "docs",
        remote: "https://example.com/docs.git",
      })}
      tree={async () => []}
      onCreateToken={vi.fn()}
      onForkRepo={vi.fn()}
      onDeleteRepo={vi.fn()}
    />,
  );
  const actions = screen.getByRole("button", { name: "Repository actions" });
  const clone = screen.getByRole("button", { name: "Clone" });
  await expect.element(clone).toBeEnabled();
  await expect.element(actions).toBeVisible();
  await expect.element(screen.getByText("Repositories")).toBeVisible();
  await clone.click();
  await expect.element(page.getByText("Copy clone command")).toBeVisible();
  expectPrettyWrap(page.getByText(/Copying creates a temporary/).element());
  await userEvent.keyboard("{Escape}");
  await expect
    .element(page.getByText("Copy clone command"))
    .not.toBeInTheDocument();
  await actions.click();
  await expect
    .element(page.getByRole("menuitem", { name: "Fork" }))
    .toBeVisible();
  await expect
    .element(page.getByRole("menuitem", { name: "Delete" }))
    .toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
});

for (const width of [390, 1280]) {
  test(`390px browser in a ${width}px viewport defers paths and exposes file actions`, async () => {
    await page.viewport(width, 780);
    const paths = vi.fn(async () => ["notes.txt", "sibling.txt"]);
    const screen = await render(
      <div style={{ width: 390, overflow: "hidden" }}>
        <Artifacts
          defaultLocation={{ repo: "docs", file: "notes.txt" }}
          repo={async () => ({
            name: "docs",
            remote: "https://example.com/docs.git",
          })}
          file={async () => ({
            path: "notes.txt",
            file: { contents: "Test bytes" },
          })}
          paths={paths}
          onCreateToken={vi.fn()}
        />
      </div>,
    );
    const files = screen.getByRole("button", { name: "Files: notes.txt" });
    await expect.element(files).toBeVisible();
    const root = files.element().closest("[data-artifacts-root]")!;
    const bounds = root.getBoundingClientRect();
    for (const button of root.querySelectorAll("button")) {
      expect(button.getBoundingClientRect().right).toBeLessThanOrEqual(
        bounds.right + 1,
      );
    }
    expect(paths).not.toHaveBeenCalled();
    await screen.getByRole("button", { name: "Repository actions" }).click();
    const actions = page.getByRole("dialog", { name: "Repository actions" });
    await expect
      .element(actions.getByRole("button", { name: "Clone" }))
      .toBeVisible();
    await expect.element(actions.getByText("Copy path")).toBeVisible();
    await expect.element(actions.getByText("Download")).toBeVisible();
    // The sheet can still be sliding up. Activate Close from the keyboard.
    const close = actions.getByRole("button", { name: "Close" });
    close.element().focus();
    await userEvent.keyboard("{Enter}");
    await expect.element(actions).not.toBeInTheDocument();
    expect(paths).not.toHaveBeenCalled();
    await files.click();
    await expect.poll(() => paths.mock.calls.length).toBe(1);
    await expect.element(page.getByText("sibling.txt")).toBeVisible();
  }, 10000);
}

test("the narrow desktop at 640px starts closed and keeps a separate sidebar choice from 768px", async () => {
  await page.viewport(1280, 780);
  const file =
    "apps/dashboard/src/features/settings/account-permissions-confirmation-button.test.tsx";
  const paths = vi.fn(async () => [file, "README.md"]);
  const screen = await render(
    <div style={{ width: 639 }}>
      <Artifacts
        defaultLocation={{ repo: "docs", file }}
        repo={async () => ({
          name: "docs",
          remote: "https://example.com/docs.git",
        })}
        file={async () => ({ path: file, file: { contents: "Test bytes" } })}
        paths={paths}
        onCreateToken={vi.fn()}
      />
    </div>,
  );
  const fileButton = screen.getByRole("button", { name: "Files: " + file });
  await expect.element(fileButton).toBeVisible();
  const element = fileButton.element();
  const container = element.closest("[data-artifacts-root]")!.parentElement!;
  expect(paths).not.toHaveBeenCalled();
  // Fractional panel widths round to 640 with clientWidth. The menu must
  // still open the sheet if the desktop actions are hidden.
  container.style.width = "639.75px";
  await screen.getByRole("button", { name: "Repository actions" }).click();
  const actions = page.getByRole("dialog", { name: "Repository actions" });
  await expect.element(actions.getByText("Copy path")).toBeVisible();
  await expect
    .element(actions.getByRole("button", { name: "Clone" }))
    .toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(actions).not.toBeInTheDocument();

  container.style.width = "390px";
  await expect
    .poll(
      () =>
        fileButton
          .element()
          .querySelector('[data-artifacts-part="short-filename"]')?.textContent,
    )
    .toMatch(/^account.*….+\.test\.tsx$/);
  expect(paths).not.toHaveBeenCalled();
  container.style.width = "639px";
  await expect
    .poll(() => fileButton.element().textContent)
    .toBe("account-permissions-confirmation-button.test.tsx");
  container.style.width = "640px";
  const expand = screen.getByRole("button", { name: "Expand file sidebar" });
  const collapse = screen.getByRole("button", {
    name: "Collapse file sidebar",
  });
  const sidebar = screen.getByRole("navigation", { name: "Files" });
  const trail = screen.getByRole("navigation", { name: "Path" });
  await expect.element(expand).toHaveAttribute("aria-expanded", "false");
  await expect.element(sidebar).not.toBeInTheDocument();
  await expect.element(trail).toBeVisible();
  await expect
    .element(trail.getByRole("button", { name: "Parent folders" }))
    .toBeVisible();
  await expect
    .element(screen.getByRole("button", { name: "Clone" }))
    .toBeVisible();
  expect(element).not.toBeVisible();
  const branch = screen.getByRole("combobox", { name: "Branch or tag: main" });
  await expect.element(branch).toBeVisible();
  expect(branch.element().getBoundingClientRect().width).toBe(26);
  // Both secondary buttons have the same outline, drawn by Kumo's ring.
  expect(getComputedStyle(expand.element()).boxShadow).toBe(
    getComputedStyle(branch.element()).boxShadow,
  );
  const bar = container.querySelector('[data-artifacts-part="path-bar"]')!;
  expect(bar.textContent).toContain(
    "account-permissions-confirmation-button.test.tsx",
  );
  await branch.click();
  await expect
    .element(page.getByRole("option", { name: /main/ }))
    .toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(branch).toHaveFocus();
  expect(paths).not.toHaveBeenCalled();

  container.style.width = "767.75px";
  await expect.element(expand).toBeVisible();
  await expect.element(branch).toBeVisible();
  expect(branch.element().getBoundingClientRect().width).toBe(26);
  await expand.click();
  await expect.element(sidebar).toBeVisible();
  await expect.poll(() => paths.mock.calls.length).toBe(1);
  await collapse.click();

  container.style.width = "768px";
  await expect.element(trail).toBeVisible();
  await expect.element(sidebar).toBeVisible();
  const picker = screen.getByRole("combobox", { name: "Branch or tag" });
  await expect.element(picker).toHaveTextContent("main");
  await expect.element(picker).toBeVisible();
  // Breadcrumbs renders both viewport variants. Measure the visible one.
  const current = trail
    .getByText("account-permissions-confirmation-button.test.tsx")
    .elements()
    .find((item) => item.getClientRects().length > 0)!;
  expect(current).toBeVisible();
  const bounds = trail.element().getBoundingClientRect();
  const filename = current.getBoundingClientRect();
  expect(filename.right).toBeLessThanOrEqual(bounds.right + 1);
  expect(filename.right).toBeGreaterThan(bounds.left);
  expect(current.scrollWidth).toBeLessThanOrEqual(current.clientWidth);

  container.style.width = "640px";
  await expect.element(expand).toBeVisible();
  expect(paths).toHaveBeenCalledTimes(1);
  const find = screen.getByRole("button", { name: "Find a file by name" });
  await find.click();
  await expect.element(branch).toBeVisible();
  await branch.click();
  await expect
    .element(page.getByRole("option", { name: /main/ }))
    .toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(branch).toHaveFocus();
  const finder = container.querySelector('[data-artifacts-part="finder"]');
  expect(finder).toBeVisible();
  container.style.width = "639px";
  await expect.element(fileButton).toBeVisible();
  await expect.poll(() => finder?.isConnected).toBe(false);
  await expect.element(screen.getByText("Test bytes")).toBeVisible();
}, 10000);

for (const width of [390, 640, 1024]) {
  test(`the branch picker only navigates to matching results at ${width}px`, async () => {
    await page.viewport(width, 780);
    const onLocationChange = vi.fn();
    const screen = await render(
      <Artifacts
        defaultLocation={{ repo: "shop" }}
        refs={async () => ({
          defaultBranch: "main",
          branches: [
            { name: "main", hash: "1111111" },
            { name: "release/1", hash: "2222222" },
          ],
          tags: [],
        })}
        onLocationChange={onLocationChange}
      />,
    );
    const picker = screen.getByRole(width < 640 ? "button" : "combobox", {
      name: /Branch or tag/,
    });
    await picker.click();
    const field = page.getByPlaceholder("Find a branch or tag");
    await field.fill("release");
    await expect.element(page.getByText("release/1")).toBeVisible();
    await field.fill("release/9");
    await expect.element(page.getByText("No matches")).toBeVisible();
    await expect.element(page.getByRole("option")).not.toBeInTheDocument();
    await userEvent.keyboard("{Enter}");
    expect(onLocationChange).not.toHaveBeenCalled();
    await expect.element(field).toHaveValue("release/9");
    await field.fill("release");
    await userEvent.keyboard("{Enter}");
    await expect
      .poll(() => onLocationChange.mock.calls[0]?.[0]?.ref)
      .toBe("release/1");
  });
}

test("the desktop branch name stays visible beside the sidebar toggle and file search", async () => {
  await page.viewport(768, 780);
  const ref = "feature/accounts-dashboard-accessibility/permissions-navigation";
  const file = "apps/ui/src/menu.ts";
  const screen = await render(
    <Artifacts
      defaultLocation={{ repo: "docs", file, ref }}
      paths={async () => [file]}
      file={async () => ({ path: file, file: { contents: "Example" } })}
    />,
  );
  const picker = screen.getByRole("combobox", { name: "Branch or tag" });
  const label = picker.element().querySelector<HTMLElement>("span.truncate")!;
  expect(label).toBeTruthy();
  expect(label.textContent?.trim()).toBe(ref);
  expect(label.getBoundingClientRect().width).toBeGreaterThan(0);
  expect(getComputedStyle(label).textOverflow).toBe("ellipsis");
  expect(picker.element().scrollWidth).toBeLessThanOrEqual(
    picker.element().clientWidth + 1,
  );
  await expect
    .element(picker)
    .toHaveAttribute("title", "Branch or tag: " + ref);
  const toggle = screen.getByRole("button", { name: "Collapse file sidebar" });
  const bounds = picker.element().getBoundingClientRect();
  const sidebar = toggle.element().getBoundingClientRect();
  expect(sidebar.height).toBe(bounds.height);
  expect(sidebar.right).toBeLessThan(bounds.left);
  const trail = screen.getByRole("navigation", { name: "Path" });
  expect((trail.element() as HTMLElement).innerText).toContain("menu.ts");
  expect(bounds.right).toBeLessThan(
    trail.element().getBoundingClientRect().left,
  );

  const bar = picker.element().closest('[data-artifacts-part="path-bar"]')!;
  await screen.getByRole("button", { name: "Find a file by name" }).click();
  await expect.element(toggle).toBeVisible();
  expect(bar.scrollWidth).toBeLessThanOrEqual(bar.clientWidth);
  await expect.element(picker).toBeVisible();
  expect(label.getBoundingClientRect().width).toBeGreaterThan(0);
  expect(picker.element().scrollWidth).toBeLessThanOrEqual(
    picker.element().clientWidth + 1,
  );
  await picker.click();
  await expect
    .element(page.getByRole("option", { name: /main/ }))
    .toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(picker).toHaveFocus();
});

for (const width of [640, 1024]) {
  test(`switching sidebar files keeps the toolbar steady while loading at ${width}px`, async () => {
    await page.viewport(1200, 750);
    let finish!: () => void;
    const screen = await render(
      <div style={{ width }}>
        <Artifacts
          defaultLocation={{ repo: "shop", file: "app/guide.md" }}
          paths={async () => [
            "app/guide.md",
            "app/notes.md",
            "app/cart.ts",
            "app/pay.ts",
          ]}
          file={async ({ path }) => {
            if (path !== "app/guide.md") {
              await new Promise<void>((resolve) => {
                finish = resolve;
              });
            }
            return { path, file: { contents: "# Notes" } };
          }}
        />
      </div>,
    );
    if (width < 768) {
      await screen.getByRole("button", { name: "Expand file sidebar" }).click();
    }
    const tree = screen.getByRole("navigation", { name: "Files" });
    const trail = screen.getByRole("navigation", { name: "Path" });
    const search = screen.getByRole("button", { name: "Find a file by name" });
    const actions = screen.getByRole("button", { name: "File actions" });
    await expect.element(tree.getByText("notes.md")).toBeVisible();
    await expect.element(actions).not.toHaveAttribute("aria-busy");
    const breadcrumb = trail.element();
    const positions = () =>
      [search, actions].map(
        (control) => control.element().getBoundingClientRect().left,
      );
    const original = positions();
    for (const name of ["notes.md", "cart.ts", "pay.ts"]) {
      const before = breadcrumb.getBoundingClientRect().width;
      await tree.getByText(name).click();
      await expect.element(actions).toHaveAttribute("aria-busy", "true");
      expect((trail.element() as HTMLElement).innerText).toContain(name);
      expect(trail.element()).toBe(breadcrumb);
      expect(positions()).toEqual(original);
      const pending = breadcrumb.getBoundingClientRect().width;
      // Only the switch from Markdown to source code removes the wide tabs.
      if (width >= 768 && name === "cart.ts")
        expect(pending).toBeGreaterThan(before);
      else expect(pending).toBe(before);
      finish();
      await expect.element(actions).not.toHaveAttribute("aria-busy");
      expect(positions()).toEqual(original);
      expect(breadcrumb.getBoundingClientRect().width).toBe(pending);
    }
    await actions.click();
    await expect
      .element(page.getByRole("menu").getByText("pay.ts"))
      .toBeVisible();
  });
}

for (const width of [640, 767, 768, 1024]) {
  test(`file search expands between the branch picker and file menu at ${width}px`, async () => {
    await page.viewport(1200, 750);
    const path = "apps/shop/docs/guide.md";
    const screen = await render(
      <div style={{ width }}>
        <Artifacts
          defaultLocation={{ repo: "shop", file: path }}
          paths={async () => [path, "src/cart.ts"]}
          file={async () => ({ path, file: { contents: "# Guide" } })}
        />
      </div>,
    );
    const trigger = screen.getByRole("button", { name: "Find a file by name" });
    const input = screen.getByRole("searchbox", {
      name: "Find a file by name",
    });
    const actions = screen.getByRole("button", { name: "File actions" });
    const branch = screen.getByRole("combobox", { name: /Branch or tag/ });
    const toggle = screen.getByRole("button", { name: /file sidebar/ });
    const tree = screen.getByRole("navigation", { name: "Files" });
    const trail = screen.getByRole("navigation", { name: "Path" });
    const tabs = screen.getByRole("tablist", { name: "View" });
    await expect.element(actions).toBeVisible();
    const menuButton = actions.element();
    const menuLeft = menuButton.getBoundingClientRect().left;
    const field = trigger.element().closest("[data-artifacts-search]")!;
    const bar = field.closest('[data-artifacts-part="path-bar"]')!;
    const closed = field.getBoundingClientRect();
    const sidebarLeft = toggle.element().getBoundingClientRect().left;
    const branchBounds = branch.element().getBoundingClientRect();
    const left =
      branchBounds.right + parseFloat(getComputedStyle(bar).columnGap);
    if (width >= 768) await expect.element(tabs).toBeVisible();
    await trigger.click();
    await expect.element(input).toHaveFocus();
    await expect.poll(() => field.getBoundingClientRect().left).toBe(left);
    expect(toggle.element().getBoundingClientRect().left).toBe(sidebarLeft);
    expect(branch.element().getBoundingClientRect().right).toBe(
      branchBounds.right,
    );
    expect(field.getBoundingClientRect().right).toBe(closed.right);
    expect(actions.element()).toBe(menuButton);
    expect(menuButton.getBoundingClientRect().left).toBe(menuLeft);
    await expect.element(trail).not.toBeInTheDocument();
    await expect.element(tabs).not.toBeInTheDocument();
    await input.fill("cart");
    await toggle.click();
    await expect
      .element(toggle)
      .toHaveAttribute("aria-expanded", String(width < 768));
    if (width < 768) await expect.element(tree).toBeVisible();
    else await expect.element(tree).not.toBeInTheDocument();
    await expect.element(input).toHaveValue("cart");
    await toggle.click();
    await branch.click();
    await expect
      .element(page.getByRole("option", { name: /main/ }))
      .toBeVisible();
    await userEvent.keyboard("{Escape}");
    await expect.element(input).toHaveValue("cart");
    await actions.click();
    const menu = page.getByRole("menu");
    await expect.element(menu.getByText("guide.md")).toBeVisible();
    await expect
      .element(menu.getByRole("menuitem", { name: "Copy path" }))
      .toBeVisible();
    await expect
      .element(menu.getByRole("menuitem", { name: "Download" }))
      .toBeVisible();
    await userEvent.keyboard("{Escape}");
    await expect.element(input).toHaveValue("cart");
    await screen.getByRole("button", { name: "Cancel search" }).click();
    await expect.element(trigger).toHaveFocus();
    await expect.element(trail).toBeVisible();
    if (width >= 768) await expect.element(tabs).toBeVisible();
    await expect
      .poll(() => field.getBoundingClientRect().left)
      .toBe(closed.left);
    expect(menuButton.getBoundingClientRect().left).toBe(menuLeft);
    expect(bar.scrollWidth).toBeLessThanOrEqual(bar.clientWidth);
  });
}

// Check the painted text, not the unabridged accessible name. The
// rightmost glyph must fit inside the clipping box.
function filenameFits(parent: Element, suffix: string) {
  const label = Array.from(
    parent.querySelectorAll('[data-artifacts-part="short-filename"]'),
  ).find(
    (node) => node.getClientRects().length && node.textContent?.includes("…"),
  );
  if (!label) return false;
  const range = document.createRange();
  range.selectNodeContents(label);
  const text = range.getBoundingClientRect();
  const bounds = label.parentElement!.getBoundingClientRect();
  return (
    label.textContent!.split("…").length === 2 &&
    label.textContent!.endsWith(suffix) &&
    text.left >= bounds.left - 0.5 &&
    text.right <= bounds.right + 0.5
  );
}

test("filenames keep one middle ellipsis and their full suffix across tree, breadcrumb and phone widths", async () => {
  await page.viewport(1440, 780);
  const folder =
    "apps/dashboard/src/features/accounts/settings/navigation/buttons/ui";
  const name =
    "account-permissions-confirmation-button-navigation-settings-accessibility.module.css";
  const file = folder + "/" + name;
  const screen = await render(
    <div style={{ width: 768 }}>
      <Artifacts
        defaultLocation={{ repo: "docs", file }}
        repo={async () => ({
          name: "docs",
          remote: "https://example.com/docs.git",
        })}
        file={async () => ({ path: file, file: { contents: "Example" } })}
        paths={async () => [file, folder + "/cloudflare-daily-backup.tar.gz"]}
      />
    </div>,
  );
  const sidebar = screen.getByRole("navigation", { name: "Files" });
  const item = sidebar.getByRole("treeitem", { name });
  await expect.element(item).toBeVisible();
  const panel = item.element().closest("[data-artifacts-root]")!.parentElement!;

  await expect
    .poll(() => filenameFits(item.element(), ".module.css"))
    .toBe(true);
  const archive = sidebar.getByRole("treeitem", {
    name: "cloudflare-daily-backup.tar.gz",
  });
  await expect
    .poll(() => filenameFits(archive.element(), ".tar.gz"))
    .toBe(true);
  const path = screen.getByRole("navigation", { name: "Path" });
  await expect
    .poll(() => filenameFits(path.element(), ".module.css"))
    .toBe(true);
  panel.style.width = "320px";
  const button = screen.getByRole("button", { name: "Files: " + file });
  await expect.element(button).toBeVisible();
  await expect
    .poll(() => filenameFits(button.element(), ".module.css"))
    .toBe(true);
  panel.style.width = "1440px";
  await expect.element(path).toBeVisible();
  await expect.poll(() => path.element().textContent).not.toContain("…");
  expect((path.element() as HTMLElement).innerText).toContain(name);
});

test("the folder popover starts at three folders and keeps links on the selected branch", async () => {
  await page.viewport(1024, 780);
  const ref = "fix/keyboard-navigation";
  const screen = await render(
    <Artifacts
      defaultLocation={{ repo: "docs", file: "apps/ui/src/menu.ts", ref }}
      getHref={(to) => "#" + JSON.stringify(to)}
      file={async () => ({
        path: "apps/ui/src/menu.ts",
        file: { contents: "Example" },
      })}
      tree={async ({ path }) =>
        path === ""
          ? [{ name: "apps", type: "tree" }]
          : path === "apps"
            ? [{ name: "ui", type: "tree" }]
            : [{ name: "menu.ts", type: "blob" }]
      }
    />,
  );
  const trail = screen.getByRole("navigation", { name: "Path" });
  const toggle = trail.getByRole("button", { name: "Parent folders" });
  await expect.element(trail.getByRole("link", { name: "docs" })).toBeVisible();
  await expect
    .element(trail.getByRole("link", { name: "apps" }))
    .not.toBeInTheDocument();
  await toggle.click();
  const popup = page.getByRole("dialog", { name: "Parent folders" });
  await expect.element(popup).toBeVisible();
  const links = popup.getByRole("link").elements();
  expect(links.map((el) => el.textContent)).toEqual(["apps", "ui", "src"]);
  const style = getComputedStyle(popup.element());
  const rowWidth =
    popup.element().clientWidth -
    parseFloat(style.paddingLeft) -
    parseFloat(style.paddingRight);
  for (const link of links) expect(link.clientWidth).toBe(rowWidth);
  expect(JSON.parse(links[1]!.getAttribute("href")!.slice(1))).toMatchObject({
    repo: "docs",
    ref,
    path: "apps/ui",
  });
  await userEvent.keyboard("{Escape}");
  await expect.element(toggle).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await popup.getByRole("link", { name: "ui" }).click();
  await expect.element(popup).not.toBeInTheDocument();
  await expect.element(toggle).not.toBeInTheDocument();
  await expect.element(trail.getByRole("link", { name: "apps" })).toBeVisible();
  await page
    .elementLocator(document.querySelector('[data-artifacts-part="files"]')!)
    .getByRole("link", { name: "menu.ts" })
    .click();
  await expect.element(trail.getByRole("link", { name: "ui" })).toBeVisible();
  await expect.element(toggle).not.toBeInTheDocument();
});

test("a long branch and nested folders never take space from the mobile filename", async () => {
  await page.viewport(390, 780);
  const ref = "feature/" + "nested-".repeat(20) + "navigation";
  const file = "apps/dashboard/features/ui/controls/button.tsx";
  const screen = await render(
    <Artifacts
      defaultLocation={{ repo: "docs", file, ref }}
      paths={async () => [file]}
      file={async () => ({ path: file, file: { contents: "Export" } })}
    />,
  );
  const branch = screen.getByRole("button", { name: "Branch or tag: " + ref });
  const files = screen.getByRole("button", { name: "Files: " + file });
  await expect.element(branch).toBeVisible();
  expect(branch.element().getBoundingClientRect().width).toBe(40);
  expect(files.element().textContent).toBe("button.tsx");
  expect(files.element().getBoundingClientRect().width).toBeGreaterThan(275);
  await branch.click();
  await expect
    .element(page.getByRole("dialog", { name: "Switch branch" }))
    .toBeVisible();
  await userEvent.keyboard("{Escape}");
});

test("recovery actions fit a compact card even with an unbroken repository name", async () => {
  await page.viewport(320, 700);
  const name = "x".repeat(140);
  const screen = await render(
    <div style={{ width: 296 }}>
      <Artifacts
        defaultLocation={{ repo: name }}
        repo={async () => {
          throw new Error("Cannot open " + name);
        }}
        repos={async () => ({ items: [] })}
      />
    </div>,
  );
  const alert = screen.getByRole("alert");
  await expect.element(alert).toBeVisible();
  const bounds = alert.element().getBoundingClientRect();
  for (const label of ["Back to repositories", "Try again"]) {
    const action = alert.getByRole("button", { name: label });
    const rect = action.element().getBoundingClientRect();
    expect(rect.left).toBeGreaterThanOrEqual(bounds.left);
    expect(rect.right).toBeLessThanOrEqual(bounds.right);
  }
});

for (const routed of [true, false]) {
  test(
    "the primary repository action uses Kumo " +
      (routed ? "Button href" : "Button"),
    async () => {
      await page.viewport(390, 800);
      const change = vi.fn();
      const screen = await render(
        <Artifacts
          repos={async () => ({ items: [] })}
          {...(routed
            ? { getHref: () => "/create", onCreateRepo: vi.fn() }
            : { onImportRepo: vi.fn() })}
          onLocationChange={change}
        />,
      );
      const action = screen.getByRole(routed ? "link" : "button", {
        name: routed ? "New repository" : "Import existing",
      });
      await expect.element(action).toBeVisible();
      expect(action.element().getAttribute("data-kumo-component")).toBe(
        "Button",
      );
      const style = getComputedStyle(action.element());
      expect(
        style.backgroundColor !== "rgba(0, 0, 0, 0)" ||
          style.backgroundImage !== "none",
      ).toBe(true);
      await action.click();
      expect(change.mock.calls[0]?.[0]).toEqual(
        routed
          ? { view: "create", mode: "empty" }
          : { view: "create", mode: "import" },
      );
    },
  );
}

test("on-demand folders keep search and navigation on both sides of 640px", async () => {
  await page.viewport(960, 760);
  const tree = vi.fn(async ({ path }: { path: string }) => {
    if (!path)
      return ["src", "docs"].map((name) => ({ name, type: "tree" as const }));
    if (path === "src") return [{ name: "lib", type: "tree" as const }];
    return (path === "docs" ? ["guide.md"] : ["pricing.ts", "stripe.ts"]).map(
      (name) => ({ name, type: "blob" as const }),
    );
  });
  const screen = await render(
    <div style={{ width: 639 }}>
      <Artifacts
        defaultLocation={{ repo: "store", file: "src/lib/pricing.ts" }}
        tree={tree}
        paths={async () => {
          throw Error("Cannot load index");
        }}
        file={async ({ path }) => ({ path, file: { contents: path } })}
      />
    </div>,
  );
  const files = screen.getByRole("button", {
    name: "Files: src/lib/pricing.ts",
  });
  const trail = screen.getByRole("navigation", { name: "Path" });
  const sidebar = screen.getByRole("button", { name: "Expand file sidebar" });
  await expect.element(files).toBeVisible();
  await expect.element(trail).not.toBeInTheDocument();
  await expect.element(sidebar).not.toBeInTheDocument();
  const container = files
    .element()
    .closest("[data-artifacts-root]")!.parentElement!;
  expect(tree).not.toHaveBeenCalled();
  await files.click();
  const sheet = page.getByRole("dialog", { name: "Files" });
  await expect
    .element(sheet.getByRole("button", { name: "src" }))
    .toBeVisible();
  await sheet.getByRole("button", { name: "src" }).click();
  await sheet.getByRole("button", { name: "lib" }).click();
  await expect
    .element(sheet.getByRole("button", { name: "stripe.ts" }))
    .toBeVisible();
  const search = sheet.getByRole("searchbox");
  await search.fill("guide");
  await expect
    .element(sheet.getByRole("button", { name: "docs/guide.md", exact: true }))
    .toBeVisible();
  await search.fill("");
  await sheet.getByRole("button", { name: "stripe.ts" }).click();
  await expect.element(sheet).not.toBeInTheDocument();
  expect(tree).toHaveBeenCalledWith(
    expect.objectContaining({ path: "src/lib" }),
    expect.anything(),
  );
  await expect
    .element(screen.getByRole("button", { name: "Files: src/lib/stripe.ts" }))
    .toBeVisible();
  container.style.width = "640px";
  await expect.element(trail).toBeVisible();
  await expect
    .element(trail.getByRole("button", { name: "lib" }))
    .toBeVisible();
  await expect.element(sidebar).toHaveAttribute("aria-expanded", "false");
  await sidebar.click();
  const folder = screen.getByRole("navigation", { name: "Files" });
  await expect
    .element(folder.getByRole("treeitem", { name: "pricing.ts" }))
    .toBeVisible();
  await expect
    .element(folder.getByRole("treeitem", { name: "docs" }))
    .toHaveAttribute("aria-expanded", "false");
  await folder.getByRole("treeitem", { name: "pricing.ts" }).click();
  await expect
    .poll(() => (trail.element() as HTMLElement).innerText)
    .toContain("pricing.ts");
  await screen.getByRole("button", { name: "Find a file by name" }).click();
  await screen.getByRole("searchbox").fill("guide");
  await expect
    .element(screen.getByRole("button", { name: "docs/guide.md", exact: true }))
    .toBeVisible();
  expect(tree).toHaveBeenCalledTimes(4);
}, 10000);

test("token rows lead with the ID on phones and keep the desktop layout at 640px", async () => {
  await page.viewport(900, 760);
  const id = "tok_3109c55e8f21";
  const longId = "tok_" + "a".repeat(64);
  const screen = await render(
    <div style={{ width: 390 }}>
      <Artifacts
        namespace={["acme-agents", "acme-sites"]}
        defaultLocation={{
          repo: "shop",
          namespace: "acme-sites",
          tab: "tokens",
        }}
        onRevokeToken={vi.fn()}
        tokens={async () => ({
          items: [id, longId].map((value) => ({
            id: value,
            state: "active" as const,
            scope: "read" as const,
            created_at: "2026-01-01",
            expires_at: "2027-01-01",
          })),
        })}
      />
    </div>,
  );
  const identity = screen.getByText(id, { exact: true });
  await expect.element(identity).toBeVisible();
  const row = identity.element().closest("li")!;
  const title = screen.getByRole("heading", { name: "shop" });
  await expect.element(title).toBeVisible();
  await expect
    .element(screen.getByText("acme-sites", { exact: true }))
    .not.toBeInTheDocument();

  expect(row.innerText).toMatch(
    /^tok_3109c55e8f21\s*Active\s*Read-only · Expires/,
  );
  const panel = row.closest("[data-artifacts-root]")!.parentElement!;
  panel.style.width = "320px";
  const longRow = screen
    .getByText(longId, { exact: true })
    .element()
    .closest("li")!;
  expect(longRow.scrollWidth).toBeLessThanOrEqual(longRow.clientWidth);
  expect(longRow.innerText).toContain(longId);
  panel.style.width = "640px";
  await expect
    .element(screen.getByText("acme-sites", { exact: true }))
    .not.toBeInTheDocument();
  const action = screen.getByRole("button", { name: "Revoke token " + id });
  await expect.element(action).toBeVisible();
  expect(row.innerText).toContain("Created");
  expect(identity.element().getBoundingClientRect().left).toBeGreaterThan(
    screen.getByText("Active").first().element().getBoundingClientRect().right,
  );
});

test("the compact filter and token sheet keep rows stable and confirm the exact token", async () => {
  await page.viewport(320, 700);
  const revoke = vi
    .fn()
    .mockRejectedValueOnce(new Error("Try later"))
    .mockResolvedValueOnce(undefined);
  const screen = await render(
    <div style={{ width: 296 }}>
      <Artifacts
        repos={async () => ({ items: [{ name: "site" }] })}
        onCreateRepo={vi.fn()}
        onRevokeToken={revoke}
        namespace="acme"
        tokens={async () => ({
          items: ["first", "second"].map((id) => ({
            id,
            scope: "write" as const,
            state: "active" as const,
            created_at: "2026-01-01",
            expires_at: "2027-01-01",
          })),
        })}
      />
    </div>,
  );
  const row = screen.getByRole("button", { name: /site/ });
  await expect.element(row).toBeVisible();
  const top = row.element().getBoundingClientRect().top;
  await screen.getByRole("button", { name: "Search repositories" }).click();
  await expect.element(screen.getByRole("searchbox")).toHaveFocus();
  expect(row.element().getBoundingClientRect().top).toBe(top);
  await userEvent.keyboard("{Escape}");
  await row.click();
  await screen.getByRole("button", { name: "Repository actions" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Tokens" })
    .click();
  const first = screen.getByRole("button", { name: "Actions for token first" });
  const second = screen.getByRole("button", {
    name: "Actions for token second",
  });
  await expect.element(second).toBeVisible();
  await expect
    .element(screen.getByRole("button", { name: /^Revoke/ }))
    .not.toBeInTheDocument();
  const before = second.element().getBoundingClientRect().top;
  const token = first.element().closest("li")!;
  expect(token.innerText).toContain("first");
  expect(token.innerText).toContain("Expires");
  const icons = [...token.querySelectorAll("svg")].filter(
    (icon) => icon.getClientRects().length,
  );
  expect(icons).toHaveLength(1);
  expect(icons[0]?.closest("button")).toBe(first.element());
  await first.click();
  const dialog = page.getByRole("dialog");
  await expect.element(dialog.getByText("site", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Revoke token" }).click();
  expect(revoke).not.toHaveBeenCalled();
  await dialog.getByRole("button", { name: "Keep" }).click();
  await expect.element(first).toHaveFocus();
  expect(second.element().getBoundingClientRect().top).toBe(before);
  await second.click();
  await dialog.getByRole("button", { name: "Revoke token" }).click();
  const confirm = dialog.getByRole("button", { name: "Revoke token" });
  // The action row has the same name; only the confirm button names the token.
  await expect.element(confirm).toHaveAccessibleDescription("second");
  await expect
    .element(dialog.getByText("second", { exact: true }))
    .toBeVisible();
  await confirm.click();
  await expect
    .element(dialog.getByText("Couldn’t revoke the token"))
    .toBeVisible();
  await confirm.click();
  await expect.element(dialog).not.toBeInTheDocument();
  expect(revoke).toHaveBeenCalledTimes(2);
  expect(revoke).toHaveBeenLastCalledWith("second", {
    repo: "site",
    namespace: "acme",
  });
  await expect.element(first).toBeVisible();
  await expect.element(second).not.toBeInTheDocument();
  await expect
    .element(screen.getByText("second", { exact: true }))
    .toBeVisible();
  await expect
    .element(screen.getByText("Revoked", { exact: true }))
    .toBeVisible();
}, 10000);

for (const action of ["Fork", "Clone", "Delete repository"]) {
  test(
    "the compact action sheet keeps keyboard focus inside " + action,
    async () => {
      await page.viewport(390, 800);
      const screen = await render(
        <Artifacts
          defaultLocation={{ repo: "site" }}
          repo={async () => ({
            name: "site",
            remote: "https://example.test/site",
          })}
          onForkRepo={vi.fn()}
          onCreateToken={vi.fn()}
          onDeleteRepo={vi.fn()}
        />,
      );
      const trigger = screen.getByRole("button", {
        name: "Repository actions",
      });
      await trigger.click();
      const sheet = page.getByRole("dialog", { name: "Repository actions" });
      const choice = sheet.getByRole("button", { name: action });
      await expect.element(choice).toBeEnabled();
      choice.element().focus();
      await userEvent.keyboard("{Enter}");
      const next = page.getByRole(
        action === "Delete repository" ? "alertdialog" : "dialog",
        {
          name:
            action === "Delete repository" ? action : `${action} repository`,
        },
      );
      await expect.element(next).toBeVisible();
      if (action === "Clone") {
        expectPrettyWrap(
          next.getByText(/Copying creates a temporary/).element(),
        );
      }
      // Focus restoration runs when the outgoing popup finishes its animation.
      await expect.element(sheet).not.toBeInTheDocument();
      await expect
        .poll(() => next.element().contains(document.activeElement))
        .toBe(true);
      for (const key of ["{Tab}", "{Shift>}{Tab}{/Shift}"]) {
        await userEvent.keyboard(key);
        expect(next.element().contains(document.activeElement)).toBe(true);
      }
      await userEvent.keyboard("{Escape}");
      await expect.element(trigger).toHaveFocus();
    },
    10000,
  );
}
test("long mobile file details and the copy hint stay inside the sheet", async () => {
  await page.viewport(320, 700);
  const path =
    "src/components/checkout/internationalization/preferences/payment-method-reconciliation-implementation-guide.test.md";
  const screen = await render(
    <Artifacts
      defaultLocation={{ repo: "shop", file: path }}
      paths={async () => [path]}
      file={async () => ({ path, file: { contents: "# Payment" } })}
    />,
  );
  await expect
    .element(screen.getByRole("heading", { name: "Payment" }))
    .toBeVisible();
  await screen.getByRole("button", { name: "Repository actions" }).click();
  const dialog = page.getByRole("dialog", { name: "Repository actions" });
  const hint = dialog.getByRole("button", { name: /Copy path/ });
  await expect.element(hint).toBeVisible();
  await expect.poll(() => filenameFits(hint.element(), ".test.md")).toBe(true);
  const section = hint.element().closest("ul")!;
  await expect
    .poll(() => filenameFits(section.firstElementChild!, ".test.md"))
    .toBe(true);
  expect(hint.element().getBoundingClientRect().right).toBeLessThanOrEqual(320);
  expect(section.innerText).toContain("1 line");
});

for (const width of [390, 768]) {
  test("similar refs show distinct endings at " + width + "px", async () => {
    await page.viewport(width, 760);
    const prefix =
      "feature/checkout-internationalization-and-locale-preferences-";
    const branches = ["STAGING", "PREVIEW"].map((suffix) => ({
      name: prefix + suffix,
      hash: "a".repeat(40),
    }));
    const screen = await render(
      <Artifacts
        defaultLocation={{ repo: "shop", ref: prefix + "PREVIEW" }}
        refs={async () => ({ defaultBranch: "main", branches, tags: [] })}
      />,
    );
    const desktop = width >= 640;
    const picker = screen.getByRole(desktop ? "combobox" : "button", {
      name: /Branch or tag/,
    });
    await picker.click();
    for (const suffix of ["STAGING", "PREVIEW"]) {
      const option = page.getByRole(desktop ? "option" : "button", {
        name: new RegExp(prefix + suffix),
      });
      await expect.element(option).toBeVisible();
      await expect
        .poll(() => filenameFits(option.element(), suffix))
        .toBe(true);
      expect(option.element().scrollWidth).toBeLessThanOrEqual(
        option.element().clientWidth + 1,
      );
    }
    if (desktop) {
      await expect
        .element(picker)
        .toHaveAttribute("title", "Branch or tag: " + prefix + "PREVIEW");
      expect(picker.element().textContent?.trim()).toBe(prefix + "PREVIEW");
      expect(picker.element().scrollWidth).toBeLessThanOrEqual(
        picker.element().clientWidth + 1,
      );
    }
    await userEvent.keyboard("{Escape}");
  });
}

test("opening a repository keeps the header in view and wraps README prose without wrapping code blocks", async () => {
  await page.viewport(390, 740);
  const text = "0b945ed7f4a16d2c".repeat(7);
  const contents = [
    "# " + text,
    "",
    text,
    "",
    "[" + text + "](https://example.com)",
    "",
    "```",
    text,
    "```",
    ...Array(100).fill("\nMore details"),
  ].join("\n");
  const screen = await render(
    <div style={{ paddingTop: 120 }}>
      <Artifacts
        repos={async () => ({
          items: [{ name: "store", last_push_at: "2026-01-01" }],
        })}
        tree={async () => [{ name: "README.md", type: "blob" }]}
        paths={async () => ["README.md"]}
        file={async () => ({ path: "README.md", file: { contents } })}
      />
    </div>,
  );
  const row = screen.getByRole("button", { name: /store/ });
  await expect.element(row).toBeVisible();
  expect((row.element() as HTMLElement).innerText).not.toContain("Pushed");
  await row.click();
  const title = screen.getByRole("heading", { name: "store" });
  await expect.element(title).toHaveFocus();
  const article = screen.getByRole("article");
  await expect.element(article).toBeVisible();
  expect(title.element().getBoundingClientRect().top).toBeGreaterThanOrEqual(
    120,
  );
  const body = article.element();
  for (const node of body.querySelectorAll("h1, p"))
    expect(node.scrollWidth).toBeLessThanOrEqual(node.clientWidth + 1);
  const code = body.querySelector("pre")!;
  expect(code.scrollWidth).toBeGreaterThan(code.clientWidth);
  expect(getComputedStyle(code).overflowX).toBe("auto");
});

test("the fork dialog submits with Enter, blocks dismissal while pending and resets on cancel", async () => {
  await page.viewport(1024, 720);
  let fail!: (error: Error) => void;
  const fork = vi.fn(
    () =>
      new Promise<{ name: string }>((_, reject) => {
        fail = reject;
      }),
  );
  const screen = await render(
    <Artifacts defaultLocation={{ repo: "shop" }} onForkRepo={fork} />,
  );
  const trigger = screen.getByRole("button", { name: "Repository actions" });
  const open = async () => {
    await trigger.click();
    await page.getByRole("menuitem", { name: "Fork" }).click();
  };
  await open();
  const dialog = page.getByRole("dialog", { name: "Fork repository" });
  const field = dialog.getByRole("textbox", { name: /Name for the fork/ });
  const submit = dialog.getByRole("button", { name: "Fork repository" });
  const cancel = dialog.getByRole("button", { name: "Cancel" });
  await expect.element(field).toHaveValue("shop-fork");
  await field.fill("new-shop");
  await userEvent.keyboard("{Enter}");
  expect(fork).toHaveBeenCalledWith("new-shop", {
    repo: "shop",
    namespace: "",
  });
  await expect.element(cancel).toBeDisabled();
  await expect.element(submit).toBeDisabled();
  await userEvent.keyboard("{Escape}");
  fail(new Error("Name taken"));
  await expect.element(dialog.getByText("Something went wrong.")).toBeVisible();
  await expect.element(field).toHaveValue("new-shop");
  await cancel.click();
  await expect.element(trigger).toHaveFocus();
  await open();
  await expect.element(field).toHaveValue("shop-fork");
  await expect
    .element(dialog.getByText("Something went wrong."))
    .not.toBeInTheDocument();
  await userEvent.keyboard("{Escape}");
}, 10000);

test("a long repository name appears once in the delete dialog, with reachable controls", async () => {
  await page.viewport(320, 650);
  const name = "r".repeat(256);
  const screen = await render(
    <Artifacts
      defaultLocation={{ repo: name }}
      namespace="acme"
      onDeleteRepo={vi.fn()}
    />,
  );
  await screen.getByRole("button", { name: "Repository actions" }).click();
  const choice = page
    .getByRole("dialog")
    .getByRole("button", { name: "Delete repository" });
  await expect.element(choice).toBeEnabled();
  choice.element().focus();
  await userEvent.keyboard("{Enter}");
  const dialog = page.getByRole("alertdialog", { name: "Delete repository" });
  const field = dialog.getByRole("textbox", {
    name: "Type the full name to confirm",
  });
  const remove = dialog.getByRole("button", { name: "Delete repository" });
  await expect.element(field).toBeVisible();
  expect((dialog.element() as HTMLElement).innerText.split(name)).toHaveLength(
    2,
  );
  await expect
    .poll(() => remove.element().getBoundingClientRect().bottom)
    .toBeLessThanOrEqual(650);
  expect(dialog.element().getBoundingClientRect().width).toBe(320);
  await page.viewport(320, 340);
  await field.fill("acme/" + name);
  await expect.element(remove).toBeDisabled();
  await field.fill(name);
  await expect.element(remove).toBeEnabled();
  remove.element().scrollIntoView({ block: "nearest" });
  await expect
    .poll(() => remove.element().getBoundingClientRect().bottom)
    .toBeLessThanOrEqual(340);
  await userEvent.keyboard("{Escape}");
});

test("tree icons follow Kumo colors and keep the same file names in both modes", async () => {
  await page.viewport(1080, 780);
  const files = [
    "index.ts",
    "app.test.ts",
    "package.json",
    "screen.css",
    "unknown.xyz",
  ];
  const screen = await render(
    <div data-mode="light">
      <Artifacts
        defaultLocation={{ repo: "site" }}
        paths={async () => files}
        tree={async () =>
          files.map((name) => ({ name, type: "blob" as const }))
        }
      />
    </div>,
  );
  const tree = screen.getByRole("navigation", { name: "Files" });
  await expect.element(tree.getByText("index.ts")).toBeVisible();
  const root = tree.element();
  const fills = () =>
    Array.from(
      root.querySelectorAll("svg path"),
      (path) => getComputedStyle(path).fill,
    );
  const light = fills();
  expect(new Set(light).size).toBeGreaterThanOrEqual(4);
  const icons = root.querySelectorAll("[data-artifacts-file-icon]");
  expect(icons).toHaveLength(4);
  for (const icon of icons) {
    expect(icon.getAttribute("aria-hidden")).toBe("true");
    expect(icon.getBoundingClientRect().width).toBe(16);
  }
  root.closest("[data-mode]")!.setAttribute("data-mode", "dark");
  await expect
    .poll(() => fills().every((color, i) => color !== light[i]))
    .toBe(true);
  for (const name of files)
    expect(tree.getByText(name).element()).toBeVisible();
});

for (const width of [390, 1024]) {
  test(`a keyboard user can enter and scroll a README without links at ${width}px`, async () => {
    await page.viewport(width, 800);
    const screen = await render(
      <div style={{ height: 590 }}>
        <Artifacts
          defaultLocation={{ repo: "docs" }}
          paths={async () => ["README.md"]}
          tree={async () => [{ name: "README.md", type: "blob" }]}
          file={async ({ path }) => ({
            path,
            file: {
              contents: "A paragraph of text with no links.\n\n".repeat(70),
            },
          })}
        />
      </div>,
    );
    const region = screen.getByRole("region", {
      name: "Contents of README.md",
    });
    await expect.element(region).toBeVisible();
    const pane = region.element();
    expect(pane.scrollHeight).toBeGreaterThan(pane.clientHeight);
    screen.getByRole("heading", { name: "docs" }).element().focus();
    for (let i = 0; i < 16 && document.activeElement !== pane; i++)
      await userEvent.keyboard("{Tab}");
    await expect.element(region).toHaveFocus();
    await userEvent.keyboard("{PageDown}");
    await expect.poll(() => pane.scrollTop).toBeGreaterThan(0);
    await userEvent.keyboard("{Tab}");
    await expect.element(region).not.toHaveFocus();
  });

  test(`the picker opens distinct targets for a branch and tag named v1 at ${width}px`, async () => {
    await page.viewport(width, 810);
    const tree = vi.fn(async () => []);
    const screen = await render(
      <Artifacts
        defaultLocation={{ repo: "docs" }}
        refs={async () => ({
          defaultBranch: "trunk",
          branches: [
            { name: "trunk", hash: "a".repeat(40) },
            { name: "v1", hash: "b".repeat(40) },
          ],
          tags: [{ name: "v1", hash: "c".repeat(40) }],
        })}
        tree={tree}
      />,
    );
    const trigger = screen.getByRole(width < 640 ? "button" : "combobox", {
      name: /Branch or tag/,
    });
    const rows = page.getByRole(width < 640 ? "button" : "option", {
      name: "v1",
      exact: true,
    });
    for (const [index, ref] of ["refs/heads/v1", "refs/tags/v1"].entries()) {
      await trigger.click();
      await expect.element(rows.nth(1)).toBeVisible();
      if (index === 1) {
        const attr = width < 640 ? "aria-current" : "aria-selected";
        expect(rows.first().element().getAttribute(attr)).toBe("true");
        expect(rows.last().element().getAttribute(attr)).not.toBe("true");
      }
      await rows.nth(index).click();
      await expect
        .poll(() => tree.mock.calls.at(-1))
        .toEqual([expect.objectContaining({ ref }), expect.anything()]);
      await expect.element(rows.last()).not.toBeInTheDocument();
    }
  }, 10000);
}

test("a long description leaves Show less, the path and the file reachable in a short panel", async () => {
  await page.viewport(375, 740);
  const screen = await render(
    <div style={{ height: 480 }}>
      <Artifacts
        defaultLocation={{ repo: "checkout" }}
        repo={async () => ({
          name: "checkout",
          description:
            "The repository contains the documentation and release notes. "
              .repeat(18)
              .slice(0, 1024),
        })}
        tree={async () => [{ name: "README.md", type: "blob" }]}
        paths={async () => ["README.md"]}
        file={async ({ path }) => ({ path, file: { contents: "# Welcome" } })}
      />
    </div>,
  );
  await expect.element(screen.getByRole("article")).toBeVisible();
  await screen.getByRole("button", { name: "Show more" }).click();
  const less = screen.getByRole("button", { name: "Show less" });
  const pane = screen
    .getByRole("region", { name: "Contents of README.md" })
    .element();
  const card = pane.closest("[data-artifacts-part=repo-browser]")!;
  expect(pane.clientHeight).toBeGreaterThan(100);
  expect(less.element().getBoundingClientRect().bottom).toBeLessThan(
    pane.getBoundingClientRect().top,
  );
  expect(pane.getBoundingClientRect().bottom).toBeLessThanOrEqual(
    card.getBoundingClientRect().bottom + 1,
  );
  await less.click();
  await expect
    .element(screen.getByRole("button", { name: "Show more" }))
    .toBeVisible();
});

test("long hidden scopes leave room for readable repository names on phones", async () => {
  await page.viewport(320, 720);
  const scope = "production-frontend-deployments-west-coast-01";
  const screen = await render(
    <Artifacts
      namespace={[scope, "development"]}
      repos={async () => ({
        items: ["checkout", "second"].map((name) => ({
          name,
          namespace: scope,
        })),
      })}
    />,
  );
  for (const name of ["checkout", "second"]) {
    const label = screen.getByText(name, { exact: true });
    await expect.element(label).toBeVisible();
    const row = label.element().closest("[data-artifacts-row]")!;
    expect(row.scrollWidth).toBeLessThanOrEqual(row.clientWidth);
    expect(label.element().scrollWidth).toBeLessThanOrEqual(
      label.element().clientWidth,
    );
    expect(row.textContent).not.toContain(scope);
  }
});

test("a distant current file stays selected in Code and keyboard navigation crosses virtual windows", async () => {
  await page.viewport(1100, 720);
  const entries = Array.from(
    { length: 10001 },
    (_, i) => "src/feature-" + i + ".md",
  );
  const screen = await render(
    <Artifacts
      defaultLocation={{ repo: "docs", file: entries.at(-1)! }}
      paths={async () => entries}
      file={async ({ path }) => ({
        path,
        file: { contents: "# Selected file" },
      })}
    />,
  );
  const tree = screen.getByRole("tree");
  const last = tree.getByRole("treeitem", {
    name: "feature-10000.md",
    exact: true,
  });
  await expect.element(last).toBeVisible();
  await expect.poll(() => tree.element().scrollTop).toBeGreaterThan(200000);
  expect(
    tree.element().querySelectorAll('[role="treeitem"]').length,
  ).toBeLessThan(60);
  expect(tree.element().querySelectorAll('[tabindex="0"]')).toHaveLength(1);
  await screen.getByRole("tab", { name: "Code" }).click();
  await expect.element(last).toHaveAttribute("aria-current", "page");
  (last.element() as HTMLElement).focus();
  await userEvent.keyboard("{Home}");
  const src = tree.getByRole("treeitem", { name: "src", exact: true });
  await expect.element(src).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(tree.getByRole("treeitem", { name: "feature-0.md", exact: true }))
    .toHaveFocus();
  await userEvent.keyboard("{End}");
  await expect.element(last).toHaveFocus();
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(src).toHaveFocus();
  expect(tree.element().scrollTop).toBe(0);
}, 10000);

test("compact folders fit the sidebar and at most two parents stick when scrolling", async () => {
  await page.viewport(1100, 700);
  const root = "examples/web/src/components/settings/account/payments/history";
  const entries = Array.from(
    { length: 400 },
    (_, i) => root + "/payment-" + i + ".tsx",
  );
  const screen = await render(
    <Artifacts
      defaultLocation={{ repo: "docs", file: entries[0]! }}
      paths={async () => entries}
      file={async ({ path }) => ({ path, file: { contents: "export {}" } })}
    />,
  );
  const tree = screen.getByRole("tree");
  await expect
    .element(tree.getByRole("treeitem", { name: "payment-0.tsx", exact: true }))
    .toBeVisible();
  const el = tree.element();
  const groups = Array.from(
    el.querySelectorAll<HTMLElement>("[aria-expanded]"),
  );
  expect(groups.length).toBeGreaterThanOrEqual(2);
  expect(groups.length).toBeLessThan(8);
  expect(groups.map((node) => node.getAttribute("aria-label")).join("/")).toBe(
    root,
  );
  for (const node of groups) {
    const label = node.querySelector<HTMLElement>(".truncate")!;
    expect(label.scrollWidth).toBeLessThanOrEqual(label.clientWidth + 1);
  }
  el.scrollTop = 3200;
  await expect.poll(() => el.querySelectorAll("[data-sticky]").length).toBe(2);
  const sticky = el.querySelectorAll<HTMLElement>("[data-sticky]");
  expect(sticky[0]!.getBoundingClientRect().top).toBeCloseTo(
    el.getBoundingClientRect().top,
    0,
  );
  expect(sticky[1]!.getBoundingClientRect().top).toBeCloseTo(
    sticky[0]!.getBoundingClientRect().bottom,
    0,
  );
  sticky[1]!.click();
  await expect.poll(() => el.scrollTop).toBe(0);
});

for (const filter of [false, true]) {
  test(`slash and fuzzy search reveal a file without opening it, filter=${filter}`, async () => {
    await page.viewport(1050, 750);
    const read = vi.fn(async ({ path }: { path: string }) => ({
      path,
      file: { contents: "# Keep this page" },
    }));
    const screen = await render(
      <div style={{ width: filter ? 850 : 640 }}>
        <Artifacts
          defaultLocation={{ repo: "docs", file: "README.md" }}
          filterTreeOnSearch={filter}
          paths={async () => [
            "README.md",
            "src/components/payment-card.tsx",
            "src/other.ts",
          ]}
          file={read}
        />
      </div>,
    );
    const title = screen.getByRole("heading", { name: "Keep this page" });
    await expect.element(title).toBeVisible();
    const original = title.element();
    const button = screen.getByRole("button", { name: "Find a file by name" });
    (button.element() as HTMLElement).focus();
    await userEvent.keyboard("/");
    const field = screen.getByRole("searchbox");
    await expect.element(field).toHaveFocus();
    await userEvent.keyboard("src/comp pymcrd");
    await expect.element(field).toHaveValue("src/comp pymcrd");
    const reveal = screen.getByRole("button", {
      name: "Reveal src/components/payment-card.tsx in file tree",
    });
    await expect.element(reveal).toBeInTheDocument();
    const pane = reveal.element().closest('[data-artifacts-part="finder"]')!;
    expect(pane.querySelectorAll("mark").length).toBeGreaterThan(2);
    if (filter)
      expect(screen.getByRole("tree").element().textContent).not.toContain(
        "README",
      );
    await reveal.click();
    const result = screen
      .getByRole("tree")
      .getByRole("treeitem", { name: "payment-card.tsx" });
    await expect.element(result).toHaveFocus();
    expect(read).toHaveBeenCalledOnce();
    await userEvent.keyboard("{Escape}");
    await expect.element(title).toBeVisible();
    expect(title.element()).toBe(original);
    await expect.element(button).toHaveFocus();
    await expect
      .element(
        screen.getByRole("tree").getByRole("treeitem", { name: "README.md" }),
      )
      .toHaveAttribute("aria-current", "page");
  }, 10000);
}

test("large folder lists and the phone picker can reach every file without Show all", async () => {
  await page.viewport(1080, 790);
  const files = Array.from({ length: 2001 }, (_, i) => "doc-" + i + ".md");
  const screen = await render(
    <div style={{ width: 900, height: 600 }}>
      <Artifacts
        defaultLocation={{ repo: "docs" }}
        paths={async () => files}
        tree={async () =>
          files.map((name) => ({ name, type: "blob" as const }))
        }
        file={async ({ path }) => ({ path, file: { contents: "# " + path } })}
      />
    </div>,
  );
  const list = screen.getByRole("button", { name: "doc-0.md", exact: true });
  await expect.element(list).toBeVisible();
  const container = list
    .element()
    .closest("[data-artifacts-root]")!.parentElement!;
  (list.element() as HTMLElement).focus();
  await userEvent.keyboard("{End}");
  const last = screen.getByRole("button", { name: "doc-2000.md", exact: true });
  await expect.element(last).toHaveFocus();
  await last.click();
  await expect
    .element(screen.getByRole("heading", { name: "doc-2000.md", exact: true }))
    .toBeVisible();
  container.style.width = "390px";
  const picker = screen.getByRole("button", { name: "Files: doc-2000.md" });
  await expect.element(picker).toBeVisible();
  (picker.element() as HTMLElement).focus();
  await userEvent.keyboard("/");
  const sheet = page.getByRole("dialog", { name: "Files" });
  await expect.element(sheet).toBeVisible();
  const current = sheet.getByRole("button", {
    name: "doc-2000.md",
    exact: true,
  });
  await expect.element(current).toBeVisible();
  const pane = current.element().closest("[data-directory-scroll]")!;
  expect(pane.querySelectorAll("li").length).toBeLessThan(70);
  expect(pane.scrollTop).toBeGreaterThan(50000);
  pane.scrollTop = 0;
  await expect
    .element(sheet.getByRole("button", { name: "doc-0.md", exact: true }))
    .toBeVisible();
}, 10000);

function nextFrame() {
  return new Promise<number>((resolve) =>
    requestAnimationFrame((timestamp) => resolve(timestamp)),
  );
}

function build5000LineDiff() {
  const oldLines: string[] = [];
  const newLines: string[] = [];
  for (let i = 0; i < 5000; i++) {
    const offset = i % 100;
    if (offset >= 10 && offset < 35) {
      oldLines.push(`export const metric_${i} = legacyValue(${i}, "v1");`);
      newLines.push(`export const metric_${i} = updatedValue(${i}, "v2");`);
    } else {
      const line = `export function step_${i}(n: number): number { return n + ${i}; }`;
      oldLines.push(line);
      newLines.push(line);
    }
  }
  const oldContents = oldLines.join("\n") + "\n";
  const newContents = newLines.join("\n") + "\n";
  const parsed = computeFileDiff(oldContents, newContents);
  const patch = formatUnifiedPatch({
    ...parsed,
    oldPath: "src/large-module.ts",
    newPath: "src/large-module.ts",
    path: "src/large-module.ts",
  });
  return {
    patch,
    additions: parsed.additions,
    deletions: parsed.deletions,
  };
}

for (const mode of ["unified", "split"] as const) {
  test(`5,000-line ${mode} diff stays virtualized across scroll positions`, async () => {
    await page.viewport(1280, 800);
    const { patch, additions, deletions } = build5000LineDiff();
    const mountStart = performance.now();
    const screen = await render(
      <div
        data-testid="diff-scroller"
        style={{ height: 560, overflowY: "auto" }}
      >
        <ArtifactsDiff
          path="src/large-module.ts"
          status="modified"
          kind="text"
          patch={patch}
          additions={additions}
          deletions={deletions}
          mode={mode}
        />
      </div>,
    );
    const region = screen.container.querySelector<HTMLElement>(
      '[data-artifacts-part="diff-lines"]',
    )!;
    await expect.element(region).toBeVisible();
    const mountMs = performance.now() - mountStart;

    const scroller = screen
      .getByTestId("diff-scroller")
      .element() as HTMLElement;
    const countNodes = () => region.querySelectorAll("*").length;

    await nextFrame();
    const topNodes = countNodes();
    expect(topNodes).toBeLessThanOrEqual(1500);
    expect(region.textContent).toContain("metric_10");

    const maxScroll = scroller.scrollHeight - scroller.clientHeight;
    expect(maxScroll).toBeGreaterThan(10_000);

    // Drive smooth programmatic scroll across the container via requestAnimationFrame.
    const steps = 16;
    const deltas: number[] = [];
    let midNodes = 0;
    for (let step = 1; step <= steps; step++) {
      const before = await nextFrame();
      scroller.scrollTop = Math.round((maxScroll * step) / steps);
      const after = await nextFrame();
      deltas.push(after - before);
      if (step === steps / 2) {
        await nextFrame();
        midNodes = countNodes();
      }
    }
    await nextFrame();
    const bottomNodes = countNodes();

    expect(midNodes).toBeLessThanOrEqual(1500);
    expect(bottomNodes).toBeLessThanOrEqual(1500);
    expect(region.textContent).toContain("metric_4934");
    expect(region.textContent).not.toContain("metric_10");

    const sorted = [...deltas].sort((a, b) => a - b);
    const p95 = sorted[Math.floor(sorted.length * 0.95)]!;
    console.info(
      `[browser:5000-line:${mode}] mount=${mountMs.toFixed(1)}ms nodes(top/50%/100%)=${topNodes}/${midNodes}/${bottomNodes} p95Frame=${p95.toFixed(1)}ms`,
    );
  }, 15000);
}

test("300-file commit diff virtualizes cards, expands a file, and jumps to file #250", async () => {
  await page.viewport(1280, 800);
  const hash = "c".repeat(40);
  const files = Array.from({ length: 300 }, (_, i) => {
    const path = `src/mod-${i}.ts`;
    return {
      path,
      status: "modified" as const,
      kind: "text" as const,
      additions: 1,
      deletions: 1,
      patch: [
        `diff --git a/${path} b/${path}`,
        `--- a/${path}`,
        `+++ b/${path}`,
        "@@ -1,2 +1,2 @@",
        ` // file ${i}`,
        `-export const version = ${i};`,
        `+export const version = ${i + 1};`,
        "",
      ].join("\n"),
    };
  });

  const screen = await render(
    <Artifacts
      defaultLocation={{ repo: "site", tab: "commits", commit: hash }}
      commit={async () => ({
        commit: {
          hash,
          message: "Bulk refactor across 300 modules",
          author: { name: "Sam", email: "sam@example.com" },
          committedAt: "2026-01-01T00:00:00Z",
        },
      })}
      commitDiff={async () => ({
        commit: {
          hash,
          message: "Bulk refactor across 300 modules",
          author: { name: "Sam", email: "sam@example.com" },
          committedAt: "2026-01-01T00:00:00Z",
        },
        parent: null,
        files,
      })}
    />,
  );

  await expect.element(screen.getByText("300 files changed")).toBeVisible();
  const diffList = screen.container.querySelector<HTMLElement>(
    '[data-artifacts-part="diff-list"]',
  )!;
  const diffBrowser = screen.container.querySelector<HTMLElement>(
    '[data-artifacts-part="diff-browser"]',
  )!;
  const initialDiffListNodes = diffList.querySelectorAll("*").length;
  const initialDiffBrowserNodes = diffBrowser.querySelectorAll("*").length;
  console.info(
    `[browser:300-file] initialNodes(diff-list)=${initialDiffListNodes} initialNodes(diff-browser)=${initialDiffBrowserNodes}`,
  );
  expect(initialDiffListNodes).toBeLessThanOrEqual(2500);

  // Expand the first file card and confirm diff rows render without unmounting the card.
  const firstCard = diffList.querySelector<HTMLElement>(
    '[data-diff-path="src/mod-0.ts"]',
  )!;
  const firstToggle = firstCard.querySelector<HTMLButtonElement>(
    "button[aria-expanded]",
  )!;
  expect(firstToggle.getAttribute("aria-expanded")).toBe("false");
  firstToggle.focus();
  firstToggle.click();
  await expect
    .poll(() => firstCard.querySelector('[data-artifacts-part="diff-lines"]'))
    .toBeTruthy();
  expect(firstToggle).toHaveFocus();
  expect(firstCard.textContent).toContain("export const version = 1;");

  // Jump to file #250 via the virtualized changed-files FileTree sidebar.
  const nav = screen.getByRole("navigation", { name: "Changed files" });
  const tree = nav
    .getByRole("tree", { name: "Changed files" })
    .element() as HTMLElement;
  // Scroll the virtualized FileTree down to row #250 so mod-249.ts is mounted.
  tree.scrollTop = 249 * 28;
  await expect
    .poll(() =>
      tree.querySelector<HTMLElement>(
        '[role="treeitem"][data-path="src/mod-249.ts"]',
      ),
    )
    .toBeTruthy();
  await nav.getByRole("treeitem", { name: "mod-249.ts" }).click();

  const targetWrapper = diffList.querySelector<HTMLElement>(
    '[data-diff-path="src/mod-249.ts"]',
  )!;
  await expect
    .poll(() =>
      targetWrapper.querySelector('[data-artifacts-part="diff-lines"]'),
    )
    .toBeTruthy();
  expect(targetWrapper.textContent).toContain("export const version = 250;");
  await expect
    .poll(() => {
      const rect = targetWrapper.getBoundingClientRect();
      return rect.top >= -1 && rect.top < window.innerHeight;
    })
    .toBe(true);
}, 15000);

test("a .patch file preview has a single region landmark and renders diff content", async () => {
  await page.viewport(1024, 780);
  const patch = [
    "diff --git a/src/app.ts b/src/app.ts",
    "--- a/src/app.ts",
    "+++ b/src/app.ts",
    "@@ -1,2 +1,2 @@",
    " export const name = 'kumo';",
    "-export const enabled = false;",
    "+export const enabled = true;",
    "",
  ].join("\n");
  const screen = await render(
    <Artifacts
      defaultLocation={{ repo: "site", file: "fix.patch" }}
      file={async ({ path }) => ({ path, file: { contents: patch } })}
    />,
  );
  const regions = screen.getByRole("region", { name: "Contents of fix.patch" });
  await expect.element(regions).toBeVisible();
  expect(regions.elements()).toHaveLength(1);
  expect(regions.element().textContent).toContain(
    "export const enabled = true;",
  );
});

test("Compare view renders branch compare and empty-repo Nothing to compare state", async () => {
  await page.viewport(1100, 780);
  const headCommit = {
    hash: "d".repeat(40),
    message: "Add compare view",
    author: { name: "Maya Chen", email: "maya@example.com" },
    committedAt: "2026-01-02T00:00:00Z",
  };
  const screen = await render(
    <Artifacts
      defaultLocation={{
        repo: "site",
        tab: "compare",
        base: "main",
        head: "feature/gift-cards",
      }}
      refs={async () => ({
        defaultBranch: "main",
        branches: [
          { name: "main", hash: "a".repeat(40) },
          { name: "feature/gift-cards", hash: headCommit.hash },
        ],
        tags: [],
      })}
      compare={async () => ({
        base: {
          hash: "a".repeat(40),
          message: "Base commit",
          author: { name: "Maya Chen", email: "maya@example.com" },
          committedAt: "2026-01-01T00:00:00Z",
        },
        head: headCommit,
        commits: [headCommit],
        files: [
          {
            path: "src/compare.ts",
            status: "added",
            kind: "text",
            additions: 1,
            deletions: 0,
            patch:
              "diff --git a/src/compare.ts b/src/compare.ts\n--- /dev/null\n+++ b/src/compare.ts\n@@ -0,0 +1 @@\n+export const compared = true;\n",
          },
          {
            path: "README.md",
            status: "modified",
            kind: "text",
            additions: 1,
            deletions: 1,
            patch:
              "diff --git a/README.md b/README.md\n--- a/README.md\n+++ b/README.md\n@@ -1 +1 @@\n-old heading\n+new heading\n",
          },
        ],
      })}
    />,
  );
  await expect
    .element(screen.getByRole("tab", { name: "Compare" }))
    .toHaveAttribute("aria-selected", "true");
  // Repo tab order: Files, Compare, Commits.
  const repoTabs = Array.from(
    screen.container
      .querySelector('[data-artifacts-part="repo-tabs"]')!
      .querySelectorAll<HTMLElement>('[role="tab"]'),
  ).map((el) => el.textContent?.trim());
  expect(repoTabs).toEqual(["Files", "Compare", "Commits"]);

  const diffOptions = screen.getByRole("button", { name: "Diff options" });
  await expect.element(diffOptions).toBeVisible();
  await diffOptions.click();
  await expect
    .element(screen.getByRole("menuitemradio", { name: "Split" }))
    .toHaveAttribute("aria-checked", "true");
  await diffOptions.click();
  await expect
    .element(screen.getByRole("tab", { name: "Since they diverged" }))
    .not.toBeInTheDocument();
  await expect
    .element(screen.getByRole("tab", { name: "Direct" }))
    .not.toBeInTheDocument();
  await expect
    .element(screen.getByRole("button", { name: /Swap/i }))
    .not.toBeInTheDocument();

  // Single consolidated toolbar row (no second redundant toolbar inside diff-list).
  const toolbars = screen.container.querySelectorAll(
    '[data-artifacts-part="diff-toolbar"]',
  );
  expect(toolbars).toHaveLength(1);
  const diffListEl = screen.container.querySelector<HTMLElement>(
    '[data-artifacts-part="diff-list"]',
  )!;
  expect(
    diffListEl.querySelector('[data-artifacts-part="diff-toolbar"]'),
  ).toBeNull();

  // Flush full-width diff area: zero outer padding on diff-list, zero border-radius on diff-file cards.
  const diffListStyle = getComputedStyle(diffListEl);
  expect(diffListStyle.paddingLeft).toBe("0px");
  expect(diffListStyle.paddingTop).toBe("0px");
  const firstDiffFile = diffListEl.querySelector<HTMLElement>(
    '[data-artifacts-part="diff-file"]',
  )!;
  expect(getComputedStyle(firstDiffFile).borderTopLeftRadius).toBe("0px");

  // Seamless 10×10px 45-degree hatching on split-diff empty filler cells.
  const emptyCell =
    screen.container.querySelector<HTMLElement>("[data-diff-empty]")!;
  expect(emptyCell).toBeTruthy();
  const emptyCellStyle = getComputedStyle(emptyCell);
  expect(emptyCellStyle.backgroundImage).toContain("linear-gradient(-45deg");
  expect(emptyCellStyle.backgroundSize).toBe("10px 10px");

  // Compare ref pickers keep accessible names without visible "Base"/"Compare" labels.
  const comparePanel = screen.container.querySelector<HTMLElement>(
    '[data-artifacts-part="compare"]',
  )!;
  const pickerBar = comparePanel.firstElementChild as HTMLElement;
  expect(pickerBar.textContent).not.toContain("Base");
  expect(pickerBar.textContent).not.toContain("Compare");
  await expect
    .element(screen.getByRole("combobox", { name: "Base" }))
    .toBeVisible();
  const headPicker = screen
    .getByRole("combobox", { name: "Compare" })
    .element();
  expect(headPicker.textContent?.trim()).toBe("feature/gift-cards");
  expect(
    headPicker.querySelector('[data-artifacts-part="short-filename"]'),
  ).toBeNull();
  const labelSpan = headPicker.querySelector("span.truncate") as HTMLElement;
  expect(labelSpan.scrollWidth).toBeLessThanOrEqual(labelSpan.clientWidth + 1);

  // Changed-files sidebar uses Kumo FileTree at 288px (18rem) to fit tree nesting + trailing diff stats.
  const nav = screen.getByRole("navigation", { name: "Changed files" });
  await expect.element(nav).toBeVisible();
  expect(Math.round(nav.element().getBoundingClientRect().width)).toBe(288);
  const compareTreeItem = nav.getByRole("treeitem", { name: "compare.ts" });
  await expect.element(compareTreeItem).toBeVisible();
  expect(compareTreeItem.element().textContent).toContain("+1");
  await expect
    .element(screen.getByText("export const compared = true;"))
    .toBeVisible();

  // Verify 390px phone usability: default split diff stays inside the frame with no page overflow.
  await page.viewport(390, 844);
  await nextFrame();
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
    window.innerWidth,
  );
  await expect
    .element(screen.getByRole("group", { name: "compare.ts after" }))
    .toBeVisible();

  await page.viewport(1100, 780);
  await nextFrame();
  await screen.getByRole("tab", { name: /Commits\s*1/ }).click();
  await expect
    .element(screen.getByRole("button", { name: "Diff options" }))
    .not.toBeInTheDocument();
  await expect
    .element(screen.getByRole("button", { name: "Add compare view" }))
    .toBeVisible();

  await screen.unmount();

  const emptyScreen = await render(
    <Artifacts
      defaultLocation={{
        repo: "empty-repo",
        tab: "compare",
        base: "main",
        head: "feature",
      }}
      refs={async () => ({
        defaultBranch: "main",
        branches: [{ name: "main", hash: "a".repeat(40) }],
        tags: [],
      })}
      compare={async () => {
        throw Object.assign(new Error("Nothing to compare"), {
          name: "ArtifactsNotFoundError",
          code: "NOT_FOUND",
        });
      }}
    />,
  );
  const heading = emptyScreen.getByRole("heading", {
    name: "Nothing to compare",
  });
  await expect.element(heading).toBeVisible();
  expectNoInnerCard(heading.element(), "repo-browser");
  await expect.element(emptyScreen.getByRole("alert")).not.toBeInTheDocument();
});

test("Compare FileTree sidebar stretches button rows and does not prematurely truncate CheckoutSummary.tsx", async () => {
  await page.viewport(1100, 780);
  const headCommit = {
    hash: "d".repeat(40),
    message: "Update checkout summary",
    author: { name: "Maya Chen", email: "maya@example.com" },
    committedAt: "2026-01-02T00:00:00Z",
  };
  const longName =
    "ExtremelyLongCheckoutOrderConfirmationSummaryViewComponent.tsx";
  const screen = await render(
    <Artifacts
      defaultLocation={{
        repo: "site",
        tab: "compare",
        base: "main",
        head: "feature/checkout",
      }}
      refs={async () => ({
        defaultBranch: "main",
        branches: [
          { name: "main", hash: "a".repeat(40) },
          { name: "feature/checkout", hash: headCommit.hash },
        ],
        tags: [],
      })}
      compare={async () => ({
        base: {
          hash: "a".repeat(40),
          message: "Base commit",
          author: { name: "Maya Chen", email: "maya@example.com" },
          committedAt: "2026-01-01T00:00:00Z",
        },
        head: headCommit,
        commits: [headCommit],
        files: [
          {
            path: "src/app.ts",
            status: "modified",
            kind: "text",
            additions: 2,
            deletions: 1,
            patch:
              "diff --git a/src/app.ts b/src/app.ts\n--- a/src/app.ts\n+++ b/src/app.ts\n@@ -1 +1,2 @@\n-old\n+new\n+line\n",
          },
          {
            path: "src/components/CheckoutSummary.tsx",
            status: "modified",
            kind: "text",
            additions: 12,
            deletions: 4,
            patch:
              "diff --git a/src/components/CheckoutSummary.tsx b/src/components/CheckoutSummary.tsx\n--- a/src/components/CheckoutSummary.tsx\n+++ b/src/components/CheckoutSummary.tsx\n@@ -1 +1 @@\n-old\n+new\n",
          },
          {
            path: `src/components/${longName}`,
            status: "added",
            kind: "text",
            additions: 12,
            deletions: 4,
            patch: `diff --git a/src/components/${longName} b/src/components/${longName}\n--- /dev/null\n+++ b/src/components/${longName}\n@@ -0,0 +1 @@\n+export const x = 1;\n`,
          },
        ],
      })}
    />,
  );

  const nav = screen.getByRole("navigation", { name: "Changed files" });
  await expect.element(nav).toBeVisible();
  const tree = nav
    .getByRole("tree", { name: "Changed files" })
    .element() as HTMLElement;
  const checkoutItem = nav
    .getByRole("treeitem", { name: "CheckoutSummary.tsx" })
    .element() as HTMLElement;
  const longItem = nav
    .getByRole("treeitem", { name: longName })
    .element() as HTMLElement;

  await nextFrame();
  await nextFrame();

  const treeWidth = tree.clientWidth;
  const checkoutWidth = checkoutItem.getBoundingClientRect().width;
  const shortEl = checkoutItem.querySelector(
    '[data-artifacts-part="short-filename"]',
  );

  // <button> treeitem should stretch to calc(100% - 12px) (inset-x-1.5 = 6px each side)
  expect(checkoutItem.tagName).toBe("BUTTON");
  expect(checkoutWidth).toBeCloseTo(treeWidth - 12, 0);
  // CheckoutSummary.tsx fits at 288px sidebar width and must not be truncated
  expect(shortEl).toBeNull();
  // Genuinely over-long filename should still middle-truncate
  await expect
    .poll(() =>
      longItem.querySelector('[data-artifacts-part="short-filename"]'),
    )
    .toBeTruthy();
});

for (const mode of ["unified", "split"] as const) {
  for (const width of [1280, 390] as const) {
    test(`pins hidden-lines expander on horizontal scroll (${mode}, ${width}px) and matches header surface`, async () => {
      await page.viewport(width, 800);
      const oldLines = Array.from(
        { length: 40 },
        (_, i) => `const line_${i + 1} = ${i + 1};`,
      );
      oldLines[0] = `const line_1 = "${"old_long_segment_".repeat(80)}";`;
      const newLines = [...oldLines];
      newLines[0] = `const line_1 = "${"new_long_segment_".repeat(80)}";`;
      newLines[24] = "const line_25 = 2500;";
      const screen = await render(
        <div className="@container/artifacts p-2">
          <ArtifactsDiff
            path="src/wide.ts"
            status="modified"
            kind="text"
            oldContents={oldLines.join("\n") + "\n"}
            newContents={newLines.join("\n") + "\n"}
            additions={2}
            deletions={2}
            mode={mode}
          />
        </div>,
      );
      await nextFrame();

      const header = screen.container.querySelector<HTMLElement>(
        '[data-artifacts-part="diff"] > div',
      )!;
      const gapRows =
        screen.container.querySelectorAll<HTMLElement>("[data-diff-gap]");
      const stickyContent = screen.container.querySelectorAll<HTMLElement>(
        "[data-diff-gap-content]",
      )[1]!;
      expect(stickyContent.textContent).toContain("12 hidden lines");

      // Surface color matches the file header row identically.
      const headerBg = getComputedStyle(header).backgroundColor;
      for (const gapRow of gapRows) {
        expect(getComputedStyle(gapRow).backgroundColor).toBe(headerBg);
      }
      expect(getComputedStyle(stickyContent).backgroundColor).toBe(headerBg);

      // Find the horizontal scrollport enclosing the sticky hidden-lines row.
      const scroller = stickyContent.closest<HTMLElement>(".overflow-x-auto")!;
      expect(scroller.scrollWidth).toBeGreaterThan(scroller.clientWidth + 200);

      scroller.scrollLeft = 400;
      await nextFrame();
      expect(scroller.scrollLeft).toBeGreaterThanOrEqual(300);

      const scrollerRect = scroller.getBoundingClientRect();
      const stickyRect = stickyContent.getBoundingClientRect();
      const button = stickyContent.querySelector("button")!;
      const buttonRect = button.getBoundingClientRect();
      const label = stickyContent.querySelector("span:last-child")!;
      const labelRect = label.getBoundingClientRect();

      expect(stickyRect.left).toBeGreaterThanOrEqual(scrollerRect.left - 1);
      expect(stickyRect.right).toBeLessThanOrEqual(scrollerRect.right + 1);
      expect(buttonRect.left).toBeGreaterThanOrEqual(scrollerRect.left - 1);
      expect(labelRect.left).toBeGreaterThanOrEqual(scrollerRect.left - 1);
      expect(labelRect.right).toBeLessThanOrEqual(scrollerRect.right + 1);
    });
  }
}

test("deleted word-level highlight renders danger text instead of Shiki green in dark mode", async () => {
  await page.viewport(1024, 600);
  const screen = await render(
    <div data-mode="dark" className="@container/artifacts bg-kumo-base p-2">
      <ArtifactsDiff
        path="src/greeting.ts"
        status="modified"
        kind="text"
        oldContents={'const label = "old-value";\n'}
        newContents={'const label = "new-value";\n'}
        additions={1}
        deletions={1}
        mode="unified"
      />
    </div>,
  );
  // Wait for Shiki idle highlighting on both old and new chunks.
  await expect
    .poll(() => screen.container.querySelectorAll(".kumo-shiki mark").length)
    .toBeGreaterThanOrEqual(2);

  const marks = Array.from(
    screen.container.querySelectorAll<HTMLElement>(".kumo-shiki mark"),
  );
  const delMark = marks.find((el) => el.textContent === "old")!;
  const addMark = marks.find((el) => el.textContent === "new")!;
  expect(delMark).toBeTruthy();
  expect(addMark).toBeTruthy();

  // Compare computed colors against Kumo's semantic tokens.
  const probe = document.createElement("span");
  probe.className = "text-kumo-danger";
  screen.container.firstElementChild!.appendChild(probe);
  const expectedDanger = getComputedStyle(probe).color;
  probe.className = "text-kumo-success";
  const expectedSuccess = getComputedStyle(probe).color;
  probe.remove();

  expect(getComputedStyle(delMark).color).toBe(expectedDanger);
  expect(getComputedStyle(addMark).color).toBe(expectedSuccess);
  expect(getComputedStyle(delMark).color).not.toBe(
    getComputedStyle(addMark).color,
  );
});

test("Compare, Commit diff, and Files split containers and sidebars stretch to full Artifacts container height", async () => {
  await page.viewport(1280, 900);
  const hash = "b".repeat(40);
  const commit = {
    hash,
    message: "Tighten config defaults",
    author: { name: "Maya Chen", email: "maya@example.com" },
    committedAt: "2026-01-01T00:00:00Z",
  };
  const diffFiles = [
    {
      path: "src/app.ts",
      status: "modified" as const,
      kind: "text" as const,
      additions: 1,
      deletions: 1,
      patch:
        "diff --git a/src/app.ts b/src/app.ts\n--- a/src/app.ts\n+++ b/src/app.ts\n@@ -1 +1 @@\n-old\n+new\n",
    },
    {
      path: "src/config.ts",
      status: "modified" as const,
      kind: "text" as const,
      additions: 1,
      deletions: 1,
      patch:
        "diff --git a/src/config.ts b/src/config.ts\n--- a/src/config.ts\n+++ b/src/config.ts\n@@ -1 +1 @@\n-a\n+b\n",
    },
  ];
  const commonProps = {
    refs: async () => ({
      defaultBranch: "main",
      branches: [
        { name: "main", hash: "a".repeat(40) },
        { name: "feature", hash },
      ],
      tags: [],
    }),
    paths: async () => ["src/app.ts", "src/config.ts"],
    tree: async () => [
      { name: "src", type: "tree" as const },
      { name: "package.json", type: "blob" as const },
    ],
    file: async ({ path }: { path: string }) => ({
      path,
      file: { contents: "export const ok = true;\n" },
    }),
    compare: async () => ({
      base: { ...commit, hash: "a".repeat(40), message: "Base" },
      head: commit,
      commits: [commit],
      files: diffFiles,
    }),
    commitDiff: async () => ({
      commit,
      parent: { ...commit, hash: "a".repeat(40), message: "Base" },
      files: diffFiles,
    }),
  };

  // 1. Compare view with all files collapsed inside min-h-[760px]
  const compareMinScreen = await render(
    <div className="isolate">
      <Artifacts
        {...commonProps}
        className="min-h-[760px]"
        defaultLocation={{
          repo: "site",
          tab: "compare",
          base: "main",
          head: "feature",
        }}
      />
    </div>,
  );
  await expect
    .element(compareMinScreen.getByText("2 files changed"))
    .toBeVisible();
  await compareMinScreen.getByRole("button", { name: "Diff options" }).click();
  await compareMinScreen
    .getByRole("menuitem", { name: "Collapse all" })
    .click();
  await nextFrame();
  {
    const root = compareMinScreen.container.querySelector<HTMLElement>(
      "[data-artifacts-root]",
    )!;
    const browser = compareMinScreen.container.querySelector<HTMLElement>(
      '[data-artifacts-part="diff-browser"]',
    )!;
    const sidebar = compareMinScreen
      .getByRole("navigation", { name: "Changed files" })
      .element() as HTMLElement;
    const rootRect = root.getBoundingClientRect();
    const browserRect = browser.getBoundingClientRect();
    const sidebarRect = sidebar.getBoundingClientRect();
    expect(rootRect.height).toBeGreaterThanOrEqual(760);
    expect(Math.abs(browserRect.bottom - rootRect.bottom)).toBeLessThanOrEqual(
      2,
    );
    expect(Math.abs(sidebarRect.bottom - rootRect.bottom)).toBeLessThanOrEqual(
      2,
    );
  }
  await compareMinScreen.unmount();

  // 2. Compare view with all files collapsed inside 736px parent via h-full
  const compareScreen = await render(
    <div className="isolate" style={{ height: 736 }}>
      <Artifacts
        {...commonProps}
        className="h-full"
        defaultLocation={{
          repo: "site",
          tab: "compare",
          base: "main",
          head: "feature",
        }}
      />
    </div>,
  );
  await expect
    .element(compareScreen.getByText("2 files changed"))
    .toBeVisible();
  await compareScreen.getByRole("button", { name: "Diff options" }).click();
  await compareScreen.getByRole("menuitem", { name: "Collapse all" }).click();
  await nextFrame();
  {
    const root = compareScreen.container.querySelector<HTMLElement>(
      "[data-artifacts-root]",
    )!;
    const card = compareScreen.container.querySelector<HTMLElement>(
      '[data-artifacts-part="repo-browser"]',
    )!;
    const browser = compareScreen.container.querySelector<HTMLElement>(
      '[data-artifacts-part="diff-browser"]',
    )!;
    const sidebar = compareScreen
      .getByRole("navigation", { name: "Changed files" })
      .element() as HTMLElement;
    const rootRect = root.getBoundingClientRect();
    const cardRect = card.getBoundingClientRect();
    const browserRect = browser.getBoundingClientRect();
    const sidebarRect = sidebar.getBoundingClientRect();
    expect(rootRect.height).toBeCloseTo(736, 0);
    expect(cardRect.height).toBeCloseTo(736, 0);
    expect(Math.abs(browserRect.bottom - rootRect.bottom)).toBeLessThanOrEqual(
      2,
    );
    expect(Math.abs(sidebarRect.bottom - rootRect.bottom)).toBeLessThanOrEqual(
      2,
    );
  }
  await compareScreen.unmount();

  // 3. Commit diff view with all files collapsed inside 736px parent via h-full
  const commitScreen = await render(
    <div className="isolate" style={{ height: 736 }}>
      <Artifacts
        {...commonProps}
        className="h-full"
        defaultLocation={{
          repo: "site",
          tab: "commits",
          commit: hash,
        }}
      />
    </div>,
  );
  await expect.element(commitScreen.getByText("2 files changed")).toBeVisible();
  await commitScreen.getByRole("button", { name: "Diff options" }).click();
  await commitScreen.getByRole("menuitem", { name: "Collapse all" }).click();
  await nextFrame();
  {
    const root = commitScreen.container.querySelector<HTMLElement>(
      "[data-artifacts-root]",
    )!;
    const card = commitScreen.container.querySelector<HTMLElement>(
      '[data-artifacts-part="repo-browser"]',
    )!;
    const browser = commitScreen.container.querySelector<HTMLElement>(
      '[data-artifacts-part="diff-browser"]',
    )!;
    const sidebar = commitScreen
      .getByRole("navigation", { name: "Changed files" })
      .element() as HTMLElement;
    const rootRect = root.getBoundingClientRect();
    const cardRect = card.getBoundingClientRect();
    const browserRect = browser.getBoundingClientRect();
    const sidebarRect = sidebar.getBoundingClientRect();
    expect(rootRect.height).toBeCloseTo(736, 0);
    expect(cardRect.height).toBeCloseTo(736, 0);
    expect(Math.abs(browserRect.bottom - rootRect.bottom)).toBeLessThanOrEqual(
      2,
    );
    expect(Math.abs(sidebarRect.bottom - rootRect.bottom)).toBeLessThanOrEqual(
      2,
    );
  }
  await commitScreen.unmount();

  // 4. Files view with short content inside a 736px container with h-full
  const filesScreen = await render(
    <div style={{ height: 736 }}>
      <Artifacts
        {...commonProps}
        className="h-full"
        defaultLocation={{ repo: "site", path: "" }}
      />
    </div>,
  );
  await expect
    .element(filesScreen.getByRole("navigation", { name: "Files" }))
    .toBeVisible();
  await expect
    .element(filesScreen.getByRole("button", { name: "package.json" }))
    .toBeVisible();
  await nextFrame();
  {
    const root = filesScreen.container.querySelector<HTMLElement>(
      "[data-artifacts-root]",
    )!;
    const card = filesScreen.container.querySelector<HTMLElement>(
      '[data-artifacts-part="repo-browser"]',
    )!;
    const sidebar = filesScreen
      .getByRole("navigation", { name: "Files" })
      .element() as HTMLElement;
    const split = sidebar.parentElement!.parentElement!.parentElement!;
    const rootRect = root.getBoundingClientRect();
    const cardRect = card.getBoundingClientRect();
    const splitRect = split.getBoundingClientRect();
    const sidebarRect = sidebar.getBoundingClientRect();
    expect(rootRect.height).toBeCloseTo(736, 0);
    expect(cardRect.height).toBeCloseTo(736, 0);
    expect(Math.abs(splitRect.bottom - rootRect.bottom)).toBeLessThanOrEqual(2);
    expect(Math.abs(sidebarRect.bottom - rootRect.bottom)).toBeLessThanOrEqual(
      2,
    );
  }
  await filesScreen.unmount();
});

test("clicking Compare/Commit diff files, FileTree items, and Tabs inside a bounded Artifacts never scrolls window", async () => {
  await page.viewport(1280, 800);
  const hash = "d".repeat(40);
  const commit = {
    hash,
    message: "Refactor modules for bounded scroll",
    author: { name: "Alex Rivera", email: "alex@example.com" },
    committedAt: "2026-01-01T00:00:00Z",
  };
  const diffFiles = Array.from({ length: 20 }, (_, i) => {
    const path = `src/mod-${i}.ts`;
    const body = Array.from(
      { length: 12 },
      (_, line) => `+export const v${i}_${line} = ${line};`,
    ).join("\n");
    return {
      path,
      status: "modified" as const,
      kind: "text" as const,
      additions: 12,
      deletions: 1,
      patch: [
        `diff --git a/${path} b/${path}`,
        `--- a/${path}`,
        `+++ b/${path}`,
        "@@ -1,1 +1,12 @@",
        `-export const old_${i} = 0;`,
        body,
        "",
      ].join("\n"),
    };
  });
  const repoPaths = [
    "README.md",
    ...Array.from({ length: 10 }, (_, i) => `src/file-${i}.ts`),
  ];

  const screen = await render(
    <div style={{ minHeight: 2400 }}>
      <div style={{ height: 320 }} aria-hidden="true" />
      <Artifacts
        className="h-[640px]"
        defaultLocation={{
          repo: "site",
          tab: "compare",
          base: "main",
          head: "feature",
        }}
        refs={async () => ({
          defaultBranch: "main",
          branches: [
            { name: "main", hash: "a".repeat(40) },
            { name: "feature", hash },
          ],
          tags: [],
        })}
        paths={async () => repoPaths}
        tree={async ({ path }) =>
          path === "src"
            ? Array.from({ length: 10 }, (_, i) => ({
                name: `file-${i}.ts`,
                type: "blob" as const,
              }))
            : [
                { name: "src", type: "tree" as const },
                { name: "README.md", type: "blob" as const },
              ]
        }
        file={async ({ path }) => ({
          path,
          file: {
            contents: `// contents of ${path}\nexport const ok = true;\n`,
          },
        })}
        commits={async () => ({ items: [commit] })}
        commit={async () => ({ commit })}
        compare={async () => ({
          base: { ...commit, hash: "a".repeat(40), message: "Base" },
          head: commit,
          commits: [commit],
          files: diffFiles,
        })}
        commitDiff={async () => ({
          commit,
          parent: { ...commit, hash: "a".repeat(40), message: "Base" },
          files: diffFiles,
        })}
      />
      <div style={{ height: 1440 }} aria-hidden="true" />
    </div>,
  );

  await expect.element(screen.getByText("20 files changed")).toBeVisible();
  window.scrollTo(0, 200);
  await nextFrame();
  const initialWindowY = window.scrollY;
  expect(initialWindowY).toBe(200);

  // (a) Compare sidebar file click scrolls the internal diff pane, not window
  {
    const nav = screen.getByRole("navigation", { name: "Changed files" });
    const diffList = screen.container.querySelector<HTMLElement>(
      '[data-artifacts-part="diff-list"]',
    )!;
    expect(diffList.scrollTop).toBe(0);
    await nav.getByRole("treeitem", { name: "mod-19.ts" }).click();
    await expect.poll(() => diffList.scrollTop).toBeGreaterThan(0);
    const targetCard = diffList.querySelector<HTMLElement>(
      '[data-diff-path="src/mod-19.ts"]',
    )!;
    await expect
      .poll(() => {
        const listRect = diffList.getBoundingClientRect();
        const cardRect = targetCard.getBoundingClientRect();
        return (
          cardRect.top >= listRect.top - 2 && cardRect.top < listRect.bottom
        );
      })
      .toBe(true);
    await nextFrame();
    expect(window.scrollY).toBe(initialWindowY);
  }

  // (d) Tab click -> Commits
  await screen.getByRole("tab", { name: "Commits", exact: true }).click();
  await expect
    .element(screen.getByText("Refactor modules for bounded scroll"))
    .toBeVisible();
  await nextFrame();
  expect(window.scrollY).toBe(initialWindowY);

  // (b) Open commit diff and click a file in the Commit-diff sidebar
  await screen.getByText("Refactor modules for bounded scroll").click();
  await expect.element(screen.getByText("20 files changed")).toBeVisible();
  await nextFrame();
  expect(window.scrollY).toBe(initialWindowY);
  {
    const nav = screen.getByRole("navigation", { name: "Changed files" });
    const tree = nav
      .getByRole("tree", { name: "Changed files" })
      .element() as HTMLElement;
    tree.scrollTop = tree.scrollHeight;
    const diffList = screen.container.querySelector<HTMLElement>(
      '[data-artifacts-part="diff-list"]',
    )!;
    await expect
      .element(nav.getByRole("treeitem", { name: "mod-19.ts" }))
      .toBeVisible();
    await nav.getByRole("treeitem", { name: "mod-19.ts" }).click();
    await expect.poll(() => diffList.scrollTop).toBeGreaterThan(0);
    await nextFrame();
    expect(window.scrollY).toBe(initialWindowY);
  }

  // (d) Tab click -> Files
  await screen.getByRole("tab", { name: "Files", exact: true }).click();
  const filesNav = screen.getByRole("navigation", { name: "Files" });
  await expect.element(filesNav).toBeVisible();
  await nextFrame();
  expect(window.scrollY).toBe(initialWindowY);

  // (c) File tree click
  await filesNav.getByRole("treeitem", { name: "src" }).click();
  await expect
    .element(filesNav.getByRole("treeitem", { name: "file-5.ts" }))
    .toBeVisible();
  await filesNav.getByRole("treeitem", { name: "file-5.ts" }).click();
  await expect
    .element(screen.getByText(/contents of src\/file-5\.ts/))
    .toBeVisible();
  await nextFrame();
  expect(window.scrollY).toBe(initialWindowY);

  // (d) Tab click -> Compare
  await screen.getByRole("tab", { name: "Compare", exact: true }).click();
  await expect
    .element(screen.getByRole("combobox", { name: "Base" }))
    .toBeVisible();
  await nextFrame();
  expect(window.scrollY).toBe(initialWindowY);

  await screen.unmount();
  window.scrollTo(0, 0);
});
