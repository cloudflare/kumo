import { createHash } from "node:crypto";
import { describe, it, expect } from "vite-plus/test";
import { existsSync, readdirSync, readFileSync } from "fs";
import { join } from "path";
import { buildLlmsFullTxt } from "./astro-markdown-pages.js";

const distDir = join(import.meta.dirname, "../../dist");

describe("markdown pages integration", () => {
  it("generates .md files for component pages", () => {
    const componentsDir = join(distDir, "components");

    if (!existsSync(componentsDir)) {
      throw new Error(
        "dist/components/ not found - run `pnpm build` before testing",
      );
    }

    const entries = readdirSync(componentsDir, { withFileTypes: true });
    const mdFiles = entries.filter((e) => e.isFile() && e.name.endsWith(".md"));
    const dirs = entries.filter((e) => e.isDirectory());

    // Every component directory should have a corresponding .md file
    expect(mdFiles.length).toBeGreaterThan(0);
    expect(mdFiles.length).toBe(dirs.length);

    // Spot check known components
    expect(existsSync(join(componentsDir, "badge.md"))).toBe(true);
    expect(existsSync(join(componentsDir, "button.md"))).toBe(true);
    expect(existsSync(join(componentsDir, "dialog.md"))).toBe(true);
  });

  it("generates .md files for other doc pages", () => {
    // Check a few key non-component pages
    expect(existsSync(join(distDir, "installation.md"))).toBe(true);
    expect(existsSync(join(distDir, "colors.md"))).toBe(true);
  });

  it("preserves the generated design skill", () => {
    const content = readFileSync(join(distDir, "skill.md"), "utf-8");

    expect(content).toContain("name: kumo-design");
  });

  it("generates changelog.md from the /changelog/all/ page", () => {
    const changelogPath = join(distDir, "changelog.md");
    expect(existsSync(changelogPath)).toBe(true);

    // Verify it contains all versions (not paginated) by checking first and last versions
    const content = readFileSync(changelogPath, "utf-8");
    expect(content).toContain("1.16.0"); // Recent version
    expect(content).toContain("0.2.0"); // Last/oldest version
  });

  it("generates llms.txt as a curated docs index", () => {
    const llmsPath = join(distDir, "llms.txt");
    expect(existsSync(llmsPath)).toBe(true);

    const content = readFileSync(llmsPath, "utf-8");
    expect(content).toContain("# Kumo");
    expect(content).toContain("This file is a curated index for LLMs");
    expect(content).toContain("https://kumo-ui.com/llms-full.txt");
    expect(content).toContain(
      "https://kumo-ui.com/.well-known/agent-skills/index.json",
    );
    expect(content).toContain("https://kumo-ui.com/installation.md");
    expect(content).toContain("https://kumo-ui.com/guides/forms.md");
    expect(content).toContain("https://kumo-ui.com/guides/overlays.md");
    expect(content).toContain("https://kumo-ui.com/guides/review.md");
    expect(content).toContain("https://kumo-ui.com/components/button.md");
    expect(content).toContain("https://kumo-ui.com/blocks/resource-list.md");
  });

  it("generates .md files for cross-cutting guides", () => {
    expect(existsSync(join(distDir, "guides", "forms.md"))).toBe(true);
    expect(existsSync(join(distDir, "guides", "overlays.md"))).toBe(true);
    expect(existsSync(join(distDir, "guides", "review.md"))).toBe(true);
  });

  it("generates llms-full.txt with docs pages in deterministic order", () => {
    const llmsFullPath = join(distDir, "llms-full.txt");
    expect(existsSync(llmsFullPath)).toBe(true);

    const content = readFileSync(llmsFullPath, "utf-8");
    expect(content).toContain("# Kumo");
    expect(content).toContain("> Source: https://kumo-ui.com/installation.md");
    expect(content).toContain("> Source: https://kumo-ui.com/guides/forms.md");
    expect(content).toContain(
      "> Source: https://kumo-ui.com/guides/overlays.md",
    );
    expect(content).toContain("> Source: https://kumo-ui.com/guides/review.md");
    expect(content).toContain(
      "> Source: https://kumo-ui.com/components/button.md",
    );
    expect(content).not.toContain("> Source: https://kumo-ui.com/changelog.md");
    expect(content).not.toContain("> Source: https://kumo-ui.com/tests/");
  });

  it("generates /.well-known/agent-skills/index.json matching dist/skill.md", () => {
    const indexPath = join(
      distDir,
      ".well-known",
      "agent-skills",
      "index.json",
    );
    expect(existsSync(indexPath)).toBe(true);

    const index = JSON.parse(readFileSync(indexPath, "utf-8"));
    expect(index.$schema).toBe(
      "https://schemas.agentskills.io/discovery/0.2.0/schema.json",
    );
    expect(index.skills).toHaveLength(1);

    const [skill] = index.skills;
    expect(skill.name).toBe("kumo-design");
    expect(skill.type).toBe("skill-md");
    expect(skill.url).toBe("/skill.md");

    const skillContent = readFileSync(join(distDir, "skill.md"), "utf-8");
    const expectedDigest = `sha256:${createHash("sha256").update(skillContent, "utf8").digest("hex")}`;
    expect(skill.digest).toBe(expectedDigest);
  });
});

describe("buildLlmsFullTxt", () => {
  it("orders sections deterministically and excludes changelog and tests", () => {
    const pages = new Map<string, string>([
      ["/blocks/page-header.md", "# Page Header"],
      ["/changelog.md", "# Changelog"],
      ["/components/button.md", "# Button"],
      ["/guides/forms.md", "# Forms"],
      ["/installation.md", "# Installation"],
      ["/tests/badge.md", "# Badge Test"],
    ]);

    const output = buildLlmsFullTxt(pages);
    const sources = [...output.matchAll(/^> Source: (.+)$/gm)].map((m) => m[1]);
    expect(sources).toEqual([
      "https://kumo-ui.com/installation.md",
      "https://kumo-ui.com/guides/forms.md",
      "https://kumo-ui.com/components/button.md",
      "https://kumo-ui.com/blocks/page-header.md",
    ]);
  });
});
