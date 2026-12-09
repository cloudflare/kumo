import type { AstroIntegration } from "astro";
import { readFile, writeFile } from "fs/promises";
import path, { join } from "path";
import { glob } from "fs/promises";
import { htmlToMarkdown } from "./html-to-markdown.js";

interface MarkdownPagesOptions {
  passthroughPaths?: string[];
  siteUrl?: string;
}

const LLMS_FULL_EXCLUDED_PATHS = new Set(["/changelog.md", "/404.md"]);

function llmsFullSectionOrder(mdPath: string): number {
  if (mdPath.startsWith("/guides/")) return 1;
  if (mdPath.startsWith("/components/")) return 2;
  if (mdPath === "/charts.md" || mdPath.startsWith("/charts/")) return 3;
  if (mdPath.startsWith("/blocks/")) return 4;
  return 0;
}

export function buildLlmsFullTxt(
  pages: ReadonlyMap<string, string>,
  siteUrl = "https://kumo-ui.com",
): string {
  const normalizedSiteUrl = siteUrl.replace(/\/+$/, "");
  const entries = [...pages.entries()]
    .filter(
      ([mdPath]) =>
        !LLMS_FULL_EXCLUDED_PATHS.has(mdPath) && !mdPath.startsWith("/tests/"),
    )
    .toSorted(([a], [b]) => {
      const sectionDiff = llmsFullSectionOrder(a) - llmsFullSectionOrder(b);
      if (sectionDiff !== 0) return sectionDiff;
      if (a === "/installation.md") return -1;
      if (b === "/installation.md") return 1;
      if (a === "/charts.md") return -1;
      if (b === "/charts.md") return 1;
      return a.localeCompare(b);
    });

  const header = [
    "# Kumo",
    "",
    `> Cloudflare's React component library for building product interfaces. Full documentation in one file. Index: ${normalizedSiteUrl}/llms.txt. Design skill: ${normalizedSiteUrl}/skill.md. Agent skills discovery: ${normalizedSiteUrl}/.well-known/agent-skills/index.json.`,
  ].join("\n");

  const body = entries
    .map(
      ([mdPath, markdown]) =>
        `> Source: ${normalizedSiteUrl}${mdPath}\n\n${markdown.trim()}`,
    )
    .join("\n\n---\n\n");

  return body ? `${header}\n\n${body}\n` : `${header}\n`;
}

/**
 * Astro integration that serves and generates Markdown versions of doc pages
 * and bundles them into /llms-full.txt at build time.
 *
 * Dev mode: Vite middleware intercepts .md requests, fetches the corresponding
 * HTML page from the dev server, and converts it to Markdown on the fly.
 *
 * Build: After the build completes, reads each generated HTML file from the
 * output directory, writes a corresponding .md file (e.g., dist/components/badge.md),
 * and writes dist/llms-full.txt with all doc pages concatenated in deterministic order.
 *
 * These .md files are used by the "Copy page" and "View as Markdown" features,
 * as well as Claude/ChatGPT integration URLs.
 */
export function markdownPages({
  passthroughPaths = [],
  siteUrl = "https://kumo-ui.com",
}: MarkdownPagesOptions = {}): AstroIntegration {
  const passthroughPathSet = new Set(passthroughPaths);

  return {
    name: "markdown-pages",
    hooks: {
      "astro:server:setup": ({ server }) => {
        server.middlewares.use(async (req, res, next) => {
          const url = req.url ?? "";
          const pathname = new URL(url, "http://localhost").pathname;
          if (!pathname.endsWith(".md") || passthroughPathSet.has(pathname)) {
            return next();
          }

          // /components/badge.md -> /components/badge/
          // /changelog.md -> /changelog/all/ (full unpaginated version)
          let htmlPath = pathname.replace(/\.md$/, "/");
          if (htmlPath === "/changelog/") {
            htmlPath = "/changelog/all/";
          }

          try {
            // Fetch the HTML page from the dev server
            const address = server.httpServer?.address();
            const port =
              address && typeof address === "object" ? address.port : 4321;
            const pageUrl = `http://localhost:${port}${htmlPath}`;

            const response = await fetch(pageUrl, {
              headers: { Accept: "text/html" },
            });

            if (!response.ok) {
              res.statusCode = 404;
              res.end("Page not found");
              return;
            }

            const html = await response.text();
            const markdown = htmlToMarkdown(html);

            res.setHeader("Content-Type", "text/markdown; charset=utf-8");
            res.end(markdown);
          } catch (error) {
            console.error(`[markdown-pages] Failed to convert ${url}:`, error);
            res.statusCode = 500;
            res.end("Internal server error");
          }
        });
      },

      "astro:build:done": async ({ dir, logger }) => {
        const outDir = dir.pathname;
        let generated = 0;
        let skipped = 0;
        const generatedPages = new Map<string, string>();

        // Find all index.html files in the output directory
        const htmlFiles: string[] = [];
        for await (const entry of glob(join(outDir, "**/index.html"))) {
          htmlFiles.push(entry);
        }

        // Changelog has paginated pages (/changelog/, /changelog/2/, etc.)
        // but only one .md file — generated from the unpaginated /changelog/all/ page
        const changelogAllPage = join("changelog", "all", "index.html");
        const changelogDir = `${path.sep}changelog${path.sep}`;

        for (const htmlFile of htmlFiles) {
          try {
            if (
              htmlFile.includes(changelogDir) &&
              !htmlFile.endsWith(changelogAllPage)
            ) {
              skipped++;
              continue;
            }

            const html = await readFile(htmlFile, "utf-8");

            // Only generate .md for pages that have a <main> element
            // (i.e., doc pages using DocLayout, not the homepage or special pages)
            if (!/<main[^>]*>/i.test(html)) {
              skipped++;
              continue;
            }

            const markdown = htmlToMarkdown(html);

            if (!markdown.trim()) {
              skipped++;
              continue;
            }

            // changelog/all/index.html → changelog.md, others → sibling .md
            const mdFile = htmlFile.endsWith(changelogAllPage)
              ? join(outDir, "changelog.md")
              : htmlFile.replace(/\/index\.html$/, ".md");
            const mdPath = `/${path.relative(outDir, mdFile).split(path.sep).join("/")}`;
            if (passthroughPathSet.has(mdPath)) {
              skipped++;
              continue;
            }
            await writeFile(mdFile, markdown, "utf-8");
            generatedPages.set(mdPath, markdown);
            generated++;
          } catch (error) {
            logger.warn(
              `Failed to generate markdown for ${htmlFile}: ${String(error)}`,
            );
            skipped++;
          }
        }

        const llmsFullTxt = buildLlmsFullTxt(generatedPages, siteUrl);
        await writeFile(join(outDir, "llms-full.txt"), llmsFullTxt, "utf-8");

        logger.info(
          `Generated ${generated} markdown pages (${skipped} skipped) and llms-full.txt`,
        );
      },
    },
  };
}
