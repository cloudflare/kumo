import { describe, expect, it } from "vite-plus/test";
import {
  computeFileDiff,
  computeWordDiffRanges,
  formatUnifiedPatch,
  parseUnifiedPatch,
} from "./artifacts-diff";

/**
 * Deterministic 5,000-line TypeScript file with 50 scattered hunks of 25
 * changed lines each (1,250 deleted + 1,250 added lines).
 */
function buildLargeFileFixture() {
  const totalLines = 5000;
  const hunkCount = 50;
  const hunkStride = totalLines / hunkCount; // 100
  const changedPerHunk = 25;
  const oldLines: string[] = [];
  const newLines: string[] = [];

  for (let i = 0; i < totalLines; i++) {
    const offsetInBlock = i % hunkStride;
    if (offsetInBlock >= 10 && offsetInBlock < 10 + changedPerHunk) {
      oldLines.push(
        `export const metric_${i} = computeLegacyScore(input_${i}, ${i}, "v1");`,
      );
      newLines.push(
        `export const metric_${i} = computeUpdatedScore(input_${i}, ${i + 1}, "v2");`,
      );
    } else {
      const line = `export function handler_${i}(value: number): number { return value + ${i}; }`;
      oldLines.push(line);
      newLines.push(line);
    }
  }

  return {
    oldText: oldLines.join("\n") + "\n",
    newText: newLines.join("\n") + "\n",
  };
}

/**
 * Deterministic 300-file unified git patch (~15,000 lines total: ~50 lines per file).
 */
function buildMultiFilePatchFixture(fileCount = 300) {
  const chunks: string[] = [];
  let totalLines = 0;

  for (let f = 0; f < fileCount; f++) {
    const path = `src/modules/group-${Math.floor(f / 25)}/module-${f}.ts`;
    const lines = [
      `diff --git a/${path} b/${path}`,
      `--- a/${path}`,
      `+++ b/${path}`,
      "@@ -1,25 +1,25 @@",
      ` // module ${f} header`,
      " export interface Config {",
    ];
    for (let i = 0; i < 21; i++) {
      lines.push(`-  key_${i}: "old_${f}_${i}";`);
      lines.push(`+  key_${i}: "new_${f}_${i}";`);
    }
    lines.push(" }", ` export const id = ${f};`);
    totalLines += lines.length;
    chunks.push(lines.join("\n"));
  }

  return {
    patch: chunks.join("\n") + "\n",
    fileCount,
    totalLines,
  };
}

describe("artifacts diff performance benchmarks", () => {
  it("diffs, parses, and word-diffs a 5,000-line TS file with 50 scattered hunks", () => {
    const { oldText, newText } = buildLargeFileFixture();

    const diffStart = performance.now();
    const diff = computeFileDiff(oldText, newText);
    const diffMs = performance.now() - diffStart;

    expect(diff.approximate).toBeFalsy();
    expect(diff.hunks).toHaveLength(50);
    expect(diff.additions).toBe(1250);
    expect(diff.deletions).toBe(1250);
    expect(diffMs).toBeLessThan(500);

    const patch = formatUnifiedPatch({
      ...diff,
      oldPath: "src/large-module.ts",
      newPath: "src/large-module.ts",
      path: "src/large-module.ts",
    });

    const parseStart = performance.now();
    const parsed = parseUnifiedPatch(patch);
    const parseMs = performance.now() - parseStart;

    expect(parsed).toHaveLength(1);
    expect(parsed[0]!.hunks).toHaveLength(50);
    expect(parsed[0]!.additions).toBe(1250);
    expect(parsed[0]!.deletions).toBe(1250);
    expect(parseMs).toBeLessThan(500);

    // Pair all 1,250 deleted/added lines and compute intra-line word diffs.
    const pairs: Array<readonly [string, string]> = [];
    for (const hunk of diff.hunks) {
      const removed = hunk.lines.filter((line) => line.type === "del");
      const added = hunk.lines.filter((line) => line.type === "add");
      for (let i = 0; i < Math.min(removed.length, added.length); i++) {
        pairs.push([removed[i]!.text, added[i]!.text]);
      }
    }
    expect(pairs).toHaveLength(1250);

    const wordStart = performance.now();
    let nonEmptyRanges = 0;
    for (const [oldLine, newLine] of pairs) {
      const ranges = computeWordDiffRanges(oldLine, newLine);
      if (ranges.oldRanges.length > 0 && ranges.newRanges.length > 0) {
        nonEmptyRanges++;
      }
    }
    const wordMs = performance.now() - wordStart;

    expect(nonEmptyRanges).toBe(1250);
    expect(wordMs).toBeLessThan(500);

    console.info(
      `[perf:5000-line] computeFileDiff=${diffMs.toFixed(2)}ms parseUnifiedPatch=${parseMs.toFixed(2)}ms computeWordDiffRanges(1250 pairs)=${wordMs.toFixed(2)}ms`,
    );
  });

  it("parses a 300-file unified patch (~15,000 lines)", () => {
    const { patch, fileCount, totalLines } = buildMultiFilePatchFixture(300);
    expect(totalLines).toBe(15000);

    const start = performance.now();
    const files = parseUnifiedPatch(patch);
    const parseMs = performance.now() - start;

    expect(files).toHaveLength(fileCount);
    expect(files[0]!.additions).toBe(21);
    expect(files[0]!.deletions).toBe(21);
    expect(files[fileCount - 1]!.path).toBe(
      "src/modules/group-11/module-299.ts",
    );
    expect(parseMs).toBeLessThan(500);

    console.info(
      `[perf:300-file] parseUnifiedPatch(${fileCount} files, ${totalLines} lines)=${parseMs.toFixed(2)}ms`,
    );
  });

  it("short-circuits a pathological 50,000-char minified single-line diff", () => {
    const oldMinified = "var a=1;".repeat(6250); // 50,000 chars
    const newMinified = "var b=2;".repeat(6250); // 50,000 chars
    expect(oldMinified.length).toBe(50_000);
    expect(newMinified.length).toBe(50_000);

    const wordStart = performance.now();
    const ranges = computeWordDiffRanges(oldMinified, newMinified);
    const wordMs = performance.now() - wordStart;

    expect(ranges).toEqual({ oldRanges: [], newRanges: [] });
    expect(wordMs).toBeLessThan(50);

    const diffStart = performance.now();
    const diff = computeFileDiff(
      `/* header */\n${oldMinified}\n/* footer */\n`,
      `/* header */\n${newMinified}\n/* footer */\n`,
    );
    const diffMs = performance.now() - diffStart;

    expect(diff.hunks).toHaveLength(1);
    expect(diff.additions).toBe(1);
    expect(diff.deletions).toBe(1);
    expect(diffMs).toBeLessThan(50);

    console.info(
      `[perf:minified-50k] computeWordDiffRanges=${wordMs.toFixed(3)}ms computeFileDiff=${diffMs.toFixed(3)}ms`,
    );
  });
});
