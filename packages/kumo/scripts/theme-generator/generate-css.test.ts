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

  it("emits formalized scale tokens in @theme blocks", () => {
    const css = generateKumoThemeCSS(THEME_CONFIG);

    expect(css).toContain("--spacing-kumo-control-xs: 1.25rem;");
    expect(css).toContain("--spacing-kumo-control-sm: 1.625rem;");
    expect(css).toContain("--spacing-kumo-control-base: 2.25rem;");
    expect(css).toContain("--spacing-kumo-control-lg: 2.5rem;");
    expect(css).toContain("--radius-kumo-control-xs: 0.25rem;");
    expect(css).toContain("--radius-kumo-control-sm: 0.375rem;");
    expect(css).toContain("--radius-kumo-control: 0.5rem;");
    expect(css).toContain("--radius-kumo-card: 0.5rem;");
    expect(css).toContain("--radius-kumo-dialog: 0.75rem;");
    expect(css).toContain("--shadow-kumo-control:");
    expect(css).toContain("--shadow-kumo-elevated:");
    expect(css).toContain("--shadow-kumo-popover:");
    expect(css).toContain("--shadow-kumo-overlay:");
    expect(css).toContain("--font-weight-kumo-emphasis: 500;");
    expect(css).toContain("--font-weight-kumo-heading: 600;");
    expect(css).toContain(
      "--ease-kumo-drawer: cubic-bezier(0.32, 0.72, 0, 1);",
    );
    expect(css).toContain("--kumo-duration-fast: 150ms;");
    expect(css).toContain("--kumo-duration-base: 200ms;");
    expect(css).toContain("--kumo-duration-drawer: 450ms;");
    expect(css).toContain("--kumo-ring-width-focus: 2px;");
    expect(css).toContain("--kumo-ring-width-input: 1.5px;");
    expect(css).toContain("--kumo-ring-width-hairline: 0.3px;");
    expect(css).toContain("--kumo-z-sticky: 1;");
    expect(css).toContain("--kumo-z-raised: 2;");
  });
});
