/**
 * Type declarations for virtual:kumo-theme-variables module.
 * Provides every theme variable defined by Kumo's stylesheet.
 */
declare module "virtual:kumo-theme-variables" {
  export interface ThemeVariable {
    /** CSS variable name with -- prefix (e.g., "--color-kumo-base") */
    name: string;
    /** Light mode value */
    light: string;
    /** Dark mode value (same as light for mode-independent variables) */
    dark: string;
  }

  export interface ThemeVariables {
    /** Semantic text colors (`text-*` utilities) */
    textColors: ThemeVariable[];
    /** Semantic colors (`bg-*`, `border-*`, `ring-*`, `fill-*`, ... utilities) */
    colors: ThemeVariable[];
    /** Font sizes and line heights (`text-xs` ... `text-lg`) */
    typography: ThemeVariable[];
    /** Palette colors Kumo adds to Tailwind's default palette */
    palette: ThemeVariable[];
    /** Easing, transition and animation variables */
    motion: ThemeVariable[];
    /** Values a named theme (e.g., fedramp) replaces */
    themeOverrides: Array<ThemeVariable & { theme: string }>;
  }

  export const kumoThemeVariables: ThemeVariables;
}
