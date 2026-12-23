import { readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import { parseThemeBlocks } from "./vite-plugin-kumo-colors";

describe("parseThemeBlocks", () => {
  it("reads declarations from every @theme block and skips other rules", () => {
    const css = `
      @theme {
        /* comment */
        --color-red-650: oklch(55% 0.238 27.4);
      }
      :root { --not-theme: 1px; }
      @theme {
        --ease-bounce: cubic-bezier(
          0.2, 0, 0, 1.5
        );
      }
    `;

    expect(parseThemeBlocks(css)).toEqual([
      {
        name: "--color-red-650",
        light: "oklch(55% 0.238 27.4)",
        dark: "oklch(55% 0.238 27.4)",
      },
      {
        name: "--ease-bounce",
        light: "cubic-bezier( 0.2, 0, 0, 1.5 )",
        dark: "cubic-bezier( 0.2, 0, 0, 1.5 )",
      },
    ]);
  });

  it("finds the hand-written theme variables in kumo-binding.css", () => {
    const css = readFileSync(
      new URL("../../../kumo/src/styles/kumo-binding.css", import.meta.url),
      "utf8",
    );
    const names = parseThemeBlocks(css).map((v) => v.name);

    expect(names).toContain("--color-kumo-neutral-950");
    expect(names).toContain("--ease-bounce");
    expect(names).toContain("--default-transition-duration");
  });
});
