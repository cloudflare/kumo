import type { ComponentType } from "react";
import axe from "axe-core";
import { beforeAll, describe, expect, test } from "vite-plus/test";
import { page } from "vite-plus/test/browser";
import { render } from "vitest-browser-react";

type DemoModule = Record<string, unknown>;

const demoModules = import.meta.glob<DemoModule>(
  [
    "../src/components/demos/*Demo.tsx",
    // Docs-only pages that depend on Astro virtual modules (virtual:kumo-registry / virtual:kumo-colors)
    // rather than Kumo component demos.
    "!../src/components/demos/CLIDemo.tsx",
    "!../src/components/demos/ColorsDemo.tsx",
    "!../src/components/demos/RegistryDemo.tsx",
    // Empty stub file (deprecated DateRangePicker).
    "!../src/components/demos/DateRangePickerDemo.tsx",
    // Stress-test file for TypeScript inference, not a docs component demo.
    "!../src/components/demos/SelectStressTestDemo.tsx",
  ],
  { eager: true },
);

interface DemoEntry {
  file: string;
  name: string;
  Component: ComponentType;
}

const demoFiles: Array<{ file: string; demos: DemoEntry[] }> = Object.entries(
  demoModules,
)
  .toSorted(([a], [b]) => a.localeCompare(b))
  .map(([modulePath, mod]) => {
    const file = modulePath.split("/").pop() ?? modulePath;
    const demos: DemoEntry[] = [];
    for (const [exportName, value] of Object.entries(mod)) {
      if (
        typeof value === "function" &&
        exportName.endsWith("Demo") &&
        value.length === 0
      ) {
        demos.push({
          file,
          name: exportName,
          Component: value as ComponentType,
        });
      }
    }
    return { file, demos };
  })
  .filter((entry) => entry.demos.length > 0);

const AXE_OPTIONS: axe.RunOptions = {
  runOnly: {
    type: "tag",
    values: [
      "wcag2a",
      "wcag2aa",
      "wcag21a",
      "wcag21aa",
      "wcag22aa",
      "best-practice",
    ],
  },
  rules: {
    // Demos are isolated component fragments rather than full HTML documents.
    region: { enabled: false },
  },
};

type ModeName = "light" | "dark" | "narrow-320";

const MODES: Array<{
  name: ModeName;
  dataMode: "light" | "dark";
  width: number;
  height: number;
}> = [
  { name: "light", dataMode: "light", width: 1280, height: 720 },
  { name: "dark", dataMode: "dark", width: 1280, height: 720 },
  { name: "narrow-320", dataMode: "light", width: 320, height: 640 },
];

interface AllowlistEntry {
  file: string;
  rule: string;
  /** Modes where this known violation occurs. Defaults to all modes. */
  modes?: readonly ModeName[];
  /** Follow-up reason explaining why this is not a trivial demo fix. */
  reason: string;
}

const LIGHT_MODES: readonly ModeName[] = ["light", "narrow-320"];

/**
 * Documented allowlist of non-trivial Kumo library / token accessibility
 * violations tracked as follow-ups. Any violation not listed here (including
 * new rules on these files or regressions in unlisted modes) fails the test.
 */
const KNOWN_VIOLATIONS: readonly AllowlistEntry[] = [
  // Token contrast: text-kumo-subtle (#737373) on light elevated/recessed/tabs
  // surfaces (~4.27–4.46:1 vs 4.5:1 AA), warning-tint (#bd6500 on #fcf7e6, 3.89:1),
  // badge-green (#fff on #009966, 3.65:1), placeholder (#a1a1a1 on #fff, 2.58:1),
  // DatePicker outside-month days (1.48:1), and disabled Slider label/output (3.38:1).
  {
    file: "ArtifactsDemo.tsx",
    rule: "color-contrast",
    modes: LIGHT_MODES,
    reason:
      "text-kumo-subtle on bg-kumo-elevated (4.46:1) in ArtifactsComposedDemo sidebar",
  },
  {
    file: "BadgeDemo.tsx",
    rule: "color-contrast",
    modes: LIGHT_MODES,
    reason:
      "kumo-badge-green and kumo-warning-tint tokens below 4.5:1 in light mode",
  },
  {
    file: "BannerDemo.tsx",
    rule: "color-contrast",
    modes: LIGHT_MODES,
    reason:
      "kumo-warning-tint text contrast (3.89:1) below 4.5:1 in light mode",
  },
  {
    file: "CheckboxDemo.tsx",
    rule: "color-contrast",
    modes: LIGHT_MODES,
    reason:
      "text-kumo-subtle on bg-kumo-recessed (4.34:1) in Checkbox card variant",
  },
  {
    file: "CloudflareLogoDemo.tsx",
    rule: "color-contrast",
    modes: LIGHT_MODES,
    reason: "text-kumo-subtle on bg-kumo-elevated (4.46:1) in footer demo",
  },
  {
    file: "CodeHighlightedDemo.tsx",
    rule: "color-contrast",
    reason: "CodeHighlighted line numbers and subtle labels below 4.5:1",
  },
  {
    file: "ComboboxDemo.tsx",
    rule: "color-contrast",
    reason:
      "text-kumo-placeholder (2.58:1) on Combobox.TriggerValue placeholder",
  },
  {
    file: "DatePickerDemo.tsx",
    rule: "color-contrast",
    reason: "DatePicker outside-month and disabled day cells below 4.5:1",
  },
  {
    file: "KumoPressDemo.tsx",
    rule: "color-contrast",
    reason:
      "Demo sidebar text-white/40 and subtle counts on recessed surfaces below 4.5:1",
  },
  {
    file: "LabelDemo.tsx",
    rule: "color-contrast",
    reason: "text-kumo-placeholder (2.58:1) in embedded Select placeholder",
  },
  {
    file: "LayerCardDemo.tsx",
    rule: "color-contrast",
    modes: LIGHT_MODES,
    reason:
      "text-kumo-subtle on bg-kumo-elevated (4.46:1) in LayerCard.Secondary",
  },
  {
    file: "LayerCardFilterMockupDemo.tsx",
    rule: "color-contrast",
    modes: LIGHT_MODES,
    reason: "text-kumo-subtle on bg-kumo-elevated and Tabs track below 4.5:1",
  },
  {
    file: "PageHeaderDemo.tsx",
    rule: "color-contrast",
    modes: LIGHT_MODES,
    reason: "text-kumo-subtle on Tabs track (4.27:1) in PageHeader tabs",
  },
  {
    file: "RadioDemo.tsx",
    rule: "color-contrast",
    modes: LIGHT_MODES,
    reason:
      "text-kumo-subtle on bg-kumo-recessed (4.34:1) in Radio card variant",
  },
  {
    file: "SelectDemo.tsx",
    rule: "color-contrast",
    reason: "text-kumo-placeholder (2.58:1) on Select trigger placeholder",
  },
  {
    file: "SliderDemo.tsx",
    rule: "color-contrast",
    reason: "Disabled Slider label and output contrast (3.38:1) below 4.5:1",
  },
  {
    file: "TabsDemo.tsx",
    rule: "color-contrast",
    modes: LIGHT_MODES,
    reason:
      "Inactive tab text-kumo-subtle on bg-kumo-tint track (4.27:1) in light mode",
  },

  // Component ARIA / structure follow-ups
  {
    file: "DatePickerDemo.tsx",
    rule: "label-content-name-mismatch",
    reason:
      "react-day-picker day button aria-label uses ordinal date ('29th') vs visible '29'",
  },
  {
    file: "InlineCopyTextDemo.tsx",
    rule: "label-content-name-mismatch",
    reason:
      "InlineCopyText button aria-label ('Copy to clipboard') omits visible text",
  },
  {
    file: "FlowDemo.tsx",
    rule: "listitem",
    reason:
      "Flow.Parallel renders <li> nodes inside a <div> rather than <ul>/<ol>",
  },
  {
    file: "SensitiveInputDemo.tsx",
    rule: "nested-interactive",
    reason:
      "SensitiveInput masked role='button' container wraps negative-tabindex controls",
  },
  {
    file: "InputGroupDemo.tsx",
    rule: "target-size",
    reason:
      "InputGroup xs/sm icon buttons render at 14x14px (below WCAG 2.2 AA 24x24px)",
  },

  // Narrow viewport (320px) horizontal scroll focusability follow-ups
  {
    file: "CodeHighlightedDemo.tsx",
    rule: "scrollable-region-focusable",
    modes: ["narrow-320"],
    reason:
      "CodeHighlighted <pre> overflows horizontally at 320px without tabIndex={0}",
  },
  {
    file: "EmptyDemo.tsx",
    rule: "scrollable-region-focusable",
    modes: ["narrow-320"],
    reason: "Empty command-line overflow container lacks tabIndex={0} at 320px",
  },
  {
    file: "ResourceListDemo.tsx",
    rule: "scrollable-region-focusable",
    modes: ["narrow-320"],
    reason: "Code <pre> overflows horizontally at 320px without tabIndex={0}",
  },
];

function isAllowlisted(file: string, rule: string, mode: ModeName): boolean {
  return KNOWN_VIOLATIONS.some(
    (entry) =>
      entry.file === file &&
      entry.rule === rule &&
      (!entry.modes || entry.modes.includes(mode)),
  );
}

interface ViolationSummary {
  demo: string;
  rule: string;
  impact: string | null | undefined;
  help: string;
  nodes: Array<{ target: string; html: string; failureSummary?: string }>;
}

function formatViolations(violations: ViolationSummary[]): string {
  return violations
    .map((v) => {
      const nodeLines = v.nodes
        .map(
          (n) =>
            `    - target: ${n.target}\n      html: ${n.html.slice(0, 160)}\n      ${(n.failureSummary ?? "").replace(/\n/g, "\n      ")}`,
        )
        .join("\n");
      return `[${v.demo}] ${v.rule} (${v.impact ?? "unknown"}): ${v.help}\n${nodeLines}`;
    })
    .join("\n\n");
}

for (const mode of MODES) {
  describe(`axe accessibility (${mode.name})`, () => {
    beforeAll(async () => {
      document.documentElement.lang = "en";
      document.documentElement.dataset.mode = mode.dataMode;
      await page.viewport(mode.width, mode.height);
    });

    test.each(demoFiles)("$file", async ({ file, demos }) => {
      const violations: ViolationSummary[] = [];

      for (const { name, Component } of demos) {
        const screen = await render(
          <div className="bg-kumo-canvas p-4 text-kumo-default">
            <Component />
          </div>,
        );

        try {
          const results = await axe.run(screen.container, AXE_OPTIONS);
          for (const v of results.violations) {
            if (isAllowlisted(file, v.id, mode.name)) continue;
            violations.push({
              demo: name,
              rule: v.id,
              impact: v.impact,
              help: v.help,
              nodes: v.nodes.map((n) => ({
                target: n.target.join(" "),
                html: n.html,
                failureSummary: n.failureSummary,
              })),
            });
          }
        } finally {
          await screen.unmount();
        }
      }

      expect(violations, formatViolations(violations)).toEqual([]);
    });
  });
}
