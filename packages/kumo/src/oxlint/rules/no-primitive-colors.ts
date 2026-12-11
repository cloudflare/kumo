import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { AstNode, OxlintRule } from "../types";
import { extractStrings } from "../utils/extract-strings";

const currentDir = dirname(fileURLToPath(import.meta.url));

const RULE_NAME = "no-primitive-colors";
const INVALID_TOKEN_RULE = "invalid-color-token";

export const TOKEN_RE =
  /(?:^|[^a-zA-Z0-9-])(((?:[a-z-]+:)*)?(?:bg|border|text|ring(?:-offset)?|fill|stroke|placeholder|caret|accent|decoration|divide|outline|from|via|to)-([a-z][a-z0-9-]*)(?:-\d{2,3})?(?:\/[0-9]{1,3})?)/gim;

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

const NON_COLOR_UTILITIES = new Set([
  // Text utilities (not colors)
  "xs",
  "sm",
  "base",
  "lg",
  "xl",
  "2xl",
  "3xl",
  "4xl",
  "left",
  "center",
  "right",
  "justify",
  "wrap",
  "nowrap",
  "balance",
  "pretty",
  "ellipsis",
  "clip",
  // Special color values
  "transparent",
  "current",
  "inherit",
  "none",
  "auto",
  // CSS property names in transition-* lists
  "color",
  // Border utilities
  "0",
  "2",
  "4",
  "8",
  "t",
  "r",
  "b",
  "l",
  "x",
  "y",
  "solid",
  "dashed",
  "dotted",
  "double",
  "hidden",
  "collapse",
  "separate",
  // Ring / shadow utilities
  "1",
  "inset",
  "inner",
]);

const NON_COLOR_PATTERNS = [
  /^linear-to-[trbl]{1,2}$/,
  /^[trblxy]-\d+$/,
  /^offset-\d+$/,
  /^\d+$/,
  /^clip-.+$/,
];

const COLOR_PREFIXES = new Set([
  "bg",
  "border",
  "ring",
  "ring-offset",
  "fill",
  "stroke",
  "placeholder",
  "caret",
  "accent",
  "decoration",
  "divide",
  "outline",
  "from",
  "via",
  "to",
]);

const TEXT_COLOR_PREFIXES = new Set(["text"]);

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

const VALID_KUMO_SEMANTIC_COLORS = new Set([
  ...VALID_COLOR_TOKENS,
  ...VALID_TEXT_COLOR_TOKENS,
]);

function findPrimitiveColor(str: string) {
  if (!str) return null;

  TOKEN_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = TOKEN_RE.exec(str))) {
    const fullToken = match[1];
    const colorFamily = match[3];

    if (!fullToken || !colorFamily) continue;
    if (VALID_KUMO_SEMANTIC_COLORS.has(colorFamily)) continue;

    if (colorFamily.startsWith("kumo-")) {
      return { type: "primitive" as const, token: fullToken };
    }

    const primitiveFamily = colorFamily.replace(/-\d+$/, "");
    if (
      TAILWIND_COLOR_FAMILIES.has(primitiveFamily) &&
      !VALID_KUMO_SEMANTIC_COLORS.has(colorFamily)
    ) {
      return { type: "primitive" as const, token: fullToken };
    }
  }

  return null;
}

function isNonColorUtility(tokenName: string) {
  if (NON_COLOR_UTILITIES.has(tokenName)) return true;
  return NON_COLOR_PATTERNS.some((pattern) => pattern.test(tokenName));
}

function findInvalidToken(str: string) {
  if (!str) return null;

  TOKEN_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = TOKEN_RE.exec(str))) {
    const fullToken = match[1];
    const colorFamily = match[3];

    if (!fullToken || !colorFamily) continue;
    if (isNonColorUtility(colorFamily)) continue;
    if (colorFamily.startsWith("[")) continue;

    const prefixMatch = fullToken.match(
      /^(?:[a-z-]+:)*(bg|border|text|ring(?:-offset)?|fill|stroke|placeholder|caret|accent|decoration|divide|outline|from|via|to)-/i,
    );
    if (!prefixMatch) continue;

    const prefix = prefixMatch[1].toLowerCase();
    const tokenName = colorFamily.replace(/\/\d+$/, "");
    if (isNonColorUtility(tokenName)) continue;

    if (TEXT_COLOR_PREFIXES.has(prefix)) {
      if (
        !VALID_TEXT_COLOR_TOKENS.has(tokenName) &&
        !BUILTIN_COLORS.has(tokenName)
      ) {
        const primitiveFamily = tokenName.replace(/-\d+$/, "");
        if (!TAILWIND_COLOR_FAMILIES.has(primitiveFamily)) {
          return { type: "invalid" as const, token: fullToken, tokenName };
        }
      }
    } else if (COLOR_PREFIXES.has(prefix)) {
      if (
        !VALID_COLOR_TOKENS.has(tokenName) &&
        !BUILTIN_COLORS.has(tokenName)
      ) {
        const primitiveFamily = tokenName.replace(/-\d+$/, "");
        if (!TAILWIND_COLOR_FAMILIES.has(primitiveFamily)) {
          return { type: "invalid" as const, token: fullToken, tokenName };
        }
      }
    }
  }

  return null;
}

export const noPrimitiveColorsRule: OxlintRule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow Tailwind primitive colors and invalid/unknown semantic color tokens.",
    },
    messages: {
      [RULE_NAME]:
        "Avoid Tailwind color utilities (e.g. `bg-blue-500`, `border-red-500`). Use Kumo semantic tokens instead.",
      [INVALID_TOKEN_RULE]:
        "Invalid color token '{{token}}'. Token '{{tokenName}}' is not defined in theme-kumo.css or theme-fedramp.css.",
    },
    schema: [],
  },
  create(context) {
    function reportColorIssues(node: AstNode, collected: string[]) {
      for (const s of collected) {
        const primitive = findPrimitiveColor(s);
        if (primitive) {
          context.report({ node, messageId: RULE_NAME });
          return;
        }

        const invalid = findInvalidToken(s);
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
