import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { forwardRef, useState } from "react";
import { describe, expect, it, onTestFinished, vi } from "vite-plus/test";
import {
  LinkProvider,
  type LinkComponentProps,
} from "../../utils/link-provider";
import {
  ArtifactsLayout,
  formatLocation,
  parseLocation,
  type ArtifactsFile,
  type ArtifactsLocation,
  type ArtifactsProps as BrowserProps,
} from "./artifacts";
import { findPaths } from "./artifacts-utils";
import {
  ArtifactsFileIcon,
  fileKind,
  FileIconView,
} from "./artifacts-file-icon";
import { fileExtensions, fileGlyphs, fileNames } from "./artifacts-file-glyphs";
import { Artifacts, defaults } from "./tests/fixture";
type ArtifactsProps = Partial<BrowserProps>;

function namedError(name: string, message: string, extra?: object) {
  return Object.assign(new Error(message), { name, ...extra });
}
import {
  deriveRepoState,
  resolveCurrentRef,
  resolveDefaultBranch,
  toError,
} from "./artifacts-data";
import { ARTIFACTS_DEFAULT_LABELS } from "./artifacts-labels";
import { buildRefChoices, refForLocation } from "./artifacts-refs";

import { type ReactElement, type ReactNode } from "react";
import {
  ArtifactsCloneButton,
  ArtifactsDeleteButton,
  ArtifactsForkButton,
} from "./artifacts-actions";
import { AuthorDirectory } from "./artifacts-authors";
import {
  ArtifactsLink,
  ArtifactsProvider,
  useArtifacts,
} from "./artifacts-context";
import * as artifactsDiff from "./artifacts-diff";
import { ArtifactsDiff } from "./artifacts-diff";
import { ArtifactsFileSheet } from "./artifacts-file-tree";
import { ArtifactsFileView } from "./artifacts-files";
import { LabelsContext } from "./artifacts-labels";
import {
  builtins,
  FilePreviews,
  findPreview,
  MAX_PREVIEW_BYTES,
  previews,
  type ArtifactsPreview,
} from "./artifacts-previews";
import {
  ArtifactsBranchSheet,
  ArtifactsRefPicker,
} from "./artifacts-repo-browser";
import { ArtifactsRepoList } from "./artifacts-repo-list";
import { defaultCloneCommands, resolveLocation } from "./artifacts-utils";

// Base UI checks for running animations when LayerDialog closes.
if (!HTMLElement.prototype.getAnimations)
  HTMLElement.prototype.getAnimations = () => [];
const failedIndex = async (): Promise<never> => {
  throw new Error("Index failed");
};

function Fixture({
  children,
  ...props
}: ArtifactsProps & { children: ReactNode }) {
  return (
    <ArtifactsProvider props={{ ...defaults, ...props }}>
      {children}
    </ArtifactsProvider>
  );
}

/** Flush the immediate async loaders, leaving deferred requests pending. */
async function mount(ui: ReactElement) {
  const result = render(ui);
  await act(async () => {});
  return {
    ...result,
    rerender: async (next: ReactElement) => {
      await act(async () => result.rerender(next));
    },
  };
}

/** A loading `Button` stays focusable: `aria-disabled`, not `disabled`. */
function isUnavailable(button: HTMLElement) {
  return (
    button.hasAttribute("disabled") ||
    button.getAttribute("aria-disabled") === "true"
  );
}

const repos = {
  items: [
    { name: "site", description: "The website", last_push_at: null },
    { name: "agent", description: "An agent's work", last_push_at: null },
  ],
};

const tree = [
  { name: "src", type: "tree" as const },
  { name: "README.md", type: "blob" as const },
];

const commits = {
  items: [
    {
      hash: "a".repeat(40),
      message: "Add the site",
      author: { name: "Maya Chen", email: "maya@example.com" },
      committedAt: "2026-01-01T00:00:00Z",
    },
  ],
};

/** Keeps the location in state, as an app with `useState` would. */
function Harness() {
  const [location, setLocation] = useState<ArtifactsLocation | null>({
    repo: "site",
  });
  return (
    <Artifacts
      tree={async () => tree}
      commits={async () => commits}
      paths={async () => ["src/index.ts", "README.md"]}
      file={async () => ({
        path: "src/index.ts",
        file: { contents: "export {};" },
      })}
      location={location}
      onLocationChange={setLocation}
    />
  );
}

const file = { path: "README.md", file: { contents: "# Site" } };

function renderBlock(props: ArtifactsProps = {}) {
  return mount(
    <Artifacts
      repos={async () => repos}
      paths={async () => ["src/index.ts", "README.md"]}
      tree={async () => tree}
      commits={async () => commits}
      file={async () => file}
      {...props}
    />,
  );
}

/** Which of a fixed set of previews `findPreview` picks for a file. */
const pick = (path: string, more: Partial<ArtifactsFile> = {}) =>
  findPreview(
    [
      { id: "sniff", match: { test: (f) => f.file.contents === "{}" } },
      { id: "name", match: { names: ["Package.JSON"] } },
      { id: "json", match: { extensions: ["json"] } },
      { id: "geo", match: { extensions: ["geo.json"] } },
      { id: "json2", match: { extensions: ["JSON"] } },
      { id: "png", match: { extensions: ["png"] }, needs: "url" as const },
    ],
    { path, file: { contents: "{}" }, ...more },
  )?.id;

async function openFileActions() {
  fireEvent.click(screen.getByRole("button", { name: "File actions" }));
  return within(await screen.findByRole("menu"));
}

/** Opens one file in a fresh block. */
async function openFile(
  path: string,
  contents: string,
  previewList: readonly ArtifactsPreview[] = previews,
) {
  cleanup();
  await mount(
    <FilePreviews.Provider value={previewList}>
      <Artifacts
        location={{ repo: "site", file: path }}
        file={async () => ({ path, file: { contents } })}
      />
    </FilePreviews.Provider>,
  );
}

const advance = async (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

const isAbove = (a: Element, b: Element) =>
  Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

const commit = (id: string) => ({
  hash: id.repeat(40),
  message: `Commit ${id}`,
  author: { name: "Maya Chen", email: "maya@example.com" },
  committedAt: "2026-01-01T00:00:00Z",
});

const tokenMetadata = (id: string, state: "active" | "revoked") => ({
  id,
  state,
  scope: "read" as const,
  created_at: "2026-01-01",
  expires_at: "2027-01-01",
});

const shownTokenIds = () =>
  screen.getAllByText(/-token$/).map((el) => el.textContent);

describe("Artifacts", () => {
  it("keeps list and create routes when the repository layout is replaced", async () => {
    await mount(
      <Fixture
        defaultLocation={{ repo: "site" }}
        repos={async () => repos}
        onCreateRepo={vi.fn()}
      >
        <ArtifactsLayout
          repository={<ArtifactsLink to={null}>Back to list</ArtifactsLink>}
        />
      </Fixture>,
    );
    fireEvent.click(screen.getByText("Back to list"));
    fireEvent.click(
      await screen.findByRole("button", { name: "New repository" }),
    );
    expect(
      screen.getByRole("button", { name: "Create repository" }),
    ).toBeTruthy();
    expect(screen.queryByRole("tab", { name: "Import" })).toBeNull();
    fireEvent.click(screen.getByText("Cancel"));
    fireEvent.click(await screen.findByRole("button", { name: /site/ }));
    expect(screen.getByText("Back to list")).toBeTruthy();
  });

  it("opens just the import form when only import is available", async () => {
    const onImportRepo = vi.fn().mockResolvedValue({ name: "docs" });
    await mount(
      <Artifacts
        repos={async () => ({ items: [] })}
        onImportRepo={onImportRepo}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Import existing" }));
    expect(screen.queryByRole("tab", { name: "Empty" })).toBeNull();
    fireEvent.change(screen.getByRole("textbox", { name: /Source URL/ }), {
      target: { value: "https://example.com/docs" },
    });
    fireEvent.change(screen.getByRole("textbox", { name: /Name/ }), {
      target: { value: "docs" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Import repository" }));
    expect(onImportRepo).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: "import",
        name: "docs",
        url: "https://example.com/docs",
      }),
    );
    await screen.findByRole("tab", { name: /Files/ });
  });

  it("validates the same trimmed HTTPS remote it submits", async () => {
    const onImportRepo = vi.fn().mockResolvedValue({ name: "docs" });
    await mount(
      <Artifacts
        defaultLocation={{ view: "create", mode: "import" }}
        onImportRepo={onImportRepo}
      />,
    );
    const url = screen.getByRole("textbox", { name: /Source URL/ });
    const submit = screen.getByRole("button", {
      name: "Import repository",
    }) as HTMLButtonElement;
    fireEvent.change(screen.getByPlaceholderText("my-repo"), {
      target: { value: "docs" },
    });
    for (const value of [
      "https://?",
      "https://bad host",
      "https:///repo",
      "https://user:secret@repo.test",
      "http://repo.test",
    ]) {
      fireEvent.change(url, { target: { value } });
      expect(submit.disabled).toBe(true);
      fireEvent.submit(submit.form!);
    }
    expect(onImportRepo).not.toHaveBeenCalled();
    fireEvent.change(url, {
      target: { value: "  HTTPS://example.org/repo  " },
    });
    await act(async () => {
      fireEvent.click(submit);
    });
    expect(onImportRepo).toHaveBeenCalledWith(
      expect.objectContaining({ url: "HTTPS://example.org/repo" }),
    );
  });

  it("keeps the current page while searching beyond it, then restores it", async () => {
    const rows = [{ name: "home" }, { name: "docs-starter" }];
    await mount(
      <Artifacts
        repos={async ({ query, offset }) => {
          const hits = rows.filter((row) => row.name.includes(query));
          return {
            items: hits.slice(offset, offset + 1),
            hasMore: offset + 1 < hits.length,
          };
        }}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Search repositories" }),
    );
    const field = screen.getByRole("searchbox");
    fireEvent.change(field, { target: { value: "docs" } });
    expect(screen.getByText("home")).toBeTruthy();
    expect(field.getAttribute("aria-busy")).toBe("true");
    expect(screen.getByText("Load more").closest("button")!.disabled).toBe(
      true,
    );
    await screen.findByText("docs-starter");
    expect(screen.queryByText("home")).toBeNull();
    fireEvent.change(field, { target: { value: "" } });
    expect(screen.getByText("home")).toBeTruthy();
    fireEvent.click(screen.getByText("Load more"));
    await screen.findByText("docs-starter");
    expect(screen.getByText("home")).toBeTruthy();
  });

  it("pages only matching repositories and restores the list cursor after clearing search", async () => {
    vi.useFakeTimers();
    onTestFinished(() => {
      vi.useRealTimers();
    });
    const list = vi
      .fn()
      .mockResolvedValueOnce({
        items: [{ name: "home" }],
        hasMore: true,
        cursor: "all",
      })
      .mockResolvedValueOnce({ items: [{ name: "other" }], hasMore: false });
    const search = vi
      .fn()
      .mockResolvedValueOnce({
        items: [{ name: "docs" }],
        hasMore: true,
        cursor: "matches",
        totalCount: 2,
      })
      .mockResolvedValueOnce({
        items: [{ name: "docs-site" }],
        hasMore: false,
        totalCount: 2,
      })
      .mockResolvedValueOnce({ items: [], hasMore: false, totalCount: 0 })
      .mockResolvedValueOnce({
        items: [{ name: "site" }],
        hasMore: false,
        totalCount: 1,
      });
    await mount(
      <Artifacts
        namespace="team"
        repos={(args, ctx) =>
          args.query ? search(args, ctx) : list(args, ctx)
        }
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Search repositories" }),
    );
    const field = screen.getByRole("searchbox");
    const type = (value: string) =>
      fireEvent.change(field, { target: { value } });
    type("doc");
    type("  docs ");
    expect(search).not.toHaveBeenCalled();
    expect(screen.getByText("Load more").closest("button")!.disabled).toBe(
      true,
    );
    await advance(250);
    expect(search).toHaveBeenCalledOnce();
    expect(search).toHaveBeenCalledWith(
      { namespaces: ["team"], query: "docs", offset: 0, cursor: undefined },
      expect.anything(),
    );
    expect(screen.queryByText("home")).toBeNull();
    await act(async () => {
      fireEvent.click(screen.getByText("Load more"));
    });
    expect(search).toHaveBeenLastCalledWith(
      { namespaces: ["team"], query: "docs", offset: 1, cursor: "matches" },
      expect.anything(),
    );
    expect(screen.getByText("docs")).toBeTruthy();
    expect(screen.getByText("docs-site")).toBeTruthy();
    expect(screen.queryByText("Load more")).toBeNull();
    type("missing");
    await advance(250);
    expect(search).toHaveBeenLastCalledWith(
      { namespaces: ["team"], query: "missing", offset: 0, cursor: undefined },
      expect.anything(),
    );
    expect(screen.getByText("No repositories match “missing”")).toBeTruthy();
    expect(screen.queryByText("No repositories yet")).toBeNull();
    expect(screen.queryByText("Load more")).toBeNull();
    expect(screen.getByRole("searchbox")).toBe(field);
    type("site");
    await advance(250);
    expect(screen.getByText("site")).toBeTruthy();
    expect(screen.queryByText("Load more")).toBeNull();
    type("");
    expect(screen.getByText("home")).toBeTruthy();
    expect(list).toHaveBeenCalledOnce();
    await act(async () => {
      fireEvent.click(screen.getByText("Load more"));
    });
    expect(list).toHaveBeenLastCalledWith(
      { namespaces: ["team"], query: "", offset: 1, cursor: "all" },
      expect.anything(),
    );
  });

  it("cancels stale repository searches before they can restore a footer over an empty result", async () => {
    vi.useFakeTimers();
    onTestFinished(() => {
      vi.useRealTimers();
    });
    let finish!: (page: typeof repos) => void;
    const search = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise<typeof repos>((resolve) => {
            finish = resolve;
          }),
      )
      .mockResolvedValueOnce({ items: [], hasMore: true });
    await mount(
      <Artifacts
        repos={async (args, ctx) =>
          args.query ? search(args, ctx) : { ...repos, hasMore: true }
        }
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Search repositories" }),
    );
    const field = screen.getByRole("searchbox");
    fireEvent.change(field, { target: { value: "site" } });
    await advance(250);
    fireEvent.change(field, { target: { value: "sites" } });
    expect(search.mock.calls[0]![1].signal.aborted).toBe(true);
    await advance(250);
    await act(async () => finish(repos));
    expect(screen.getByText("No repositories match “sites”")).toBeTruthy();
    expect(screen.queryByText("Load more")).toBeNull();
    expect(screen.queryByText("site")).toBeNull();
  });

  it("collects token pages before sorting and keeps revocation separate", async () => {
    const load = vi
      .fn()
      .mockResolvedValueOnce({
        items: [tokenMetadata("old-token", "revoked")],
        hasMore: true,
        cursor: "next",
      })
      .mockResolvedValueOnce({
        items: [tokenMetadata("active-token", "active")],
        hasMore: false,
      });
    await mount(
      <Artifacts location={{ repo: "site", tab: "tokens" }} tokens={load} />,
    );
    await screen.findByText("active-token");
    expect(load).toHaveBeenCalledTimes(2);
    expect(load).toHaveBeenLastCalledWith(
      expect.objectContaining({ cursor: "next", offset: 1 }),
      expect.anything(),
    );
    expect(shownTokenIds()).toEqual(["active-token", "old-token"]);
    expect(screen.queryByRole("button", { name: /Revoke/ })).toBeNull();
  });
  it("stops on a repeated token cursor instead of displaying incomplete results", async () => {
    const tokens = vi
      .fn()
      .mockResolvedValue({ items: [], hasMore: true, cursor: "same" });
    await mount(
      <Artifacts location={{ repo: "site", tab: "tokens" }} tokens={tokens} />,
    );
    expect(tokens).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("alert").textContent).toContain(
      ARTIFACTS_DEFAULT_LABELS.loadTokensFailed,
    );
    expect(screen.queryByText("No tokens yet")).toBeNull();
  });
  it("keeps revocation on its original row through the follow-up token load", async () => {
    const rows = ["one", "two"].map((id) => ({
      id,
      scope: "read" as const,
      state: "active" as const,
      created_at: "2026-01-01",
      expires_at: "2027-01-01",
    }));
    let finish!: () => void;
    let refresh!: (next: typeof rows) => void;
    const revoke = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    const tokens = vi
      .fn()
      .mockResolvedValueOnce(rows)
      .mockImplementationOnce(
        () =>
          new Promise<typeof rows>((resolve) => {
            refresh = resolve;
          }),
      );
    await mount(
      <Artifacts
        defaultLocation={{ repo: "site", tab: "tokens" }}
        tokens={async (...args) => ({ items: await tokens(...args) })}
        onRevokeToken={revoke}
      />,
    );
    const [first, second] = screen.getAllByRole("button", {
      name: /^Revoke token (one|two)$/,
    }) as HTMLButtonElement[];
    fireEvent.click(first!);
    const confirm = screen.getByRole("button", {
      name: "Revoke token one",
    }) as HTMLButtonElement;
    fireEvent.click(confirm);
    expect(first!.textContent).toBe("Keep");
    expect([first!, second!, confirm].every(isUnavailable)).toBe(true);
    fireEvent.click(confirm);
    fireEvent.click(second!);
    expect(revoke).toHaveBeenCalledOnce();
    expect(revoke).toHaveBeenCalledWith("one", { namespace: "", repo: "site" });
    await act(async () => finish());
    expect(tokens).toHaveBeenCalledTimes(2);
    expect([first!, second!, confirm].every(isUnavailable)).toBe(true);
    await act(async () => refresh(rows.slice(1)));
    expect(isUnavailable(second!)).toBe(false);
    expect(screen.queryByText("Keep")).toBeNull();
  });

  it.each(["absent", "denied"])(
    "offers manual copy when clipboard access is %s",
    async (reason) => {
      const original = Object.getOwnPropertyDescriptor(navigator, "clipboard");
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value:
          reason === "absent"
            ? undefined
            : { writeText: vi.fn().mockRejectedValue(new Error("denied")) },
      });
      onTestFinished(() => {
        if (original) Object.defineProperty(navigator, "clipboard", original);
        else Reflect.deleteProperty(navigator, "clipboard");
      });
      await openFile("src/hello.txt", "Hello");
      const menu = await openFileActions();
      fireEvent.click(menu.getByRole("menuitem", { name: "Copy path" }));
      const dialog = await screen.findByRole("dialog");
      expect(
        (within(dialog).getByRole("textbox") as HTMLInputElement).value,
      ).toBe("src/hello.txt");
      fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    },
  );

  it("skips repeated locations and keeps the current file mounted while searching", async () => {
    const onLocationChange = vi.fn();
    const renderPreview = vi.fn(() => <strong>File body</strong>);
    const paths = vi.fn(async () => ["README.md", "guide.md"]);
    await mount(
      <FilePreviews.Provider
        value={[{ ...builtins.markdown, render: renderPreview }]}
      >
        <Artifacts
          location={{ repo: "site", file: "README.md" }}
          file={async () => file}
          paths={paths}
          getHref={(next) => "#" + formatLocation(next)}
          onLocationChange={onLocationChange}
        />
      </FilePreviews.Provider>,
    );
    const body = screen.getByText("File body");
    renderPreview.mockClear();
    const current = within(
      screen.getByRole("navigation", { name: "Files" }),
    ).getByRole("treeitem", { name: "README.md" });
    expect(fireEvent.click(current)).toBe(false);
    expect(fireEvent.click(current, { metaKey: true })).toBe(true);
    expect(onLocationChange).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("button", { name: "Find a file by name" }),
    );
    const input = screen.getByRole("searchbox");
    fireEvent.change(input, { target: { value: "guide" } });
    expect(body.isConnected).toBe(true);
    fireEvent.keyDown(input, { key: "Escape" });
    expect(screen.getByText("File body")).toBe(body);
    expect(paths).toHaveBeenCalledOnce();
    expect(renderPreview).not.toHaveBeenCalled();
  });

  it("keeps list navigation when starting in one repository", async () => {
    await mount(
      <Artifacts
        defaultLocation={{ repo: "docs" }}
        tree={async () => tree}
        file={async () => file}
      />,
    );
    expect(screen.getByTitle("Back to repositories")).toBeTruthy();
    expect(screen.getByLabelText("Back to repositories")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Site" })).toBeTruthy();
  });

  it("can open a sibling from the file sheet when the path index fails", async () => {
    const open = vi.fn();
    await mount(
      <Fixture
        location={{ repo: "site", file: "src/main.ts" }}
        onLocationChange={open}
        tree={async ({ path }) =>
          path === "src" ? [{ name: "other.ts", type: "blob" }] : []
        }
        file={async () => ({
          path: "src/main.ts",
          file: { contents: "hello" },
        })}
        paths={async () => {
          throw Error("Index failed");
        }}
      >
        <ArtifactsFileSheet />
      </Fixture>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Files: src/main.ts" }));
    const sheet = await screen.findByRole("dialog");
    expect(
      within(sheet).queryByRole("heading", {
        name: ARTIFACTS_DEFAULT_LABELS.readMobileTreeFailed,
      }),
    ).toBeNull();
    fireEvent.click(await within(sheet).findByText("other.ts"));
    expect(open).toHaveBeenCalledWith(
      expect.objectContaining({ file: "src/other.ts" }),
      expect.anything(),
    );
  });

  it("ignores a pending create after the host changes the selected namespace", async () => {
    let finish!: (value: { name: string }) => void;
    const onCreateRepo = vi.fn(
      () =>
        new Promise<{ name: string }>((resolve) => {
          finish = resolve;
        }),
    );
    const change = vi.fn();
    const form = (namespace: string) => (
      <Artifacts
        namespace={["alpha", "beta"]}
        location={{ view: "create", namespace }}
        onCreateRepo={onCreateRepo}
        onLocationChange={change}
      />
    );
    const { rerender } = await mount(form("alpha"));
    fireEvent.change(screen.getByRole("textbox", { name: /Name/ }), {
      target: { value: "docs" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create repository" }));
    expect(onCreateRepo).toHaveBeenCalledWith(
      expect.objectContaining({ namespace: "alpha" }),
    );
    await rerender(form("beta"));
    await act(async () => finish({ name: "docs" }));
    expect(change).not.toHaveBeenCalled();
    expect(
      screen.getByRole("textbox", { name: /Name/ }).hasAttribute("disabled"),
    ).toBe(false);
  });

  it("loads the README once across Preview and Code", async () => {
    const readFile = vi.fn(async () => ({
      path: "README.md",
      file: { contents: "# Notes" },
    }));
    await mount(
      <Artifacts
        defaultLocation={{ repo: "site" }}
        tree={async () => tree}
        paths={async () => ["README.md"]}
        file={readFile}
      />,
    );
    fireEvent.click(screen.getByRole("tab", { name: "Code" }));
    expect(screen.getByText("# Notes")).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Preview" }));
    expect(screen.getByRole("heading", { name: "Notes" })).toBeTruthy();
    expect(readFile).toHaveBeenCalledOnce();
  });

  it("follows create deep links, publishes changes and honors Back", async () => {
    const change = vi.fn();
    const create = vi.fn().mockResolvedValue({ name: "site" });
    const destination = {
      view: "create" as const,
      mode: "import" as const,
      namespace: "beta",
    };
    const props = {
      namespace: ["alpha", "beta"],
      onLocationChange: change,
      onCreateRepo: create,
      onImportRepo: create,
    };
    const { rerender } = await mount(
      <Artifacts {...props} defaultLocation={destination} />,
    );
    expect(
      screen.getByRole("dialog", { name: "Import repository" }),
    ).toBeTruthy();
    expect(screen.queryByRole("tab", { name: "Empty" })).toBeNull();
    expect(screen.queryByText("beta")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(change).toHaveBeenCalledWith(null, { replace: false });
    await rerender(<Artifacts {...props} location={destination} />);
    expect(
      screen.getByRole("dialog", { name: "Import repository" }),
    ).toBeTruthy();
    await rerender(
      <Artifacts {...props} namespace="alpha" location={{ view: "create" }} />,
    );
    fireEvent.change(screen.getByRole("textbox", { name: /Name/ }), {
      target: { value: "site" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create repository" }));
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ namespace: "alpha", mode: "empty" }),
    );
    await waitFor(() =>
      expect(
        screen
          .getByRole("button", { name: "Create repository" })
          .hasAttribute("disabled"),
      ).toBe(false),
    );
  });

  it("keeps folder links in the sidebar and the README in place through index recovery", async () => {
    const read = vi.fn(async () => file);
    let finish!: (paths: string[]) => void;
    const retry = new Promise<string[]>((resolve) => {
      finish = resolve;
    });
    const paths = vi
      .fn()
      .mockRejectedValueOnce(new Error("Index failed"))
      .mockReturnValueOnce(retry);
    await renderBlock({ location: { repo: "site" }, paths, file: read });
    const sidebar = within(screen.getByRole("navigation", { name: "Files" }));
    expect(
      sidebar.queryByRole("heading", {
        name: ARTIFACTS_DEFAULT_LABELS.readFileListFailed,
      }),
    ).toBeNull();
    expect(sidebar.getByRole("treeitem", { name: "src" })).toBeTruthy();
    expect(sidebar.getByText("README.md")).toBeTruthy();
    expect(screen.getAllByText("src")).toHaveLength(1);
    const heading = screen.getByRole("heading", { name: "Site" });
    expect(heading.closest('[data-artifacts-part="file-view"]')).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Find a file by name" }),
    );
    const finder = within(
      document.querySelector<HTMLElement>("[data-artifacts-part=finder]")!,
    );
    await finder.findByText(ARTIFACTS_DEFAULT_LABELS.fileListInlineError);
    fireEvent.click(finder.getByRole("button", { name: "Try again" }));
    expect(sidebar.getByRole("treeitem", { name: "src" })).toBeTruthy();
    await act(async () => finish(["README.md", "recovered.txt"]));
    await sidebar.findByText("recovered.txt");
    await waitFor(() =>
      expect(
        finder.queryByText(ARTIFACTS_DEFAULT_LABELS.fileListInlineError),
      ).toBeNull(),
    );
    fireEvent.keyDown(screen.getByRole("searchbox"), { key: "Escape" });
    expect(screen.getByRole("heading", { name: "Site" })).toBeTruthy();
    expect(read).toHaveBeenCalledTimes(1);
  });

  it("expands folders in place without an error banner when the full index is unavailable", async () => {
    await renderBlock({
      defaultLocation: { repo: "site" },
      paths: async () => {
        throw new Error("Index failed");
      },
      tree: async ({ path }) =>
        path === "src" ? [{ name: "notes.txt", type: "blob" }] : tree,
      file: async ({ path }) =>
        path === "README.md" ? file : { path, file: { contents: "Notes" } },
    });
    const sidebar = within(screen.getByRole("navigation", { name: "Files" }));
    fireEvent.click(await sidebar.findByRole("treeitem", { name: "src" }));
    fireEvent.click(
      await sidebar.findByRole("treeitem", { name: "notes.txt" }),
    );
    await screen.findByText("Notes");
    expect(
      sidebar.queryByRole("heading", {
        name: ARTIFACTS_DEFAULT_LABELS.readFileListFailed,
      }),
    ).toBeNull();
    expect(sidebar.getByRole("treeitem", { name: "notes.txt" })).toBeTruthy();
  });

  it("opens the same file from a folder and a sidebar", async () => {
    const read = vi.fn(async ({ path }: { path: string }) => ({
      path,
      file: { contents: "Test file" },
    }));
    await mount(
      <Artifacts
        defaultLocation={{ repo: "site", ref: "v1" }}
        paths={async () => ["notes.txt"]}
        tree={async () => [{ type: "blob", name: "notes.txt" }]}
        file={read}
      />,
    );
    const sidebar = screen.getByRole("navigation", { name: "Files" });
    const rows = screen.getAllByText("notes.txt");
    expect(rows).toHaveLength(2);
    fireEvent.click(rows.find((r) => !sidebar.contains(r))!);
    await screen.findByText("Test file");
    expect(read).toHaveBeenCalledWith(
      expect.objectContaining({ path: "notes.txt", ref: "v1" }),
      expect.anything(),
    );
    fireEvent.click(within(sidebar).getByText("notes.txt"));
    expect(read).toHaveBeenCalledOnce();
  });

  it("shows a recovery action for a stale create link without permissions", async () => {
    await mount(<Artifacts defaultLocation={{ view: "create" }} />);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Back to repositories" }),
    );
    await screen.findByText("No repositories yet");
    expect(screen.queryByRole("button", { name: "New repository" })).toBeNull();
  });

  it("explains a partial list with no rows and retries from the first page", async () => {
    const load = vi
      .fn()
      .mockResolvedValueOnce({ items: [], partial: true, cursor: "partial" })
      .mockResolvedValueOnce(repos);
    await mount(<Artifacts repos={load} />);
    const notice = within(screen.getByRole("status"));
    expect(
      notice.getByRole("heading", { name: "Couldn’t load all repositories" }),
    ).toBeTruthy();
    expect(notice.getByText(/Some namespaces didn’t load/)).toBeTruthy();
    expect(screen.queryByText("No repositories yet")).toBeNull();
    expect(
      screen.queryByText("Some repositories could not be loaded"),
    ).toBeNull();
    fireEvent.click(notice.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("site")).toBeTruthy();
    expect(load.mock.calls[1]?.[0]).toMatchObject({
      offset: 0,
      cursor: undefined,
    });
    expect(screen.queryByText("Couldn’t load all repositories")).toBeNull();
  });

  it("keeps the query when retrying an incomplete search with no matches", async () => {
    const load = vi
      .fn()
      .mockResolvedValueOnce(repos)
      .mockResolvedValueOnce({ items: [], partial: true })
      .mockResolvedValueOnce({ items: [{ name: "docs" }] });
    await mount(<Artifacts repos={load} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Search repositories" }),
    );
    const field = screen.getByRole("searchbox");
    fireEvent.change(field, { target: { value: "docs" } });
    await screen.findByRole("heading", { name: "Search incomplete" });
    expect(screen.getByText(/There may still be matches/)).toBeTruthy();
    expect(screen.queryByText(/No repositories match/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByText("docs");
    expect(load.mock.calls[2]?.[0]).toMatchObject({
      query: "docs",
      offset: 0,
      cursor: undefined,
    });
    expect(screen.getByRole("searchbox")).toBe(field);
    expect(screen.queryByText("Search incomplete")).toBeNull();
  });

  it("keeps the compact warning above available rows and hides the partial count", async () => {
    await mount(
      <Artifacts
        repos={async () => ({ ...repos, partial: true, totalCount: 2 })}
      />,
    );
    expect(screen.getByText("site")).toBeTruthy();
    expect(
      screen.getByText("Some repositories could not be loaded"),
    ).toBeTruthy();
    expect(screen.queryByText("Couldn’t load all repositories")).toBeNull();
    expect(screen.queryByText("2")).toBeNull();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  });

  it("recovers from a loader that throws before returning a promise", async () => {
    let first = true;
    await mount(
      <Artifacts
        repos={() => {
          if (first) {
            first = false;
            throw new Error("Client unavailable");
          }
          return Promise.resolve(repos);
        }}
      />,
    );
    expect(
      await screen.findByText(ARTIFACTS_DEFAULT_LABELS.temporarilyUnavailable),
    ).toBeTruthy();
    fireEvent.click(screen.getByText("Try again"));
    expect(await screen.findByText("site")).toBeTruthy();
  });

  it("lets slow first loads and pagination settle between polling ticks", async () => {
    vi.useFakeTimers();
    onTestFinished(() => {
      vi.useRealTimers();
    });
    await mount(
      <Artifacts
        refreshInterval={100}
        repos={async ({ offset }) => {
          await new Promise((resolve) => setTimeout(resolve, 250));
          return {
            items: [{ name: offset ? "second" : "first" }],
            hasMore: !offset,
          };
        }}
      />,
    );
    await advance(100);
    await advance(100);
    await advance(60);
    expect(screen.getByText("first")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Load more" }));
    await advance(100);
    await advance(100);
    await advance(60);
    expect(screen.getByText("second")).toBeTruthy();
  });

  it("keeps mismatched file bytes out of both action menus", async () => {
    await mount(
      <Artifacts
        defaultLocation={{ repo: "site", file: "docs/current.md" }}
        file={async () => ({
          path: "docs/previous.md",
          file: { contents: "# Previous" },
        })}
      />,
    );
    expect(screen.queryByRole("button", { name: "File actions" })).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Repository actions" }),
    ).toBeNull();
  });

  it("never offers an old revision for download while a controlled ref loads", async () => {
    let finish!: (file: ArtifactsFile) => void;
    const next = new Promise<ArtifactsFile>((resolve) => {
      finish = resolve;
    });
    const view = (ref: string) => (
      <Artifacts
        location={{ repo: "site", file: "notes.txt", ref }}
        file={async ({ path }) => {
          if (ref === "beta") return next;
          return { path, file: { contents: "alpha data" } };
        }}
      />
    );
    const { rerender } = await mount(view("alpha"));
    await screen.findByText("alpha data");
    expect(
      (await openFileActions()).getByRole("menuitem", { name: "Download" }),
    ).toBeTruthy();
    await rerender(view("beta"));
    expect(screen.queryByText("alpha data")).toBeNull();
    const trigger = screen.getByRole("button", { name: "File actions" });
    expect(trigger.getAttribute("aria-disabled")).toBe("true");
    expect(trigger.getAttribute("aria-busy")).toBe("true");
    fireEvent.click(trigger);
    expect(screen.queryByRole("menu")).toBeNull();
    expect(screen.queryByRole("menuitem", { name: "Download" })).toBeNull();
    await act(async () =>
      finish({ path: "notes.txt", file: { contents: "beta data" } }),
    );
    expect(screen.getByText("beta data")).toBeTruthy();
    expect(
      (await openFileActions()).getByRole("menuitem", { name: "Download" }),
    ).toBeTruthy();
  });

  it("remints after expiry or a remote change and closes Clone on namespace change", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    const now = Date.now();
    vi.setSystemTime(now);
    onTestFinished(() => {
      vi.useRealTimers();
    });
    let id = 0;
    const mint = vi.fn(async (scope: "read" | "write") => ({
      scope,
      plaintext: "mock-" + ++id,
      expires_at: new Date(Date.now() + 60_000).toISOString(),
    }));
    let refresh!: () => void;
    function RefreshHandle() {
      refresh = useArtifacts().refresh;
      return null;
    }
    const view = (
      namespace: string,
      remote: string,
      allowWriteTokens = false,
    ) => (
      <Fixture
        allowWriteTokens={allowWriteTokens}
        namespace={namespace}
        location={{ repo: "docs" }}
        repo={async () => ({ name: "docs", remote })}
        onCreateToken={mint}
      >
        <RefreshHandle />
        <ArtifactsCloneButton />
      </Fixture>
    );
    const { rerender } = await mount(view("alpha", "https://example.com/a"));
    fireEvent.click(screen.getByText("Clone"));
    const copy = async (i: number) => {
      fireEvent.click(
        await screen.findByRole("button", { name: "Copy clone command" }),
      );
      await waitFor(() =>
        expect(writeText).toHaveBeenLastCalledWith(
          expect.stringContaining("mock-" + i),
        ),
      );
    };
    await copy(1);
    vi.setSystemTime(now + 61_000);
    await copy(2);
    await rerender(view("alpha", "https://example.com/b"));
    await act(async () => refresh());
    await copy(3);
    await rerender(view("beta", "https://example.com/b"));
    expect(screen.queryByText("Copy clone command")).toBeNull();
    fireEvent.click(screen.getByText("Clone"));
    await copy(4);
    expect(mint).toHaveBeenLastCalledWith("read", {
      namespace: "beta",
      repo: "docs",
    });
    await rerender(view("beta", "https://example.com/b", true));
    await copy(5);
    expect(mint).toHaveBeenLastCalledWith("write", {
      namespace: "beta",
      repo: "docs",
    });
  });

  it("ignores a fork result after leaving the source repository", async () => {
    let finish!: (value: { name: string }) => void;
    const onLocationChange = vi.fn();
    const fork = vi.fn(
      () =>
        new Promise<{ name: string }>((resolve) => {
          finish = resolve;
        }),
    );
    const view = (ns: string) => (
      <Fixture
        namespace={ns}
        location={{ repo: "docs" }}
        onForkRepo={fork}
        onLocationChange={onLocationChange}
      >
        <ArtifactsForkButton />
      </Fixture>
    );
    const { rerender } = await mount(view("alpha"));
    fireEvent.click(screen.getByText("Fork"));
    fireEvent.click(
      await screen.findByRole("button", { name: "Fork repository" }),
    );
    expect(fork).toHaveBeenCalledWith("docs-fork", {
      namespace: "alpha",
      repo: "docs",
    });
    await rerender(view("beta"));
    await act(async () => finish({ name: "fork" }));
    expect(onLocationChange).not.toHaveBeenCalled();
  });

  it("rejects a deep link outside the configured namespaces before loading or mutating", async () => {
    const load = vi.fn(async () => ({ name: "docs" }));
    const props = {
      repo: load,
      location: { repo: "docs", namespace: "beta" },
      onDeleteRepo: vi.fn(),
    };
    const { rerender } = await mount(
      <Artifacts {...props} namespace="alpha" />,
    );
    expect(load).not.toHaveBeenCalled();
    expect(screen.getByText("Permission denied")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Repository actions" }),
    ).toBeNull();
    await rerender(<Artifacts {...props} namespace={["alpha", "beta"]} />);
    expect(load).toHaveBeenCalledWith(
      { namespace: "beta", repo: "docs" },
      expect.anything(),
    );
    await rerender(<Artifacts {...props} namespace="alpha" />);
    expect(screen.getByText("Permission denied")).toBeTruthy();
  });

  it("invalidates a composed delete confirmation when the namespace changes", async () => {
    const remove = vi.fn();
    const view = (namespace: string) => (
      <LabelsContext.Provider
        value={{
          ...ARTIFACTS_DEFAULT_LABELS,
          deleteConfirmLabel: "Confirmer le nom",
        }}
      >
        <Fixture
          namespace={namespace}
          location={{ repo: "docs" }}
          onDeleteRepo={remove}
        >
          <ArtifactsDeleteButton label="Remove" />
        </Fixture>
      </LabelsContext.Provider>
    );
    const { rerender } = await mount(view("alpha"));
    fireEvent.click(screen.getByText("Remove"));
    const dialog = await screen.findByRole("alertdialog");
    fireEvent.change(within(dialog).getByRole("textbox"), {
      target: { value: "wrong" },
    });
    expect(dialog.textContent).not.toContain("alpha/");
    expect(dialog.textContent).toContain("Confirmer le nom");
    const button = within(dialog).getByRole("button", {
      name: "Delete repository",
    }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    fireEvent.change(within(dialog).getByRole("textbox"), {
      target: { value: "docs" },
    });
    expect(button.disabled).toBe(false);
    await rerender(view("beta"));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    fireEvent.click(screen.getByText("Remove"));
    const next = await screen.findByRole("alertdialog");
    expect(next.textContent).not.toContain("beta/");
    expect((within(next).getByRole("textbox") as HTMLInputElement).value).toBe(
      "",
    );
    expect(remove).not.toHaveBeenCalled();
  });

  it("navigates on its own when uncontrolled, and reports each move", async () => {
    const onLocationChange = vi.fn();
    await renderBlock({ onLocationChange });

    fireEvent.click(screen.getByRole("button", { name: /site/ }));

    expect(onLocationChange).toHaveBeenCalledWith(
      { repo: "site" },
      { replace: false },
    );
    // The repository browser replaced the list.
    expect(screen.getByRole("tab", { name: /Files/ })).toBeTruthy();
    expect(await screen.findByRole("treeitem", { name: /src/ })).toBeTruthy();
  });

  it("shows only the controlled location", async () => {
    const onLocationChange = vi.fn();
    const { rerender, container } = await renderBlock({
      tree: async ({ path }) => (path ? [] : tree),
      location: { repo: "site" },
      onLocationChange,
    });

    const sidebar = within(screen.getByRole("navigation", { name: "Files" }));
    fireEvent.click(sidebar.getByRole("treeitem", { name: "src" }));
    expect(onLocationChange).not.toHaveBeenCalled();
    fireEvent.click(sidebar.getByRole("treeitem", { name: "README.md" }));
    expect(onLocationChange).toHaveBeenCalledWith(
      { repo: "site", ref: "", file: "README.md" },
      { replace: false },
    );
    // Still the root folder until the parent passes the new location.
    expect(screen.getByRole("heading", { name: "Site" })).toBeTruthy();

    await rerender(
      <Artifacts
        repos={async () => repos}
        tree={async () => []}
        commits={async () => commits}
        location={{ repo: "site", path: "src" }}
      />,
    );
    expect(within(container).getByText("This folder is empty")).toBeTruthy();
  });

  it("renders links through LinkProvider with getHref, and leaves modified clicks to the browser", async () => {
    const AppLink = forwardRef<HTMLAnchorElement, LinkComponentProps>(
      function AppLink(props, ref) {
        // oxlint-disable-next-line jsx-a11y/anchor-has-content -- children arrive in props
        return <a ref={ref} data-app-link="" {...props} />;
      },
    );
    const onLocationChange = vi.fn();
    await mount(
      <LinkProvider component={AppLink}>
        <Artifacts
          repos={async () => repos}
          getHref={(location) => `#${formatLocation(location)}`}
          onLocationChange={onLocationChange}
        />
      </LinkProvider>,
    );

    const link = screen.getByRole("link", { name: /site/ });
    expect(link.getAttribute("href")).toBe("#repo=site");
    expect(link.hasAttribute("data-app-link")).toBe(true);

    fireEvent.click(link, { metaKey: true });
    expect(onLocationChange).not.toHaveBeenCalled();

    fireEvent.click(link);
    expect(onLocationChange).toHaveBeenCalledWith(
      { repo: "site" },
      { replace: false },
    );
  });

  it("calls a loader for the place it shows, and retries it after an error", async () => {
    const loadFile = vi
      .fn()
      .mockRejectedValueOnce(new Error("Network down"))
      .mockResolvedValue({ path: "README.md", file: { contents: "# Hello" } });

    render(
      <Artifacts
        defaultLocation={{ repo: "site", file: "README.md" }}
        file={loadFile}
      />,
    );

    expect(screen.getByText("Loading…")).toBeTruthy();
    expect(loadFile).toHaveBeenCalledWith(
      { namespace: "", repo: "site", ref: "", path: "README.md" },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(
      await screen.findByText(ARTIFACTS_DEFAULT_LABELS.temporarilyUnavailable),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Hello" })).toBeTruthy();
    expect(loadFile).toHaveBeenCalledTimes(2);
  });

  it.each(["FORBIDDEN", 403, "403"])(
    "offers only Back to repositories when opening a repo fails with %s",
    async (code) => {
      const repo = vi.fn().mockRejectedValue(
        Object.assign(new Error("You cannot read this repository."), {
          code,
        }),
      );
      await renderBlock({
        defaultLocation: { repo: "locked" },
        repo,
        getHref: (next) => "#" + formatLocation(next),
      });
      const banner = within(await screen.findByRole("alert"));
      const back = banner.getByRole("link", { name: "Back to repositories" });
      expect(banner.getAllByRole("link")).toHaveLength(1);
      expect(banner.queryByRole("button")).toBeNull();
      fireEvent.click(back);
      await screen.findByRole("heading", { name: /Repositories/ });
      expect(repo).toHaveBeenCalledTimes(1);
    },
  );

  it("keeps stale content on temporary failures but clears it when access is revoked", async () => {
    vi.useFakeTimers();
    onTestFinished(() => {
      vi.useRealTimers();
    });
    const repo = vi
      .fn()
      .mockResolvedValueOnce({
        name: "docs",
        remote: "https://example.test/docs.git",
      })
      .mockRejectedValueOnce(Object.assign(new Error("offline"), { code: 503 }))
      .mockRejectedValueOnce(
        Object.assign(new Error("restricted"), { code: 403 }),
      )
      .mockRejectedValueOnce(Object.assign(new Error("offline"), { code: 503 }))
      .mockResolvedValue({ name: "docs" });
    const readFile = vi.fn(async () => ({
      path: "README.md",
      file: { contents: "# Internal notes" },
    }));
    await mount(
      <Artifacts
        defaultLocation={{ repo: "docs" }}
        repo={repo}
        tree={async () => tree}
        file={readFile}
        onCreateToken={vi.fn()}
        refreshInterval={100}
      />,
    );
    expect(screen.getByText("Internal notes")).toBeTruthy();
    await advance(100);
    expect(screen.getByText("Internal notes")).toBeTruthy();
    await advance(100);
    expect(screen.getByText("Permission denied")).toBeTruthy();
    expect(screen.queryByText("Internal notes")).toBeNull();
    expect(screen.queryByText("Clone")).toBeNull();
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(
      screen.getByRole("button", { name: "Back to repositories" }),
    ).toBeTruthy();
    const reads = readFile.mock.calls.length;
    await advance(100);
    expect(screen.getByText("Permission denied")).toBeTruthy();
    expect(readFile).toHaveBeenCalledTimes(reads);
    await advance(100);
    expect(screen.queryByText("Permission denied")).toBeNull();
    expect(screen.getByText("Internal notes")).toBeTruthy();
    expect(readFile.mock.calls.length).toBeGreaterThan(reads);
  });

  it("normalizes SDK error names and HTTP 403 status in toError while preserving custom and numeric codes", () => {
    expect(
      toError(
        namedError("ArtifactsRefNotFoundError", 'Ref "gone" not found', {
          status: 404,
          code: 10200,
        }),
      ),
    ).toEqual({ message: 'Ref "gone" not found', code: "REF_NOT_FOUND" });
    expect(
      toError(
        namedError("ArtifactsIsDirectoryError", '"docs" is a folder', {
          status: 404,
        }),
      ),
    ).toEqual({ message: '"docs" is a folder', code: "IS_DIRECTORY" });
    expect(
      toError(
        namedError("ArtifactsNotFoundError", "Not found", {
          status: 404,
          code: 10200,
        }),
      ),
    ).toEqual({ message: "Not found", code: "NOT_FOUND" });
    expect(
      toError(
        namedError("ArtifactsUnauthorizedError", "Forbidden", {
          status: 403,
          code: 10000,
        }),
      ),
    ).toEqual({ message: "Forbidden", code: "FORBIDDEN" });
    expect(
      toError(
        namedError("ArtifactsUnauthorizedError", "Unauthorized", {
          status: 401,
          code: 10000,
        }),
      ),
    ).toEqual({ message: "Unauthorized", code: 10000 });
    expect(
      toError(
        namedError("ArtifactsError", "Service unavailable", {
          status: 503,
          code: 10503,
        }),
      ),
    ).toEqual({ message: "Service unavailable", code: 10503 });
    expect(
      toError(Object.assign(new Error("Dir"), { code: "IS_DIRECTORY" })),
    ).toEqual({ message: "Dir", code: "IS_DIRECTORY" });
    expect(
      toError(Object.assign(new Error("Denied"), { code: "FORBIDDEN" })),
    ).toEqual({ message: "Denied", code: "FORBIDDEN" });
    expect(
      toError(
        namedError("ArtifactsError", "Too many folders", {
          status: 413,
        }),
      ),
    ).toEqual({ message: "Too many folders", status: 413 });
    expect(
      toError(
        namedError("ArtifactsUnauthorizedError", "  Storage limit exceeded  ", {
          status: 403,
          code: 10308,
        }),
      ),
    ).toEqual({
      message: "Storage limit exceeded",
      code: 10308,
      status: 403,
    });
    expect(
      toError(
        namedError(
          "ArtifactsUnauthorizedError",
          "Repository count limit reached",
          {
            status: 403,
            code: 10309,
          },
        ),
      ),
    ).toEqual({
      message: "Repository count limit reached",
      code: 10309,
      status: 403,
    });
    expect(
      toError(
        namedError("ArtifactsRateLimitError", "Daily operation limit reached", {
          status: 429,
          code: 10307,
        }),
      ),
    ).toEqual({
      message: "Daily operation limit reached",
      code: 10307,
      status: 429,
    });
  });

  it("surfaces quota error messages in ArtifactsErrorState instead of generic access denied", async () => {
    const repo = vi.fn().mockRejectedValue(
      namedError(
        "ArtifactsUnauthorizedError",
        "Account storage quota exceeded",
        {
          status: 403,
          code: 10308,
        },
      ),
    );
    await renderBlock({
      defaultLocation: { repo: "site" },
      repo,
      getHref: (next) => "#" + formatLocation(next),
    });
    const alert = within(await screen.findByRole("alert"));
    expect(alert.getByText("Account storage quota exceeded")).toBeTruthy();
    expect(
      alert.queryByText(ARTIFACTS_DEFAULT_LABELS.permissionDenied),
    ).toBeNull();
    expect(alert.queryByText(ARTIFACTS_DEFAULT_LABELS.accessDenied)).toBeNull();
  });

  it("surfaces quota error messages in create and fork banners while keeping non-quota 403 generic", async () => {
    const onCreateRepo = vi
      .fn()
      .mockRejectedValueOnce(
        namedError(
          "ArtifactsUnauthorizedError",
          "Maximum number of repositories reached",
          { status: 403, code: 10309 },
        ),
      )
      .mockRejectedValueOnce(
        namedError("ArtifactsUnauthorizedError", "Internal token rejected", {
          status: 403,
          code: 10000,
        }),
      );
    await renderBlock({
      defaultLocation: { view: "create" },
      onCreateRepo,
    });
    fireEvent.change(screen.getByLabelText("Name"), {
      target: { value: "new-repo" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create repository" }));
    expect(
      await screen.findByText("Maximum number of repositories reached"),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Create repository" }));
    expect(
      await screen.findByText(ARTIFACTS_DEFAULT_LABELS.somethingWentWrong),
    ).toBeTruthy();
    expect(screen.queryByText("Internal token rejected")).toBeNull();

    cleanup();

    const onForkRepo = vi.fn().mockRejectedValue(
      namedError("ArtifactsRateLimitError", "Daily operations limit exceeded", {
        status: 429,
        code: 10307,
      }),
    );
    await renderBlock({
      defaultLocation: { repo: "site" },
      onForkRepo,
    });
    fireEvent.click(screen.getByRole("button", { name: "Repository actions" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Fork" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Fork repository" }),
    );
    expect(
      await screen.findByText("Daily operations limit exceeded"),
    ).toBeTruthy();
  });

  it("offers only Back to repositories when opening a repo fails with SDK status 403", async () => {
    const repo = vi.fn().mockRejectedValue(
      Object.assign(new Error("Forbidden"), {
        name: "ArtifactsUnauthorizedError",
        status: 403,
        code: 10000,
      }),
    );
    await renderBlock({
      defaultLocation: { repo: "locked" },
      repo,
      getHref: (next) => "#" + formatLocation(next),
    });
    const banner = within(await screen.findByRole("alert"));
    expect(
      banner.getByRole("link", { name: "Back to repositories" }),
    ).toBeTruthy();
    expect(banner.queryByRole("button", { name: "Try again" })).toBeNull();
  });

  it("opens the folder when a file load rejects with ArtifactsIsDirectoryError", async () => {
    const onLocationChange = vi.fn();
    const loadFile = vi.fn().mockRejectedValue(
      Object.assign(new Error('"docs" is a folder, not a file'), {
        name: "ArtifactsIsDirectoryError",
        status: 404,
      }),
    );
    await renderBlock({
      defaultLocation: { repo: "site", file: "docs" },
      file: loadFile,
      onLocationChange,
    });
    await waitFor(() =>
      expect(onLocationChange).toHaveBeenCalledWith(
        expect.objectContaining({ repo: "site", path: "docs" }),
        { replace: true },
      ),
    );
  });

  it("still retries a temporary error when opening a repository", async () => {
    const repo = vi
      .fn()
      .mockRejectedValueOnce(
        Object.assign(new Error("Service unavailable"), { code: 503 }),
      )
      .mockResolvedValue({ name: "site" });
    await renderBlock({ defaultLocation: { repo: "site" }, repo });
    const banner = within(await screen.findByRole("alert"));
    expect(
      banner.getByRole("button", { name: "Back to repositories" }),
    ).toBeTruthy();
    fireEvent.click(banner.getByRole("button", { name: "Try again" }));
    await screen.findByRole("heading", { name: "Site" });
    expect(repo).toHaveBeenCalledTimes(2);
  });

  it("shows a loader error and an empty list after retry", async () => {
    const listRepos = vi
      .fn()
      .mockRejectedValueOnce(Error("403 Forbidden"))
      .mockResolvedValue({ items: [] });
    await renderBlock({ repos: listRepos });
    expect(
      screen.getByText(ARTIFACTS_DEFAULT_LABELS.temporarilyUnavailable),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByText("No repositories yet");
    expect(listRepos).toHaveBeenCalledTimes(2);
  });

  it("pins additional commit pages to the original head", async () => {
    const load = vi
      .fn()
      .mockResolvedValueOnce({ ...commits, hasMore: true, cursor: "abc" })
      .mockResolvedValue({ items: [commit("b")] });
    await renderBlock({
      location: { repo: "site", tab: "commits" },
      commits: load,
    });
    fireEvent.click(screen.getByRole("button", { name: "Load more" }));
    expect(load).toHaveBeenLastCalledWith(
      expect.objectContaining({
        offset: 1,
        cursor: "abc",
        ref: commits.items[0]!.hash,
      }),
      expect.anything(),
    );
    await screen.findByText("Commit b");
  });

  it.each(["both", "failed index"])(
    "uses the same README, tree and search for %s",
    async (source) => {
      const list = vi.fn(async ({ path }: { path: string }) =>
        path === "" ? tree : [{ name: "nested.ts", type: "blob" as const }],
      );
      const index = vi.fn(async () => {
        if (source === "failed index") throw new Error("Unavailable");
        return ["src/nested.ts", "README.md"];
      });
      await mount(
        <Artifacts
          defaultLocation={{ repo: "site" }}
          tree={list}
          paths={index}
          file={async ({ path }) =>
            path === "README.md"
              ? file
              : { path, file: { contents: "nested file" } }
          }
        />,
      );
      expect(screen.getByRole("heading", { name: "Site" })).toBeTruthy();
      expect(screen.getByRole("tab", { name: "Code" })).toBeTruthy();
      const sidebar = within(screen.getByRole("navigation", { name: "Files" }));
      expect(
        sidebar.getByText("README.md").closest("[data-shown]"),
      ).toBeTruthy();
      expect(
        sidebar
          .getByRole("treeitem", { name: "src" })
          .getAttribute("aria-expanded"),
      ).toBe("false");
      fireEvent.click(
        screen.getByRole("button", { name: "Find a file by name" }),
      );
      const search = screen.getByRole("searchbox");
      expect(list).toHaveBeenCalledTimes(1);
      fireEvent.change(search, { target: { value: "nested" } });
      await screen.findByText("nested.ts");
      fireEvent.change(search, { target: { value: "src nest" } });
      fireEvent.keyDown(search, { key: "Enter" });
      await screen.findByRole("region", { name: "Contents of nested.ts" });
      expect(await sidebar.findByText("nested.ts")).toBeTruthy();
      expect(list).toHaveBeenCalledTimes(source === "both" ? 1 : 2);
    },
  );

  it("cancels a recursive search and discards results from a previous revision", async () => {
    let signal: AbortSignal | undefined;
    const view = (branch: string) => (
      <Artifacts
        location={{ repo: "site", ref: branch }}
        paths={failedIndex}
        tree={async ({ path, ref }, options) => {
          if (!path) return tree;
          if (ref === "old") {
            signal = options.signal;
            return new Promise<never>(() => {});
          }
          return [{ type: "blob", name: ref + ".ts" }];
        }}
        file={async () => file}
      />
    );
    const { rerender, container } = await mount(view("old"));
    const search = () => {
      const browser = within(container);
      fireEvent.click(
        browser.getByRole("button", { name: "Find a file by name" }),
      );
      fireEvent.change(screen.getByRole("searchbox"), {
        target: { value: ".ts" },
      });
    };
    search();
    await waitFor(() => expect(signal?.aborted).toBe(false));
    await rerender(view("new"));
    expect(signal?.aborted).toBe(true);
    search();
    await screen.findByText("new.ts");
    await rerender(view("other"));
    search();
    await screen.findByText("other.ts");
    expect(screen.queryByText("new.ts")).toBeNull();
  });

  it("shares a slow folder read and cancels only after both consumers leave", async () => {
    let signal: AbortSignal | undefined;
    const listing = vi.fn<NonNullable<ArtifactsProps["tree"]>>(
      async ({ path }, options) => {
        if (!path) return tree;
        signal = options.signal;
        return new Promise<never>(() => {});
      },
    );
    await renderBlock({
      location: { repo: "site" },
      paths: failedIndex,
      tree: listing,
    });
    const folder = screen.getByRole("treeitem", { name: "src" });
    fireEvent.click(folder);
    await waitFor(() => expect(signal?.aborted).toBe(false));
    fireEvent.click(
      screen.getByRole("button", { name: "Find a file by name" }),
    );
    await act(async () => {
      fireEvent.change(screen.getByRole("searchbox"), {
        target: { value: "nested" },
      });
    });
    expect(listing).toHaveBeenCalledTimes(2);
    fireEvent.click(folder);
    expect(signal?.aborted).toBe(false);
    fireEvent.keyDown(screen.getByRole("searchbox"), { key: "Escape" });
    expect(signal?.aborted).toBe(true);
  });

  it("pauses folder search at a batch cap with an honest empty state and continues on Keep searching", async () => {
    const root = [
      { name: "README.md", type: "blob" as const },
      ...Array.from({ length: 70 }, (_, i) => ({
        type: "tree" as const,
        name: "dir" + i,
      })),
    ];
    const list = vi.fn(async ({ path }: { path: string }) => {
      if (!path) return root;
      if (path === "dir68")
        return [{ type: "blob" as const, name: "nested.ts" }];
      return [];
    });
    await renderBlock({
      location: { repo: "site" },
      paths: async () => {
        throw Object.assign(new Error("Tree exceeds 1000 folders"), {
          status: 413,
        });
      },
      tree: list,
    });
    const sidebar = within(screen.getByRole("navigation", { name: "Files" }));
    expect(
      sidebar.queryByText(ARTIFACTS_DEFAULT_LABELS.readFileListFailed),
    ).toBeNull();
    expect(sidebar.queryByRole("button", { name: "Try again" })).toBeNull();

    fireEvent.click(
      screen.getByRole("button", { name: "Find a file by name" }),
    );
    const finder = within(
      document.querySelector<HTMLElement>("[data-artifacts-part=finder]")!,
    );
    expect(
      finder.queryByText(ARTIFACTS_DEFAULT_LABELS.readFileListFailed),
    ).toBeNull();
    expect(
      finder.queryByText(ARTIFACTS_DEFAULT_LABELS.fileListInlineError),
    ).toBeNull();
    expect(finder.queryByRole("button", { name: "Try again" })).toBeNull();

    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "nested" },
    });
    await finder.findByText(ARTIFACTS_DEFAULT_LABELS.noMatchInFolders(65));
    expect(finder.queryByText(/No file matches/)).toBeNull();
    expect(finder.queryByRole("button", { name: "Try again" })).toBeNull();
    // Root (1) + first batch (64) = 65 folder reads, not all 71.
    expect(list).toHaveBeenCalledTimes(65);

    fireEvent.click(
      finder.getByRole("button", {
        name: ARTIFACTS_DEFAULT_LABELS.keepSearching,
      }),
    );
    await finder.findByText("nested.ts");
    expect(list).toHaveBeenCalledTimes(71);
  });

  it("surfaces matches incrementally as folders are walked in the background", async () => {
    let resolveSlow!: (entries: { name: string; type: "blob" }[]) => void;
    const slow = new Promise<{ name: string; type: "blob" }[]>((resolve) => {
      resolveSlow = resolve;
    });
    await renderBlock({
      location: { repo: "site" },
      paths: async () => {
        throw Object.assign(new Error("Too large"), { status: 413 });
      },
      tree: async ({ path }) => {
        if (!path)
          return [
            { name: "README.md", type: "blob" },
            { name: "dir0", type: "tree" },
            { name: "dir1", type: "tree" },
            { name: "dir2", type: "tree" },
            { name: "dir3", type: "tree" },
            { name: "dir4", type: "tree" },
          ];
        if (path === "dir0") return [{ name: "wave1-match.ts", type: "blob" }];
        if (path === "dir4") return slow;
        return [];
      },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Find a file by name" }),
    );
    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "match" },
    });
    const finder = within(
      document.querySelector<HTMLElement>("[data-artifacts-part=finder]")!,
    );
    // Wave 1 (dir0..dir3) surfaces wave1-match.ts while wave 2 (dir4) is still pending.
    await finder.findByText("wave1-match.ts");
    expect(finder.queryByText("wave2-match.ts")).toBeNull();
    // Resolving wave 2 surfaces wave2-match.ts incrementally.
    await act(async () =>
      resolveSlow([{ name: "wave2-match.ts", type: "blob" }]),
    );
    await finder.findByText("wave2-match.ts");
  });

  it("reports an incomplete search with inline retry and retries failed folders without losing the preview", async () => {
    let offline = true;
    await renderBlock({
      defaultLocation: { repo: "site" },
      paths: failedIndex,
      tree: async ({ path }) => {
        if (!path) return tree;
        if (offline) throw new Error("Could not read src");
        return [{ type: "blob", name: "nested.ts" }];
      },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Find a file by name" }),
    );
    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "nested" },
    });
    const finder = within(
      document.querySelector<HTMLElement>("[data-artifacts-part=finder]")!,
    );
    await finder.findByText(ARTIFACTS_DEFAULT_LABELS.fileListInlineError);
    expect(
      finder.queryByText(ARTIFACTS_DEFAULT_LABELS.readFileListFailed),
    ).toBeNull();
    expect(screen.queryByText(/No file matches/)).toBeNull();
    offline = false;
    fireEvent.click(finder.getByRole("button", { name: "Try again" }));
    await screen.findByText("nested.ts");
    fireEvent.keyDown(screen.getByRole("searchbox"), { key: "Escape" });
    expect(screen.getByRole("heading", { name: "Site" })).toBeTruthy();
  });

  it("pages all file matches and resets the limit when the query changes", async () => {
    await renderBlock({
      defaultLocation: { repo: "site" },
      paths: async () =>
        Array.from(
          { length: 75 },
          (_, i) => "src/notes-" + String(i).padStart(2, "0") + ".ts",
        ),
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Find a file by name" }),
    );
    const input = screen.getByRole("searchbox");
    fireEvent.change(input, { target: { value: "notes" } });
    const finder = within(
      document.querySelector<HTMLElement>("[data-artifacts-part=finder]")!,
    );
    expect(finder.getByText("50 of 75 matches")).toBeTruthy();
    expect(finder.queryByText("notes-74.ts")).toBeNull();
    fireEvent.click(finder.getByRole("button", { name: "Show more" }));
    expect(finder.getByText("75 of 75 matches")).toBeTruthy();
    expect(finder.getByText("notes-74.ts")).toBeTruthy();
    expect(finder.queryByRole("button", { name: "Show more" })).toBeNull();
    fireEvent.change(input, { target: { value: "src" } });
    expect(finder.getByText("50 of 75 matches")).toBeTruthy();
  });

  it("finds a file by name and opens the best match on Enter", async () => {
    await mount(<Harness />);
    fireEvent.click(
      screen.getByRole("button", { name: "Find a file by name" }),
    );

    const input = screen.getByRole("searchbox", {
      name: "Find a file by name",
    });
    fireEvent.change(input, { target: { value: "index" } });
    await screen.findByText("index.ts");
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() =>
      expect(
        screen.getByRole("region", { name: "Contents of index.ts" }),
      ).toBeTruthy(),
    );
    // Opening a file closes the finder.
    expect(
      screen.queryByRole("searchbox", { name: "Find a file by name" }),
    ).toBeNull();

    // Reopened, before anything is typed, it lists the file opened.
    fireEvent.click(
      screen.getByRole("button", { name: "Find a file by name" }),
    );
    fireEvent.change(
      screen.getByRole("searchbox", { name: "Find a file by name" }),
      { target: { value: "README" } },
    );
    fireEvent.keyDown(
      screen.getByRole("searchbox", { name: "Find a file by name" }),
      { key: "Enter" },
    );
    fireEvent.click(
      await screen.findByRole("button", { name: "Find a file by name" }),
    );
    const finder = screen
      .getByText("Recent")
      .closest<HTMLElement>("[data-artifacts-part=finder]")!;
    expect(within(finder).getByText("index.ts")).toBeTruthy();
  });

  it("moves focus down the list with Arrow Down", async () => {
    await renderBlock({ location: { repo: "site" } });
    const sidebar = within(screen.getByRole("navigation", { name: "Files" }));
    const rows = [
      sidebar.getByRole("treeitem", { name: "src" }),
      sidebar.getByRole("treeitem", { name: "README.md" }),
    ];
    rows[0].focus();
    fireEvent.keyDown(rows[0], { key: "ArrowDown" });
    expect(document.activeElement).toBe(rows[1]);
  });

  it("takes labels for its copy", async () => {
    await mount(
      <LabelsContext.Provider
        value={{
          ...ARTIFACTS_DEFAULT_LABELS,
          repositories: "Dépôts",
          newRepository: "Nouveau dépôt",
        }}
      >
        <Artifacts repos={async () => repos} onCreateRepo={vi.fn()} />
      </LabelsContext.Provider>,
    );
    expect(screen.getByRole("heading", { name: /Dépôts/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Nouveau dépôt" })).toBeTruthy();
  });

  it("round-trips a location through a query string", () => {
    const location = {
      repo: "site",
      ref: "feature/x",
      tab: "files" as const,
      file: "src/a b.ts",
      plain: true,
    };
    expect(formatLocation(location)).toBe(
      "repo=site&ref=feature/x&file=src/a%20b.ts&plain=1",
    );
    expect(parseLocation(`#${formatLocation(location)}`)).toEqual({
      repo: "site",
      tab: "files",
      ref: "feature/x",
      path: "src",
      file: "src/a b.ts",
      plain: true,
      commit: null,
    });
    expect(parseLocation("")).toBeNull();
  });

  it("opens Files for a saved Tokens link after access is removed", async () => {
    await mount(<Artifacts location={{ repo: "site", tab: "tokens" }} />);
    expect(screen.queryByRole("tab", { name: /Tokens/ })).toBeNull();
    expect(
      screen.getByRole("tab", { name: /Files/ }).getAttribute("aria-selected"),
    ).toBe("true");
  });

  it("loads fresh commit links without fetching history or exposing token controls", async () => {
    await mount(
      <Artifacts
        commit={async ({ hash }) => ({
          commit: { ...commits.items[0]!, hash },
          files: [{ path: "src/main.ts", status: "added" }],
        })}
        commits={async () => {
          throw Error("History should not load");
        }}
        location={{ repo: "site", tab: "commits", commit: "a".repeat(40) }}
      />,
    );
    // The commit tab has no file search. No `tokens`: no Tokens tab.
    expect(screen.queryByRole("button", { name: "Find a file" })).toBeNull();
    expect(screen.queryByRole("tab", { name: /Tokens/ })).toBeNull();
    expect(screen.getByText(/main\.ts/)).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Add the site" })).toBeTruthy();
  });

  it("offers Download only when there are bytes to save", async () => {
    const { rerender } = await renderBlock({
      location: { repo: "site", file: "logo.png" },
      file: async () => ({
        path: "logo.png",
        isBinary: true,
        file: { contents: "" },
      }),
    });
    const menu = await openFileActions();
    expect(menu.queryByRole("menuitem", { name: "Download" })).toBeNull();
    expect(menu.getByRole("menuitem", { name: "Copy path" })).toBeTruthy();
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    await rerender(
      <Artifacts
        tree={async () => tree}
        location={{ repo: "site", file: "logo.png", ref: "downloadable" }}
        file={async () => ({
          path: "logo.png",
          isBinary: true,
          url: "https://example.com/logo.png",
          file: { contents: "" },
        })}
      />,
    );
    expect(
      (await openFileActions()).getByRole("menuitem", { name: "Download" }),
    ).toBeTruthy();
  });

  it("keeps Fork and Delete in the header menu, and requires typing the repo name to delete", async () => {
    const onDeleteRepo = vi.fn().mockResolvedValue(undefined);
    const onLocationChange = vi.fn();
    await renderBlock({
      defaultLocation: { repo: "site" },
      onForkRepo: vi.fn(),
      onDeleteRepo,
      onLocationChange,
    });
    expect(screen.queryByRole("button", { name: /Fork|Delete/ })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Repository actions" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
    const confirm = await screen.findByRole("alertdialog");
    const deleteButton = within(confirm).getByRole("button", {
      name: "Delete repository",
    });
    expect((deleteButton as HTMLButtonElement).disabled).toBe(true);

    const input = within(confirm).getByRole("textbox", {
      name: "Type the full name to confirm",
    });
    fireEvent.change(input, { target: { value: "wrong" } });
    expect((deleteButton as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(input, { target: { value: "site" } });
    expect((deleteButton as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(deleteButton);

    await waitFor(() =>
      expect(onLocationChange).toHaveBeenCalledWith(null, { replace: false }),
    );
    expect(onDeleteRepo).toHaveBeenCalledWith("site", {
      namespace: "",
      repo: "site",
    });
  });

  it("suppresses current-page navigation without taking over the host router", async () => {
    await renderBlock({
      location: { repo: "site" },
      getHref: (next) => "/repos?" + formatLocation(next),
    });
    const active = screen.getByRole("tab", { name: "Files" });
    expect(fireEvent.click(active)).toBe(false);
    expect(fireEvent.click(active, { ctrlKey: true })).toBe(true);
    expect(fireEvent.click(screen.getByRole("tab", { name: "Commits" }))).toBe(
      true,
    );
  });

  it("prevents default link navigation when clicking RepoTabs with getHref", async () => {
    const onLocationChange = vi.fn();
    await renderBlock({
      defaultLocation: { repo: "site" },
      commits: async () => ({ items: [], hasMore: false }),
      getHref: (next) => (next && "tab" in next ? `#${next.tab}` : "#files"),
      onLocationChange,
    });

    const commitsTab = screen.getByRole("tab", { name: "Commits" });
    expect(commitsTab.tagName).toBe("A");
    const event = new MouseEvent("click", {
      bubbles: true,
      cancelable: true,
      button: 0,
    });
    commitsTab.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    expect(onLocationChange).toHaveBeenCalledWith(
      { repo: "site", ref: "", tab: "commits" },
      { replace: false },
    );
  });

  it("switches a root README from Preview to Code on first click without flashing a skeleton", async () => {
    const readmeData = {
      path: "/README.md",
      file: { contents: "# Hello\n\nBody text" },
      isBinary: false,
      size: 18,
    };
    await renderBlock({
      defaultLocation: { repo: "site" },
      paths: async () => ["README.md"],
      tree: async () => [{ name: "README.md", type: "blob" }],
      file: async () => readmeData,
    });

    const fileViewBefore = document.querySelector(
      '[data-artifacts-part="file-view"]',
    );
    fireEvent.click(screen.getByRole("tab", { name: "Code" }));

    const fileViewAfter = document.querySelector(
      '[data-artifacts-part="file-view"]',
    );
    expect(fileViewAfter).toBe(fileViewBefore);
    expect(fileViewAfter?.getAttribute("data-view")).toBe("code");
    expect(fileViewAfter?.getAttribute("data-status")).toBe("ready");
    expect(fileViewAfter?.querySelector("code")?.textContent).toBe(
      readmeData.file.contents,
    );
  });

  it("on phones, changes file from a sheet that names the open file", async () => {
    await renderBlock({
      defaultLocation: { repo: "site" },
      paths: async () => ["src/index.ts", "README.md"],
    });
    const button = screen.getByRole("button", { name: "Files: README.md" });

    fireEvent.click(button);
    const sheet = await screen.findByRole("dialog");
    fireEvent.click(within(sheet).getByRole("button", { name: "src" }));
    fireEvent.click(within(sheet).getByText("index.ts"));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(
      screen.getByRole("button", { name: "Files: src/index.ts" }),
    ).toBeTruthy();
  });

  it("keeps Clone and ⋮ in the repo header on desktop and hides the standalone Clone button on phones", async () => {
    await renderBlock({
      repo: async () => ({
        name: "site",
        remote: "https://example.com/site.git",
      }),
      defaultLocation: { repo: "site" },
      onCreateToken: vi.fn(),
      onForkRepo: vi.fn(),
      onDeleteRepo: vi.fn(),
    });

    const header = document.querySelector<HTMLElement>(
      '[data-artifacts-part="repo-header"]',
    )!;
    const clone = within(header).getByRole("button", { name: "Clone" });
    expect(clone.className).toContain("@max-[640px]/artifacts:hidden");
    expect(
      within(header).getByRole("button", { name: "Repository actions" }),
    ).toBeTruthy();
  });

  it("on phones, puts Clone inside the ⋮ sheet with a generic sheet title and opens the Clone sheet when selected", async () => {
    // Narrower than `sm`, for the menu, Clone, and LayerDialog's own media query.
    vi.spyOn(window, "matchMedia").mockReturnValue({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    } as unknown as MediaQueryList);
    onTestFinished(() => {
      vi.restoreAllMocks();
    });
    await renderBlock({
      repo: async () => ({
        name: "site",
        remote: "https://example.com/site.git",
      }),
      defaultLocation: { repo: "site", file: "README.md" },
      onCreateToken: vi.fn(),
      onDeleteRepo: vi.fn(),
    });

    const header = document.querySelector<HTMLElement>(
      '[data-artifacts-part="repo-header"]',
    )!;
    // Standalone Clone button is desktop-only (`@max-[640px]/artifacts:hidden`).
    expect(
      within(header).getByRole("button", { name: "Clone" }).className,
    ).toContain("@max-[640px]/artifacts:hidden");

    fireEvent.click(
      within(header).getByRole("button", { name: "Repository actions" }),
    );
    // The ⋮ sheet uses a generic title instead of repeating the repo name.
    const sheet = await screen.findByRole("dialog", {
      name: "Repository actions",
    });
    expect(screen.queryByRole("dialog", { name: "site" })).toBeNull();
    expect(screen.queryByRole("menu")).toBeNull();
    const sheetButtons = within(sheet)
      .getAllByRole("button")
      .map((item) => item.textContent);
    expect(sheetButtons).toEqual(
      expect.arrayContaining([
        "Clone",
        expect.stringContaining("Copy path"),
        "Delete repository",
      ]),
    );

    // Selecting Clone closes the action sheet and opens the Clone sheet.
    fireEvent.click(within(sheet).getByRole("button", { name: "Clone" }));
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "Repository actions" }),
      ).toBeNull(),
    );
    expect(
      await screen.findByRole("dialog", { name: "Clone site" }),
    ).toBeTruthy();
  });

  it("on phones, omits Clone from the ⋮ sheet when onCreateToken is omitted", async () => {
    vi.spyOn(window, "matchMedia").mockReturnValue({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    } as unknown as MediaQueryList);
    onTestFinished(() => {
      vi.restoreAllMocks();
    });
    await renderBlock({
      repo: async () => ({
        name: "site",
        remote: "https://example.com/site.git",
      }),
      defaultLocation: { repo: "site", file: "README.md" },
      onDeleteRepo: vi.fn(),
    });

    const header = document.querySelector<HTMLElement>(
      '[data-artifacts-part="repo-header"]',
    )!;
    fireEvent.click(
      within(header).getByRole("button", { name: "Repository actions" }),
    );
    const sheet = await screen.findByRole("dialog", {
      name: "Repository actions",
    });
    expect(within(sheet).queryByRole("button", { name: "Clone" })).toBeNull();
    expect(
      within(sheet).getByRole("button", { name: "Delete repository" }),
    ).toBeTruthy();
  });

  it("keeps same-name repositories distinct without displaying scope in rows or actions", async () => {
    const repo = vi.fn(async ({ repo: name }: { repo: string }) => ({ name }));
    const remove = vi.fn(async () => {});
    await mount(
      <Artifacts
        namespace={["team-a", "team-b"]}
        repo={repo}
        onDeleteRepo={remove}
        repos={async () => ({
          items: [
            {
              namespace: "team-a",
              name: "docs",
              description: "Product guides",
            },
            { namespace: "team-b", name: "docs", description: "API reference" },
          ],
        })}
      />,
    );
    expect(document.body.textContent).not.toMatch(/team-a|team-b|namespace/i);
    fireEvent.click(screen.getByText("Product guides"));
    await waitFor(() =>
      expect(repo).toHaveBeenCalledWith(
        { namespace: "team-a", repo: "docs" },
        expect.anything(),
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "docs" }));
    const otherRepo = await screen.findByRole("menuitem", {
      name: "docs API reference",
    });
    expect(document.body.textContent).not.toMatch(/team-a|team-b|namespace/i);
    fireEvent.click(otherRepo);
    await waitFor(() =>
      expect(repo).toHaveBeenCalledWith(
        { namespace: "team-b", repo: "docs" },
        expect.anything(),
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Repository actions" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: /Delete/ }));
    const dialog = within(await screen.findByRole("alertdialog"));
    expect(document.body.textContent).not.toMatch(/team-a|team-b|namespace/i);
    fireEvent.change(dialog.getByRole("textbox"), {
      target: { value: "docs" },
    });
    fireEvent.click(dialog.getByRole("button", { name: "Delete repository" }));
    await waitFor(() =>
      expect(remove).toHaveBeenCalledWith("docs", {
        namespace: "team-b",
        repo: "docs",
      }),
    );
  });

  it.each(["empty", "import"] as const)(
    "uses the route's hidden scope to %s",
    async (mode) => {
      const create = vi.fn(async () => ({ name: "new-site" }));
      const change = vi.fn();
      await mount(
        <Artifacts
          namespace={["team-a", "team-b"]}
          onCreateRepo={create}
          onImportRepo={create}
          defaultLocation={{ view: "create", mode, namespace: "team-b" }}
          onLocationChange={change}
        />,
      );
      const form = within(screen.getByRole("dialog"));
      expect(form.queryByRole("combobox")).toBeNull();
      expect(document.body.textContent).not.toMatch(/team-a|team-b|namespace/i);
      if (mode === "import")
        fireEvent.change(form.getByRole("textbox", { name: /URL/ }), {
          target: { value: "https://example.test/demo.git" },
        });
      fireEvent.change(form.getByRole("textbox", { name: /^Name/ }), {
        target: { value: "new-site" },
      });
      fireEvent.click(
        form.getByRole("button", {
          name: mode === "import" ? "Import repository" : "Create repository",
        }),
      );
      await waitFor(() =>
        expect(create).toHaveBeenCalledWith(
          expect.objectContaining({ namespace: "team-b", mode }),
        ),
      );
      expect(change).toHaveBeenCalledWith(
        { repo: "new-site", namespace: "team-b" },
        { replace: false },
      );
    },
  );

  it("searches repository names across the configured namespaces and switches between them", async () => {
    const loadRepos = vi.fn(
      async ({
        namespaces,
        query,
      }: {
        namespaces: readonly string[];
        query: string;
      }) => ({
        items: namespaces
          .map((namespace) => ({
            name: `${namespace}-site`,
            namespace,
            last_push_at: null,
          }))
          .filter(({ name }) => name.includes(query)),
        hasMore: false,
      }),
    );
    const onLocationChange = vi.fn();
    await mount(
      <Artifacts
        namespace={["acme", "beta"]}
        repos={loadRepos}
        onLocationChange={onLocationChange}
      />,
    );
    expect(loadRepos).toHaveBeenCalledWith(
      { namespaces: ["acme", "beta"], query: "", offset: 0 },
      expect.anything(),
    );
    // Only the repository name and its metadata are displayed.
    expect(
      (await screen.findByText("acme-site")).closest("[data-artifacts-row]")
        ?.textContent,
    ).toMatch(/^acme-siteNo pushes yet/);

    // Filtering still passes the complete scope to the host loader.
    fireEvent.click(
      screen.getByRole("button", { name: "Search repositories" }),
    );
    fireEvent.change(
      screen.getByRole("searchbox", { name: "Search repositories" }),
      { target: { value: "bet" } },
    );
    await waitFor(() => expect(screen.queryByText("acme-site")).toBeNull());

    fireEvent.click(screen.getByText("beta-site"));
    expect(onLocationChange).toHaveBeenLastCalledWith(
      { namespace: "beta", repo: "beta-site" },
      { replace: false },
    );
    // The title omits the namespace. Navigation still preserves it.
    const header = { selector: '[data-artifacts-part="repo-header"] span' };
    expect(screen.queryByText("beta", header)).toBeNull();
    // The switcher lists every namespace's repos and opens one in another.
    fireEvent.click(screen.getByRole("button", { name: "beta-site" }));
    // The open repository isn't offered.
    expect(screen.queryByRole("menuitem", { name: /beta-site/ })).toBeNull();
    fireEvent.click(await screen.findByRole("menuitem", { name: /acme-site/ }));
    expect(onLocationChange).toHaveBeenLastCalledWith(
      { namespace: "acme", repo: "acme-site" },
      { replace: false },
    );
    expect(screen.queryByText("acme", header)).toBeNull();
    expect(screen.queryByText("beta", header)).toBeNull();
    // The crumb goes back to the one list.
    fireEvent.click(screen.getByTitle("Back to repositories"));
    expect(onLocationChange).toHaveBeenLastCalledWith(null, { replace: false });
    expect(formatLocation({ namespace: "beta", repo: "site" })).toBe(
      "ns=beta&repo=site",
    );
    expect(parseLocation("#ns=beta")).toBeNull();
  });

  it("opens a folder beside the tree, its README as the open file", async () => {
    const onLocationChange = vi.fn();
    await renderBlock({
      defaultLocation: { repo: "site" },
      paths: async () => ["src/index.ts", "README.md"],
      onLocationChange,
    });
    // The README shows in the file view, with Preview and Code.
    expect(screen.getByRole("heading", { name: "Site" })).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Preview" })).toBeTruthy();
    // The tree lists the entries and marks the README as showing.
    const fileTree = screen.getByRole("navigation", { name: "Files" });
    expect(
      within(fileTree).getByText("README.md").closest("[data-shown]"),
    ).toBeTruthy();
    expect(screen.queryByText("Add the site")).toBeNull();
    expect(onLocationChange).not.toHaveBeenCalled();
  });

  it("loads the repository switcher once across repeated opens", async () => {
    const list = vi.fn(async () => repos);
    await renderBlock({ defaultLocation: { repo: "site" }, repos: list });
    expect(list).not.toHaveBeenCalled();
    const trigger = screen.getByRole("button", { name: "site" });
    fireEvent.click(trigger);
    const item = await screen.findByRole("menuitem", { name: "agent" });
    fireEvent.keyDown(item, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    fireEvent.click(trigger);
    expect(await screen.findByRole("menuitem", { name: "agent" })).toBeTruthy();
    expect(list).toHaveBeenCalledOnce();
  });

  it("offers All repositories when the open repository is the only one loaded", async () => {
    await renderBlock({
      defaultLocation: { repo: "site" },
      repos: async () => ({ items: [repos.items[0]] }),
    });
    fireEvent.click(screen.getByRole("button", { name: "site" }));
    expect(
      await screen.findByRole("menuitem", { name: "All repositories" }),
    ).toBeTruthy();
    expect(screen.getAllByRole("menuitem")).toHaveLength(1);
  });

  it("defers a new revision's index while collapsed and lets the finder load it", async () => {
    const paths = vi.fn(async ({ ref }: { ref: string }) => [
      ref === "next" ? "new.txt" : "old.txt",
    ]);
    const view = (branch: string) => (
      <Artifacts
        location={{ repo: "site", ref: branch }}
        tree={async () => tree}
        paths={paths}
      />
    );
    const { rerender } = await mount(view("main"));
    fireEvent.click(
      screen.getByRole("button", { name: "Collapse file sidebar" }),
    );
    await rerender(view("next"));
    expect(paths).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole("button", { name: "Expand file sidebar" }),
    ).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Find a file by name" }),
    );
    fireEvent.change(
      screen.getByRole("searchbox", { name: "Find a file by name" }),
      {
        target: { value: "txt" },
      },
    );
    await screen.findByRole("button", { name: "new.txt" });
    expect(paths).toHaveBeenCalledTimes(2);
    expect(screen.queryByText("old.txt")).toBeNull();
    const toggle = screen.getByRole("button", { name: "Expand file sidebar" });
    fireEvent.click(toggle);
    expect(screen.getByRole("navigation", { name: "Files" })).toBeTruthy();
    expect(screen.getByRole<HTMLInputElement>("searchbox").value).toBe("txt");
    expect(paths).toHaveBeenCalledTimes(2);
  });

  it("switches files from the tree, keeping focus there", async () => {
    await mount(
      <Artifacts
        defaultLocation={{ repo: "site", file: "src/index.ts" }}
        paths={async () => ["src/index.ts", "src/app.ts", "README.md"]}
        file={({ path }) =>
          Promise.resolve({ path, file: { contents: `// ${path}` } })
        }
      />,
    );
    const fileTree = screen.getByRole("navigation", { name: "Files" });
    // The open file's folder starts open, with the file marked current.
    expect(
      within(fileTree)
        .getByRole("treeitem", { name: "src" })
        .getAttribute("aria-expanded"),
    ).toBe("true");
    const next = within(fileTree).getByText("app.ts").closest("button")!;
    next.focus();
    fireEvent.click(next);

    await waitFor(() =>
      expect(
        screen.getByRole("region", { name: "Contents of app.ts" }),
      ).toBeTruthy(),
    );
    expect(document.activeElement).toBe(
      within(fileTree).getByText("app.ts").closest("button"),
    );
  });

  it("caps long files in the default viewer", async () => {
    const contents = Array.from({ length: 6000 }, (_, i) => `line ${i}`).join(
      "\n",
    );
    await renderBlock({
      location: { repo: "site", file: "big.txt" },
      file: async () => ({ path: "big.txt", file: { contents } }),
    });
    expect(screen.queryByText("line 5999")).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: /Show all 6,?000 lines/ }),
    );
    expect(screen.getByText("line 5999")).toBeTruthy();
  });

  it("picks the most specific preview, and the later one on a tie", () => {
    expect(pick("a/package.json")).toBe("name");
    expect(pick("map.geo.json")).toBe("geo");
    expect(pick("data.json")).toBe("json2");
    expect(pick("notes.txt")).toBe("sniff");
    // A URL preview needs a URL, else the next match wins; text previews skip binary files.
    expect(pick("logo.png")).toBe("sniff");
    expect(pick("logo.png", { url: "/raw/logo.png" })).toBe("png");
    expect(pick("data.json", { isBinary: true })).toBeUndefined();
  });

  it("only predicts text tabs from names and extensions while a file loads", () => {
    const test = vi.fn(() => true);
    const rules = [
      { id: "json", match: { extensions: ["json"] } },
      { id: "name", match: { names: ["package.json"] } },
      { id: "image", match: { extensions: ["png"] }, needs: "url" as const },
      { id: "custom", match: { names: ["package.json"], test } },
    ];
    expect(findPreview(rules, "app/Package.JSON")?.id).toBe("name");
    expect(findPreview(rules, "app/data.json")?.id).toBe("json");
    expect(findPreview(rules, "app/logo.png")).toBeUndefined();
    expect(test).not.toHaveBeenCalled();
  });

  it("opens a previewed file on its Preview, with a switch to its Code", async () => {
    const onLocationChange = vi.fn();
    await renderBlock({
      defaultLocation: { repo: "site", file: "README.md" },
      onLocationChange,
    });
    expect(screen.getByRole("heading", { name: "Site" })).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Code" }));
    expect(screen.queryByRole("heading", { name: "Site" })).toBeNull();
    expect(screen.getByText("# Site")).toBeTruthy();
    expect(onLocationChange.mock.lastCall?.[0]).toMatchObject({
      file: "README.md",
      plain: true,
    });
    // An SVG previews from its text, in an image.
    cleanup();
    await renderBlock({
      location: { repo: "site", file: "dot.svg" },
      file: async () => ({ path: "dot.svg", file: { contents: "<svg/>" } }),
    });
    expect(screen.getByRole("img", { name: "dot.svg" })).toBeTruthy();
  });

  it("uses a local list of previews with HTML off by default", async () => {
    const custom = [
      {
        ...builtins.csv,
        render: ({ text }: { text: string }) => <p>mine: {text}</p>,
      },
      builtins.json,
    ];
    await openFile("a.csv", "a,b", custom);
    expect(screen.getByText("mine: a,b")).toBeTruthy();
    await openFile("tsconfig.jsonc", '{ "a": 1, // note\n }', custom);
    expect(screen.getByText("1 key")).toBeTruthy();
    await openFile("dot.svg", "<svg/>", custom);
    expect(screen.queryByRole("img")).toBeNull();
    expect(
      screen.getByRole("region", { name: "Contents of dot.svg" }).textContent,
    ).toContain("<svg/>");
    await openFile("index.html", "<h1>Hi</h1>");
    expect(screen.queryByTitle("index.html")).toBeNull();
    await openFile("index.html", "<h1>Hi</h1>", [builtins.html]);
    expect(screen.getByTitle("index.html").getAttribute("sandbox")).toBe("");
    await openFile("README.md", "# Site", []);
    expect(screen.queryByRole("tab", { name: "Preview" })).toBeNull();
  });

  it("shows unknown types as code, and adds a new type next to the built-ins", async () => {
    // No preview matches: code, with no Preview / Code switch.
    await openFile("notes.xyz", "plain words");
    expect(screen.queryByRole("tab", { name: "Preview" })).toBeNull();
    expect(screen.getByText("plain words")).toBeTruthy();
    // A new id with `match` and `render` opens on its preview, with a switch.
    const custom = [
      ...previews,
      {
        id: "mermaid",
        match: { extensions: ["mmd"] },
        label: "Diagram",
        render: ({ text }: { text: string }) => <p>diagram: {text}</p>,
      },
    ];
    await openFile("diagram.mmd", "graph TD", custom);
    expect(screen.getByText("diagram: graph TD")).toBeTruthy();
    expect(
      screen
        .getByRole("tab", { name: "Diagram" })
        .getAttribute("aria-selected"),
    ).toBe("true");
    expect(screen.getByRole("tab", { name: "Code" })).toBeTruthy();
    // The built-ins still apply.
    await openFile("a.csv", "a,b", custom);
    expect(screen.getByRole("table")).toBeTruthy();
  });

  it("asks before previewing past maxBytes, and caps a table's rows", async () => {
    const rows = Array.from({ length: 1002 }, (_, i) => `r${i}`).join("\n");
    await openFile("a.csv", rows, [{ ...builtins.csv, maxBytes: 8 }]);
    expect(screen.queryByRole("table")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Show anyway" }));
    expect(screen.getByRole("table")).toBeTruthy();
    expect(
      screen.getByText("Showing the first 1,000 of 1,001 rows"),
    ).toBeTruthy();
    expect(screen.getByText("Download")).toBeTruthy();
  });

  it("offers the entire file for a clipped JSON group, including nested arrays", async () => {
    const contents = JSON.stringify({
      orders: [...Array(1000).fill(1), "last item"],
    });
    await openFile("orders.json", contents);
    expect(
      screen.getByText("Showing the first 1,000 of 1,001 items"),
    ).toBeTruthy();
    expect(screen.queryByText(/last item/)).toBeNull();
    const objectURL = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:json");
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});
    onTestFinished(() => {
      objectURL.mockRestore();
      click.mockRestore();
    });
    fireEvent.click(screen.getByText("Download"));
    expect(click.mock.contexts[0]).toMatchObject({ download: "orders.json" });
    expect(await (objectURL.mock.calls[0]![0] as Blob).text()).toBe(contents);
    await openFile("exact.json", JSON.stringify(Array(1000).fill(1)));
    expect(screen.queryByText("Download")).toBeNull();
  });

  it("counts hidden entries across multiple JSON arrays and objects", async () => {
    const keys = Object.fromEntries(
      Array.from({ length: 1002 }, (_, i) => [i, 0]),
    );
    await openFile(
      "nested.json",
      JSON.stringify({ keys, values: Array(1001).fill(0) }),
    );
    expect(screen.getByText("3 entries hidden across groups")).toBeTruthy();
    expect(screen.getAllByText("Download")).toHaveLength(1);
  });

  it("makes every scroll container in text previews keyboard-focusable with a label", async () => {
    const wide = "x".repeat(200);
    const cases: [string, string][] = [
      ["wide.csv", `a,b,c\n${wide},${wide},${wide}`],
      ["wide.tsv", `a\tb\tc\n${wide}\t${wide}\t${wide}`],
      ["wide.json", JSON.stringify({ wide, nested: { wide } })],
      [
        "wide.md",
        `| a | b |\n| - | - |\n| ${wide} | ${wide} |\n\n\`\`\`\n${wide}\n\`\`\``,
      ],
      ["wide.txt", `export const wide = "${wide}";`],
      [
        "wide.diff",
        `--- a/a.ts\n+++ b/a.ts\n@@ -1 +1 @@\n-${wide}\n+${wide}!\n`,
      ],
    ];
    const missing: string[] = [];
    for (const [path, contents] of cases) {
      await openFile(path, contents);
      expect(
        screen.getAllByRole("region", { name: `Contents of ${path}` }),
        `${path} contents region`,
      ).toHaveLength(1);
      const view = document.querySelector('[data-artifacts-part="file-view"]')!;
      const panes = [...view.querySelectorAll("*")].filter((el) =>
        /\boverflow(?:-[xy])?-auto\b/.test(el.getAttribute("class") ?? ""),
      );
      expect(panes.length, `${path} scroll panes`).toBeGreaterThan(0);
      for (const pane of panes) {
        const tag = pane.tagName.toLowerCase();
        if (pane.getAttribute("tabindex") !== "0") {
          missing.push(`${path} <${tag}> missing tabIndex=0`);
        }
        const labelledBy = pane.getAttribute("aria-labelledby");
        const name =
          pane.getAttribute("aria-label")?.trim() ||
          (labelledBy
            ? document.getElementById(labelledBy)?.textContent?.trim()
            : "");
        if (!name) {
          missing.push(`${path} <${tag}> missing accessible name`);
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it.each(["metadata", "header", "body"])(
    "enforces the PDF preview limit using %s",
    async (source) => {
      const limit = 50 * 1024 * 1024;
      const cancel = vi.fn();
      // Reuse a small chunk to exercise a large response without allocating it.
      const chunk = new Uint8Array(1024 * 1024);
      const request = vi.fn(
        async () =>
          new Response(
            source === "body"
              ? new ReadableStream({
                  pull(controller) {
                    controller.enqueue(chunk);
                  },
                  cancel,
                })
              : "%PDF-1.7",
            {
              headers: {
                "Content-Length": String(source === "header" ? limit + 1 : 8),
              },
            },
          ),
      );
      vi.stubGlobal("fetch", request);
      onTestFinished(() => {
        vi.unstubAllGlobals();
      });
      await renderBlock({
        location: { repo: "site", file: "guide.pdf" },
        file: async ({ path }) => ({
          path,
          size: source === "metadata" ? limit + 1 : limit,
          isBinary: true,
          file: { contents: "" },
          url: "/raw/guide.pdf",
        }),
      });
      expect(request).toHaveBeenCalledTimes(source === "metadata" ? 0 : 1);
      expect(await screen.findByText("PDF too large to preview")).toBeTruthy();
      expect(screen.queryByText("Show anyway")).toBeNull();
      expect(screen.getByText("Download")).toBeTruthy();
      if (source === "body") expect(cancel).toHaveBeenCalledOnce();
    },
  );

  it.each([0, 1, 41])(
    "shows all %i files changed by a commit",
    async (count) => {
      const files = Array.from({ length: count }, (_, i) => ({
        path: `file-${i}.ts`,
        status: "added" as const,
      }));
      await renderBlock({
        location: { repo: "site", tab: "commits", commit: commit("a").hash },
        commit: async () => ({ commit: commit("a"), files }),
      });
      const heading = count === 1 ? "1 file changed" : `${count} files changed`;
      const section = within(screen.getByRole("region", { name: heading }));
      expect(section.getByText(heading)).toBeTruthy();
      expect(section.queryAllByRole("listitem")).toHaveLength(count);
      if (count === 0) {
        expect(section.getByText("This commit changed no files.")).toBeTruthy();
      } else {
        expect(section.getByText(`file-${count - 1}.ts`)).toBeTruthy();
      }
    },
  );

  it("shows a browse-files fallback when commit.files is omitted", async () => {
    const target = commit("a");
    const onLocationChange = vi.fn();
    await renderBlock({
      location: { repo: "site", tab: "commits", commit: target.hash },
      commit: async () => ({ commit: target }),
      onLocationChange,
    });
    const section = within(
      screen.getByRole("region", {
        name: ARTIFACTS_DEFAULT_LABELS.tooManyFilesChanged,
      }),
    );
    expect(
      section.getByText(ARTIFACTS_DEFAULT_LABELS.tooManyFilesChanged),
    ).toBeTruthy();
    expect(screen.queryByText("0 files changed")).toBeNull();
    expect(
      screen.queryByText(ARTIFACTS_DEFAULT_LABELS.noFilesChanged),
    ).toBeNull();
    fireEvent.click(
      section.getByRole("button", {
        name: ARTIFACTS_DEFAULT_LABELS.browseFilesAt(target.hash.slice(0, 7)),
      }),
    );
    expect(onLocationChange).toHaveBeenCalledWith(
      expect.objectContaining({ repo: "site", ref: target.hash }),
      { replace: false },
    );
  });

  it("never calls a truncated commit file list complete or empty", async () => {
    const target = commit("a");
    const location = {
      repo: "site",
      tab: "commits" as const,
      commit: target.hash,
    };
    await renderBlock({
      location,
      commit: async () => ({ commit: target, files: [], truncated: true }),
    });
    expect(
      screen.getByRole("region", {
        name: "Too many changed files to list here",
      }),
    ).toBeTruthy();
    expect(screen.queryByText("0 files changed")).toBeNull();
    expect(screen.queryByText("This commit changed no files.")).toBeNull();

    cleanup();
    await renderBlock({
      location,
      commit: async () => ({
        commit: target,
        files: [{ path: "a.ts", status: "added" }],
        truncated: true,
        omittedFiles: 4,
      }),
    });
    const section = within(
      screen.getByRole("region", { name: "5 files changed" }),
    );
    expect(section.getByText("a.ts")).toBeTruthy();
    expect(
      section.getByText("Showing 1 changed files. 4 more were left out."),
    ).toBeTruthy();
  });

  it("numbers the unchanged lines after the last change on both sides", async () => {
    await renderBlock({
      location: { repo: "site", tab: "commits", commit: commit("a").hash },
      commitDiff: async () => ({
        commit: commit("a"),
        files: [
          {
            path: "list.txt",
            status: "modified",
            kind: "text",
            additions: 1,
            deletions: 0,
            patch:
              "--- a/list.txt\n+++ b/list.txt\n@@ -1,3 +1,4 @@\n+x\n a\n b\n c\n",
            oldFile: { contents: "a\nb\nc\nd\ne\n" },
            newFile: { contents: "x\na\nb\nc\nd\ne\n" },
          },
        ],
      }),
    });
    const before = await screen.findByRole("group", {
      name: "list.txt before",
    });
    const after = screen.getByRole("group", { name: "list.txt after" });
    // Old line 5 is new line 6: the added line shifts everything after it.
    expect(before.textContent).toContain("5e");
    expect(after.textContent).toContain("6e");
    fireEvent.click(screen.getByRole("button", { name: "Diff options" }));
    fireEvent.click(
      await screen.findByRole("menuitemradio", { name: "Unified" }),
    );
    const lines = screen.getByRole("group", {
      name: "Changes to list.txt",
    });
    expect(lines.textContent).toContain("56e");
  });

  it("shows a commit's diffs with commitDiff", async () => {
    const target = commit("a");
    await renderBlock({
      location: { repo: "site", tab: "commits", commit: target.hash },
      commit: async () => ({ commit: target }),
      commitDiff: async () => ({
        commit: target,
        parent: null,
        files: [
          {
            path: "src/a.ts",
            status: "modified",
            kind: "text",
            additions: 1,
            deletions: 1,
            patch:
              "diff --git a/src/a.ts b/src/a.ts\n--- a/src/a.ts\n+++ b/src/a.ts\n@@ -1 +1 @@\n-old line\n+new line\n",
          },
        ],
      }),
    });
    const section = within(
      await screen.findByRole("region", { name: "Changed files" }),
    );
    expect(section.getByText("1 file changed")).toBeTruthy();
    fireEvent.click(section.getByRole("button", { name: "Diff options" }));
    expect(
      (
        await screen.findByRole("menuitemradio", { name: "Split" })
      ).getAttribute("aria-checked"),
    ).toBe("true");
    // Collapse all and Expand all live in the Diff options menu.
    fireEvent.click(screen.getByRole("menuitem", { name: "Collapse all" }));
    expect(section.queryByRole("group", { name: "a.ts before" })).toBeNull();
    fireEvent.click(section.getByRole("button", { name: "Diff options" }));
    fireEvent.click(
      await screen.findByRole("menuitem", { name: "Expand all" }),
    );
    // Word highlights split the line into several elements.
    expect(
      section.getByRole("group", { name: "a.ts before" }).textContent,
    ).toContain("old line");
    expect(
      section.getByRole("group", { name: "a.ts after" }).textContent,
    ).toContain("new line");
    expect(
      screen.queryByText("Too many changed files to list here"),
    ).toBeNull();
  });

  it("previews .diff and .patch files as diffs, and headers alone as code", async () => {
    const patch =
      "--- a/src/a.ts\n+++ b/src/a.ts\n@@ -1,2 +1,2 @@\n keep\n-old line\n+new line\n";
    await openFile("fix.patch", patch);
    const view = document.querySelector('[data-artifacts-part="file-view"]')!;
    expect(view.getAttribute("data-preview")).toBe("diff");
    expect(view.textContent).toContain("new line");
    expect(
      screen.getAllByRole("region", { name: "Contents of fix.patch" }),
    ).toHaveLength(1);

    await openFile("empty.diff", "--- a/src/a.ts\n+++ b/src/a.ts\n");
    expect(
      document
        .querySelector('[data-artifacts-part="file-view"]')!
        .getAttribute("data-view"),
    ).toBe("code");
  });

  it("compares two revisions only with a compare loader", async () => {
    await renderBlock({ location: { repo: "site" } });
    expect(screen.queryByRole("tab", { name: "Compare" })).toBeNull();

    cleanup();
    const compare = vi.fn(async () => ({
      base: commit("a"),
      head: commit("b"),
      commits: [commit("b")],
      files: [
        {
          path: "b.ts",
          status: "added" as const,
          kind: "text" as const,
          additions: 1,
          deletions: 0,
          patch: "--- /dev/null\n+++ b/b.ts\n@@ -0,0 +1 @@\n+added line\n",
        },
      ],
    }));
    await renderBlock({
      location: { repo: "site", tab: "compare", head: "feature/gift-cards" },
      compare,
    });
    expect(compare).toHaveBeenCalledWith(
      expect.objectContaining({
        base: "",
        head: "feature/gift-cards",
        mode: "branch",
      }),
      expect.anything(),
    );
    expect(
      screen.getByRole("tab", { name: "Compare", selected: true }),
    ).toBeTruthy();
    // Compare sits before Commits in the repository tab bar.
    const repoTabs = within(
      document.querySelector('[data-artifacts-part="repo-tabs"]')!,
    )
      .getAllByRole("tab")
      .map((el) => el.textContent?.trim());
    expect(repoTabs).toEqual(["Files", "Compare", "Commits"]);
    const comparePanel = document.querySelector<HTMLElement>(
      '[data-artifacts-part="compare"]',
    )!;
    expect(within(comparePanel).queryByText("Base")).toBeNull();
    expect(within(comparePanel).queryByText("Compare")).toBeNull();
    expect(screen.getByRole("combobox", { name: "Base" })).toBeTruthy();
    const headPicker = screen.getByRole("combobox", { name: "Compare" });
    expect(headPicker.textContent).toBe("feature/gift-cards");
    expect(
      headPicker.querySelector('[data-artifacts-part="short-filename"]'),
    ).toBeNull();
    expect(
      screen.queryByRole("tab", { name: "Since they diverged" }),
    ).toBeNull();
    expect(screen.queryByRole("tab", { name: "Direct" })).toBeNull();
    expect(await screen.findByText("added line")).toBeTruthy();
    // Single consolidated toolbar above the diff browser (none inside diff-list).
    expect(
      document.querySelectorAll('[data-artifacts-part="diff-toolbar"]'),
    ).toHaveLength(1);
    expect(
      document
        .querySelector('[data-artifacts-part="diff-list"]')!
        .querySelector('[data-artifacts-part="diff-toolbar"]'),
    ).toBeNull();
    // Split empty filler cell uses a seamless 10×10px 45-degree hatch (divides 20px rows evenly).
    const filler = document.querySelector<HTMLElement>("[data-diff-empty]")!;
    expect(filler).toBeTruthy();
    expect(filler.style.backgroundImage).toContain("linear-gradient(-45deg");
    expect(filler.style.backgroundSize).toBe("10px 10px");
    fireEvent.click(screen.getByRole("tab", { name: /Commits\s*1/ }));
    expect(screen.queryByRole("button", { name: "Diff options" })).toBeNull();
    expect(
      within(screen.getByRole("region", { name: "1 commit" })).getByText(
        "Commit b",
      ),
    ).toBeTruthy();

    // The SDK rejects a compare in an empty repository: not an error.
    cleanup();
    await renderBlock({
      location: { repo: "site", tab: "compare", head: "feature" },
      compare: async () => {
        throw namedError("ArtifactsNotFoundError", "Nothing to compare");
      },
    });
    expect(await screen.findByText("Nothing to compare")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("focuses the repository heading when entering from the list", async () => {
    await renderBlock();
    fireEvent.click(screen.getByRole("button", { name: /site/ }));
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole("heading", { name: "site" }),
      ),
    );
  });

  it("keeps the create form in the location", () => {
    const location = { view: "create" as const, mode: "import" as const };
    expect(formatLocation(location)).toBe("view=create&mode=import");
    expect(parseLocation("?view=create&mode=import")).toEqual(location);
  });

  it("puts the token in git's one-off header only when given, and uses $ARTIFACTS_TOKEN otherwise", () => {
    const withToken = defaultCloneCommands({
      repo: { name: "site" },
      remote: "https://x.artifacts.cloudflare.net/git/site.git",
      token: {
        plaintext: "art_secret",
        scope: "read",
        expires_at: "2026-01-01T00:00:00Z",
      },
    });
    expect(withToken.git).toContain(
      "http.https://x.artifacts.cloudflare.net/.extraHeader=Authorization: Bearer art_secret",
    );

    const withoutToken = defaultCloneCommands({
      repo: { name: "site" },
      remote: "https://x.artifacts.cloudflare.net/git/site.git",
    });
    expect(withoutToken.git).toBe(
      `git -c 'http.https://x.artifacts.cloudflare.net/.extraHeader=Authorization: Bearer '"$ARTIFACTS_TOKEN" clone 'https://x.artifacts.cloudflare.net/git/site.git'`,
    );
    expect(withoutToken.git).not.toContain("art_secret");

    // Hostile origin characters stay inside single quotes so the shell never expands them.
    const hostile = defaultCloneCommands({
      repo: { name: "site" },
      remote: "https://$(id).example.com/git/site.git",
    });
    expect(hostile.git).toContain(
      `'http.https://$(id).example.com/.extraHeader=Authorization: Bearer '"$ARTIFACTS_TOKEN"`,
    );
  });

  it("hides Clone when onCreateToken is omitted", async () => {
    await renderBlock({
      repo: async () => ({
        name: "site",
        remote: "https://x.artifacts.cloudflare.net/git/site.git",
      }),
      defaultLocation: { repo: "site" },
    });

    expect(screen.queryByRole("button", { name: "Clone" })).toBeNull();
  });

  it("mints a write token with allowWriteTokens, renders no scope toggle or arrow, copies Git URL via ClipboardText, reuses while open, and never renders plaintext", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    const onCreateToken = vi.fn().mockResolvedValueOnce({
      plaintext: "art_write_secret",
      scope: "write" as const,
      expires_at: new Date(Date.now() + 3600_000).toISOString(),
    });

    await renderBlock({
      namespace: "acme",
      repo: async () => ({
        name: "site",
        remote: "https://x.artifacts.cloudflare.net/git/site.git",
      }),
      defaultLocation: { repo: "site" },
      onCreateToken,
      allowWriteTokens: true,
    });

    fireEvent.click(screen.getByRole("button", { name: "Clone" }));
    const copyCommand = await screen.findByRole("button", {
      name: "Copy clone command",
    });

    expect(document.querySelector('[data-kumo-part="arrow"]')).toBeNull();
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(
      screen.getByText(
        "Copying creates a temporary read\u2011write token for this repository.",
      ),
    ).toBeTruthy();
    expect(screen.getByText("Git URL")).toBeTruthy();

    fireEvent.click(copyCommand);
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(
        expect.stringContaining("Authorization: Bearer art_write_secret"),
      );
      const live = screen.getByText(/^Copied · works until .+$/);
      expect(live.tagName).toBe("OUTPUT");
      expect(live.getAttribute("aria-live")).toBe("polite");
    });
    expect(onCreateToken).toHaveBeenCalledTimes(1);
    expect(onCreateToken).toHaveBeenLastCalledWith("write", {
      namespace: "acme",
      repo: "site",
    });
    expect(document.body.textContent).not.toContain("art_write_secret");

    // Copying again while the popover stays open reuses the token.
    fireEvent.click(copyCommand);
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(2));
    expect(onCreateToken).toHaveBeenCalledTimes(1);

    // Kumo ClipboardText copies the Git URL underneath.
    fireEvent.click(screen.getByRole("button", { name: "Copy Git URL" }));
    await waitFor(() =>
      expect(writeText).toHaveBeenLastCalledWith(
        "https://x.artifacts.cloudflare.net/git/site.git",
      ),
    );
  });

  it("mints a read token and renders no toggle without allowWriteTokens", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    const onCreateToken = vi.fn().mockResolvedValue({
      plaintext: "art_readonly_secret",
      scope: "read" as const,
      expires_at: new Date(Date.now() + 3600_000).toISOString(),
    });

    await renderBlock({
      namespace: "acme",
      repo: async () => ({
        name: "site",
        remote: "https://x.artifacts.cloudflare.net/git/site.git",
      }),
      defaultLocation: { repo: "site" },
      onCreateToken,
    });

    fireEvent.click(screen.getByRole("button", { name: "Clone" }));
    const copyCommand = await screen.findByRole("button", {
      name: "Copy clone command",
    });

    expect(screen.queryByRole("checkbox")).toBeNull();

    fireEvent.click(copyCommand);
    await waitFor(() => {
      expect(onCreateToken).toHaveBeenCalledWith("read", {
        namespace: "acme",
        repo: "site",
      });
      expect(writeText).toHaveBeenCalledWith(
        expect.stringContaining("Authorization: Bearer art_readonly_secret"),
      );
    });
    expect(document.body.textContent).not.toContain("art_readonly_secret");
  });

  it("shows a danger banner with Try again on mint error while Git URL still works", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    const onCreateToken = vi
      .fn()
      .mockRejectedValueOnce(new Error("Token limit reached"))
      .mockResolvedValueOnce({
        plaintext: "art_retry_secret",
        scope: "read" as const,
        expires_at: new Date(Date.now() + 3600_000).toISOString(),
      });

    await renderBlock({
      repo: async () => ({
        name: "site",
        remote: "https://x.artifacts.cloudflare.net/git/site.git",
      }),
      defaultLocation: { repo: "site" },
      onCreateToken,
    });

    fireEvent.click(screen.getByRole("button", { name: "Clone" }));
    fireEvent.click(
      await screen.findByRole("button", {
        name: "Copy clone command",
      }),
    );

    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByText(ARTIFACTS_DEFAULT_LABELS.tokenFailed)).toBeTruthy();
    const retry = screen.getByRole("button", { name: "Try again" });
    expect(retry).toBeTruthy();

    // Git URL ClipboardText still works while the primary CTA is in error.
    fireEvent.click(screen.getByRole("button", { name: "Copy Git URL" }));
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith(
        "https://x.artifacts.cloudflare.net/git/site.git",
      ),
    );

    // Retrying mints and copies cleanly.
    fireEvent.click(retry);
    await waitFor(() => {
      expect(writeText).toHaveBeenLastCalledWith(
        expect.stringContaining("Authorization: Bearer art_retry_secret"),
      );
    });
    expect(screen.queryByText(ARTIFACTS_DEFAULT_LABELS.tokenFailed)).toBeNull();
  });

  it("shows initials and marks [bot] authors as agents, with no props", async () => {
    await renderBlock({
      location: { repo: "site", tab: "commits" },
      commits: async () => ({
        items: [
          ...commits.items,
          {
            hash: "b".repeat(40),
            message: "Bump deps",
            author: { name: "deps[bot]", email: "deps[bot]@example.com" },
            committedAt: "2026-01-02T00:00:00Z",
          },
        ],
      }),
    });
    expect(screen.getByText("M")).toBeTruthy();
    expect(
      screen
        .getByText("M")
        .parentElement!.querySelector("[data-artifacts-agent]"),
    ).toBeNull();
    const bot = screen.getByText("deps[bot]").parentElement!;
    expect(within(bot).getByText("D")).toBeTruthy();
    expect(within(bot).getByText("Agent").textContent).toBe("·Agent");
    expect(bot.querySelector("svg")).toBeNull();
  });

  it("asks loadAuthors once for the people getAuthor left open, and keeps the answers", async () => {
    const devon = { name: "Devon Park", email: "devon@example.com" };
    const loadAuthors = vi.fn().mockResolvedValue({
      "maya@example.com": { name: "Maya C.", href: "/people/maya" },
    });
    function Block() {
      const [location, setLocation] = useState<ArtifactsLocation | null>({
        repo: "site",
        tab: "commits",
      });
      return (
        <AuthorDirectory.Provider
          value={{
            loadAuthors,
            getAuthor: (person) =>
              person.email === devon.email ? { agent: true } : undefined,
          }}
        >
          <Artifacts
            tree={async () => tree}
            commits={async () => ({
              items: [
                ...commits.items,
                { ...commits.items[0]!, hash: "b".repeat(40) },
                {
                  ...commits.items[0]!,
                  hash: "c".repeat(40),
                  author: devon,
                },
              ],
            })}
            location={location}
            onLocationChange={setLocation}
          />
        </AuthorDirectory.Provider>
      );
    }
    await mount(<Block />);

    const link = await screen.findAllByRole("link", { name: "Maya C." });
    expect(link[0]!.getAttribute("href")).toBe("/people/maya");
    // One call for the whole list; Devon was settled by getAuthor.
    expect(loadAuthors).toHaveBeenCalledTimes(1);
    expect(loadAuthors).toHaveBeenCalledWith(
      { people: [commits.items[0]!.author] },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );

    // Returning to the commit list uses the same cached answer.
    fireEvent.click(screen.getByRole("tab", { name: /Files/ }));
    fireEvent.click(screen.getByRole("tab", { name: /Commits/ }));
    expect(
      (
        await screen.findAllByRole("link", { name: "Maya C." })
      )[0]!.getAttribute("href"),
    ).toBe("/people/maya");
    expect(loadAuthors).toHaveBeenCalledTimes(1);
  });

  it("runs a link's own handler, then the block's", async () => {
    const track = vi.fn();
    const onLocationChange = vi.fn();
    await mount(
      <Fixture repos={async () => repos} onLocationChange={onLocationChange}>
        <ArtifactsLink to={{ repo: "site" }} onClick={track}>
          Open
        </ArtifactsLink>
      </Fixture>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    expect(track).toHaveBeenCalled();
    expect(onLocationChange).toHaveBeenCalledWith(
      { repo: "site" },
      { replace: false },
    );
  });

  it("asks before previewing a README past maxBytes", async () => {
    await mount(
      <FilePreviews.Provider value={[{ ...builtins.markdown, maxBytes: 8 }]}>
        <Artifacts
          location={{ repo: "site" }}
          tree={async () => tree}
          file={async () => ({
            path: "README.md",
            file: { contents: "# Large README" },
          })}
        />
      </FilePreviews.Provider>,
    );
    const readme = document.querySelector<HTMLElement>(
      '[data-artifacts-part="file-view"]',
    )!;
    expect(
      within(readme).queryByRole("heading", { name: "Large README" }),
    ).toBeNull();
    fireEvent.click(
      within(readme).getByRole("button", { name: "Show anyway" }),
    );
    expect(
      within(readme).getByRole("heading", { name: "Large README" }),
    ).toBeTruthy();
  });

  it("marks the open file's tree row aria-current with several namespaces", async () => {
    await renderBlock({
      namespace: ["acme-agents", "acme-sites"],
      location: { namespace: "acme-sites", repo: "site", file: "README.md" },
      paths: async () => ["src/index.ts", "README.md"],
    });
    const treeNav = screen.getByRole("navigation", { name: "Files" });
    const currentRow = within(treeNav).getByRole("treeitem", {
      name: "README.md",
    });
    expect(currentRow.getAttribute("aria-current")).toBe("page");
  });

  it("ignores Enter on an empty phone file sheet search and drops stale recent files", async () => {
    const onLocationChange = vi.fn();
    function SheetHarness() {
      const [location, setLocation] = useState<ArtifactsLocation | null>({
        repo: "site",
        file: "old.ts",
      });
      const [branchPaths, setBranchPaths] = useState([
        "old.ts",
        "src/index.ts",
        "README.md",
      ]);
      return (
        <>
          <button
            type="button"
            onClick={() => {
              setBranchPaths(["src/index.ts", "README.md"]);
              setLocation({ repo: "site", ref: "other", file: "README.md" });
            }}
          >
            Switch branch
          </button>
          <Fixture
            tree={async () => tree}
            commits={async () => commits}
            paths={async () => branchPaths}
            file={async () => file}
            location={location}
            onLocationChange={(next) => {
              onLocationChange(next);
              setLocation(next);
            }}
          >
            <ArtifactsFileSheet />
          </Fixture>
        </>
      );
    }
    await mount(<SheetHarness />);
    // Switch branch so `old.ts` is in recentFiles but absent from `paths`.
    fireEvent.click(screen.getByRole("button", { name: "Switch branch" }));
    fireEvent.click(screen.getByRole("button", { name: /README\.md/ }));
    const dialog = screen.getByRole("dialog");
    await within(dialog).findByText("src");
    expect(within(dialog).queryByText("old.ts")).toBeNull();

    // Pressing Enter with an empty search box does nothing.
    const search = within(dialog).getByLabelText("Find a file by name");
    fireEvent.keyDown(search, { key: "Enter" });
    expect(onLocationChange).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeTruthy();

    // Typing a query and pressing Enter opens the first match.
    fireEvent.change(search, { target: { value: "index" } });
    fireEvent.keyDown(search, { key: "Enter" });
    expect(onLocationChange).toHaveBeenCalledWith({
      repo: "site",
      ref: "other",
      file: "src/index.ts",
    });
  });

  it("handles location transitioning between a repo and null without hooks-order errors", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const view = (location: ArtifactsLocation | null) => (
        <Fixture
          tree={async () => tree}
          commits={async () => commits}
          paths={async () => ["README.md", "src/index.ts"]}
          file={async () => file}
          location={location}
        >
          <ArtifactsFileSheet />
        </Fixture>
      );
      const { rerender } = await mount(
        view({ repo: "site", file: "README.md" }),
      );
      fireEvent.click(screen.getByRole("button", { name: /README\.md/ }));
      const dialog = await screen.findByRole("dialog");
      await within(dialog).findByText("src");

      // Transition to null location while open, then back to the repo location.
      await rerender(view(null));
      expect(screen.queryByRole("dialog")).toBeNull();
      await rerender(view({ repo: "site", file: "README.md" }));
      fireEvent.click(screen.getByRole("button", { name: /README\.md/ }));
      const reopened = await screen.findByRole("dialog");
      await within(reopened).findByText("src");
      expect(errorSpy).not.toHaveBeenCalled();
    } finally {
      errorSpy.mockRestore();
    }
  });

  describe("data", () => {
    /** Exposes the root's `refresh` to the test. */
    let refresh: () => void;
    function RefreshHandle() {
      refresh = useArtifacts().refresh;
      return null;
    }
    it("doesn't resurrect a previous namespace when returning during a slow read", async () => {
      let finish!: (file: ArtifactsFile) => void;
      const load = vi
        .fn()
        .mockResolvedValueOnce({
          path: "notes.txt",
          file: { contents: "First alpha" },
        })
        .mockImplementationOnce(
          () =>
            new Promise<ArtifactsFile>((resolve) => {
              finish = resolve;
            }),
        )
        .mockResolvedValueOnce({
          path: "notes.txt",
          file: { contents: "Updated alpha" },
        });
      const view = (namespace: string) => (
        <Artifacts
          namespace={["alpha", "beta"]}
          location={{ namespace, repo: "site", file: "notes.txt" }}
          file={load}
        />
      );
      const { rerender } = await mount(view("alpha"));
      expect(screen.getByText("First alpha")).toBeTruthy();
      await rerender(view("beta"));
      expect(screen.queryByText("First alpha")).toBeNull();
      await rerender(view("alpha"));
      await act(async () =>
        finish({ path: "notes.txt", file: { contents: "Late beta" } }),
      );
      expect(screen.queryByText("Late beta")).toBeNull();
      expect(screen.getByText("Updated alpha")).toBeTruthy();
    });

    it("resumes an interrupted continuation after the Tokens tab without dropping loaded history", async () => {
      let finish!: (page: typeof commits) => void;
      const load = vi
        .fn()
        .mockResolvedValueOnce({
          items: [commit("a")],
          hasMore: true,
          cursor: "first",
        })
        .mockResolvedValueOnce({
          items: [commit("b")],
          hasMore: true,
          cursor: "second",
        })
        .mockImplementationOnce(
          () =>
            new Promise<typeof commits>((resolve) => {
              finish = resolve;
            }),
        )
        .mockResolvedValueOnce({ items: [commit("c")], hasMore: false });
      const view = (tab: "commits" | "tokens") => (
        <Artifacts
          location={{ repo: "site", tab }}
          commits={load}
          tokens={async () => ({ items: [] })}
        />
      );
      const { rerender } = await mount(view("commits"));
      fireEvent.click(screen.getByText("Load more"));
      await screen.findByText("Commit b");
      fireEvent.click(screen.getByText("Load more"));
      await rerender(view("tokens"));
      expect(load.mock.calls[2]![1].signal.aborted).toBe(true);
      await rerender(view("commits"));
      await act(async () => finish(commits));
      expect(load).toHaveBeenLastCalledWith(
        expect.objectContaining({
          ref: commit("a").hash,
          offset: 2,
          cursor: "second",
        }),
        expect.anything(),
      );
      for (const id of ["a", "b", "c"])
        expect(screen.getByText("Commit " + id)).toBeTruthy();
      expect(screen.queryByText("Add the site")).toBeNull();
    });

    it("keeps the original history ref, raw offset and cursor together across a push", async () => {
      const load = vi
        .fn()
        .mockResolvedValueOnce({
          items: [commit("a"), commit("b")],
          hasMore: true,
        })
        .mockResolvedValueOnce({
          items: [commit("c"), commit("d")],
          hasMore: true,
          cursor: "older",
        })
        .mockResolvedValueOnce({
          items: [commit("e"), commit("a")],
          hasMore: true,
          cursor: "fresh",
        })
        .mockResolvedValueOnce({ items: [commit("f")], hasMore: false });
      await mount(
        <Fixture location={{ repo: "site", tab: "commits" }} commits={load}>
          <ArtifactsLayout />
          <RefreshHandle />
        </Fixture>,
      );
      fireEvent.click(screen.getByText("Load more"));
      await screen.findByText("Commit d");
      await act(async () => refresh());
      expect(screen.getByText("Commit e")).toBeTruthy();
      fireEvent.click(screen.getByText("Load more"));
      await screen.findByText("Commit f");
      expect(load).toHaveBeenLastCalledWith(
        expect.objectContaining({
          ref: commit("a").hash,
          offset: 4,
          cursor: "older",
        }),
        expect.anything(),
      );
      expect(
        screen.getAllByText(/^Commit [a-f]$/).map((node) => node.textContent),
      ).toEqual(["e", "a", "b", "c", "d", "f"].map((id) => "Commit " + id));
    });

    it("accepts an authoritative empty refresh after loading multiple pages", async () => {
      const load = vi
        .fn()
        .mockResolvedValueOnce({ items: [commit("a")], hasMore: true })
        .mockResolvedValueOnce({ items: [commit("b")], hasMore: false })
        .mockResolvedValueOnce({ items: [], hasMore: false });
      await mount(
        <Fixture location={{ repo: "site", tab: "commits" }} commits={load}>
          <ArtifactsLayout />
          <RefreshHandle />
        </Fixture>,
      );
      fireEvent.click(screen.getByText("Load more"));
      await screen.findByText("Commit b");
      await act(async () => refresh());
      expect(screen.queryAllByText(/^Commit [ab]$/)).toHaveLength(0);
    });

    const activeToken = {
      id: "alpha-token",
      scope: "read",
      state: "active",
      created_at: "2026-01-01",
      expires_at: "2028-01-01",
    } as const;
    it("shows all tokens with active ones first and reorders the list after revocation", async () => {
      const tokens = [
        {
          ...activeToken,
          id: "expired-token",
          state: "expired",
          created_at: "2026-01-02",
        },
        activeToken,
        {
          ...activeToken,
          id: "revoked-token",
          state: "revoked",
          created_at: "2026-01-04",
        },
        { ...activeToken, id: "new-token", created_at: "2026-01-03" },
      ] as const;
      await mount(
        <Artifacts
          location={{ repo: "site", tab: "tokens" }}
          tokens={async () => ({ items: tokens })}
          onRevokeToken={vi.fn()}
        />,
      );
      expect(shownTokenIds()).toEqual([
        "new-token",
        "alpha-token",
        "revoked-token",
        "expired-token",
      ]);
      expect(screen.getAllByText("Revoke")).toHaveLength(2);
      fireEvent.click(
        screen.getByRole("button", { name: "Revoke token new-token" }),
      );
      fireEvent.click(screen.getByText("Revoke token"));
      await waitFor(() =>
        expect(screen.queryByText("Revoke token")).toBeNull(),
      );
      expect(screen.getAllByText("Revoke")).toHaveLength(1);
      expect(shownTokenIds()).toEqual([
        "alpha-token",
        "revoked-token",
        "new-token",
        "expired-token",
      ]);
    });

    it("does not offer to revoke an already revoked token if reloading fails", async () => {
      const load = vi
        .fn()
        .mockResolvedValueOnce({ items: [activeToken] })
        .mockRejectedValueOnce(new Error("Refresh failed"))
        .mockResolvedValueOnce({
          items: [{ ...activeToken, state: "revoked" }],
        });
      const revoke = vi.fn().mockResolvedValue(undefined);
      await mount(
        <Artifacts
          location={{ repo: "site", tab: "tokens" }}
          tokens={load}
          onRevokeToken={revoke}
        />,
      );
      fireEvent.click(screen.getByText("Revoke"));
      fireEvent.click(screen.getByText("Revoke token"));
      await screen.findByText("Refresh failed");
      expect(screen.queryByText("Revoke")).toBeNull();
      expect(screen.getByText("Revoked")).toBeTruthy();
      expect(screen.getByText(activeToken.id)).toBeTruthy();
      fireEvent.click(screen.getByText("Try again"));
      await waitFor(() =>
        expect(screen.queryByText("Refresh failed")).toBeNull(),
      );
      expect(revoke).toHaveBeenCalledOnce();
    });

    it("keeps a rejected revocation retryable", async () => {
      const revoke = vi.fn().mockRejectedValue(new Error("Mutation rejected"));
      const load = vi.fn().mockResolvedValue({ items: [activeToken] });
      await mount(
        <Artifacts
          location={{ repo: "site", tab: "tokens" }}
          tokens={load}
          onRevokeToken={revoke}
        />,
      );
      fireEvent.click(screen.getByText("Revoke"));
      fireEvent.click(screen.getByText("Revoke token"));
      await screen.findByText(ARTIFACTS_DEFAULT_LABELS.revokeFailed);
      expect(screen.getByText("Revoke token").closest("button")!.disabled).toBe(
        false,
      );
      expect(load).toHaveBeenCalledOnce();
    });

    it("keeps the same revocation in flight when returning to Tokens and isolates it from other namespaces", async () => {
      let finish!: () => void;
      const revoke = vi.fn(
        () =>
          new Promise<void>((resolve) => {
            finish = resolve;
          }),
      );
      const load = vi.fn(async () => ({ items: [activeToken] }));
      const view = (namespace: string, tab: "tokens" | "files") => (
        <Artifacts
          namespace={["alpha", "beta"]}
          location={{ namespace, repo: "site", tab }}
          tokens={load}
          onRevokeToken={revoke}
        />
      );
      const { rerender } = await mount(view("alpha", "tokens"));
      fireEvent.click(screen.getByText("Revoke"));
      fireEvent.click(screen.getByText("Revoke token"));
      await rerender(view("alpha", "files"));
      await rerender(view("alpha", "tokens"));
      expect(screen.queryByText("Revoke")).toBeNull();
      expect(
        isUnavailable(screen.getByText("Revoke token").closest("button")!),
      ).toBe(true);
      fireEvent.click(screen.getByText("Revoke token"));
      await act(async () => finish());
      expect(screen.getByText("Revoked")).toBeTruthy();
      expect(screen.queryByText("Revoke")).toBeNull();
      await rerender(view("beta", "tokens"));
      expect(isUnavailable(screen.getByText("Revoke").closest("button")!)).toBe(
        false,
      );
      expect(revoke).toHaveBeenCalledOnce();
    });

    it("ignores a late revocation after switching to a different repository", async () => {
      let finish!: () => void;
      const revoke = vi.fn(
        () =>
          new Promise<void>((resolve) => {
            finish = resolve;
          }),
      );
      const load = vi.fn(async () => ({ items: [activeToken] }));
      const view = (repo: string) => (
        <Artifacts
          location={{ repo, tab: "tokens" }}
          tokens={load}
          onRevokeToken={revoke}
        />
      );
      const { rerender } = await mount(view("site"));
      fireEvent.click(screen.getByText("Revoke"));
      fireEvent.click(screen.getByText("Revoke token"));
      await rerender(view("agent"));
      await act(async () => finish());
      expect(load).toHaveBeenCalledTimes(2);
      expect(isUnavailable(screen.getByText("Revoke").closest("button")!)).toBe(
        false,
      );
    });

    it("reflects new tokens when a loader reuses its array after a mutation", async () => {
      const rows = [{ ...activeToken, id: "alpha-token" }];
      await mount(
        <Fixture
          location={{ repo: "site", tab: "tokens" }}
          tokens={async () => ({ items: rows })}
        >
          <ArtifactsLayout />
          <RefreshHandle />
        </Fixture>,
      );
      rows.unshift({ ...activeToken, id: "second-token" });
      await act(async () => refresh());
      expect(screen.getByText("second-token")).toBeTruthy();
    });

    it("reuses exact revision results across tabs and refreshes hidden data only on return", async () => {
      const loaders = {
        tree: vi.fn(async () => tree),
        file: vi.fn(async () => file),
        commits: vi.fn(async () => commits),
        paths: vi.fn(async () => ["README.md"]),
        tokens: vi.fn(async () => ({ items: [] })),
      };
      const view = (tab: "files" | "commits" | "tokens", ref = "main") => (
        <Fixture {...loaders} location={{ repo: "site", ref, tab }}>
          <ArtifactsLayout />
          <RefreshHandle />
        </Fixture>
      );
      const { rerender } = await mount(view("files"));
      await rerender(view("commits"));
      await rerender(view("tokens"));
      await rerender(view("files"));
      expect(screen.getByRole("heading", { name: "Site" })).toBeTruthy();
      for (const loader of Object.values(loaders))
        expect(loader).toHaveBeenCalledOnce();
      await rerender(view("commits"));
      await act(async () => refresh());
      expect(loaders.tree).toHaveBeenCalledOnce();
      expect(loaders.paths).toHaveBeenCalledOnce();
      expect(loaders.file).toHaveBeenCalledOnce();
      await rerender(view("files"));
      for (const loader of [
        loaders.tree,
        loaders.paths,
        loaders.file,
        loaders.commits,
      ])
        expect(loader).toHaveBeenCalledTimes(2);
      await rerender(view("files", "next"));
      for (const loader of [loaders.tree, loaders.paths, loaders.file])
        expect(loader).toHaveBeenCalledTimes(3);
      expect(loaders.commits).toHaveBeenCalledTimes(2);
    });

    it("refreshes only resources needed by the current view and skips busy ones", async () => {
      const hidden = vi.fn(),
        busy = vi.fn(() => new Promise<never>(() => {})),
        visible = vi.fn(async () => tree);
      await mount(
        <Fixture
          location={{ repo: "site" }}
          tree={visible}
          repos={hidden}
          tokens={hidden}
          commit={hidden}
          repo={busy}
        >
          <RefreshHandle />
        </Fixture>,
      );
      await act(async () => refresh());
      expect(visible).toHaveBeenCalledTimes(2);
      expect(hidden).not.toHaveBeenCalled();
      expect(busy).toHaveBeenCalledOnce();
    });

    it("retries the paged request that failed: Load more, or page 1 after a refresh", async () => {
      const site = { name: "site", last_push_at: null };
      const agent = { name: "agent", last_push_at: null };
      const loadRepos = vi
        .fn()
        .mockResolvedValueOnce({ items: [site], hasMore: true })
        .mockRejectedValueOnce(new Error("Page 2 down"))
        .mockResolvedValueOnce({ items: [agent], hasMore: false })
        .mockRejectedValueOnce(new Error("Refresh down"))
        .mockResolvedValue({ items: [site], hasMore: true });
      await mount(
        <Fixture repos={loadRepos}>
          <ArtifactsRepoList />
          <RefreshHandle />
        </Fixture>,
      );
      await screen.findByText("site");

      fireEvent.click(screen.getByRole("button", { name: "Load more" }));
      const retry = await screen.findByRole("button", {
        name: "Failed to load. Try again",
      });
      expect(screen.queryByText("Page 2 down")).toBeNull();
      expect(isAbove(screen.getByText("site"), retry)).toBe(true);
      fireEvent.click(retry);
      expect(loadRepos).toHaveBeenLastCalledWith(
        expect.objectContaining({ offset: 1 }),
        expect.anything(),
      );
      await screen.findByText("agent");

      // A failed refresh is page 1 with rows on screen: Try again reloads
      // page 1, not the next page, and keeps the pages after it.
      act(() => refresh());
      await screen.findByText("Refresh failed");
      expect(screen.queryByText("Refresh down")).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Try again" }));
      expect(loadRepos).toHaveBeenLastCalledWith(
        expect.objectContaining({ offset: 0 }),
        expect.anything(),
      );
      await waitFor(() =>
        expect(screen.queryByText("Refresh failed")).toBeNull(),
      );
      expect(screen.getByText("site")).toBeTruthy();
      expect(screen.getByText("agent")).toBeTruthy();
    });

    it("turns Load more into a single retry button for the same page of commits", async () => {
      const loadCommits = vi
        .fn()
        .mockResolvedValueOnce({ items: [commit("a")], hasMore: true })
        .mockRejectedValueOnce(new Error("History down"))
        .mockResolvedValue({ items: [commit("b")], hasMore: false });
      await mount(
        <Artifacts
          location={{ repo: "site", tab: "commits" }}
          commits={loadCommits}
        />,
      );
      await screen.findByText("Commit a");

      const more = screen.getByRole("button", { name: "Load more" });
      fireEvent.click(more);
      expect(more.getAttribute("aria-busy")).toBe("true");
      const retry = await screen.findByRole("button", {
        name: "Failed...try again?",
      });
      expect(retry).toBe(more);
      expect(retry.querySelector("svg")).not.toBeNull();
      expect(screen.queryByText("History down")).toBeNull();
      expect(screen.getByRole("alert").textContent).toBe(
        "Couldn’t load older commits",
      );
      const list = document.querySelector(
        "[data-artifacts-part=commits] [data-artifacts-rows]",
      )!;
      expect(isAbove(list, retry)).toBe(true);
      fireEvent.click(retry);
      expect(retry.getAttribute("aria-busy")).toBe("true");
      expect(isUnavailable(retry)).toBe(true);
      fireEvent.click(retry);
      expect(loadCommits).toHaveBeenCalledTimes(3);
      expect(retry.textContent).toBe("Loading…");
      expect(screen.queryByRole("alert")).toBeNull();
      // The next page, with `ref` pinned to the newest commit.
      expect(loadCommits).toHaveBeenLastCalledWith(
        expect.objectContaining({ offset: 1, ref: "a".repeat(40) }),
        expect.anything(),
      );
      await screen.findByText("Commit b");
      expect(screen.getByText("Commit a")).toBeTruthy();
      expect(screen.queryByText("Failed...try again?")).toBeNull();
    });

    it("loads what the place and mounted parts ask for, with what that requires, and aborts stale calls", async () => {
      const loadRepos = vi.fn().mockResolvedValue({ items: [] });
      const signals: Record<string, AbortSignal> = {};
      let finishA!: (file: ArtifactsFile) => void;
      const loadFile = vi.fn(
        ({ path }: { path: string }, { signal }: { signal: AbortSignal }) => {
          signals[path] = signal;
          return path === "a.md"
            ? new Promise<ArtifactsFile>((resolve) => (finishA = resolve))
            : Promise.resolve({ path, file: { contents: "# Bee" } });
        },
      );
      const block = (path: string, sidebar: boolean) => (
        <Fixture
          location={{ repo: "site", file: path }}
          repos={loadRepos}
          file={loadFile}
        >
          {sidebar && <ArtifactsRepoList />}
          <ArtifactsFileView />
        </Fixture>
      );
      const { rerender } = await mount(block("a.md", false));
      // Inside a repository, nothing on screen lists repositories.
      expect(loadRepos).not.toHaveBeenCalled();
      await rerender(block("a.md", true));
      await waitFor(() => expect(loadRepos).toHaveBeenCalledTimes(1));

      // Opening another file aborts the first call; its late answer is dropped.
      await rerender(block("b.md", true));
      expect(signals["a.md"].aborted).toBe(true);
      await screen.findByRole("heading", { name: "Bee" });
      act(() => finishA({ path: "a.md", file: { contents: "# Ay" } }));
      expect(screen.queryByRole("heading", { name: "Ay" })).toBeNull();
    });

    it("derives the default branch, an empty repository, the README and the open file in one place", () => {
      const root = deriveRepoState(resolveLocation({ repo: "site" }), {
        refs: { defaultBranch: null, branches: [], tags: [] },
        repo: { name: "site", default_branch: "trunk" },
        readme: tree[1],
        entries: [],
      });
      expect(root).toMatchObject({
        defaultBranch: "",
        currentRef: "",
        isEmptyRepo: true,
        readmePath: "README.md",
        openFile: undefined,
      });

      // Off the default branch it isn't empty; a loaded file counts once it
      // is the open one, with or without a leading slash.
      const loaded = { path: "/docs/a.md", file: { contents: "" } };
      const inFolder = deriveRepoState(
        resolveLocation({ repo: "site", ref: "dev", file: "docs/a.md" }),
        {
          entries: [],
          file: loaded,
        },
      );
      expect(inFolder).toMatchObject({
        defaultBranch: "",
        currentRef: "dev",
        isEmptyRepo: false,
        readmePath: undefined,
      });
      expect(inFolder.openFile).toBe(loaded);
      expect(
        deriveRepoState(resolveLocation({ repo: "site", file: "b.md" }), {
          file: loaded,
        }).openFile,
      ).toBeUndefined();
    });
  });

  describe("ref choices", () => {
    const sampleRefs = {
      defaultBranch: "trunk",
      branches: [
        { name: "trunk", hash: "1111111aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" },
        { name: "v1", hash: "2222222bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb" },
        { name: "feat/search", hash: "" },
      ],
      tags: [
        { name: "v1", hash: "3333333ccccccccccccccccccccccccccccccccc" },
        { name: "v2.0.0", hash: "4444444ddddddddddddddddddddddddddddddddd" },
      ],
    };

    it("resolves default branch fallbacks and maps the default branch to an empty ref", () => {
      expect(
        resolveDefaultBranch(
          { defaultBranch: "trunk", branches: [], tags: [] },
          { default_branch: "develop" },
        ),
      ).toBe("trunk");
      expect(
        resolveDefaultBranch(
          { defaultBranch: null, branches: [], tags: [] },
          { default_branch: "develop" },
        ),
      ).toBe("");
      expect(resolveDefaultBranch(null, null)).toBe("");
      expect(resolveCurrentRef("", sampleRefs, null)).toBe("trunk");
      expect(resolveCurrentRef("v1", sampleRefs, null)).toBe("v1");
      expect(refForLocation("trunk", "trunk")).toBe("");
      expect(refForLocation("v1", "trunk")).toBe("v1");
    });

    it("labels only the default branch and keeps the pinned commit identifiable", () => {
      const base = buildRefChoices({
        refs: sampleRefs,
        ref: "",
        query: "",
        labels: ARTIFACTS_DEFAULT_LABELS,
      });
      expect(base.defaultBranch).toBe("trunk");
      expect(base.current).toBe("trunk");
      expect(base.groups.map((group) => group.kind)).toEqual([
        "branches",
        "tags",
      ]);
      // A branch and tag named `v1` remain separate choices in their groups.
      expect(base.groups[0].items).toEqual([
        {
          key: "branch:trunk",
          ref: "trunk",
          label: "trunk",
          hint: "Default",
          kind: "branch",
          current: true,
        },
        {
          key: "branch:v1",
          ref: "refs/heads/v1",
          label: "v1",
          hint: undefined,
          kind: "branch",
          current: false,
        },
        {
          key: "branch:feat/search",
          ref: "feat/search",
          label: "feat/search",
          hint: undefined,
          kind: "branch",
          current: false,
        },
      ]);
      expect(base.groups[1].items.map((item) => [item.ref, item.hint])).toEqual(
        [
          ["refs/tags/v1", undefined],
          ["v2.0.0", undefined],
        ],
      );

      // A partial match offers only the actual tag.
      const filtered = buildRefChoices({
        refs: sampleRefs,
        ref: "abcdef1234567890abcdef1234567890abcdef12",
        query: " v2 ",
        labels: ARTIFACTS_DEFAULT_LABELS,
      });
      expect(filtered.groups.map((group) => group.kind)).toEqual(["tags"]);
      expect(filtered.groups[0].items.map((item) => item.ref)).toEqual([
        "v2.0.0",
      ]);
      for (const query of ["release/9", "deadbeef", "b".repeat(40)]) {
        expect(
          buildRefChoices({
            refs: sampleRefs,
            query,
            labels: ARTIFACTS_DEFAULT_LABELS,
          }).groups,
        ).toEqual([]);
      }

      // An unlisted current commit hash appears in the `commit` group when matched.
      const commitHash = "abcdef1234567890abcdef1234567890abcdef12";
      const onCommit = buildRefChoices({
        refs: sampleRefs,
        ref: commitHash,
        query: "",
        labels: ARTIFACTS_DEFAULT_LABELS,
      });
      expect(onCommit.groups.map((group) => group.kind)).toEqual([
        "branches",
        "tags",
        "commit",
      ]);
      expect(onCommit.groups[2].items[0]).toMatchObject({
        ref: commitHash,
        label: "abcdef1",
        current: true,
      });
    });

    it("selects exactly one same-name branch or tag, including when the branch is default", () => {
      for (const [ref, expected] of [
        ["", "branch"],
        ["v1", "branch"],
        ["refs/heads/v1", "branch"],
        ["refs/tags/v1", "tag"],
      ] as const) {
        const model = buildRefChoices({
          refs: { ...sampleRefs, defaultBranch: "v1" },
          ref,
          query: "v1",
          labels: ARTIFACTS_DEFAULT_LABELS,
        });
        const selected = model.groups
          .flatMap((group) => group.items)
          .filter((item) => item.current);
        expect(selected).toHaveLength(1);
        expect(selected[0]).toMatchObject({
          kind: expected,
          label: "v1",
          ref: model.currentChoice.ref,
        });
        expect(model.currentChoice).toMatchObject({
          kind: expected,
          label: "v1",
        });
      }
      expect(refForLocation("refs/heads/v1", "v1")).toBe("");
      expect(refForLocation("refs/tags/v1", "v1")).toBe("refs/tags/v1");
    });

    it("normalizes the default branch and only opens matching options on Enter", async () => {
      const onLocationChange = vi.fn();
      const { rerender } = await mount(
        <Fixture
          tree={async () => tree}
          commits={async () => commits}
          file={async () => file}
          refs={async () => sampleRefs}
          location={{ repo: "site", tab: "files", ref: "v1" }}
          onLocationChange={onLocationChange}
        >
          <ArtifactsRefPicker />
          <ArtifactsBranchSheet />
        </Fixture>,
      );

      // The desktop picker groups refs by name and marks the default branch.
      const trigger = screen.getByRole("combobox", { name: "Branch or tag" });
      fireEvent.click(trigger);
      const listbox = screen.getByRole("listbox");
      expect(within(listbox).getByText("Default")).toBeTruthy();
      expect(within(listbox).getAllByText("v1")).toHaveLength(2);
      expect(listbox.textContent).not.toMatch(
        /1111111|2222222|3333333|4444444/,
      );
      fireEvent.click(within(listbox).getByText("trunk"));
      expect(onLocationChange).toHaveBeenLastCalledWith(
        {
          repo: "site",
          tab: "files",
          ref: "",
        },
        { replace: false },
      );

      // Phone BranchSheet: an unmatched search leaves the picker open.
      onLocationChange.mockClear();
      await rerender(
        <Fixture
          tree={async () => tree}
          commits={async () => commits}
          file={async () => file}
          refs={async () => sampleRefs}
          location={{ repo: "site", tab: "files", ref: "" }}
          onLocationChange={onLocationChange}
        >
          <ArtifactsRefPicker />
          <ArtifactsBranchSheet />
        </Fixture>,
      );
      fireEvent.click(
        screen.getByRole("button", { name: "Branch or tag: trunk" }),
      );
      const dialog = screen.getByRole("dialog", { name: "Switch branch" });
      expect(within(dialog).getByText("Default")).toBeTruthy();
      expect(within(dialog).getAllByText("v1")).toHaveLength(2);
      expect(dialog.textContent).not.toMatch(/1111111|2222222|3333333|4444444/);
      const search = within(dialog).getByLabelText("Find a branch or tag");
      fireEvent.change(search, { target: { value: "release/9" } });
      expect(within(dialog).getByText("No matches")).toBeTruthy();
      fireEvent.keyDown(search, { key: "Enter" });
      expect(onLocationChange).not.toHaveBeenCalled();
      fireEvent.change(search, { target: { value: "feat/" } });
      fireEvent.keyDown(search, { key: "Enter" });
      expect(onLocationChange).toHaveBeenCalledWith(
        {
          repo: "site",
          tab: "files",
          ref: "feat/search",
        },
        { replace: false },
      );
    });
  });

  describe("repo description overflow", () => {
    it("clamps overflowing descriptions to two lines, toggles Show more/less, and resets on repo change", async () => {
      const longDescription =
        "A very long repository description that overflows two lines in the header.";
      const shortDescription = "Short description.";

      const scrollHeightSpy = vi
        .spyOn(HTMLElement.prototype, "scrollHeight", "get")
        .mockImplementation(function (this: HTMLElement) {
          return this.tagName === "P" && this.textContent === longDescription
            ? 120
            : 20;
        });
      const clientHeightSpy = vi
        .spyOn(HTMLElement.prototype, "clientHeight", "get")
        .mockImplementation(function (this: HTMLElement) {
          return this.tagName === "P" && this.textContent === longDescription
            ? 40
            : 20;
        });
      onTestFinished(() => {
        scrollHeightSpy.mockRestore();
        clientHeightSpy.mockRestore();
      });

      const { rerender } = await renderBlock({
        location: { repo: "site" },
        repo: async () => ({ name: "site", description: longDescription }),
      });

      const paragraph = screen.getByText(longDescription);
      expect(paragraph.className).toContain("line-clamp-2");

      const showMore = screen.getByRole("button", { name: "Show more" });
      expect(showMore.getAttribute("aria-expanded")).toBe("false");

      fireEvent.click(showMore);
      expect(paragraph.className).not.toContain("line-clamp-2");
      const showLess = screen.getByRole("button", { name: "Show less" });
      expect(showLess.getAttribute("aria-expanded")).toBe("true");

      // Navigating to another repo resets expanded state.
      await rerender(
        <Artifacts
          repos={async () => repos}
          tree={async () => tree}
          commits={async () => commits}
          file={async () => file}
          location={{ repo: "agent" }}
          repo={async () => ({ name: "agent", description: longDescription })}
        />,
      );
      expect(
        screen
          .getByRole("button", { name: "Show more" })
          .getAttribute("aria-expanded"),
      ).toBe("false");

      // Short descriptions never show the toggle.
      await rerender(
        <Artifacts
          repos={async () => repos}
          tree={async () => tree}
          commits={async () => commits}
          file={async () => file}
          location={{ repo: "short" }}
          repo={async () => ({ name: "short", description: shortDescription })}
        />,
      );
      expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
      expect(screen.queryByRole("button", { name: "Show less" })).toBeNull();
    });
  });

  it("shows the token empty state only when there are no tokens", async () => {
    const { rerender } = await mount(
      <Artifacts
        location={{ repo: "site", tab: "tokens" }}
        tokens={async () => ({ items: [] })}
      />,
    );
    expect(screen.getByText("No tokens yet")).toBeTruthy();
    expect(
      screen.getByText("Tokens appear here when someone uses Clone."),
    ).toBeTruthy();
    await rerender(
      <Artifacts
        location={{ repo: "agent", tab: "tokens" }}
        tokens={async () => ({
          items: [
            {
              id: "expired-token",
              scope: "read",
              state: "expired",
              created_at: "2026-01-01T00:00:00Z",
              expires_at: "2026-02-01T00:00:00Z",
            },
          ],
        })}
      />,
    );
    expect(screen.queryByText("No tokens yet")).toBeNull();
    expect(
      screen.queryByRole("button", { name: /revoked or expired/ }),
    ).toBeNull();
    expect(screen.getByText("expired-token")).toBeTruthy();
    expect(screen.getByText("Expired")).toBeTruthy();
  });

  describe("readonly arrays", () => {
    it("accepts readonly arrays without casts in loaders and never mutates them", async () => {
      const frozenNamespaces = Object.freeze([
        "acme-agents",
        "acme-sites",
      ] as const);
      const frozenRepos = Object.freeze([
        { name: "site", namespace: "acme-sites" },
      ] as const);
      const frozenBranches = Object.freeze([
        { name: "main", hash: "1111111" },
      ] as const);
      const frozenTags = Object.freeze([
        { name: "v1.0.0", hash: "2222222" },
      ] as const);
      const frozenTree = Object.freeze([
        { name: "README.md", type: "blob" as const },
        { name: "src", type: "tree" as const },
      ] as const);
      const frozenPaths = Object.freeze(["README.md", "src/index.ts"] as const);
      const frozenParents = Object.freeze(["0000000"] as const);
      const frozenCommits = Object.freeze([
        {
          hash: "1111111",
          message: "Initial commit",
          author: { name: "Ada", email: "ada@example.com" },
          parents: frozenParents,
          committedAt: "2026-04-01T00:00:00Z",
        },
      ] as const);
      const frozenChangedFiles = Object.freeze([
        { path: "README.md", status: "added" as const },
      ] as const);
      const frozenTokens = Object.freeze([
        {
          id: "tok_1",
          scope: "read" as const,
          state: "active" as const,
          created_at: "2026-04-01T00:00:00Z",
          expires_at: "2026-05-01T00:00:00Z",
        },
        {
          id: "tok_2",
          scope: "write" as const,
          state: "active" as const,
          created_at: "2026-04-02T00:00:00Z",
          expires_at: "2026-05-02T00:00:00Z",
        },
      ] as const);

      // Token rows are sorted without mutating the source.
      const { rerender } = await mount(
        <Artifacts
          namespace={frozenNamespaces}
          location={{ repo: "site", namespace: "acme-sites", tab: "tokens" }}
          repos={async () => ({ items: frozenRepos })}
          refs={async () => ({
            defaultBranch: "main",
            branches: frozenBranches,
            tags: frozenTags,
          })}
          tree={async () => frozenTree}
          paths={async () => frozenPaths}
          commits={async () => ({ items: frozenCommits })}
          commit={async () => ({
            commit: frozenCommits[0],
            files: frozenChangedFiles,
          })}
          tokens={async () => ({ items: frozenTokens })}
        />,
      );

      expect(screen.getByText("tok_2")).toBeTruthy();

      // Async loader props returning readonly arrays directly (as @cloudflare/artifacts does).
      await rerender(
        <Artifacts
          namespace={frozenNamespaces}
          location={{ repo: "site", namespace: "acme-sites", tab: "files" }}
          repos={async ({ namespaces }) => {
            const allNamespaces: readonly string[] = namespaces;
            void allNamespaces;
            return { items: frozenRepos };
          }}
          refs={async () => ({
            defaultBranch: "main",
            branches: frozenBranches,
            tags: frozenTags,
          })}
          tree={async () => frozenTree}
          paths={async () => frozenPaths}
          commits={async () => ({ items: frozenCommits })}
          commit={async () => ({
            commit: frozenCommits[0],
            files: frozenChangedFiles,
          })}
          tokens={async () => ({ items: frozenTokens })}
        />,
      );

      const fileTree = await screen.findByRole("navigation", { name: "Files" });
      expect(await within(fileTree).findByText("src")).toBeTruthy();
    });
  });

  it("recognizes the empty repository before the first push without requesting history", async () => {
    const history = vi.fn(async () => ({ items: [] }));
    const { container } = await renderBlock({
      defaultLocation: { repo: "site" },
      refs: async () => ({
        defaultBranch: null,
        branches: [{ name: "main", hash: "" }],
        tags: [],
      }),
      tree: async () => [],
      commits: history,
    });
    expect(screen.getByText("This repository is empty")).toBeTruthy();
    expect(history).not.toHaveBeenCalled();
    const toolbar = () =>
      container.querySelector('[data-artifacts-part="path-bar"]');
    expect(toolbar()).toBeNull();
    expect(screen.queryByRole("tab")).toBeNull();
    expect(screen.queryByRole("button", { name: "Clone" })).toBeNull();
  });

  it("closes file search when the root finishes loading empty", async () => {
    let finish!: (entries: {
      defaultBranch: null;
      branches: [];
      tags: [];
    }) => void;
    const listing = new Promise<{
      defaultBranch: null;
      branches: [];
      tags: [];
    }>((resolve) => {
      finish = resolve;
    });
    const { container } = await renderBlock({
      defaultLocation: { repo: "site" },
      refs: () => listing,
      tree: async () => [],
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Find a file by name" }),
    );
    expect(screen.getByRole("searchbox")).toBeTruthy();
    await act(async () =>
      finish({ defaultBranch: null, branches: [], tags: [] }),
    );
    expect(screen.getByText("This repository is empty")).toBeTruthy();
    expect(
      container.querySelector('[data-artifacts-part="path-bar"]'),
    ).toBeNull();
    expect(
      container.querySelector('[data-artifacts-part="finder"]'),
    ).toBeNull();
  });

  it("defers history until the Commits tab, including while finding files", async () => {
    const history = vi.fn(async () => commits);
    await renderBlock({
      defaultLocation: { repo: "site" },
      commits: history,
      paths: async () => ["README.md", "src/index.ts"],
    });
    expect(screen.queryByText("Add the site")).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Find a file by name" }),
    );
    expect(history).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("tab", { name: "Commits" }));
    await screen.findByText("Add the site");
    expect(history).toHaveBeenCalledOnce();
  });

  it("opens oversized source as inert, complete text and downloads the original file", async () => {
    const contents = "<script>alert(1)</script>\r\n".repeat(50_000);
    await renderBlock({
      location: { repo: "site", file: "src/page.html" },
      file: async ({ path }) => ({
        path,
        file: { contents },
        url: "/raw/page.html",
      }),
    });
    expect(
      screen.getByRole("heading", { name: "Open as plain text" }),
    ).toBeTruthy();
    expect(screen.getByText("1.3 MB · 50,000 lines")).toBeTruthy();
    expect(
      screen.queryByRole("region", { name: "Contents of page.html" }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: /Show first|Show all|Show anyway/ }),
    ).toBeNull();

    const objectURL = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:plain");
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});
    onTestFinished(() => {
      objectURL.mockRestore();
      open.mockRestore();
      click.mockRestore();
    });
    fireEvent.click(screen.getByRole("button", { name: "View raw" }));
    const blob = objectURL.mock.calls[0]![0] as Blob;
    expect(blob.type).toBe("text/plain;charset=utf-8");
    expect(await blob.text()).toBe(contents);
    expect(open).toHaveBeenCalledWith(
      "blob:plain",
      "_blank",
      "noopener,noreferrer",
    );

    fireEvent.click(screen.getByRole("button", { name: "Download" }));
    expect(click.mock.contexts[0]).toMatchObject({
      pathname: "/raw/page.html",
      download: "page.html",
    });
  });

  it.each(["README.md", "config.json"])(
    "skips an oversized %s preview and its redundant view switch",
    async (path) => {
      await renderBlock({
        location:
          path === "README.md"
            ? { repo: "site" }
            : { repo: "site", file: path },
        file: async () => ({
          path,
          size: 2 * 1024 * 1024,
          lineCount: 110_000,
          file: { contents: "{}" },
        }),
      });
      expect(screen.getByText("2.0 MB · 110,000 lines")).toBeTruthy();
      expect(screen.getByRole("button", { name: "View raw" })).toBeTruthy();
      expect(screen.queryByRole("tab", { name: "Code" })).toBeNull();
      expect(screen.queryByRole("button", { name: "Show anyway" })).toBeNull();
    },
  );

  it("keeps the CSV preview within its own limit while oversized source opens as plain text", async () => {
    await renderBlock({
      defaultLocation: { repo: "site", file: "report.csv" },
      file: async ({ path }) => ({
        path,
        size: 1024 * 1024 + 1,
        file: { contents: "id,value\n1,2" },
      }),
    });
    expect(screen.getByRole("table")).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Code" }));
    expect(screen.getByRole("button", { name: "View raw" })).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Preview" }));
    expect(screen.getByRole("table")).toBeTruthy();
  });
});

describe("Artifacts file icons", () => {
  it("prefers exact filenames and longest suffixes, case insensitively", () => {
    expect(fileKind("app/Package.JSON")).toBe("npm");
    expect(fileKind("src/.gitignore")).toBe("git");
    expect(fileKind("src/Header.SPEC.TSX")).toBe("lang-typescript-test-duo");
    expect(fileKind("src/Header.tsx")).toBe("react");
    expect(fileKind("src/app.ts")).toBe("lang-typescript-duo");
    expect(fileKind("src.v1/unknown")).toBeUndefined();
    expect(fileKind("src/constructor")).toBeUndefined();
  });

  it("resolves all shipped rules to a visible path and keeps unknown files decorative", () => {
    for (const [name, kind] of fileNames) expect(fileKind(name)).toBe(kind);
    for (const [ext, kind] of fileExtensions)
      expect(fileKind("example." + ext)).toBe(kind);
    const paths = [
      ...fileNames.keys(),
      ...[...fileExtensions.keys()].map((ext) => "example." + ext),
      "unknown.xyz",
    ];
    const { container } = render(
      <>
        {paths.map((path) => (
          <ArtifactsFileIcon key={path} path={path} />
        ))}
      </>,
    );
    const icons = Array.from(container.querySelectorAll("svg"));
    expect(icons).toHaveLength(paths.length);
    expect(
      new Set(icons.map((icon) => icon.dataset.artifactsFileIcon)),
    ).toEqual(new Set([...Object.keys(fileGlyphs), undefined]));
    expect(
      icons.every(
        (icon) =>
          icon.getAttribute("aria-hidden") === "true" &&
          icon.querySelector("path"),
      ),
    ).toBe(true);
    expect(container.innerHTML).not.toMatch(/#[a-f\d]{6}\b/i);
    const gradients = icons.flatMap((icon) =>
      [...icon.querySelectorAll("linearGradient")].map(
        (gradient) => gradient.id,
      ),
    );
    expect(new Set(gradients).size).toBe(gradients.length);
  });

  it("applies preview.icon across the file tree, finder results, diff file tree and diff headers", async () => {
    const arcadePreview: ArtifactsPreview = {
      id: "arcade",
      match: { extensions: ["arcade"] },
      needs: "url",
      icon: <svg data-testid="arcade-icon" />,
      render: ({ path }) => <div>{path}</div>,
    };
    const customPreviews = [...previews, arcadePreview];
    const target = commit("a");
    const { container } = render(
      <FilePreviews.Provider value={customPreviews}>
        <Artifacts
          defaultLocation={{ repo: "site", file: "games/pong.arcade" }}
          paths={async () => ["games/pong.arcade", "README.md"]}
          tree={async () => [
            { name: "games", type: "tree" },
            { name: "README.md", type: "blob" },
          ]}
          file={async ({ path }) => ({
            path,
            file: { contents: "" },
            isBinary: true,
            url: "https://example.com/pong.arcade",
          })}
          commits={async () => ({ items: [target], hasMore: false })}
          commit={async () => ({ commit: target })}
          commitDiff={async () => ({
            commit: target,
            parent: null,
            files: [
              {
                path: "games/pong.arcade",
                status: "modified",
                kind: "text",
                additions: 1,
                deletions: 0,
                patch:
                  "--- a/games/pong.arcade\n+++ b/games/pong.arcade\n@@ -1 +1,2 @@\n score=1\n+score=2\n",
              },
              {
                path: "README.md",
                status: "modified",
                kind: "text",
                additions: 1,
                deletions: 0,
                patch:
                  "--- a/README.md\n+++ b/README.md\n@@ -1 +1,2 @@\n hi\n+more\n",
              },
            ],
          })}
        />
      </FilePreviews.Provider>,
    );

    // File tree row uses preview.icon (even when the preview sets needs: "url").
    const tree = await screen.findByRole("tree", { name: "Files" });
    await waitFor(() => {
      expect(within(tree).getByTestId("arcade-icon")).toBeTruthy();
    });
    const customWrapper = within(tree)
      .getByTestId("arcade-icon")
      .closest("[data-artifacts-file-icon]");
    expect(customWrapper?.getAttribute("data-artifacts-file-icon")).toBe(
      "custom",
    );
    expect(customWrapper?.getAttribute("aria-hidden")).toBe("true");

    // Finder/search results use preview.icon.
    fireEvent.click(
      screen.getByRole("button", { name: "Find a file by name" }),
    );
    const finderInput = container.querySelector<HTMLInputElement>(
      "[data-artifacts-finder-input]",
    );
    expect(finderInput).toBeTruthy();
    fireEvent.change(finderInput!, { target: { value: "pong" } });
    const finder = container.querySelector<HTMLElement>(
      "[data-artifacts-part=finder]",
    );
    expect(finder).toBeTruthy();
    await waitFor(() => {
      expect(within(finder!).getByTestId("arcade-icon")).toBeTruthy();
    });
    fireEvent.keyDown(finderInput!, { key: "Escape" });

    // Commit diff file tree and diff header both use preview.icon.
    fireEvent.click(screen.getByRole("tab", { name: "Commits" }));
    const commitLink = await screen.findByText(target.message);
    fireEvent.click(commitLink);
    const diffNav = await screen.findByRole("navigation", {
      name: "Changed files",
    });
    expect(within(diffNav).getByTestId("arcade-icon")).toBeTruthy();
    const diffHeaders = container.querySelectorAll(
      "[data-artifacts-part='diff-file']",
    );
    expect(diffHeaders.length).toBeGreaterThan(0);
    expect(
      within(diffHeaders[0] as HTMLElement).getByTestId("arcade-icon"),
    ).toBeTruthy();
  });

  it("supports renderFileIcon with precedence renderFileIcon > preview.icon > built-in", () => {
    const customPreviews: readonly ArtifactsPreview[] = [
      ...previews,
      {
        id: "arcade",
        match: { extensions: ["arcade", "rom"] },
        icon: (path) =>
          path.endsWith(".rom") ? (
            <svg data-testid="rom-preview-icon" />
          ) : (
            <svg data-testid="arcade-preview-icon" />
          ),
        render: () => null,
      },
    ];
    const renderFileIcon = (path: string) => {
      if (path.endsWith(".beat")) return <svg data-testid="beat-override" />;
      if (path.endsWith(".arcade"))
        return <svg data-testid="arcade-override" />;
      if (path.endsWith(".rom")) return null;
      return undefined;
    };

    const { container } = render(
      <FilePreviews.Provider value={customPreviews}>
        <FileIconView.Provider value={renderFileIcon}>
          <ArtifactsFileIcon path="tracks/loop.beat" />
          <ArtifactsFileIcon path="games/pong.arcade" />
          <ArtifactsFileIcon path="games/cart.rom" />
          <ArtifactsFileIcon path="src/index.ts" />
        </FileIconView.Provider>
      </FilePreviews.Provider>,
    );

    // .beat has no preview, so renderFileIcon supplies the icon.
    expect(screen.getByTestId("beat-override")).toBeTruthy();
    // .arcade has both renderFileIcon and preview.icon; renderFileIcon wins.
    expect(screen.getByTestId("arcade-override")).toBeTruthy();
    expect(screen.queryByTestId("arcade-preview-icon")).toBeNull();
    // .rom returns null from renderFileIcon, falling back to preview.icon.
    expect(screen.getByTestId("rom-preview-icon")).toBeTruthy();
    // .ts returns undefined from renderFileIcon and has no preview.icon, falling back to built-in.
    expect(
      container.querySelector(
        "[data-artifacts-file-icon='lang-typescript-duo']",
      ),
    ).toBeTruthy();
  });

  it("wires renderFileIcon through Artifacts props", async () => {
    await renderBlock({
      defaultLocation: { repo: "site", file: "tracks/loop.beat" },
      paths: async () => ["tracks/loop.beat"],
      tree: async () => [{ name: "tracks", type: "tree" }],
      file: async ({ path }) => ({ path, file: { contents: "bpm=120\n" } }),
      renderFileIcon: (path) =>
        path.endsWith(".beat") ? <svg data-testid="prop-beat-icon" /> : null,
    });
    const tree = await screen.findByRole("tree", { name: "Files" });
    await waitFor(() => {
      expect(within(tree).getByTestId("prop-beat-icon")).toBeTruthy();
    });
  });
});

describe("ArtifactsDiff visual regressions", () => {
  it("pins the hidden-lines expander and matches the file header surface in unified and split modes", () => {
    const oldLines = Array.from({ length: 40 }, (_, i) => `line ${i + 1}`);
    const newLines = [...oldLines];
    newLines[0] = "line 1 " + "x".repeat(200);
    newLines[24] = "line 25 changed";
    const props = {
      path: "src/wide.ts",
      status: "modified" as const,
      oldContents: oldLines.join("\n") + "\n",
      newContents: newLines.join("\n") + "\n",
    };

    for (const mode of ["unified", "split"] as const) {
      cleanup();
      const { container } = render(<ArtifactsDiff {...props} mode={mode} />);
      const header = container.querySelector<HTMLElement>(
        '[data-artifacts-part="diff"] > div',
      )!;
      expect(header.className).toContain("bg-kumo-elevated");

      const gapRows =
        container.querySelectorAll<HTMLElement>("[data-diff-gap]");
      expect(gapRows.length).toBeGreaterThan(0);
      for (const gapRow of gapRows) {
        expect(gapRow.className).toContain("bg-kumo-elevated");
        expect(gapRow.className).not.toContain("bg-kumo-recessed");
      }

      const stickyContents = container.querySelectorAll<HTMLElement>(
        "[data-diff-gap-content]",
      );
      expect(stickyContents.length).toBe(2);
      const trailingGap = stickyContents[1]!;
      expect(trailingGap.className).toContain("sticky");
      expect(trailingGap.className).toContain("left-0");
      expect(trailingGap.className).toContain("bg-kumo-elevated");
      expect(trailingGap.style.maxWidth).toBe("100cqi");
      expect(
        within(trailingGap).getByRole("button", {
          name: "Show 20 lines below",
        }),
      ).toBeTruthy();
      expect(trailingGap.textContent).toContain("12 hidden lines");
    }
  });

  it("uses semantic danger/success text tokens on word-level diff marks instead of inheriting Shiki token colors", () => {
    const { container } = render(
      <ArtifactsDiff
        path="src/greeting.ts"
        status="modified"
        oldContents={'const label = "old-value";\n'}
        newContents={'const label = "new-value";\n'}
        mode="unified"
      />,
    );
    const marks = Array.from(container.querySelectorAll("mark"));
    expect(marks).toHaveLength(2);
    const delMark = marks.find((el) => el.textContent === "old")!;
    const addMark = marks.find((el) => el.textContent === "new")!;
    expect(delMark).toBeTruthy();
    expect(addMark).toBeTruthy();
    expect(delMark.className).toContain("bg-kumo-danger/20");
    expect(delMark.className).toContain("text-kumo-danger");
    expect(delMark.className).not.toContain("text-inherit");
    expect(addMark.className).toContain("bg-kumo-success/20");
    expect(addMark.className).toContain("text-kumo-success");
    expect(addMark.className).not.toContain("text-inherit");
  });
});

describe("file finder ranking", () => {
  it("keeps exact names ahead of recent matches and supports abbreviated names with folder terms", () => {
    const paths = [
      "lib/payment-card.tsx",
      "src/payment-card.tsx",
      "src/payment.ts",
      "payment",
      "app/promo.ts",
    ];
    expect(
      findPaths(paths, "payment", ["src/payment-card.tsx"]).slice(0, 2),
    ).toEqual(["payment", "src/payment-card.tsx"]);
    expect(findPaths(paths, "src pymcrd")).toEqual(["src/payment-card.tsx"]);
    expect(findPaths(paths, "pymcrd src")).toEqual(["src/payment-card.tsx"]);
    expect(findPaths(paths, "pymcrd missing")).toEqual([]);
  });
});

describe("Clanky review regressions", () => {
  it("falls back to raw text in CommitMeta when committedAt is unparseable", async () => {
    const badCommit = {
      hash: "deadbeef1234",
      message: "Fix edge case",
      author: { name: "Ada", email: "ada@example.com" },
      committedAt: "not-a-valid-date",
    };
    const { container } = await renderBlock({
      location: {
        repo: "site",
        ref: "main",
        tab: "commits",
        commit: badCommit.hash,
      },
      commits: async () => ({ items: [badCommit] }),
      commit: async () => ({ commit: badCommit, files: [] }),
    });
    expect(container.textContent).toContain("Fix edge case");
    expect(container.textContent).toContain("not-a-valid-date");
    expect(container.querySelector("time[datetime]")).toBeNull();
  });

  it("keeps intraword snake_case literal in Markdown while preserving _italic_, __bold__, and *intraword*", async () => {
    await openFile(
      "notes.md",
      "Keep foo_bar_baz and foo__bar__baz literal, emphasize _italic_, __bold__, and a*b*c.\n",
    );
    const view = document.querySelector('[data-artifacts-part="file-view"]')!;
    expect(view.textContent).toContain("foo_bar_baz");
    expect(view.textContent).toContain("foo__bar__baz");
    expect(
      Array.from(view.querySelectorAll("em")).map((el) => el.textContent),
    ).toEqual(["italic", "b"]);
    expect(
      Array.from(view.querySelectorAll("strong")).map((el) => el.textContent),
    ).toEqual(["bold"]);
  });

  it("renders 100 KB of unclosed Markdown brackets in linear time while keeping links and images working", async () => {
    const payload = `${"[".repeat(100_000)} [docs](https://example.com/docs) ![diagram](https://example.com/a.png)\n`;
    const start = performance.now();
    await openFile("brackets.md", payload);
    const elapsed = performance.now() - start;
    // Direct inline parsing stays well under 50ms; allow generous React render headroom while catching O(n^2).
    const view = document.querySelector('[data-artifacts-part="file-view"]')!;
    expect(
      view.querySelector('a[href="https://example.com/docs"]')?.textContent,
    ).toBe("docs");
    expect(
      view.querySelector('a[href="https://example.com/a.png"]')?.textContent,
    ).toBe("diagram");
    expect(elapsed).toBeLessThan(1000);
  });

  it("skips full parseUnifiedPatch before the size gate for oversized or non-patch .diff files", async () => {
    const parseSpy = vi.spyOn(artifactsDiff, "parseUnifiedPatch");
    onTestFinished(() => parseSpy.mockRestore());

    const bigPatch =
      "--- a/src/big.ts\n+++ b/src/big.ts\n@@ -1,1 +1,1 @@\n-old\n+" +
      "x".repeat(MAX_PREVIEW_BYTES + 128) +
      "\n";
    await openFile("big.diff", bigPatch);
    expect(
      document.querySelector('[data-artifacts-part="file-view"]')?.textContent,
    ).toContain("too large");
    expect(parseSpy).not.toHaveBeenCalled();

    await openFile("notes.diff", "just plain text, not a unified patch\n");
    expect(
      document
        .querySelector('[data-artifacts-part="file-view"]')!
        .getAttribute("data-view"),
    ).toBe("code");
    expect(parseSpy).not.toHaveBeenCalled();
  });

  it("matches extensionless repo docs (LICENSE, AUTHORS, CONTRIBUTORS, CHANGELOG) in fileKind", () => {
    expect(fileKind("LICENSE")).toBe("file-text-duo");
    expect(fileKind("AUTHORS")).toBe("file-text-duo");
    expect(fileKind("CONTRIBUTORS")).toBe("file-text-duo");
    expect(fileKind("CHANGELOG")).toBe("file-text-duo");
    expect(fileKind("LICENSE.md")).toBe("lang-markdown");
    expect(fileKind("CHANGELOG.md")).toBe("lang-markdown");
  });
});
