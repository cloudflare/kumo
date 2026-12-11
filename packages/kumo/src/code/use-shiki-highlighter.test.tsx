import { describe, expect, it, vi } from "vite-plus/test";
import { renderHook } from "@testing-library/react";
import {
  CodeContext,
  type CodeContextValue,
  type InternalCodeEngine,
} from "./context";
import { useCodeHighlighter } from "./use-code-highlighter";
import { useShikiHighlighter } from "./use-shiki-highlighter";

function createMockEngine(supported: string[]): InternalCodeEngine {
  return {
    supportsLanguage: vi.fn((lang: string) => supported.includes(lang)),
    tokenize: vi.fn((code: string, lang: string) => ({
      lang,
      lines: [[{ content: code }]],
    })),
    highlightHtml: vi.fn((code: string) => `<pre><code>${code}</code></pre>`),
  };
}

function wrapper(contextValue: CodeContextValue) {
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <CodeContext.Provider value={contextValue}>
        {children}
      </CodeContext.Provider>
    );
  };
}

describe("useCodeHighlighter & useShikiHighlighter", () => {
  it("throws when used outside provider", () => {
    expect(() => renderHook(() => useCodeHighlighter())).toThrow(
      /useCodeHighlighter must be used within a CodeProvider/,
    );
    expect(() => renderHook(() => useShikiHighlighter())).toThrow(
      /useShikiHighlighter must be used within a ShikiProvider/,
    );
  });

  it("returns null while loading", () => {
    const { result } = renderHook(() => useCodeHighlighter(), {
      wrapper: wrapper({
        engine: null,
        isLoading: true,
        error: null,
        languages: ["javascript"],
        labels: { copy: "Copy", copied: "Copied!" },
      }),
    });

    expect(result.current.tokenize("const x = 1;", "javascript")).toBeNull();
    expect(result.current.highlight("const x = 1;", "javascript")).toBeNull();
    expect(result.current.isLoading).toBe(true);
    expect(result.current.isReady).toBe(false);
  });

  it("returns null and warns when language is not configured", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const engine = createMockEngine(["typescript"]);

    const { result } = renderHook(() => useCodeHighlighter(), {
      wrapper: wrapper({
        engine,
        isLoading: false,
        error: null,
        languages: ["typescript"],
        labels: { copy: "Copy", copied: "Copied!" },
      }),
    });

    expect(result.current.tokenize("fn main() {}", "rust")).toBeNull();
    expect(engine.tokenize).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('Language "rust" is not in the CodeProvider'),
    );

    warnSpy.mockRestore();
  });

  it("returns null and warns when engine throws", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const engine: InternalCodeEngine = {
      supportsLanguage: () => true,
      tokenize: () => {
        throw new Error("tokenize error");
      },
      highlightHtml: () => {
        throw new Error("html error");
      },
    };

    const { result } = renderHook(() => useCodeHighlighter(), {
      wrapper: wrapper({
        engine,
        isLoading: false,
        error: null,
        languages: ["javascript"],
        labels: { copy: "Copy", copied: "Copied!" },
      }),
    });

    expect(result.current.tokenize("const x = 1;", "javascript")).toBeNull();
    expect(result.current.highlight("const x = 1;", "javascript")).toBeNull();
    expect(warnSpy).toHaveBeenCalledTimes(2);

    warnSpy.mockRestore();
  });
});
