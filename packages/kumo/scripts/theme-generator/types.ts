/**
 * Kumo Theme Generator Types
 *
 * Defines the structure for semantic color tokens and typography that can be themed.
 */

/** Light and dark mode color values */
export type ColorMode = {
  light: string;
  dark: string;
};

/** Theme-specific color overrides (kumo is required, others are optional) */
export type ThemeColors = {
  kumo: ColorMode;
  fedramp?: ColorMode;
  [themeName: string]: ColorMode | undefined;
};

/** Definition of a single semantic token */
export type TokenDefinition = {
  /** New name for the token (for future migration) */
  newName: string;
  /** Theme-specific color values */
  theme: ThemeColors;
  /** Optional description for documentation */
  description?: string;
};

/** Text color tokens (used with text-* utilities) */
export type TextTokens = {
  [tokenName: string]: TokenDefinition;
};

/**
 * Color tokens (used with bg-*, border-*, ring-*, fill-*, stroke-*, etc.)
 *
 * Tailwind v4 resolves all of these utility families against the shared
 * `--color-*` palette, so a single entry here drives every CSS property
 * that paints a color — including SVG `fill` / `stroke` for icons.
 */
export type ColorTokens = {
  [tokenName: string]: TokenDefinition;
};

/** Theme-specific non-color scale values (kumo is required, others are optional) */
export type ThemeScaleValue = {
  kumo: string;
  fedramp?: string;
  [themeName: string]: string | undefined;
};

/** Definition of a single non-color scale token (spacing, radius, shadow, motion, etc.) */
export type ScaleTokenDefinition = {
  /** New name for the token (for future migration) */
  newName: string;
  /** Theme-specific values */
  theme: ThemeScaleValue;
  /** Optional description for documentation */
  description?: string;
};

/** Map of non-color scale tokens */
export type ScaleTokens = {
  [tokenName: string]: ScaleTokenDefinition;
};

/** Theme-specific typography values (kumo is required, others are optional) */
export type ThemeTypography = ThemeScaleValue;

/** Definition of a single typography token (font size or line height) */
export type TypographyTokenDefinition = ScaleTokenDefinition;

/** Typography tokens for text sizes and line heights */
export type TypographyTokens = ScaleTokens;

/** Complete theme configuration */
export type ThemeConfig = {
  /** Text color tokens */
  text: TextTokens;
  /** General color tokens (bg, border, ring, fill, stroke, etc.) */
  color: ColorTokens;
  /** Typography tokens (font sizes and line heights) */
  typography?: TypographyTokens;
  /** Control size scale tokens (--spacing-*) */
  spacing?: ScaleTokens;
  /** Border radius tokens (--radius-*) */
  radius?: ScaleTokens;
  /** Elevation / shadow tokens (--shadow-*) */
  shadow?: ScaleTokens;
  /** Font weight tokens (--font-weight-*) */
  fontWeight?: ScaleTokens;
  /** Easing curve tokens (--ease-*) */
  ease?: ScaleTokens;
  /** Transition duration tokens (--kumo-duration-*) */
  duration?: ScaleTokens;
  /** Ring width tokens (--kumo-ring-width-*) */
  ringWidth?: ScaleTokens;
  /** Local stacking / z-index tokens (--kumo-z-*) */
  zIndex?: ScaleTokens;
};

/** Output options for CSS generation */
export type GeneratorOptions = {
  /** Output directory for generated CSS files */
  outputDir: string;
  /** Whether to use the new token names (for migration) */
  useNewNames?: boolean;
  /** Themes to generate (defaults to all) */
  themes?: string[];
};

/** Mapping from old token names to new names (for codemod) */
export type TokenRenameMap = {
  text: Record<string, string>;
  color: Record<string, string>;
};
