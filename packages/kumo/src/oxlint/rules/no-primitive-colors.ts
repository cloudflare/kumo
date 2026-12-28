import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { AstNode, OxlintRule } from "../types";
import { extractStrings } from "../utils/extract-strings";

const currentDir = dirname(fileURLToPath(import.meta.url));

const RULE_NAME = "no-primitive-colors";
const INVALID_TOKEN_RULE = "invalid-color-token";

/**
 * Groups: full class (with variants), utility prefix, color name. Per-side
 * border utilities (`border-b-`, `border-s-`, ...) are part of the prefix.
 */
export const TOKEN_RE =
  /(?:^|[^a-zA-Z0-9-])((?:[a-z-]+:)*(bg|border(?:-(?:bs|be|[trblxyse]))?|text|ring(?:-offset)?|fill|stroke|placeholder|caret|accent|decoration|divide|outline|from|via|to)-([a-z][a-z0-9-]*)(?:\/[0-9]{1,3})?)/gim;

export const TAILWIND_COLOR_FAMILIES = new Set([
  "red",
  "orange",
  "amber",
  "yellow",
  "lime",
  "green",
  "emerald",
  "teal",
  "cyan",
  "sky",
  "blue",
  "indigo",
  "violet",
  "purple",
  "fuchsia",
  "pink",
  "slate",
  "gray",
  "zinc",
  "neutral",
  "stone",
]);

const BUILTIN_COLORS = new Set(["white", "black"]);

function resolveThemeFile(filename: string): string | null {
  const candidates = [
    // Published bundle: dist/oxlint.js -> dist/styles/<filename>
    resolve(currentDir, "styles", filename),
    // Source / unit tests: src/oxlint/rules/ -> src/styles/<filename>
    resolve(currentDir, "../../styles", filename),
    // Fallback if chunked into dist/chunks/
    resolve(currentDir, "../styles", filename),
  ];

  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

function parseKumoSemanticColors() {
  const colorTokens = new Set<string>();
  const textColorTokens = new Set<string>();

  for (const filename of ["theme-kumo.css", "theme-fedramp.css"]) {
    const themePath = resolveThemeFile(filename);
    if (!themePath) continue;

    try {
      const css = readFileSync(themePath, "utf-8");

      const colorPropRe = /--color-([a-z][a-z0-9-]*)(?=\s*:)/gi;
      let match: RegExpExecArray | null;
      while ((match = colorPropRe.exec(css))) {
        const name = match[1];
        if (/^[a-z]+-\d{2,3}$/.test(name)) continue;
        colorTokens.add(name);
      }

      const textColorPropRe = /--text-color-([a-z][a-z0-9-]*)(?=\s*:)/gi;
      while ((match = textColorPropRe.exec(css))) {
        textColorTokens.add(match[1]);
      }
    } catch {
      // Skip unreadable theme files
    }
  }

  for (const color of BUILTIN_COLORS) {
    colorTokens.add(color);
    textColorTokens.add(color);
  }

  return { colorTokens, textColorTokens };
}

const {
  colorTokens: VALID_COLOR_TOKENS,
  textColorTokens: VALID_TEXT_COLOR_TOKENS,
} = parseKumoSemanticColors();

function findPrimitiveColor(str: string) {
  TOKEN_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = TOKEN_RE.exec(str))) {
    const [, fullToken, , colorName] = match;
    const colorFamily = colorName.replace(/-\d+$/, "");
    if (TAILWIND_COLOR_FAMILIES.has(colorFamily)) return { token: fullToken };
  }

  return null;
}

const HAS_KUMO_THEME_TOKENS = [
  ...VALID_COLOR_TOKENS,
  ...VALID_TEXT_COLOR_TOKENS,
].some((token) => token.startsWith("kumo-"));

let warnedAboutMissingTheme = false;

function warnMissingThemeOnce() {
  if (warnedAboutMissingTheme) return;
  warnedAboutMissingTheme = true;
  console.warn(
    "[kumo/no-primitive-colors] No `kumo-*` color tokens found in theme-kumo.css or theme-fedramp.css next to the plugin, so unknown `kumo-*` classes are not checked. Palette colors are still reported.",
  );
}

/**
 * Only `kumo-*` names are checked against the theme. Any other name may be an
 * app's own color token or a non-color utility (`text-start`, `bg-cover`).
 */
function findUnknownKumoToken(str: string) {
  if (!HAS_KUMO_THEME_TOKENS) return null;

  TOKEN_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = TOKEN_RE.exec(str))) {
    const [, fullToken, prefix, tokenName] = match;
    if (!tokenName.startsWith("kumo-")) continue;

    const validTokens =
      prefix === "text" ? VALID_TEXT_COLOR_TOKENS : VALID_COLOR_TOKENS;
    if (!validTokens.has(tokenName)) return { token: fullToken, tokenName };
  }

  return null;
}

export const noPrimitiveColorsRule: OxlintRule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow Tailwind primitive colors and unknown `kumo-*` color tokens.",
    },
    messages: {
      [RULE_NAME]:
        "Avoid Tailwind color utilities (e.g. `bg-blue-500`, `border-red-500`). Use Kumo semantic tokens instead.",
      [INVALID_TOKEN_RULE]:
        "Unknown Kumo color token in '{{token}}'. '{{tokenName}}' is not defined for this utility in theme-kumo.css or theme-fedramp.css.",
    },
    schema: [],
  },
  create(context) {
    if (!HAS_KUMO_THEME_TOKENS) warnMissingThemeOnce();

    function reportColorIssues(node: AstNode, collected: string[]) {
      for (const s of collected) {
        const primitive = findPrimitiveColor(s);
        if (primitive) {
          context.report({ node, messageId: RULE_NAME });
          return;
        }

        const invalid = findUnknownKumoToken(s);
        if (invalid) {
          context.report({
            node,
            messageId: INVALID_TOKEN_RULE,
            data: { token: invalid.token, tokenName: invalid.tokenName },
          });
          return;
        }
      }
    }

    return {
      JSXAttribute(node) {
        const attrName = node.name as AstNode | undefined;
        const name =
          attrName?.type === "JSXIdentifier" ? attrName.name : undefined;
        if (name !== "className" && name !== "class") return;

        if (node.value) {
          const strings = extractStrings(node.value as AstNode);
          reportColorIssues(node, strings);
        }
      },
    };
  },
};
