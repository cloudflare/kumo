import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vite-plus/test";

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcCssPath = join(__dirname, "prose.css");
const distCssPath = join(__dirname, "../../dist/styles/prose.css");
const css = readFileSync(srcCssPath, "utf-8");

describe("@cloudflare/kumo/styles/prose", () => {
  it("wraps rules in @layer components with Kumo semantic tokens and no typography plugin", () => {
    expect(css).toContain("@layer components");
    expect(css).toContain(":where(.kumo-prose)");
    expect(css).toContain(":where(.kumo-prose-sm)");
    expect(css).toContain("var(--text-color-kumo-default)");
    expect(css).toContain("var(--text-color-kumo-strong)");
    expect(css).toContain("var(--text-color-kumo-subtle)");
    expect(css).toContain("var(--text-color-kumo-link)");
    expect(css).toContain("var(--color-kumo-hairline)");
    expect(css).toContain("var(--color-kumo-tint)");
    expect(css).toContain("var(--color-kumo-recessed)");
    expect(css).not.toContain("@tailwindcss/typography");
    expect(css).not.toContain("--tw-prose-");
    expect(css).not.toContain("dark:");
  });

  it("guards .not-prose and [data-kumo-component] descendants inside .kumo-prose", () => {
    expect(css).toContain(".kumo-prose .not-prose");
    expect(css).toContain(".kumo-prose .not-prose *");
    expect(css).toContain(".kumo-prose [data-kumo-component]");
    expect(css).toContain(".kumo-prose [data-kumo-component] *");
  });

  it.skipIf(!existsSync(distCssPath))(
    "copies prose.css to dist/styles/prose.css during build",
    () => {
      expect(readFileSync(distCssPath, "utf-8")).toBe(css);
    },
  );
});
