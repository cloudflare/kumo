import { describe, expect, it } from "vite-plus/test";
import { createServerHighlighter, highlightCode, tokenizeCode } from "./server";

describe("@cloudflare/kumo/code/server", () => {
  it("highlights code to HTML using native light-dark() colors", async () => {
    const html = await highlightCode("const x = 1;", "tsx");
    expect(html).toContain("<pre");
    expect(html).toContain("light-dark(");
    expect(html).not.toContain("--shiki-dark");
  });

  it("tokenizes code into engine-agnostic HighlightedCode lines", async () => {
    const result = await tokenizeCode("const x = 1;\n// comment", "ts");
    expect(result.lang).toBe("typescript");
    expect(result.lines).toHaveLength(2);
    expect(result.lines[0].map((t) => t.content).join("")).toBe("const x = 1;");
    expect(result.lines[0][0].style?.color).toContain("light-dark(");
  });

  it("supports reusable createServerHighlighter for both HTML and tokens", async () => {
    const highlighter = await createServerHighlighter({
      languages: ["tsx", "bash", "jsonc"],
    });

    const html = highlighter.highlight('echo "hello"', "sh");
    expect(html).toContain("light-dark(");

    const tokens = highlighter.tokenize(
      '{\n  // comment\n  "a": 1\n}',
      "jsonc",
    );
    expect(tokens.lines).toHaveLength(4);

    highlighter.dispose();
  });
});
