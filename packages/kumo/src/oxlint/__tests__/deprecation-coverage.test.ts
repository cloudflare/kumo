import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vite-plus/test";

const componentsDir = resolve(import.meta.dirname, "../../components");

/**
 * Number of `@deprecated` annotations per component source file that have been
 * reviewed against `utils/deprecations.ts`.
 */
const REVIEWED_DEPRECATIONS: Record<string, number> = {
  "banner/banner.tsx": 2,
  "chart/TimeseriesChart.tsx": 1,
  "code/code.tsx": 3,
  "code/index.ts": 1,
  "date-range-picker/date-range-picker.tsx": 3,
  "date-range-picker/index.ts": 1,
  "dialog/dialog.tsx": 7,
  "dialog/index.ts": 1,
  "dropdown/dropdown.tsx": 1,
  "input/index.ts": 2,
  "input-group/input-group.tsx": 4,
  "layer-dialog/layer-dialog.tsx": 2,
  "menubar/index.ts": 1,
  "menubar/menubar.tsx": 2,
  "pagination/pagination.tsx": 2,
  "popover/popover.tsx": 3,
  "select/select.tsx": 2,
  "surface/index.ts": 1,
  "surface/surface.tsx": 3,
  "table/table.tsx": 2,
  "text/text.tsx": 3,
  "toolbar/toolbar.tsx": 4,
  "tooltip/tooltip.tsx": 1,
};

function countDeprecations(): Record<string, number> {
  const counts: Record<string, number> = {};
  const entries = readdirSync(componentsDir, {
    recursive: true,
    encoding: "utf8",
  });

  for (const entry of entries.sort()) {
    if (!/\.tsx?$/.test(entry) || /\.test\.tsx?$/.test(entry)) continue;
    const path = join(componentsDir, entry);
    const count = readFileSync(path, "utf8").split("@deprecated").length - 1;
    if (count > 0) counts[relative(componentsDir, path)] = count;
  }

  return counts;
}

describe("Oxlint preset deprecation list", () => {
  it("has a reviewed @deprecated annotation count for every component file", () => {
    // On failure: add the new deprecation to `utils/deprecations.ts` (unless the
    // lint rules cannot detect it), then update REVIEWED_DEPRECATIONS.
    expect(countDeprecations()).toEqual(REVIEWED_DEPRECATIONS);
  });
});
