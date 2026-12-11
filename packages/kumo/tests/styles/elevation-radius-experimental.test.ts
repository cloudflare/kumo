import { describe, it, expect } from "vite-plus/test";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const stylesDir = join(__dirname, "../../src/styles");
const experimentalCss = readFileSync(
  join(stylesDir, "elevation-radius-experimental.css"),
  "utf-8",
);
const kumoCss = readFileSync(join(stylesDir, "kumo.css"), "utf-8");
const kumoBindingCss = readFileSync(
  join(stylesDir, "kumo-binding.css"),
  "utf-8",
);

describe("elevation-radius-experimental.css (opt-in research tokens)", () => {
  it("stays strictly opt-in and is not imported by default Kumo stylesheets", () => {
    expect(kumoCss).not.toContain("elevation-radius-experimental");
    expect(kumoBindingCss).not.toContain("elevation-radius-experimental");
  });

  it("defines the single-input concentric radius scale scoped to :root and [data-kumo-radius]", () => {
    expect(experimentalCss).toContain(":root,\n[data-kumo-radius]");
    expect(experimentalCss).toContain(
      "--kumo-radius-base: clamp(0px, var(--kumo-radius, 6px), 100px)",
    );
    for (const token of [
      "--kumo-corner-1",
      "--kumo-corner-4",
      "--kumo-corner-6",
      "--kumo-corner-check",
      "--kumo-corner-box-4",
      "--kumo-corner-box-6",
      "--kumo-corner-box-8",
      "--kumo-corner-box-10",
      "--kumo-corner-box-6-inset",
      "--kumo-corner-box-8-inset",
      "--kumo-corner-box-10-inset",
    ]) {
      expect(experimentalCss).toContain(token);
    }
  });

  it("defines composable light-dark() elevation shadow tiers and state swaps", () => {
    expect(experimentalCss).toContain("light-dark(");
    expect(experimentalCss).not.toContain('[data-mode="dark"]');
    for (const token of [
      "--shadow-kumo-subtle:",
      "--shadow-kumo-base:",
      "--shadow-kumo-strong:",
      "--shadow-kumo-stronger:",
      "--shadow-kumo-toast:",
      "--shadow-kumo-subtle-focus:",
      "--shadow-kumo-subtle-danger:",
      "--shadow-kumo-subtle-no-inset:",
    ]) {
      expect(experimentalCss).toContain(token);
    }
  });
});
