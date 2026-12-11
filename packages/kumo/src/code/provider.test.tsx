import { describe, expect, it, vi, beforeEach } from "vite-plus/test";
import { useState } from "react";
import { render, waitFor, screen, fireEvent } from "@testing-library/react";
import { createHighlighter } from "@pierre/highlights/core";
import { CodeProvider, ShikiProvider } from "./provider";
import { CodeBlock } from "./code-block";
import { CodeHighlighted } from "./code-highlighted";
import { useCodeHighlighter } from "./use-code-highlighter";
import { useShikiHighlighter } from "./use-shiki-highlighter";
import type { HighlightedCode, LanguageInput } from "./types";

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

vi.mock("@pierre/highlights/core", () => ({
  createHighlighter: vi.fn(),
}));

vi.mock("@pierre/highlights", () => ({
  isSupportedLanguage: vi.fn((lang: string) =>
    ["rust", "tsx", "javascript", "ansi"].includes(lang),
  ),
  codeToTokens: vi.fn((code: string) => ({
    tokens: code.split("\n").map((line) => [
      {
        content: line,
        offset: 0,
        htmlStyle: { color: "light-dark(#24292e, #ffffff)" },
      },
    ]),
  })),
  codeToHtml: vi.fn((code: string) =>
    new TextEncoder().encode(`<pre><code>${code}</code></pre>`),
  ),
}));

vi.mock("@pierre/highlights/themes/github-light", () => ({
  default: {
    name: "GitHub Light",
    id: "github-light",
    appearance: "light",
    style: {},
  },
}));

vi.mock("@pierre/highlights/themes/vesper", () => ({
  default: { name: "Vesper", id: "vesper", appearance: "dark", style: {} },
}));

const makeMockLang = (name: string) => ({
  default: { name, aliases: {}, wasm: "" },
});

vi.mock("@pierre/highlights/langs/javascript", () =>
  makeMockLang("typescript"),
);
vi.mock("@pierre/highlights/langs/typescript", () =>
  makeMockLang("typescript"),
);
vi.mock("@pierre/highlights/langs/jsx", () => makeMockLang("typescript"));
vi.mock("@pierre/highlights/langs/tsx", () => makeMockLang("typescript"));
vi.mock("@pierre/highlights/langs/json", () => makeMockLang("json"));
vi.mock("@pierre/highlights/langs/html", () => makeMockLang("html"));
vi.mock("@pierre/highlights/langs/css", () => makeMockLang("css"));
vi.mock("@pierre/highlights/langs/python", () => makeMockLang("python"));
vi.mock("@pierre/highlights/langs/yaml", () => makeMockLang("yaml"));
vi.mock("@pierre/highlights/langs/markdown", () => makeMockLang("markdown"));
vi.mock("@pierre/highlights/langs/graphql", () => makeMockLang("graphql"));
vi.mock("@pierre/highlights/langs/sql", () => makeMockLang("sql"));
vi.mock("@pierre/highlights/langs/shellscript", () =>
  makeMockLang("shellscript"),
);
vi.mock("@pierre/highlights/langs/diff", () => makeMockLang("diff"));
vi.mock("@pierre/highlights/langs/terraform", () => makeMockLang("terraform"));
vi.mock("@pierre/highlights/langs/toml", () => makeMockLang("toml"));

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

function StateProbe() {
  const { isLoading, error, isReady } = useCodeHighlighter();
  const status = error ? "error" : isLoading ? "loading" : "ready";
  return <div data-testid="probe">{isReady ? "ready" : status}</div>;
}

function RustConsumer() {
  const { tokenize, isReady } = useCodeHighlighter();
  if (!isReady) return <div data-testid="status">loading</div>;
  const result = tokenize("fn main() {}", "rust");
  return (
    <div data-testid="status">
      {result ? result.lines[0][0].content : "null"}
    </div>
  );
}

function CounterWrapper() {
  const [count, setCount] = useState(0);
  return (
    <div>
      <button onClick={() => setCount((c) => c + 1)}>bump {count}</button>
      <CodeBlock code="const x = 1;" lang="javascript" />
    </div>
  );
}

function LegacyConsumer() {
  const { highlight, isReady } = useShikiHighlighter();
  if (!isReady) return <div data-testid="legacy">loading</div>;
  const html = highlight("const x = 1;", "js");
  return <div data-testid="legacy">{html ? "ok" : "failed"}</div>;
}

describe("CodeProvider and CodeBlock", () => {
  let mockHighlighter: {
    codeToTokens: ReturnType<typeof vi.fn>;
    codeToHtml: ReturnType<typeof vi.fn>;
    getLoadedLanguages: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    mockHighlighter = {
      codeToTokens: vi.fn((code: string) => ({
        tokens: code.split("\n").map((line) =>
          line
            ? [
                {
                  content: line,
                  offset: 0,
                  htmlStyle: { color: "light-dark(#d73a49, #a0a0a0)" },
                },
              ]
            : [],
        ),
      })),
      codeToHtml: vi.fn((code: string) =>
        new TextEncoder().encode(`<pre><code>${code}</code></pre>`),
      ),
      getLoadedLanguages: vi.fn(() => ["javascript", "typescript"]),
    };
    vi.mocked(createHighlighter).mockClear();
    vi.mocked(createHighlighter).mockResolvedValue(mockHighlighter as any);
  });

  it("deduplicates aliases and shared language modules on init", async () => {
    render(
      <CodeProvider
        languages={[
          "js",
          "ts",
          "javascript",
          "tsx",
          "bash",
          "shell",
          "json",
          "jsonc",
        ]}
      >
        <div>child</div>
      </CodeProvider>,
    );

    await waitFor(() => {
      expect(createHighlighter).toHaveBeenCalledTimes(1);
    });

    // typescript (js/ts/javascript/tsx), shellscript (bash/shell), json (json/jsonc) = 3 modules
    const options = vi.mocked(createHighlighter).mock.calls[0][0];
    expect(options.langs).toHaveLength(3);
  });

  it("does not reinitialize for an equivalent inline languages array", async () => {
    const { rerender } = render(
      <CodeProvider languages={["ts", "js"]}>
        <div>child</div>
      </CodeProvider>,
    );

    await waitFor(() => {
      expect(createHighlighter).toHaveBeenCalledTimes(1);
    });

    rerender(
      <CodeProvider languages={["javascript", "typescript"]}>
        <div>child</div>
      </CodeProvider>,
    );

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(createHighlighter).toHaveBeenCalledTimes(1);
  });

  it("reinitializes when languages change and clears stale errors on retry", async () => {
    vi.mocked(createHighlighter).mockRejectedValueOnce(new Error("boom"));

    const { rerender } = render(
      <CodeProvider languages={["javascript"]}>
        <StateProbe />
      </CodeProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("probe").textContent).toBe("error");
    });

    rerender(
      <CodeProvider languages={["javascript", "python"]}>
        <StateProbe />
      </CodeProvider>,
    );
    expect(screen.getByTestId("probe").textContent).toBe("loading");

    await waitFor(() => {
      expect(screen.getByTestId("probe").textContent).toBe("ready");
    });
  });

  it("supports languages='all' without calling createHighlighter", async () => {
    render(
      <CodeProvider languages="all">
        <RustConsumer />
      </CodeProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("status").textContent).toBe("fn main() {}");
    });
    expect(createHighlighter).not.toHaveBeenCalled();
  });

  it("renders tokens with light-dark() and does not re-tokenize on unrelated state updates", async () => {
    render(
      <CodeProvider languages={["javascript"]}>
        <CounterWrapper />
      </CodeProvider>,
    );

    await waitFor(() => {
      expect(mockHighlighter.codeToTokens).toHaveBeenCalledTimes(1);
    });

    expect(mockHighlighter.codeToTokens).toHaveBeenCalledWith(
      "const x = 1;",
      expect.objectContaining({
        lang: "javascript",
        defaultColor: "light-dark()",
      }),
    );

    fireEvent.click(screen.getByRole("button", { name: /bump/ }));
    expect(mockHighlighter.codeToTokens).toHaveBeenCalledTimes(1);
  });

  it("renders pre-highlighted tokens without a CodeProvider", () => {
    const highlighted: HighlightedCode = {
      lang: "tsx",
      lines: [
        [
          { content: "const ", style: { color: "#d73a49" } },
          { content: "x = 1;", style: { color: "#24292e" } },
        ],
      ],
    };

    const { container } = render(
      <CodeBlock code="const x = 1;" lang="tsx" highlighted={highlighted} />,
    );

    const tokens = container.querySelectorAll("[data-line] > span > span");
    expect(tokens).toHaveLength(2);
    expect(tokens[0].textContent).toBe("const ");
    expect((tokens[0] as HTMLElement).style.color).toBeTruthy();
    expect(tokens[1].textContent).toBe("x = 1;");
  });

  it("sets accessible scrollable region, focus-within copy button, and aria-hidden line numbers", () => {
    const { container } = render(
      <CodeBlock
        code={"line 1\nline 2\nline 3"}
        lang="typescript"
        title="example.ts"
        showLineNumbers
        startLine={10}
      />,
    );

    const region = screen.getByRole("region", { name: "example.ts code" });
    expect(region.tagName).toBe("PRE");
    expect(region.getAttribute("tabindex")).toBe("0");

    const lineNumbers = container.querySelectorAll(".kumo-line-numbers");
    expect(lineNumbers).toHaveLength(3);
    expect(lineNumbers[0].getAttribute("aria-hidden")).toBe("true");
    expect(lineNumbers[0].classList.contains("select-none")).toBe(true);
    expect(lineNumbers[0].textContent).toBe("10");
    expect(lineNumbers[2].textContent).toBe("12");

    // Copy button present by default for variant="default"
    expect(screen.getByRole("button", { name: "Copy" })).toBeTruthy();
  });

  it("reveals floating copy button on focus-within when no title is set", () => {
    render(<CodeBlock code={"const a = 1;\nconst b = 2;"} lang="ts" />);

    const copyWrapper = screen.getByRole("button", {
      name: "Copy",
    }).parentElement;
    expect(copyWrapper?.className).toContain("focus-within:opacity-100");
    expect(copyWrapper?.className).toContain(
      "group-focus-within/code:opacity-100",
    );
  });

  it("renders line highlights, diff markers with sr-only cues, and focus dimming", () => {
    const { container } = render(
      <CodeBlock
        code={"line 1\nline 2\nline 3\nline 4\nline 5"}
        lang="ts"
        highlightLines={[1, [4, 5]]}
        diffLines={{ added: [3], removed: [2] }}
        focusLines={[2, 3]}
      />,
    );

    const lines = container.querySelectorAll("[data-line]");
    expect(lines).toHaveLength(5);

    // Highlighted lines: 1, 4, 5
    expect(lines[0].getAttribute("data-highlighted")).toBe("true");
    expect(lines[3].getAttribute("data-highlighted")).toBe("true");
    expect(lines[4].getAttribute("data-highlighted")).toBe("true");

    // Diff lines: 2 removed, 3 added (gutter + sr-only cues)
    expect(lines[1].getAttribute("data-diff")).toBe("removed");
    expect(lines[1].textContent).toContain("-");
    expect(lines[1].querySelector(".sr-only")?.textContent).toContain(
      "Removed line",
    );

    expect(lines[2].getAttribute("data-diff")).toBe("added");
    expect(lines[2].textContent).toContain("+");
    expect(lines[2].querySelector(".sr-only")?.textContent).toContain(
      "Added line",
    );

    // Focus lines: 2 and 3 focused; 1, 4, 5 dimmed
    expect(lines[0].getAttribute("data-dimmed")).toBe("true");
    expect(lines[1].getAttribute("data-focused")).toBe("true");
    expect(lines[2].getAttribute("data-focused")).toBe("true");
    expect(lines[3].getAttribute("data-dimmed")).toBe("true");
  });

  it("preserves backwards compatibility for deprecated ShikiProvider, useShikiHighlighter, and CodeHighlighted", async () => {
    const { container } = render(
      <ShikiProvider
        engine="javascript"
        languages={["js", "ts", "unknown-lang" as LanguageInput]}
      >
        <LegacyConsumer />
        <CodeHighlighted code="const x = 1;" lang="js" variant="plain" />
      </ShikiProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("legacy").textContent).toBe("ok");
    });

    // CodeHighlighted defaults showCopyButton to false
    expect(screen.queryByRole("button", { name: "Copy" })).toBeNull();
    // Plain variant has no frame
    const codeRoot = container.querySelector(".kumo-code");
    expect(codeRoot?.classList.contains("rounded-none")).toBe(true);
    expect(codeRoot?.classList.contains("border-0")).toBe(true);
  });
});
