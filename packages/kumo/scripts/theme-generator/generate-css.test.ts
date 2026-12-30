import { describe, expect, it } from "vite-plus/test";
import { THEME_CONFIG } from "./config";
import { generateKumoThemeCSS, generateThemeOverrideCSS } from "./generate-css";

function countOccurrences(source: string, needle: string): number {
  return source.split(needle).length - 1;
}

describe("theme css generator", () => {
  it("emits kumo runtime fallback selectors inside base layer", () => {
    const css = generateKumoThemeCSS(THEME_CONFIG);

    expect(css).toContain("@layer base {");
    expect(css).toContain(':root, [data-theme="kumo"] {');
    expect(css).toContain(
      ':root[data-mode="dark"], [data-mode="dark"]:not([data-theme]), [data-mode="dark"] [data-theme="kumo"], [data-theme="kumo"][data-mode="dark"], [data-theme="kumo"] [data-mode="dark"] {',
    );
  });

  it("emits override theme runtime fallbacks in base layers only", () => {
    const css = generateThemeOverrideCSS(THEME_CONFIG, "fedramp");

    expect(countOccurrences(css, "@layer base {")).toBe(2);
    expect(css).toContain('  [data-theme="fedramp"] {');
    expect(css).toContain(
      '  [data-mode="dark"] [data-theme="fedramp"], [data-theme="fedramp"][data-mode="dark"], [data-theme="fedramp"] [data-mode="dark"] {',
    );
    expect(css).not.toMatch(/\n\[data-theme="fedramp"\] \{/);
  });

  it("emits scale tokens in @theme blocks with their CSS prefix", () => {
    const css = generateKumoThemeCSS(THEME_CONFIG);

    // Tailwind namespaces (--spacing-*, --radius-*) and bare --kumo-* names
    expect(css).toMatch(
      /@theme \{\n {2}\/\* Control size scale \*\/\n {2}--spacing-kumo-control-xs: 1\.25rem;/,
    );
    expect(css).toContain("--radius-kumo-dialog: 0.75rem;");
    expect(css).toContain("--kumo-ring-width-focus: 2px;");
  });
});
