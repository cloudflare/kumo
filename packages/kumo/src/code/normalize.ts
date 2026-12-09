import { LANGUAGE_ALIASES } from "./types";
import type { LanguageAlias, LineRange, SupportedLanguage } from "./types";

const SUPPORTED_LANGUAGES = new Set<string>([
  "javascript",
  "typescript",
  "jsx",
  "tsx",
  "json",
  "jsonc",
  "html",
  "css",
  "python",
  "yaml",
  "markdown",
  "graphql",
  "sql",
  "bash",
  "shell",
  "diff",
  "hcl",
  "toml",
]);

const PLAIN_LANGUAGES = new Set(["", "plain", "plaintext", "text", "txt"]);

/**
 * Normalize a language identifier to its canonical `SupportedLanguage` name.
 * Returns `null` if the input is not a known canonical name or alias.
 */
export function normalizeLanguage(lang: string): SupportedLanguage | null {
  if (SUPPORTED_LANGUAGES.has(lang)) return lang as SupportedLanguage;
  if (lang in LANGUAGE_ALIASES) return LANGUAGE_ALIASES[lang as LanguageAlias];
  return null;
}

/**
 * Returns true if the language should render as plain unhighlighted text.
 */
export function isPlainLanguage(lang?: string): boolean {
  if (!lang) return true;
  return PLAIN_LANGUAGES.has(lang.toLowerCase());
}

/**
 * Expand a list of 1-indexed line numbers or `[start, end]` ranges into a `Set<number>`.
 */
export function expandLineRanges(ranges?: LineRange[]): Set<number> {
  const set = new Set<number>();
  if (!ranges?.length) return set;

  for (const entry of ranges) {
    if (typeof entry === "number") {
      if (entry >= 1) set.add(entry);
    } else if (Array.isArray(entry) && entry.length === 2) {
      const [start, end] = entry;
      const lo = Math.max(1, Math.min(start, end));
      const hi = Math.max(start, end);
      for (let line = lo; line <= hi; line++) {
        set.add(line);
      }
    }
  }

  return set;
}
