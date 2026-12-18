import type { Language, Theme, TokensResult } from "@pierre/highlights/core";
import type { CodeToken, HighlightedCode, SupportedLanguage } from "./types";

export {
  expandLineRanges,
  isPlainLanguage,
  normalizeLanguage,
} from "./normalize";

/**
 * Pre-mapped language loaders using `@pierre/highlights/langs/*`.
 * Several languages share a single underlying lexer module (e.g., `json` covers
 * `jsonc`, `shellscript` covers `bash`/`shell`, `terraform` covers `hcl`).
 */
export const PIERRE_LANG_LOADERS: Record<
  SupportedLanguage,
  { moduleId: string; load: () => Promise<{ default: Language }> }
> = {
  javascript: {
    moduleId: "typescript",
    load: () => import("@pierre/highlights/langs/javascript"),
  },
  typescript: {
    moduleId: "typescript",
    load: () => import("@pierre/highlights/langs/typescript"),
  },
  jsx: {
    moduleId: "typescript",
    load: () => import("@pierre/highlights/langs/jsx"),
  },
  tsx: {
    moduleId: "typescript",
    load: () => import("@pierre/highlights/langs/tsx"),
  },
  json: {
    moduleId: "json",
    load: () => import("@pierre/highlights/langs/json"),
  },
  jsonc: {
    moduleId: "json",
    load: () => import("@pierre/highlights/langs/json"),
  },
  html: {
    moduleId: "html",
    load: () => import("@pierre/highlights/langs/html"),
  },
  css: {
    moduleId: "css",
    load: () => import("@pierre/highlights/langs/css"),
  },
  python: {
    moduleId: "python",
    load: () => import("@pierre/highlights/langs/python"),
  },
  yaml: {
    moduleId: "yaml",
    load: () => import("@pierre/highlights/langs/yaml"),
  },
  markdown: {
    moduleId: "markdown",
    load: () => import("@pierre/highlights/langs/markdown"),
  },
  graphql: {
    moduleId: "graphql",
    load: () => import("@pierre/highlights/langs/graphql"),
  },
  sql: {
    moduleId: "sql",
    load: () => import("@pierre/highlights/langs/sql"),
  },
  bash: {
    moduleId: "shellscript",
    load: () => import("@pierre/highlights/langs/shellscript"),
  },
  shell: {
    moduleId: "shellscript",
    load: () => import("@pierre/highlights/langs/shellscript"),
  },
  diff: {
    moduleId: "diff",
    load: () => import("@pierre/highlights/langs/diff"),
  },
  hcl: {
    moduleId: "terraform",
    load: () => import("@pierre/highlights/langs/terraform"),
  },
  toml: {
    moduleId: "toml",
    load: () => import("@pierre/highlights/langs/toml"),
  },
};

export const DEFAULT_CODE_LANGUAGES: SupportedLanguage[] = [
  "typescript",
  "tsx",
  "javascript",
  "jsx",
  "bash",
  "json",
  "css",
  "html",
];

/**
 * Load the deduplicated set of `@pierre/highlights` language modules for the
 * requested canonical `SupportedLanguage` list.
 */
export async function loadPierreLanguages(
  languages: SupportedLanguage[],
): Promise<Language[]> {
  const seenModules = new Set<string>();
  const loaders: Array<() => Promise<{ default: Language }>> = [];

  for (const lang of languages) {
    const entry = PIERRE_LANG_LOADERS[lang];
    if (!entry || seenModules.has(entry.moduleId)) continue;
    seenModules.add(entry.moduleId);
    loaders.push(entry.load);
  }

  const modules = await Promise.all(loaders.map((load) => load()));
  return modules.map((mod) => mod.default);
}

/**
 * Lazy-load Kumo's dual themes (`github-light` for light mode, `vesper` for dark mode).
 */
export async function loadPierreThemes(): Promise<{
  light: Theme;
  dark: Theme;
}> {
  const [githubLight, vesper] = await Promise.all([
    import("@pierre/highlights/themes/github-light"),
    import("@pierre/highlights/themes/vesper"),
  ]);
  return {
    light: githubLight.default,
    dark: vesper.default,
  };
}

/**
 * Convert a kebab-case CSS property name (e.g. `font-style`) to camelCase
 * (`fontStyle`) for React's `style` prop. Custom properties (`--*`) pass through.
 */
function toReactStyleKey(key: string): string {
  if (key.startsWith("--")) return key;
  return key.replace(/-([a-z])/g, (_, char: string) => char.toUpperCase());
}

/**
 * Convert a `@pierre/highlights` `TokensResult` into Kumo's public,
 * engine-agnostic `HighlightedCode` structure.
 */
export function convertTokensResult(
  result: TokensResult,
  lang?: string,
): HighlightedCode {
  const lines: CodeToken[][] = result.tokens.map((line) =>
    line.map((token) => {
      const style: Record<string, string> = {};
      let hasStyle = false;

      if (token.htmlStyle) {
        for (const [key, value] of Object.entries(token.htmlStyle)) {
          style[toReactStyleKey(key)] = value;
          hasStyle = true;
        }
      } else if (token.color) {
        style.color = token.color;
        hasStyle = true;
      }

      if (token.bgColor && !style.backgroundColor) {
        style.backgroundColor = token.bgColor;
        hasStyle = true;
      }

      return hasStyle
        ? { content: token.content, style }
        : { content: token.content };
    }),
  );

  return lang ? { lines, lang } : { lines };
}
