import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type {
  ThemeConfig,
  TokenDefinition,
} from "@cloudflare/kumo/scripts/theme-generator/types";

const __dirname = dirname(fileURLToPath(import.meta.url));

const VIRTUAL_MODULE_ID = "virtual:kumo-colors";
const RESOLVED_VIRTUAL_MODULE_ID = "\0" + VIRTUAL_MODULE_ID;

const THEME_VARIABLES_MODULE_ID = "virtual:kumo-theme-variables";
const RESOLVED_THEME_VARIABLES_MODULE_ID = "\0" + THEME_VARIABLES_MODULE_ID;

type TokenType = "semantic" | "global" | "override";

type ColorToken = {
  name: string;
  light: string;
  dark: string;
  theme: string;
  tokenType: TokenType;
};

type ThemeVariable = {
  name: string;
  light: string;
  dark: string;
};

type ThemeVariables = {
  textColors: ThemeVariable[];
  colors: ThemeVariable[];
  typography: ThemeVariable[];
  palette: ThemeVariable[];
  motion: ThemeVariable[];
  themeOverrides: Array<ThemeVariable & { theme: string }>;
};

type ThemeConfigModule = {
  THEME_CONFIG: ThemeConfig;
  AVAILABLE_THEMES: readonly string[];
};

// Path to the source config.ts — used for dev-mode loading and HMR watching
const configFile = resolve(
  __dirname,
  "../../../kumo/scripts/theme-generator/config.ts",
);

// Hand-written @theme variables (palette additions, easing, animation) that
// ship in @cloudflare/kumo/styles alongside the generated semantic tokens.
const bindingCssFile = resolve(
  __dirname,
  "../../../kumo/src/styles/kumo-binding.css",
);

/**
 * Convert theme config to ColorToken array for the virtual module.
 * Derives token data directly from config.ts (single source of truth).
 */
function getColorsFromConfig(
  THEME_CONFIG: ThemeConfig,
  AVAILABLE_THEMES: readonly string[],
): ColorToken[] {
  const colors: ColorToken[] = [];

  // Process text color tokens
  for (const [tokenName, def] of Object.entries(THEME_CONFIG.text)) {
    const typedDef = def as TokenDefinition;

    // Base kumo theme (semantic tokens)
    if (typedDef.theme.kumo) {
      colors.push({
        name: `--text-color-${tokenName}`,
        light: typedDef.theme.kumo.light,
        dark: typedDef.theme.kumo.dark,
        theme: "kumo",
        tokenType: "semantic",
      });
    }

    // Theme overrides
    for (const themeName of AVAILABLE_THEMES) {
      if (themeName !== "kumo" && typedDef.theme[themeName]) {
        const themeColors = typedDef.theme[themeName]!;
        colors.push({
          name: `--text-color-${tokenName}`,
          light: themeColors.light,
          dark: themeColors.dark,
          theme: themeName,
          tokenType: "override",
        });
      }
    }
  }

  // Process color tokens (bg, border, ring, etc.)
  for (const [tokenName, def] of Object.entries(THEME_CONFIG.color)) {
    const typedDef = def as TokenDefinition;

    // Base kumo theme (semantic tokens)
    if (typedDef.theme.kumo) {
      colors.push({
        name: `--color-${tokenName}`,
        light: typedDef.theme.kumo.light,
        dark: typedDef.theme.kumo.dark,
        theme: "kumo",
        tokenType: "semantic",
      });
    }

    // Theme overrides
    for (const themeName of AVAILABLE_THEMES) {
      if (themeName !== "kumo" && typedDef.theme[themeName]) {
        const themeColors = typedDef.theme[themeName]!;
        colors.push({
          name: `--color-${tokenName}`,
          light: themeColors.light,
          dark: themeColors.dark,
          theme: themeName,
          tokenType: "override",
        });
      }
    }
  }

  return colors;
}

/**
 * Parse `--name: value;` declarations from every `@theme { ... }` block in
 * a stylesheet. Only top-level declarations are read; Kumo's hand-written
 * @theme blocks contain no nested rules.
 */
export function parseThemeBlocks(css: string): ThemeVariable[] {
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const variables: ThemeVariable[] = [];
  const blockRe = /@theme\b[^{]*\{([^}]*)\}/g;

  for (const block of withoutComments.matchAll(blockRe)) {
    const declarationRe = /(--[\w-]+)\s*:\s*([^;]+);/g;
    for (const [, name, rawValue] of block[1].matchAll(declarationRe)) {
      const value = rawValue.replace(/\s+/g, " ").trim();
      variables.push({ name, light: value, dark: value });
    }
  }

  return variables;
}

function toVariable({ name, light, dark }: ColorToken): ThemeVariable {
  return { name, light, dark };
}

/**
 * Collect every theme variable Kumo's stylesheet defines, grouped for the
 * theme variable reference page.
 */
function getThemeVariables(
  THEME_CONFIG: ThemeConfig,
  AVAILABLE_THEMES: readonly string[],
  bindingCss: string,
): ThemeVariables {
  const colorTokens = getColorsFromConfig(THEME_CONFIG, AVAILABLE_THEMES);

  const semantic = colorTokens.filter((c) => c.tokenType === "semantic");

  const typography: ThemeVariable[] = Object.entries(
    THEME_CONFIG.typography ?? {},
  ).map(([tokenName, def]) => ({
    name: `--text-${tokenName}`,
    light: def.theme.kumo,
    dark: def.theme.kumo,
  }));

  const themeOverrides = colorTokens
    .filter((c) => c.tokenType === "override")
    .map((c) => ({ ...toVariable(c), theme: c.theme }));

  for (const [tokenName, def] of Object.entries(
    THEME_CONFIG.typography ?? {},
  )) {
    for (const themeName of AVAILABLE_THEMES) {
      const value = def.theme[themeName];
      if (themeName !== "kumo" && value) {
        themeOverrides.push({
          name: `--text-${tokenName}`,
          light: value,
          dark: value,
          theme: themeName,
        });
      }
    }
  }

  const handWritten = parseThemeBlocks(bindingCss);

  return {
    textColors: semantic
      .filter((c) => c.name.startsWith("--text-color-"))
      .map(toVariable),
    colors: semantic
      .filter((c) => c.name.startsWith("--color-"))
      .map(toVariable),
    typography,
    palette: handWritten.filter((v) => v.name.startsWith("--color-")),
    motion: handWritten.filter((v) => !v.name.startsWith("--color-")),
    themeOverrides,
  };
}

/**
 * Vite plugin that provides color token data as a virtual module.
 * Uses config.ts as the single source of truth - no CSS parsing needed.
 *
 * Also provides `virtual:kumo-theme-variables`: every theme variable in
 * Kumo's stylesheet (generated tokens from config.ts plus the hand-written
 * `@theme` blocks in kumo-binding.css), for the theme variable reference.
 *
 * In dev mode, uses Vite's ssrLoadModule to import the source .ts file
 * directly — changes to config.ts are reflected without rebuilding kumo.
 * In production builds, loads the package export from the built dist/.
 *
 * @returns Astro/Vite compatible plugin
 */
export function kumoColorsPlugin({
  isDev,
  builtThemeConfig,
}: {
  isDev: boolean;
  builtThemeConfig?: ThemeConfigModule;
}) {
  let server: any = null;

  async function loadThemeConfig(): Promise<ThemeConfigModule> {
    if (isDev && server) {
      // Dev mode: load source .ts directly via Vite's module runner.
      // This always reads the latest file contents — no build needed.
      const mod = await server.ssrLoadModule(configFile);
      return {
        THEME_CONFIG: mod.THEME_CONFIG,
        AVAILABLE_THEMES: mod.AVAILABLE_THEMES,
      };
    }

    if (!builtThemeConfig) {
      throw new Error(
        "The built Kumo theme config is required outside dev mode.",
      );
    }

    return builtThemeConfig;
  }

  return {
    name: "vite-plugin-kumo-colors",

    resolveId(id: string) {
      if (id === VIRTUAL_MODULE_ID) {
        return RESOLVED_VIRTUAL_MODULE_ID;
      }
      if (id === THEME_VARIABLES_MODULE_ID) {
        return RESOLVED_THEME_VARIABLES_MODULE_ID;
      }
    },

    async load(id: string) {
      if (id === RESOLVED_VIRTUAL_MODULE_ID) {
        const { THEME_CONFIG, AVAILABLE_THEMES } = await loadThemeConfig();
        const colors = getColorsFromConfig(THEME_CONFIG, AVAILABLE_THEMES);

        return `
export const kumoColors = ${JSON.stringify(colors, null, 2)};
`;
      }

      if (id === RESOLVED_THEME_VARIABLES_MODULE_ID) {
        const { THEME_CONFIG, AVAILABLE_THEMES } = await loadThemeConfig();
        const variables = getThemeVariables(
          THEME_CONFIG,
          AVAILABLE_THEMES,
          readFileSync(bindingCssFile, "utf8"),
        );

        return `
export const kumoThemeVariables = ${JSON.stringify(variables, null, 2)};
`;
      }
    },

    configureServer(devServer: any) {
      server = devServer;

      // Watch source files and trigger HMR when they change
      server.watcher.add([configFile, bindingCssFile]);

      server.watcher.on("change", (file: string) => {
        if (file.endsWith("config.ts") || file === bindingCssFile) {
          // Invalidate the SSR module cache so next load() re-reads the file
          const mods = server.moduleGraph.getModulesByFile(configFile);
          if (mods) {
            for (const mod of mods) {
              server.moduleGraph.invalidateModule(mod);
            }
          }

          // Invalidate the virtual modules so they regenerate
          let invalidated = false;
          for (const virtualId of [
            RESOLVED_VIRTUAL_MODULE_ID,
            RESOLVED_THEME_VARIABLES_MODULE_ID,
          ]) {
            const virtualMod = server.moduleGraph.getModuleById(virtualId);
            if (virtualMod) {
              server.moduleGraph.invalidateModule(virtualMod);
              invalidated = true;
            }
          }
          if (invalidated) {
            server.ws.send({ type: "full-reload" });
          }
        }
      });
    },
  };
}
