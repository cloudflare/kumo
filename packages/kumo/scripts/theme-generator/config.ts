/**
 * Kumo Theme Configuration
 *
 * Single source of truth for all semantic color tokens and typography.
 * This config is used to generate:
 * - theme-kumo.css (base theme)
 * - theme-fedramp.css (fedramp overrides)
 * - Any future theme files
 *
 * Token naming:
 * - Key = current token name used in codebase
 * - newName = future name (empty string = no migration planned)
 */

import type { ThemeConfig } from "./types.js";

export const THEME_CONFIG: ThemeConfig = {
  /**
   * Text color tokens
   * Used with: text-{token}
   * CSS variable: --text-color-{token}
   */
  text: {
    "kumo-default": {
      newName: "",
      theme: {
        kumo: {
          light: "var(--color-neutral-900, oklch(21% 0.006 285.885))",
          dark: "var(--color-neutral-100, oklch(97% 0 0))",
        },
      },
    },
    "kumo-inverse": {
      newName: "",
      theme: {
        kumo: {
          light: "var(--color-neutral-100, oklch(97% 0 0))",
          dark: "var(--color-neutral-900, oklch(20.5% 0 0))",
        },
      },
    },
    "kumo-strong": {
      newName: "",
      theme: {
        kumo: {
          light: "var(--color-neutral-950, oklch(14.5% 0 0))", // darker than default
          dark: "var(--color-neutral-50, oklch(98.5% 0 0))", // lighter than default
        },
      },
    },
    "kumo-subtle": {
      newName: "",
      theme: {
        kumo: {
          light: "var(--color-neutral-500, oklch(55.6% 0 0))", // lighter than default
          dark: "var(--color-neutral-400, oklch(70.8% 0 0))", // darker than default
        },
      },
    },
    "kumo-inactive": {
      newName: "",
      theme: {
        kumo: {
          light: "var(--color-neutral-300, oklch(87% 0 0))", // lighter than subtle
          dark: "var(--color-neutral-600, oklch(43.9% 0 0))", // darker than subtle
        },
      },
    },
    "kumo-placeholder": {
      // in between subtle and inactive
      newName: "",
      theme: {
        kumo: {
          light: "var(--color-neutral-400, oklch(70.8% 0 0))",
          dark: "var(--color-neutral-500, oklch(55.6% 0 0))",
        },
      },
    },
    "kumo-brand": {
      newName: "",
      theme: {
        kumo: {
          light: "#f6821f",
          dark: "#f6821f",
        },
      },
    },
    "kumo-link": {
      newName: "",
      theme: {
        kumo: {
          light: "var(--color-blue-800, oklch(42.4% 0.199 265.638))",
          dark: "var(--color-blue-400, oklch(70.7% 0.165 254.624))",
        },
      },
    },
    "kumo-info": {
      newName: "",
      theme: {
        kumo: {
          light: "var(--color-blue-800, oklch(42.4% 0.199 265.638))",
          dark: "var(--color-blue-400, oklch(70.7% 0.165 254.624))",
        },
      },
    },
    "kumo-success": {
      newName: "",
      theme: {
        kumo: {
          light: "var(--color-emerald-800, oklch(43.2% 0.095 166.913))",
          dark: "var(--color-emerald-200, oklch(90.5% 0.093 164.15))",
        },
      },
    },
    "kumo-danger": {
      newName: "",
      theme: {
        kumo: {
          light: "var(--color-red-700, oklch(50.5% 0.213 27.518))",
          dark: "var(--color-red-400, oklch(70.4% 0.191 22.216))",
        },
      },
    },
    "kumo-warning": {
      newName: "",
      theme: {
        kumo: {
          light: "oklch(59.7% 0.144 57.5)",
          dark: "var(--color-orange-400, oklch(75% 0.183 55.934))",
        },
      },
    },

    /*
     * Badge text color tokens
     * Subtle variants need colored text; inverted needs flipping text
     */
    "kumo-badge-orange-subtle": {
      newName: "",
      description: "Text color for subtle orange badge",
      theme: {
        kumo: {
          light: "var(--color-orange-800, oklch(47% 0.157 37.304))",
          dark: "var(--color-orange-200, oklch(90.1% 0.076 70.697))",
        },
      },
    },
    "kumo-badge-teal-subtle": {
      newName: "",
      description: "Text color for subtle teal badge",
      theme: {
        kumo: {
          light: "var(--color-teal-800, oklch(43.7% 0.078 188.216))",
          dark: "var(--color-teal-200, oklch(91% 0.096 180.426))",
        },
      },
    },
    "kumo-badge-neutral-subtle": {
      newName: "",
      description: "Text color for subtle neutral badge",
      theme: {
        kumo: {
          light: "var(--color-neutral-800, oklch(26.9% 0 0))",
          dark: "var(--color-neutral-200, oklch(92.2% 0 0))",
        },
      },
    },
    "kumo-badge-inverted": {
      newName: "",
      description:
        "Text color for inverted badge (white in light, black in dark)",
      theme: {
        kumo: {
          light: "var(--color-white, #fff)",
          dark: "var(--color-black, #000)",
        },
      },
    },
  },

  /**
   * Color tokens
   * Used with: bg-{token}, border-{token}, ring-{token}, etc.
   * CSS variable: --color-{token}
   */
  color: {
    "kumo-canvas": {
      newName: "",
      theme: {
        kumo: {
          light: "var(--color-kumo-neutral-25, oklch(98.75% 0 0))",
          dark: "var(--color-kumo-neutral-1000, oklch(10% 0 0))",
        },
        fedramp: {
          light: "#5b697c",
          dark: "#5b697c",
        },
      },
    },
    "kumo-elevated": {
      newName: "",
      theme: {
        kumo: {
          light: "var(--color-kumo-neutral-75, oklch(98% 0 0))",
          dark: "var(--color-kumo-neutral-975, oklch(12% 0 0))",
        },
      },
    },
    "kumo-recessed": {
      newName: "",
      theme: {
        kumo: {
          light: "var(--color-kumo-neutral-125, oklch(96% 0 0))",
          dark: "var(--color-kumo-neutral-950, oklch(15% 0 0))",
        },
      },
    },
    "kumo-base": {
      newName: "",
      theme: {
        kumo: {
          light: "var(--color-white, #fff)",
          dark: "var(--color-kumo-neutral-925, oklch(17% 0 0))",
        },
        fedramp: {
          light: "#5b697c",
          dark: "#5b697c",
        },
      },
    },
    "kumo-tint": {
      newName: "",
      theme: {
        kumo: {
          light: "var(--color-neutral-100, oklch(97% 0 0))",
          dark: "var(--color-kumo-neutral-800, oklch(26.9% 0 0))",
        },
      },
    },
    "kumo-contrast": {
      newName: "",
      theme: {
        kumo: {
          light: "var(--color-kumo-neutral-975, oklch(8.5% 0 0))",
          dark: "var(--color-kumo-neutral-25, oklch(98.5% 0 0))",
        },
      },
    },
    "kumo-overlay": {
      newName: "",
      theme: {
        kumo: {
          light: "var(--color-kumo-neutral-50, oklch(97.5% 0 0))",
          dark: "var(--color-neutral-800, oklch(26.9% 0 0))",
        },
      },
    },
    "kumo-control": {
      newName: "",
      theme: {
        kumo: {
          light: "var(--color-white, #fff)",
          dark: "var(--color-neutral-900, oklch(21% 0.006 285.885))",
        },
      },
    },
    "kumo-interact": {
      newName: "",
      theme: {
        kumo: {
          light: "var(--color-neutral-300, oklch(87% 0 0))",
          dark: "var(--color-neutral-700, oklch(37.1% 0 0))",
        },
      },
    },
    "kumo-fill": {
      newName: "",
      theme: {
        kumo: {
          light: "var(--color-neutral-200, oklch(92.2% 0 0))",
          dark: "var(--color-neutral-800, oklch(26.9% 0 0))",
        },
      },
    },
    "kumo-fill-hover": {
      newName: "",
      theme: {
        kumo: {
          light: "var(--color-kumo-neutral-125, oklch(96.5% 0 0))",
          dark: "var(--color-neutral-800, oklch(37.1% 0 0))",
        },
      },
    },
    "kumo-brand": {
      newName: "",
      theme: {
        kumo: {
          light: "oklch(0.5772 0.2324 260)",
          dark: "color-mix(in oklch, oklch(0.5772 0.2324 260), black 10%)",
        },
      },
    },
    "kumo-brand-hover": {
      newName: "",
      theme: {
        kumo: {
          light: "var(--color-blue-700, oklch(48.8% 0.243 264.376))",
          dark: "var(--color-blue-700, oklch(48.8% 0.243 264.376))",
        },
      },
    },
    "kumo-line": {
      newName: "",
      theme: {
        kumo: {
          light: "oklch(14.5% 0 0 / 0.1)",
          dark: "var(--color-kumo-neutral-750, oklch(32% 0 0))",
        },
      },
    },
    "kumo-hairline": {
      newName: "",
      theme: {
        kumo: {
          light: "var(--color-kumo-neutral-150, oklch(93.5% 0 0))",
          dark: "var(--color-neutral-800, oklch(26.9% 0 0))",
        },
        fedramp: {
          light: "#c8d4e5",
          dark: "#c8d4e5",
        },
      },
    },
    "kumo-focus": {
      newName: "",
      description: "Primary focus ring/border color",
      theme: {
        kumo: {
          light: "var(--color-kumo-neutral-950, oklch(15% 0 0))",
          dark: "var(--color-kumo-neutral-150, oklch(93.5% 0 0))",
        },
      },
    },
    "kumo-shadow-edge": {
      newName: "",
      description: "Tight spread shadow color for control thumbs/knobs",
      theme: {
        kumo: {
          light: "oklch(0% 0 0 / 0.12)",
          dark: "oklch(100% 0 0 / 0.1)",
        },
      },
    },
    "kumo-shadow-drop": {
      newName: "",
      description: "Drop shadow color for control thumbs/knobs",
      theme: {
        kumo: {
          light: "oklch(0% 0 0 / 0.08)",
          dark: "oklch(0% 0 0 / 0.3)",
        },
      },
    },
    "kumo-arrow-edge": {
      newName: "",
      description:
        "Arrow border edge fill for popover/tooltip arrows (visible in light mode). Matches kumo-line so the arrow border aligns with the popup outline.",
      theme: {
        kumo: {
          light: "oklch(14.5% 0 0 / 0.1)",
          dark: "transparent",
        },
      },
    },
    "kumo-arrow-stroke": {
      newName: "",
      description:
        "Arrow border stroke fill for popover/tooltip arrows (visible in dark mode). Matches kumo-line so the arrow border aligns with the popup outline.",
      theme: {
        kumo: {
          light: "transparent",
          dark: "var(--color-kumo-neutral-750, oklch(32% 0 0))",
        },
      },
    },
    "kumo-info-tint": {
      newName: "",
      theme: {
        kumo: {
          light: "oklch(93.2% 0.032 255.6 / 0.45)",
          dark: "oklch(38.0% 0.145 265.5 / 0.22)",
        },
      },
    },
    "kumo-info": {
      newName: "",
      theme: {
        kumo: {
          light: "var(--color-blue-500, oklch(68.5% 0.169 237.323))",
          dark: "var(--color-blue-500, oklch(68.5% 0.169 237.323))",
        },
      },
    },
    "kumo-warning-tint": {
      newName: "",
      theme: {
        kumo: {
          light: "oklch(93.1% 0.107 94.6 / 0.20)",
          dark: "oklch(35.3% 0.079 65.0 / 0.37)",
        },
      },
    },
    "kumo-warning": {
      newName: "",
      theme: {
        kumo: {
          light: "oklch(73.9% 0.177 58.2)",
          dark: "oklch(64.5% 0.168 50.0)",
        },
      },
    },
    "kumo-danger-tint": {
      newName: "",
      theme: {
        kumo: {
          light: "oklch(93.6% 0.032 17.7 / 0.42)",
          dark: "oklch(42.9% 0.176 28.7 / 0.17)",
        },
      },
    },
    "kumo-danger": {
      newName: "",
      // Aligned with fill.kumo-danger so `bg-kumo-danger` matches `fill-kumo-danger`.
      theme: {
        kumo: {
          light: "var(--color-red-500, oklch(63.7% 0.237 25.331))",
          dark: "var(--color-red-600, oklch(57.7% 0.245 27.325))",
        },
      },
    },
    "kumo-success-tint": {
      newName: "",
      theme: {
        kumo: {
          light: "oklch(96.2% 0.043 156.7 / 0.57)",
          dark: "oklch(39.3% 0.096 152.3 / 0.20)",
        },
      },
    },
    "kumo-success": {
      newName: "",
      theme: {
        kumo: {
          light: "var(--color-emerald-600, oklch(59.6% 0.145 163.225))",
          dark: "var(--color-emerald-400, oklch(76.5% 0.177 163.223))",
        },
      },
    },

    /*
     * Banner background tokens
     * Pre-baked opacity per mode so banners don't need dark: overrides.
     * Mirrors the *-tint hues but tuned for the Banner component's surface contrast.
     */
    "kumo-banner-info": {
      newName: "",
      description: "Info banner background (informational/default variant)",
      theme: {
        kumo: {
          light: "oklch(93.2% 0.032 255.585 / 0.7)",
          dark: "oklch(37.9% 0.146 265.522 / 0.5)",
        },
      },
    },
    "kumo-banner-warning": {
      newName: "",
      description: "Warning banner background (alert variant)",
      theme: {
        kumo: {
          light: "var(--color-yellow-100, oklch(97.3% 0.071 103.193))",
          dark: "oklch(55.4% 0.135 66.442 / 0.5)",
        },
      },
    },

    /*
     * Badge color tokens
     * Solid variants: vivid background, white text
     * Subtle variants: tinted background, darker text (flips in dark mode)
     */

    // Secondary
    "kumo-badge-secondary": {
      newName: "",
      description: "Secondary badge background",
      theme: {
        kumo: {
          light: "var(--color-kumo-neutral-125, oklch(96.5% 0 0))",
          dark: "var(--color-neutral-800, oklch(26.9% 0 0))",
        },
      },
    },

    // Red
    "kumo-badge-red": {
      newName: "",
      description: "Red badge background",
      theme: {
        kumo: {
          light: "var(--color-red-600, oklch(57.7% 0.245 27.325))",
          dark: "var(--color-red-700, oklch(50.5% 0.213 27.518))",
        },
      },
    },

    // Green
    "kumo-badge-green": {
      newName: "",
      description: "Green badge background",
      theme: {
        kumo: {
          light: "var(--color-emerald-600, oklch(59.6% 0.145 163.225))",
          dark: "var(--color-emerald-700, oklch(50.8% 0.118 165.612))",
        },
      },
    },

    // Orange
    "kumo-badge-orange": {
      newName: "",
      description: "Orange badge background",
      theme: {
        kumo: {
          light: "var(--color-orange-650, oklch(81.5% 0.197 76))",
          dark: "var(--color-orange-650, oklch(81.5% 0.197 76))",
        },
      },
    },

    // Purple
    "kumo-badge-purple": {
      newName: "",
      description: "Purple badge background",
      theme: {
        kumo: {
          light: "var(--color-purple-600, oklch(55.8% 0.288 302.321))",
          dark: "var(--color-purple-700, oklch(49.6% 0.265 301.924))",
        },
      },
    },

    // Teal
    "kumo-badge-teal": {
      newName: "",
      description: "Teal badge background",
      theme: {
        kumo: {
          light: "var(--color-teal-650, oklch(54.9% 0.096 184.565))",
          dark: "var(--color-teal-700, oklch(51.1% 0.096 186.391))",
        },
      },
    },

    // Blue
    "kumo-badge-blue": {
      newName: "",
      description: "Blue badge background",
      theme: {
        kumo: {
          light: "var(--color-blue-600, oklch(54.6% 0.245 262.881))",
          dark: "var(--color-blue-700, oklch(48.8% 0.243 264.376))",
        },
      },
    },

    // Neutral
    "kumo-badge-neutral": {
      newName: "",
      description: "Neutral badge background",
      theme: {
        kumo: {
          light: "var(--color-neutral-500, oklch(55.6% 0 0))",
          dark: "var(--color-neutral-600, oklch(43.9% 0 0))",
        },
      },
    },
    // NOTE: kumo-badge-neutral-subtle omitted — same pair as kumo-fill.
    // Badge uses bg-kumo-fill instead.

    // Inverted
    "kumo-badge-inverted": {
      newName: "",
      description:
        "Inverted badge background (near-black in light, white in dark)",
      theme: {
        kumo: {
          light: "var(--color-neutral-950, oklch(14.5% 0 0))",
          dark: "var(--color-white, #fff)",
        },
      },
    },
  },

  /**
   * Typography tokens
   * Used with: text-{size} utilities
   * CSS variables: --text-{size}, --text-{size}--line-height
   *
   * Note: Typography is NOT theme-dependent (no light/dark mode).
   * Values are the same across color modes but may differ per theme.
   */
  typography: {
    xs: {
      newName: "",
      theme: {
        kumo: "12px",
      },
    },
    "xs--line-height": {
      newName: "",
      theme: {
        kumo: "calc(1 / 0.75)",
      },
    },
    sm: {
      newName: "",
      theme: {
        kumo: "13px",
      },
    },
    "sm--line-height": {
      newName: "",
      theme: {
        kumo: "calc(1.25 / 0.875)",
      },
    },
    base: {
      newName: "",
      theme: {
        kumo: "14px",
      },
    },
    "base--line-height": {
      newName: "",
      theme: {
        kumo: "1.5",
      },
    },
    lg: {
      newName: "",
      theme: {
        kumo: "16px",
      },
    },
    "lg--line-height": {
      newName: "",
      theme: {
        kumo: "1.5",
      },
    },
  },

  /**
   * Control size scale tokens
   * Used with: h-{token}, min-h-{token}, size-{token} or h-(--spacing-{token})
   * CSS variables: --spacing-{token}
   */
  spacing: {
    "kumo-control-xs": {
      newName: "",
      description: "Extra-small control height (20px, matches h-5)",
      theme: {
        kumo: "1.25rem",
      },
    },
    "kumo-control-sm": {
      newName: "",
      description: "Small control height (26px, matches h-6.5)",
      theme: {
        kumo: "1.625rem",
      },
    },
    "kumo-control-base": {
      newName: "",
      description: "Default control height (36px, matches h-9)",
      theme: {
        kumo: "2.25rem",
      },
    },
    "kumo-control-lg": {
      newName: "",
      description: "Large control height (40px, matches h-10)",
      theme: {
        kumo: "2.5rem",
      },
    },
  },

  /**
   * Border radius tokens
   * Used with: rounded-{token} or rounded-(--radius-{token})
   * CSS variables: --radius-{token}
   */
  radius: {
    "kumo-control-xs": {
      newName: "",
      description:
        "Border radius for extra-small controls (4px, matches rounded-sm)",
      theme: {
        kumo: "0.25rem",
      },
    },
    "kumo-control-sm": {
      newName: "",
      description: "Border radius for small controls (6px, matches rounded-md)",
      theme: {
        kumo: "0.375rem",
      },
    },
    "kumo-control": {
      newName: "",
      description:
        "Border radius for default and large controls (8px, matches rounded-lg)",
      theme: {
        kumo: "0.5rem",
      },
    },
    "kumo-card": {
      newName: "",
      description:
        "Border radius for cards, surfaces, and popovers (8px, matches rounded-lg)",
      theme: {
        kumo: "0.5rem",
      },
    },
    "kumo-dialog": {
      newName: "",
      description:
        "Border radius for dialogs, drawers, and toasts (12px, matches rounded-xl)",
      theme: {
        kumo: "0.75rem",
      },
    },
  },

  /**
   * Elevation / shadow tokens
   * Used with: shadow-{token} or shadow-(--shadow-{token})
   * CSS variables: --shadow-{token}
   */
  shadow: {
    "kumo-control": {
      newName: "",
      description:
        "Subtle elevation for buttons, cards, toolbars, and menubars (matches shadow-xs)",
      theme: {
        kumo: "0 1px 2px 0 rgb(0 0 0 / 0.05)",
      },
    },
    "kumo-elevated": {
      newName: "",
      description:
        "Raised surface elevation for active tab indicators, sliders, and flow nodes (matches shadow / shadow-sm)",
      theme: {
        kumo: "0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)",
      },
    },
    "kumo-popover": {
      newName: "",
      description:
        "Floating elevation for popovers and tooltips (matches shadow-md)",
      theme: {
        kumo: "0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)",
      },
    },
    "kumo-overlay": {
      newName: "",
      description:
        "Overlay elevation for dropdowns, selects, comboboxes, toasts, and floating sidebars (matches shadow-lg)",
      theme: {
        kumo: "0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)",
      },
    },
  },

  /**
   * Font weight tokens
   * Used with: font-{token} or font-(weight:--font-weight-{token})
   * CSS variables: --font-weight-{token}
   */
  fontWeight: {
    "kumo-emphasis": {
      newName: "",
      description:
        "Medium weight for buttons, labels, active tabs, and inline emphasis (500, matches font-medium)",
      theme: {
        kumo: "500",
      },
    },
    "kumo-heading": {
      newName: "",
      description:
        "Semibold weight for headings and table headers (600, matches font-semibold)",
      theme: {
        kumo: "600",
      },
    },
  },

  /**
   * Easing curve tokens
   * Used with: ease-{token} or ease-(--ease-{token})
   * CSS variables: --ease-{token}
   */
  ease: {
    "kumo-drawer": {
      newName: "",
      description: "Deceleration curve for mobile sheet / drawer transitions",
      theme: {
        kumo: "cubic-bezier(0.32, 0.72, 0, 1)",
      },
    },
  },

  /**
   * Transition duration tokens
   * Used with: duration-(--{token})
   * CSS variables: --{token}
   */
  duration: {
    "kumo-duration-fast": {
      newName: "",
      description:
        "Fast UI transitions for popovers, tooltips, dialogs, dropdowns, and switches (150ms)",
      theme: {
        kumo: "150ms",
      },
    },
    "kumo-duration-base": {
      newName: "",
      description:
        "Standard UI transitions for tab indicators, clipboard feedback, and desktop dialogs (200ms)",
      theme: {
        kumo: "200ms",
      },
    },
    "kumo-duration-drawer": {
      newName: "",
      description: "Sheet and drawer slide transition duration (450ms)",
      theme: {
        kumo: "450ms",
      },
    },
  },

  /**
   * Ring width tokens
   * Used with: ring-(length:--{token})
   * CSS variables: --{token}
   */
  ringWidth: {
    "kumo-ring-width-focus": {
      newName: "",
      description: "Keyboard focus-visible ring width (2px)",
      theme: {
        kumo: "2px",
      },
    },
    "kumo-ring-width-input": {
      newName: "",
      description: "Form input focus ring width (1.5px)",
      theme: {
        kumo: "1.5px",
      },
    },
    "kumo-ring-width-hairline": {
      newName: "",
      description: "Hairline ring width used on toast borders (0.3px)",
      theme: {
        kumo: "0.3px",
      },
    },
  },

  /**
   * Local stacking / z-index tokens (for use inside an `isolate` stacking context)
   * Used with: z-(--{token})
   * CSS variables: --{token}
   */
  zIndex: {
    "kumo-z-sticky": {
      newName: "",
      description:
        "Sticky or hover-lifted layer inside an isolated component (1)",
      theme: {
        kumo: "1",
      },
    },
    "kumo-z-raised": {
      newName: "",
      description:
        "Raised layer above sticky/hovered siblings, e.g. sticky table headers or focused controls (2)",
      theme: {
        kumo: "2",
      },
    },
  },
};

/** List of all available themes */
export const AVAILABLE_THEMES = ["kumo", "fedramp"] as const;
export type AvailableTheme = (typeof AVAILABLE_THEMES)[number];
