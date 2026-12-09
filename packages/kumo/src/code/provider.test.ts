import { describe, expect, it } from "vite-plus/test";
import { normalizeLanguage } from "./provider";
import { convertTokensResult, expandLineRanges } from "./languages";

describe("normalizeLanguage", () => {
  it("returns canonical names unchanged", () => {
    for (const lang of [
      "javascript",
      "typescript",
      "bash",
      "markdown",
      "yaml",
      "python",
      "graphql",
      "sql",
      "json",
      "html",
      "css",
      "jsx",
      "tsx",
      "jsonc",
      "shell",
      "diff",
      "hcl",
      "toml",
    ]) {
      expect(normalizeLanguage(lang)).toBe(lang);
    }
  });

  it("normalizes common aliases to canonical names", () => {
    expect(normalizeLanguage("js")).toBe("javascript");
    expect(normalizeLanguage("cjs")).toBe("javascript");
    expect(normalizeLanguage("mjs")).toBe("javascript");
    expect(normalizeLanguage("ts")).toBe("typescript");
    expect(normalizeLanguage("cts")).toBe("typescript");
    expect(normalizeLanguage("mts")).toBe("typescript");
    expect(normalizeLanguage("sh")).toBe("bash");
    expect(normalizeLanguage("zsh")).toBe("bash");
    expect(normalizeLanguage("yml")).toBe("yaml");
    expect(normalizeLanguage("py")).toBe("python");
    expect(normalizeLanguage("md")).toBe("markdown");
    expect(normalizeLanguage("gql")).toBe("graphql");
  });

  it("returns null for unsupported or empty languages", () => {
    expect(normalizeLanguage("rust")).toBeNull();
    expect(normalizeLanguage("go")).toBeNull();
    expect(normalizeLanguage("")).toBeNull();
  });
});

describe("expandLineRanges", () => {
  it("expands single numbers and inclusive [start, end] ranges", () => {
    expect([...expandLineRanges([1, [3, 5], 8])]).toEqual([1, 3, 4, 5, 8]);
    expect([...expandLineRanges([[5, 3]])]).toEqual([3, 4, 5]);
    expect([...expandLineRanges(undefined)]).toEqual([]);
  });
});

describe("convertTokensResult", () => {
  it("converts kebab-case htmlStyle keys to camelCase React style properties", () => {
    const result = convertTokensResult(
      {
        tokens: [
          [
            {
              content: "const",
              offset: 0,
              htmlStyle: {
                color: "light-dark(#d73a49, #a0a0a0)",
                "font-style": "italic",
                "font-weight": "700",
              },
            },
          ],
        ],
      },
      "tsx",
    );

    expect(result).toEqual({
      lang: "tsx",
      lines: [
        [
          {
            content: "const",
            style: {
              color: "light-dark(#d73a49, #a0a0a0)",
              fontStyle: "italic",
              fontWeight: "700",
            },
          },
        ],
      ],
    });
  });
});
