import {
  ArrowLineDownIcon,
  ArrowLineUpIcon,
  ArrowsOutLineVerticalIcon,
  CaretDownIcon,
  CaretRightIcon,
  DotsThreeIcon,
} from "@phosphor-icons/react";
import {
  createContext,
  forwardRef,
  memo,
  useCallback,
  useContext,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
  type RefObject,
} from "react";
import {
  ShikiProvider,
  useShikiHighlighter,
  type LanguageInput,
} from "../../code";
import { Badge } from "../../components/badge";
import { Button } from "../../components/button";
import { DropdownMenu } from "../../components/dropdown";
import { FileTree } from "../../components/file-tree";
import { cn } from "../../utils/cn";
import { codeLanguage, MAX_LINES } from "./artifacts-code";
import { ArtifactsFileIcon } from "./artifacts-file-icon";
import { useLabels, type ArtifactsLabels } from "./artifacts-labels";
import {
  ArtifactsFileLabel,
  scrollElementIntoContainer,
} from "./artifacts-shared";
import type {
  ArtifactsDiffFile,
  ArtifactsDiffMode,
  ArtifactsDiffStats,
  ArtifactsRenderDiffInput,
} from "./artifacts-types";
import { baseName } from "./artifacts-utils";

// =============================================================================
// Engine: patch parsing, line diffs and word diffs. Pure, so tests and
// benchmarks can call it without React.
// =============================================================================

/** Changed spans longer than this on either side show as removed and re-added lines. */
export const MAX_DIFF_LINES = 5000;
/** Most similarity checks when pairing removed and added lines, and most token pairs in a word diff. */
export const MAX_ALIGNMENT_COMPARISONS = 4096;
/** Lines longer than this skip word diffs and highlighting (minified bundles). */
export const MAX_DIFF_LINE_LENGTH = 1000;
// Lines split from a patch this large are copied so they don't keep the whole
// patch string alive in the JS heap after it is dropped.
const DETACH_PATCH_LENGTH = 1_048_576;
// Myers work units before computeFileDiff gives up and shows a coarse diff.
const LINE_DIFF_BUDGET = 8_000_000;

export type DiffLineType = "context" | "add" | "del";

export interface DiffLine {
  type: DiffLineType;
  text: string;
  /** 1-based line number before the change; `null` for added lines. */
  oldNumber: number | null;
  /** 1-based line number after the change; `null` for removed lines. */
  newNumber: number | null;
  /** The file ends on this line without a newline. */
  noNewline?: boolean;
}

export interface DiffHunk {
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
  /** The text after the second `@@`, often the enclosing function. */
  heading: string;
  lines: DiffLine[];
}

export interface ParsedFileDiff {
  /** The path before the change; `null` when the file was added. */
  oldPath: string | null;
  /** The path after the change; `null` when the file was deleted. */
  newPath: string | null;
  path: string;
  status: ArtifactsDiffFile["status"];
  oldMode?: string | undefined;
  newMode?: string | undefined;
  binary: boolean;
  hunks: DiffHunk[];
  additions: number;
  deletions: number;
  /** The span was too large to diff exactly and shows as removed and re-added lines. */
  approximate?: boolean | undefined;
}

/** A `[start, end)` range of UTF-16 offsets in a line. */
export type DiffRange = readonly [start: number, end: number];

export interface WordDiffRanges {
  oldRanges: DiffRange[];
  newRanges: DiffRange[];
}

// V8 keeps a sliced string's parent alive. Concatenating first makes a fresh
// flat string, so the slice only holds this line.
const detach = (value: string) => (" " + value).slice(1);
const keep = (value: string) => value;

const HUNK_HEADER = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@ ?(.*)$/;

/** Git's C-style quoting: `"caf\303\251.txt"` is UTF-8 octal escapes. */
function unquoteGitPath(value: string): string {
  if (value.length < 2 || !value.startsWith('"') || !value.endsWith('"')) {
    return value;
  }
  const bytes: number[] = [];
  const encoder = new TextEncoder();
  const escapes: Record<string, number> = {
    a: 7,
    b: 8,
    t: 9,
    n: 10,
    v: 11,
    f: 12,
    r: 13,
    '"': 34,
    "\\": 92,
  };
  for (let i = 1; i < value.length - 1; i++) {
    const char = value[i]!;
    if (char !== "\\") {
      bytes.push(...encoder.encode(char));
      continue;
    }
    const next = value[++i] ?? "";
    const octal = /^[0-7]{3}/.exec(value.slice(i, i + 3));
    if (octal) {
      bytes.push(parseInt(octal[0], 8));
      i += 2;
    } else {
      bytes.push(escapes[next] ?? next.charCodeAt(0));
    }
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
}

/** `a/src/x.ts` → `src/x.ts`; `/dev/null` → `null`. Also git's mnemonic prefixes. */
function stripPrefix(path: string): string | null {
  if (path === "/dev/null") return null;
  return /^[abciwo]\//.test(path) ? path.slice(2) : path;
}

/** The two paths after `diff --git `, which may be quoted or contain spaces. */
function gitHeaderPaths(rest: string): [string, string] {
  if (rest.startsWith('"')) {
    let end = 1;
    while (end < rest.length && rest[end] !== '"') {
      end += rest[end] === "\\" ? 2 : 1;
    }
    return [
      unquoteGitPath(rest.slice(0, end + 1)),
      unquoteGitPath(rest.slice(end + 2)),
    ];
  }
  if (rest.endsWith('"')) {
    const split = rest.lastIndexOf(' "');
    return [rest.slice(0, split), unquoteGitPath(rest.slice(split + 1))];
  }
  // Without a rename both sides name the same path, so split in the middle.
  const middle = (rest.length - 1) / 2;
  if (Number.isInteger(middle) && rest[middle] === " ") {
    const before = rest.slice(0, middle);
    const after = rest.slice(middle + 1);
    if (stripPrefix(before) === stripPrefix(after)) return [before, after];
  }
  const split = rest.indexOf(" b/");
  if (split >= 0) return [rest.slice(0, split), rest.slice(split + 1)];
  const space = rest.indexOf(" ");
  return space < 0
    ? [rest, rest]
    : [rest.slice(0, space), rest.slice(space + 1)];
}

/** A `---` or `+++` path, without its prefix or a plain diff's timestamp. */
function headerPath(value: string): string | null {
  const path = value.startsWith('"')
    ? unquoteGitPath(value.slice(0, value.lastIndexOf('"') + 1))
    : value.split("\t", 1)[0]!;
  return stripPrefix(path);
}

interface FileDraft extends ParsedFileDiff {
  added: boolean;
  deleted: boolean;
  renamed: boolean;
  copied: boolean;
  sawOld: boolean;
}

function draftFile(oldPath: string | null, newPath: string | null): FileDraft {
  return {
    oldPath,
    newPath,
    path: "",
    status: "modified",
    binary: false,
    hunks: [],
    additions: 0,
    deletions: 0,
    added: false,
    deleted: false,
    renamed: false,
    copied: false,
    sawOld: false,
  };
}

function settleFile(draft: FileDraft): ParsedFileDiff {
  const oldPath = draft.added && !draft.copied ? null : draft.oldPath;
  const newPath = draft.deleted ? null : draft.newPath;
  const status: ParsedFileDiff["status"] =
    draft.copied || oldPath === null
      ? "added"
      : newPath === null
        ? "deleted"
        : draft.renamed || oldPath !== newPath
          ? "renamed"
          : "modified";
  return {
    oldPath,
    newPath,
    path: newPath ?? oldPath ?? "",
    status,
    ...(draft.oldMode !== undefined && { oldMode: draft.oldMode }),
    ...(draft.newMode !== undefined && { newMode: draft.newMode }),
    binary: draft.binary,
    hunks: draft.hunks,
    additions: draft.additions,
    deletions: draft.deletions,
  };
}

/**
 * Reads a unified diff: `git diff` output (renames, modes, binary markers,
 * quoted paths) or a plain `---`/`+++` diff. Text that is not a diff is
 * skipped, so a patch with no files returns `[]`.
 */
export function parseUnifiedPatch(patch: string): ParsedFileDiff[] {
  const own = patch.length > DETACH_PATCH_LENGTH ? detach : keep;
  const files: ParsedFileDiff[] = [];
  const at: {
    file: FileDraft | null;
    hunk: DiffHunk | null;
    last: DiffLine | null;
  } = { file: null, hunk: null, last: null };
  let oldLeft = 0;
  let newLeft = 0;
  let oldNumber = 0;
  let newNumber = 0;

  const start = (oldPath: string | null, newPath: string | null) => {
    if (at.file) files.push(settleFile(at.file));
    at.hunk = null;
    at.last = null;
    at.file = draftFile(oldPath, newPath);
    return at.file;
  };
  const push = (line: DiffLine) => {
    at.hunk?.lines.push(line);
    at.last = line;
  };

  for (const raw of patch.split("\n")) {
    if (at.hunk && at.file && (oldLeft > 0 || newLeft > 0)) {
      const sign = raw[0];
      if (sign === "+" && newLeft > 0) {
        push({
          type: "add",
          text: own(raw.slice(1)),
          oldNumber: null,
          newNumber: newNumber++,
        });
        newLeft--;
        at.file.additions++;
        continue;
      }
      if (sign === "-" && oldLeft > 0) {
        push({
          type: "del",
          text: own(raw.slice(1)),
          oldNumber: oldNumber++,
          newNumber: null,
        });
        oldLeft--;
        at.file.deletions++;
        continue;
      }
      // Some tools strip the space from empty context lines.
      if ((sign === " " || raw === "") && oldLeft > 0 && newLeft > 0) {
        push({
          type: "context",
          text: own(raw.slice(1)),
          oldNumber: oldNumber++,
          newNumber: newNumber++,
        });
        oldLeft--;
        newLeft--;
        continue;
      }
      if (sign !== "\\") {
        // A hunk shorter than its header said: read the line as a header.
        at.hunk = null;
        oldLeft = 0;
        newLeft = 0;
      }
    }

    const line = raw.endsWith("\r") ? raw.slice(0, -1) : raw;
    if (line.startsWith("\\")) {
      if (at.last) at.last.noNewline = true;
      continue;
    }
    if (line.startsWith("diff --git ")) {
      const [before, after] = gitHeaderPaths(line.slice(11));
      start(stripPrefix(before), stripPrefix(after));
      continue;
    }
    if (line.startsWith("@@ ")) {
      const match = HUNK_HEADER.exec(line);
      if (!match) continue;
      const file = at.file ?? start("", "");
      const hunk: DiffHunk = {
        oldStart: Number(match[1]),
        oldLines: match[2] === undefined ? 1 : Number(match[2]),
        newStart: Number(match[3]),
        newLines: match[4] === undefined ? 1 : Number(match[4]),
        heading: own(match[5] ?? ""),
        lines: [],
      };
      file.hunks.push(hunk);
      at.hunk = hunk;
      at.last = null;
      oldNumber = hunk.oldStart;
      newNumber = hunk.newStart;
      oldLeft = hunk.oldLines;
      newLeft = hunk.newLines;
      continue;
    }
    if (line.startsWith("--- ")) {
      // In a plain diff, `---` after a file's hunks starts the next file.
      const file =
        at.file && !at.file.sawOld && !at.file.hunks.length
          ? at.file
          : start(null, null);
      file.oldPath = headerPath(line.slice(4));
      file.sawOld = true;
      if (file.oldPath === null) file.added = true;
      continue;
    }
    if (line.startsWith("+++ ")) {
      const file = at.file ?? start(null, null);
      file.newPath = headerPath(line.slice(4));
      if (file.newPath === null) file.deleted = true;
      continue;
    }
    const file = at.file;
    if (!file || file.hunks.length) continue;
    if (line.startsWith("new file mode ")) {
      file.added = true;
      file.newMode = line.slice(14).trim();
    } else if (line.startsWith("deleted file mode ")) {
      file.deleted = true;
      file.oldMode = line.slice(18).trim();
    } else if (line.startsWith("old mode ")) {
      file.oldMode = line.slice(9).trim();
    } else if (line.startsWith("new mode ")) {
      file.newMode = line.slice(9).trim();
    } else if (line.startsWith("rename from ")) {
      file.renamed = true;
      file.oldPath = unquoteGitPath(line.slice(12));
    } else if (line.startsWith("rename to ")) {
      file.renamed = true;
      file.newPath = unquoteGitPath(line.slice(10));
    } else if (line.startsWith("copy from ")) {
      file.copied = true;
      file.oldPath = unquoteGitPath(line.slice(10));
    } else if (line.startsWith("copy to ")) {
      file.copied = true;
      file.newPath = unquoteGitPath(line.slice(8));
    } else if (line.startsWith("index ")) {
      const mode = /^index \S+ (\d+)$/.exec(line)?.[1];
      if (mode && file.oldMode === undefined && file.newMode === undefined) {
        file.oldMode = mode;
        file.newMode = mode;
      }
    } else if (
      line.startsWith("Binary files ") ||
      line.startsWith("GIT binary patch")
    ) {
      file.binary = true;
    }
  }
  if (at.file) files.push(settleFile(at.file));
  return files;
}

/**
 * Writes one parsed or computed file diff back out as a `git diff` patch,
 * the shape `ArtifactsDiffFile.patch` takes. `parseUnifiedPatch` reads it
 * back unchanged.
 */
export function formatUnifiedPatch(diff: ParsedFileDiff): string {
  const before = diff.oldPath ?? diff.path;
  const after = diff.newPath ?? diff.path;
  const out = [`diff --git a/${before} b/${after}`];
  if (diff.status === "added")
    out.push(`new file mode ${diff.newMode ?? "100644"}`);
  else if (diff.status === "deleted") {
    out.push(`deleted file mode ${diff.oldMode ?? "100644"}`);
  } else if (diff.oldMode && diff.newMode && diff.oldMode !== diff.newMode) {
    out.push(`old mode ${diff.oldMode}`, `new mode ${diff.newMode}`);
  }
  if (diff.status === "renamed") {
    out.push(`rename from ${before}`, `rename to ${after}`);
  }
  const oldName = diff.oldPath === null ? "/dev/null" : `a/${before}`;
  const newName = diff.newPath === null ? "/dev/null" : `b/${after}`;
  if (diff.binary) {
    out.push(`Binary files ${oldName} and ${newName} differ`);
  } else if (diff.hunks.length) {
    out.push(`--- ${oldName}`, `+++ ${newName}`);
    for (const hunk of diff.hunks) {
      out.push(hunkHeader(hunk));
      for (const line of hunk.lines) {
        out.push(
          (line.type === "add" ? "+" : line.type === "del" ? "-" : " ") +
            line.text,
        );
        if (line.noNewline) out.push("\\ No newline at end of file");
      }
    }
  }
  return out.join("\n") + "\n";
}

const EQUAL = 0;
const DELETE = 1;
const INSERT = 2;

/**
 * Myers' O(ND) diff in linear space (bisect at the middle snake, as in
 * diff-match-patch). Returns the edit script, or `null` once `budget` work
 * units are spent.
 */
function diffSequences(
  a: Int32Array,
  b: Int32Array,
  budget: number,
): number[] | null {
  const ops: number[] = [];
  let cost = 0;

  const bisect = (
    aLo: number,
    aHi: number,
    bLo: number,
    bHi: number,
  ): [number, number] | "none" | null => {
    const n = aHi - aLo;
    const m = bHi - bLo;
    const maxD = Math.ceil((n + m) / 2);
    const offset = maxD;
    const length = 2 * maxD + 2;
    const forward = new Int32Array(length).fill(-1);
    const reverse = new Int32Array(length).fill(-1);
    forward[offset + 1] = 0;
    reverse[offset + 1] = 0;
    const delta = n - m;
    const front = delta % 2 !== 0;
    let k1start = 0;
    let k1end = 0;
    let k2start = 0;
    let k2end = 0;
    for (let d = 0; d < maxD; d++) {
      for (let k1 = -d + k1start; k1 <= d - k1end; k1 += 2) {
        const i1 = offset + k1;
        let x1 =
          k1 === -d || (k1 !== d && forward[i1 - 1]! < forward[i1 + 1]!)
            ? forward[i1 + 1]!
            : forward[i1 - 1]! + 1;
        let y1 = x1 - k1;
        const x0 = x1;
        while (x1 < n && y1 < m && a[aLo + x1] === b[bLo + y1]) {
          x1++;
          y1++;
        }
        cost += 1 + x1 - x0;
        forward[i1] = x1;
        if (x1 > n) k1end += 2;
        else if (y1 > m) k1start += 2;
        else if (front) {
          const i2 = offset + delta - k1;
          if (i2 >= 0 && i2 < length && reverse[i2] !== -1) {
            if (x1 >= n - reverse[i2]!) return [aLo + x1, bLo + y1];
          }
        }
      }
      for (let k2 = -d + k2start; k2 <= d - k2end; k2 += 2) {
        const i2 = offset + k2;
        let x2 =
          k2 === -d || (k2 !== d && reverse[i2 - 1]! < reverse[i2 + 1]!)
            ? reverse[i2 + 1]!
            : reverse[i2 - 1]! + 1;
        let y2 = x2 - k2;
        const x0 = x2;
        while (x2 < n && y2 < m && a[aHi - 1 - x2] === b[bHi - 1 - y2]) {
          x2++;
          y2++;
        }
        cost += 1 + x2 - x0;
        reverse[i2] = x2;
        if (x2 > n) k2end += 2;
        else if (y2 > m) k2start += 2;
        else if (!front) {
          const i1 = offset + delta - k2;
          if (i1 >= 0 && i1 < length && forward[i1] !== -1) {
            const x1 = forward[i1]!;
            const y1 = x1 - (i1 - offset);
            if (x1 >= n - x2) return [aLo + x1, bLo + y1];
          }
        }
      }
      if (cost > budget) return null;
    }
    return "none";
  };

  const walk = (
    aLo: number,
    aHi: number,
    bLo: number,
    bHi: number,
  ): boolean => {
    while (aLo < aHi && bLo < bHi && a[aLo] === b[bLo]) {
      ops.push(EQUAL);
      aLo++;
      bLo++;
    }
    let suffix = 0;
    while (aLo < aHi && bLo < bHi && a[aHi - 1] === b[bHi - 1]) {
      aHi--;
      bHi--;
      suffix++;
    }
    if (aLo === aHi || bLo === bHi) {
      for (let i = aLo; i < aHi; i++) ops.push(DELETE);
      for (let i = bLo; i < bHi; i++) ops.push(INSERT);
    } else {
      const split = bisect(aLo, aHi, bLo, bHi);
      if (split === null) return false;
      const stuck =
        split === "none" ||
        (split[0] === aLo && split[1] === bLo) ||
        (split[0] === aHi && split[1] === bHi);
      if (stuck) {
        for (let i = aLo; i < aHi; i++) ops.push(DELETE);
        for (let i = bLo; i < bHi; i++) ops.push(INSERT);
      } else if (
        !walk(aLo, split[0], bLo, split[1]) ||
        !walk(split[0], aHi, split[1], bHi)
      ) {
        return false;
      }
    }
    for (let i = 0; i < suffix; i++) ops.push(EQUAL);
    return true;
  };

  return walk(0, a.length, 0, b.length) ? ops : null;
}

function splitText(text: string): { lines: string[]; missingNewline: boolean } {
  if (text === "") return { lines: [], missingNewline: false };
  const lines = text.split("\n");
  const missingNewline = lines[lines.length - 1] !== "";
  if (!missingNewline) lines.pop();
  return { lines, missingNewline };
}

/** Lines of a file's full text, without the empty line a final newline adds. */
export function diffSourceLines(text: string): string[] {
  return splitText(text).lines;
}

/** Group an edit script into hunks with `context` unchanged lines around each change. */
function buildHunks(
  ops: Uint8Array,
  a: string[],
  b: string[],
  aMissingNewline: boolean,
  bMissingNewline: boolean,
  context: number,
): Pick<ParsedFileDiff, "hunks" | "additions" | "deletions"> {
  const count = ops.length;
  const oldAt = new Int32Array(count + 1);
  const newAt = new Int32Array(count + 1);
  for (let i = 0; i < count; i++) {
    oldAt[i + 1] = oldAt[i]! + (ops[i] === INSERT ? 0 : 1);
    newAt[i + 1] = newAt[i]! + (ops[i] === DELETE ? 0 : 1);
  }
  const hunks: DiffHunk[] = [];
  let additions = 0;
  let deletions = 0;
  let i = 0;
  while (i < count) {
    if (ops[i] === EQUAL) {
      i++;
      continue;
    }
    // Extend the group while the next change is within twice the context.
    let end = i;
    let scan = i;
    while (scan < count) {
      if (ops[scan] !== EQUAL) {
        end = scan + 1;
        scan++;
      } else if (scan - end < 2 * context) {
        scan++;
      } else break;
    }
    const from = Math.max(0, i - context);
    const to = Math.min(count, end + context);
    const lines: DiffLine[] = [];
    for (let at = from; at < to; at++) {
      const op = ops[at];
      const o = oldAt[at]!;
      const n = newAt[at]!;
      let line: DiffLine;
      if (op === EQUAL) {
        line = {
          type: "context",
          text: b[n]!,
          oldNumber: o + 1,
          newNumber: n + 1,
        };
        if (bMissingNewline && n === b.length - 1) line.noNewline = true;
      } else if (op === DELETE) {
        deletions++;
        line = { type: "del", text: a[o]!, oldNumber: o + 1, newNumber: null };
        if (aMissingNewline && o === a.length - 1) line.noNewline = true;
      } else {
        additions++;
        line = { type: "add", text: b[n]!, oldNumber: null, newNumber: n + 1 };
        if (bMissingNewline && n === b.length - 1) line.noNewline = true;
      }
      lines.push(line);
    }
    const oldLines = oldAt[to]! - oldAt[from]!;
    const newLines = newAt[to]! - newAt[from]!;
    hunks.push({
      // Git numbers an empty side from the line before it.
      oldStart: oldLines ? oldAt[from]! + 1 : oldAt[from]!,
      oldLines,
      newStart: newLines ? newAt[from]! + 1 : newAt[from]!,
      newLines,
      heading: "",
      lines,
    });
    i = to;
  }
  return { hunks, additions, deletions };
}

/**
 * Line diff of two texts, grouped into hunks like `git diff`. A changed
 * span over `MAX_DIFF_LINES` lines on either side, or one that takes too
 * long, shows as removed and re-added lines with `approximate: true`.
 */
export function computeFileDiff(
  oldText: string,
  newText: string,
  contextLines = 3,
): ParsedFileDiff {
  const a = splitText(oldText);
  const b = splitText(newText);
  // Lines become numbers so comparisons are cheap. A last line without a
  // newline differs from the same text with one, as in git.
  const ids = new Map<string, number>();
  const toIds = ({ lines, missingNewline }: typeof a) => {
    const out = new Int32Array(lines.length);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]!;
      let id = ids.get(line);
      if (id === undefined) {
        id = ids.size + 1;
        ids.set(line, id);
      }
      out[i] = missingNewline && i === lines.length - 1 ? -id : id;
    }
    return out;
  };
  const left = toIds(a);
  const right = toIds(b);
  let start = 0;
  while (
    start < left.length &&
    start < right.length &&
    left[start] === right[start]
  ) {
    start++;
  }
  let endA = left.length;
  let endB = right.length;
  while (endA > start && endB > start && left[endA - 1] === right[endB - 1]) {
    endA--;
    endB--;
  }
  const middle =
    endA - start <= MAX_DIFF_LINES && endB - start <= MAX_DIFF_LINES
      ? diffSequences(
          left.subarray(start, endA),
          right.subarray(start, endB),
          LINE_DIFF_BUDGET,
        )
      : null;
  const ops = new Uint8Array(
    start +
      (left.length - endA) +
      (middle?.length ?? endA - start + endB - start),
  );
  let at = start;
  if (middle) {
    ops.set(middle, at);
    at += middle.length;
  } else {
    ops.fill(DELETE, at, at + endA - start);
    at += endA - start;
    ops.fill(INSERT, at, at + endB - start);
    at += endB - start;
  }
  const result = buildHunks(
    ops,
    a.lines,
    b.lines,
    a.missingNewline,
    b.missingNewline,
    contextLines,
  );
  return {
    oldPath: null,
    newPath: null,
    path: "",
    status: "modified",
    binary: false,
    ...result,
    ...(!middle && { approximate: true }),
  };
}

const WORD = /\w+|\s+|[^\w\s]+/g;

function tokenOffsets(tokens: readonly string[]) {
  const offsets = new Int32Array(tokens.length + 1);
  for (let i = 0; i < tokens.length; i++) {
    offsets[i + 1] = offsets[i]! + tokens[i]!.length;
  }
  return offsets;
}

/** Join ranges that touch or are separated only by whitespace. */
function mergeRanges(ranges: DiffRange[], line: string): DiffRange[] {
  const merged: [number, number][] = [];
  for (const [start, end] of ranges) {
    const previous = merged[merged.length - 1];
    if (previous && /^\s*$/.test(line.slice(previous[1], start))) {
      previous[1] = end;
    } else merged.push([start, end]);
  }
  return merged;
}

/** The characters of tokens `from` to `to`, as one range. */
const tokenSpan = (
  offsets: Int32Array,
  from: number,
  to: number,
): DiffRange[] => (to > from ? [[offsets[from]!, offsets[to]!]] : []);

/**
 * Which words changed between a removed line and the added line paired with
 * it. Lines over `MAX_DIFF_LINE_LENGTH` get no ranges. When the changed
 * middle has over `MAX_ALIGNMENT_COMPARISONS` token pairs, the whole middle
 * is one range.
 */
export function computeWordDiffRanges(
  oldLine: string,
  newLine: string,
): WordDiffRanges {
  if (
    oldLine === newLine ||
    oldLine.length > MAX_DIFF_LINE_LENGTH ||
    newLine.length > MAX_DIFF_LINE_LENGTH
  ) {
    return { oldRanges: [], newRanges: [] };
  }
  const a = oldLine.match(WORD) ?? [];
  const b = newLine.match(WORD) ?? [];
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }
  const offsetsA = tokenOffsets(a);
  const offsetsB = tokenOffsets(b);
  if ((endA - start) * (endB - start) > MAX_ALIGNMENT_COMPARISONS) {
    return {
      oldRanges: tokenSpan(offsetsA, start, endA),
      newRanges: tokenSpan(offsetsB, start, endB),
    };
  }
  const ids = new Map<string, number>();
  const toIds = (tokens: readonly string[], from: number, to: number) => {
    const out = new Int32Array(to - from);
    for (let i = from; i < to; i++) {
      let id = ids.get(tokens[i]!);
      if (id === undefined) {
        id = ids.size;
        ids.set(tokens[i]!, id);
      }
      out[i - from] = id;
    }
    return out;
  };
  const ops = diffSequences(
    toIds(a, start, endA),
    toIds(b, start, endB),
    Number.POSITIVE_INFINITY,
  )!;
  const oldRanges: DiffRange[] = [];
  const newRanges: DiffRange[] = [];
  let i = start;
  let j = start;
  for (const op of ops) {
    if (op === EQUAL) {
      i++;
      j++;
    } else if (op === DELETE) {
      oldRanges.push([offsetsA[i]!, offsetsA[i + 1]!]);
      i++;
    } else {
      newRanges.push([offsetsB[j]!, offsetsB[j + 1]!]);
      j++;
    }
  }
  return {
    oldRanges: mergeRanges(oldRanges, oldLine),
    newRanges: mergeRanges(newRanges, newLine),
  };
}

/** Shared leading and trailing characters, ignoring indentation. */
function similarity(a: string, b: string) {
  const left = a.trimStart();
  const right = b.trimStart();
  const max = Math.min(left.length, right.length, MAX_DIFF_LINE_LENGTH);
  let prefix = 0;
  while (prefix < max && left.charCodeAt(prefix) === right.charCodeAt(prefix)) {
    prefix++;
  }
  let suffix = 0;
  while (
    suffix < max - prefix &&
    left.charCodeAt(left.length - 1 - suffix) ===
      right.charCodeAt(right.length - 1 - suffix)
  ) {
    suffix++;
  }
  return prefix + suffix;
}

/**
 * Pairs removed and added lines of one change block for side-by-side rows
 * and word diffs. Equal counts pair in order. Otherwise each line of the
 * shorter side goes to its most similar line on the longer side, keeping
 * order, unless that takes over `MAX_ALIGNMENT_COMPARISONS` comparisons.
 * Returns `[removed index, added index]` rows; `null` is an empty cell.
 */
export function alignChangeBlock(
  removed: readonly string[],
  added: readonly string[],
): Array<readonly [number | null, number | null]> {
  const m = removed.length;
  const n = added.length;
  const rows: Array<readonly [number | null, number | null]> = [];
  const fewer = Math.min(m, n);
  const surplus = Math.abs(m - n);
  if (
    m === n ||
    fewer === 0 ||
    fewer * (surplus + 1) > MAX_ALIGNMENT_COMPARISONS
  ) {
    for (let i = 0; i < Math.max(m, n); i++) {
      rows.push([i < m ? i : null, i < n ? i : null]);
    }
    return rows;
  }
  const removedShorter = m < n;
  const short = removedShorter ? removed : added;
  const long = removedShorter ? added : removed;
  const width = surplus + 1;
  // score[i][j]: best total when short line i pairs with long line i + j.
  const score = new Float64Array(fewer * width);
  const from = new Int32Array(fewer * width);
  for (let i = 0; i < fewer; i++) {
    let best = Number.NEGATIVE_INFINITY;
    let bestJ = 0;
    for (let j = 0; j < width; j++) {
      if (i > 0 && score[(i - 1) * width + j]! > best) {
        best = score[(i - 1) * width + j]!;
        bestJ = j;
      }
      score[i * width + j] =
        (i > 0 ? best : 0) + similarity(short[i]!, long[i + j]!);
      from[i * width + j] = bestJ;
    }
  }
  let j = 0;
  for (let k = 1; k < width; k++) {
    if (score[(fewer - 1) * width + k]! > score[(fewer - 1) * width + j]!)
      j = k;
  }
  const shifts = new Int32Array(fewer);
  for (let i = fewer - 1; i >= 0; i--) {
    shifts[i] = j;
    j = from[i * width + j]!;
  }
  const single = (index: number) =>
    removedShorter ? ([null, index] as const) : ([index, null] as const);
  let next = 0;
  for (let i = 0; i < fewer; i++) {
    const target = i + shifts[i]!;
    while (next < target) rows.push(single(next++));
    rows.push(removedShorter ? [i, next] : [next, i]);
    next++;
  }
  while (next < long.length) rows.push(single(next++));
  return rows;
}

// =============================================================================
// Rows: hunks and expanded context, laid out for one mode
// =============================================================================

/** Lines shown per click on Expand up or Expand down. */
const EXPAND_STEP = 20;
/** Gaps this small open automatically. */
const COLLAPSE_THRESHOLD = 2;
const LINE_HEIGHT = 20;
const GAP_HEIGHT = 32;

interface Expansion {
  fromStart: number;
  fromEnd: number;
}

type DiffRow =
  | {
      kind: "gap";
      gap: number;
      hidden: number;
      /** Can reveal lines above the next hunk. */
      up: boolean;
      /** Can reveal lines below the previous hunk. */
      down: boolean;
      header: string | null;
    }
  | { kind: "line"; line: DiffLine; pair: DiffLine | null }
  | { kind: "split"; left: DiffLine | null; right: DiffLine | null };

function hunkHeader(hunk: DiffHunk) {
  return `@@ -${hunk.oldStart},${hunk.oldLines} +${hunk.newStart},${hunk.newLines} @@${hunk.heading ? ` ${hunk.heading}` : ""}`;
}

/** Old line numbers or new, whichever full text is known, give the hidden context lines. */
interface ContextSource {
  oldLines: readonly string[] | null;
  newLines: readonly string[] | null;
}

function buildRows(
  diff: ParsedFileDiff,
  mode: ArtifactsDiffMode,
  expansions: ReadonlyMap<number, Expansion>,
  { oldLines, newLines }: ContextSource,
): DiffRow[] {
  const rows: DiffRow[] = [];
  const canExpand = Boolean(oldLines || newLines);
  const pushContext = (oldNumber: number, newNumber: number) => {
    const text = oldLines?.[oldNumber - 1] ?? newLines?.[newNumber - 1] ?? "";
    const line: DiffLine = { type: "context", text, oldNumber, newNumber };
    rows.push(
      mode === "split"
        ? { kind: "split", left: line, right: line }
        : { kind: "line", line, pair: null },
    );
  };
  const pushGap = (
    gap: number,
    from: number,
    to: number,
    offset: number,
    header: string | null,
    up: boolean,
    down: boolean,
  ) => {
    const size = Math.max(0, to - from + 1);
    if (!canExpand) {
      if (header !== null) {
        rows.push({
          kind: "gap",
          gap,
          hidden: size,
          up: false,
          down: false,
          header,
        });
      }
      return;
    }
    if (size === 0) return;
    const expansion = expansions.get(gap);
    let top = down ? Math.min(size, expansion?.fromStart ?? 0) : 0;
    let bottom = up ? Math.min(size - top, expansion?.fromEnd ?? 0) : 0;
    const all = expansion?.fromStart === Number.POSITIVE_INFINITY;
    if (all || size - top - bottom <= COLLAPSE_THRESHOLD) {
      top = size;
      bottom = 0;
    }
    for (let i = 0; i < top; i++) pushContext(from + i, from + i + offset);
    const hidden = size - top - bottom;
    if (hidden > 0) rows.push({ kind: "gap", gap, hidden, up, down, header });
    for (let i = to - bottom + 1; i <= to; i++) pushContext(i, i + offset);
  };
  const pushBlock = (block: DiffLine[]) => {
    const removed = block.filter((line) => line.type === "del");
    const added = block.filter((line) => line.type === "add");
    const pairs = alignChangeBlock(
      removed.map((line) => line.text),
      added.map((line) => line.text),
    );
    if (mode === "split") {
      for (const [r, a] of pairs) {
        rows.push({
          kind: "split",
          left: r === null ? null : removed[r]!,
          right: a === null ? null : added[a]!,
        });
      }
      return;
    }
    const partner = new Map<DiffLine, DiffLine>();
    for (const [r, a] of pairs) {
      if (r !== null && a !== null) {
        partner.set(removed[r]!, added[a]!);
        partner.set(added[a]!, removed[r]!);
      }
    }
    for (const line of block) {
      rows.push({ kind: "line", line, pair: partner.get(line) ?? null });
    }
  };

  let previousOldEnd = 0;
  let offset = 0;
  diff.hunks.forEach((hunk, index) => {
    const oldFirst = hunk.oldLines ? hunk.oldStart : hunk.oldStart + 1;
    const newFirst = hunk.newLines ? hunk.newStart : hunk.newStart + 1;
    offset = newFirst - oldFirst;
    pushGap(
      index,
      previousOldEnd + 1,
      oldFirst - 1,
      offset,
      hunkHeader(hunk),
      true,
      index > 0,
    );
    let block: DiffLine[] = [];
    for (const line of hunk.lines) {
      if (line.type === "context") {
        if (block.length) pushBlock(block);
        block = [];
        if (mode === "split")
          rows.push({ kind: "split", left: line, right: line });
        else rows.push({ kind: "line", line, pair: null });
      } else block.push(line);
    }
    if (block.length) pushBlock(block);
    previousOldEnd = oldFirst + hunk.oldLines - 1;
    // Lines after this hunk are shifted by what it added and removed.
    offset = newFirst + hunk.newLines - (oldFirst + hunk.oldLines);
  });
  if (canExpand && diff.hunks.length) {
    const oldTotal = oldLines ? oldLines.length : newLines!.length - offset;
    pushGap(
      diff.hunks.length,
      previousOldEnd + 1,
      oldTotal,
      offset,
      null,
      false,
      true,
    );
  }
  return rows;
}

// =============================================================================
// Highlighting: plain text first, then Shiki per chunk when the browser is idle
// =============================================================================

/** Highlighting stops for a side over this many characters. */
const MAX_HIGHLIGHT_CHARS = 100_000;
const CHUNK_LINES = 200;
// Lines highlighted before a chunk and thrown away, so a comment or string
// that opened earlier still colours the chunk correctly.
const CHUNK_LEAD = 40;
const HIGHLIGHT_CACHE_SIZE = 500;

type Highlight = (code: string, lang: string) => string | null;
const DiffHighlight = createContext<Highlight | null>(null);

// Shared across files: identical chunks highlight once.
const highlightCache = new Map<string, readonly (string | null)[]>();

function cachedHighlight(key: string) {
  const value = highlightCache.get(key);
  if (value) {
    highlightCache.delete(key);
    highlightCache.set(key, value);
  }
  return value;
}

function storeHighlight(key: string, value: readonly (string | null)[]) {
  highlightCache.set(key, value);
  if (highlightCache.size > HIGHLIGHT_CACHE_SIZE) {
    highlightCache.delete(highlightCache.keys().next().value!);
  }
}

/** A 53-bit string hash (cyrb53) for cache keys. */
function hashText(text: string) {
  let h1 = 0xdeadbeef ^ text.length;
  let h2 = 0x41c6ce57 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 =
    Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^
    Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 =
    Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^
    Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

interface Chunk {
  key: string;
  text: string;
  lead: number;
  count: number;
}

/** One side's known lines as contiguous runs: the full file, or each hunk's lines. */
interface HighlightSide {
  starts: number[];
  runs: (readonly string[])[];
  chunks: Map<string, Chunk>;
}

function createSide(
  enabled: boolean,
  full: readonly string[] | null,
  hunks: readonly DiffHunk[],
  side: "old" | "new",
): HighlightSide | null {
  if (!enabled) return null;
  const starts: number[] = [];
  const runs: (readonly string[])[] = [];
  if (full) {
    starts.push(1);
    runs.push(full);
  } else {
    for (const hunk of hunks) {
      const lines: string[] = [];
      let first = 0;
      for (const line of hunk.lines) {
        const number = side === "old" ? line.oldNumber : line.newNumber;
        if (number === null) continue;
        if (!lines.length) first = number;
        lines.push(line.text);
      }
      if (lines.length) {
        starts.push(first);
        runs.push(lines);
      }
    }
  }
  return { starts, runs, chunks: new Map() };
}

function locate(side: HighlightSide | null, lang: string, number: number) {
  if (!side) return null;
  let lo = 0;
  let hi = side.starts.length - 1;
  let run = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (side.starts[mid]! <= number) {
      run = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  if (run < 0) return null;
  const lines = side.runs[run]!;
  const index = number - side.starts[run]!;
  if (index >= lines.length) return null;
  const block = Math.floor(index / CHUNK_LINES);
  const id = `${run}:${block}`;
  let chunk = side.chunks.get(id);
  if (!chunk) {
    const from = block * CHUNK_LINES;
    const to = Math.min(lines.length, from + CHUNK_LINES);
    const leadFrom = Math.max(0, from - CHUNK_LEAD);
    const text = lines
      .slice(leadFrom, to)
      .map((line) => (line.length > MAX_DIFF_LINE_LENGTH ? "" : line))
      .join("\n");
    chunk = {
      key: `${lang}\0${hashText(text)}`,
      text,
      lead: from - leadFrom,
      count: to - from,
    };
    side.chunks.set(id, chunk);
  }
  return {
    chunk,
    index: index - block * CHUNK_LINES,
    long: lines[index]!.length > MAX_DIFF_LINE_LENGTH,
  };
}

/** Shiki's `<span class="line">` elements, one per source line. */
function highlightChunk(highlight: Highlight, chunk: Chunk, lang: string) {
  const total = chunk.lead + chunk.count;
  const html = highlight(chunk.text, lang);
  const open = html?.indexOf("<code") ?? -1;
  const close = html?.lastIndexOf("</code>") ?? -1;
  if (html && open >= 0 && close > open) {
    const parts = html.slice(html.indexOf(">", open) + 1, close).split("\n");
    if (parts.length === total) return parts.slice(chunk.lead);
  }
  return Array.from({ length: chunk.count }, () => null);
}

function scheduleIdle(run: (timeLeft: () => number) => void): () => void {
  if (typeof requestIdleCallback === "function") {
    const id = requestIdleCallback(
      (deadline) => run(() => deadline.timeRemaining()),
      {
        timeout: 300,
      },
    );
    return () => cancelIdleCallback(id);
  }
  const id = setTimeout(() => {
    const end = performance.now() + 8;
    run(() => end - performance.now());
  }, 0);
  return () => clearTimeout(id);
}

/** Feeds Kumo's highlighter to `DiffHighlighting` without wrapping the diff tree. */
function HighlightBridge({
  onChange,
}: {
  onChange: (highlight: Highlight | null) => void;
}) {
  const { highlight, isReady } = useShikiHighlighter();
  const active = isReady ? highlight : null;
  useEffect(() => {
    onChange(active);
    return () => onChange(null);
  }, [active, onChange]);
  return null;
}

/**
 * Loads Shiki with the given languages when `enabled`; diffs inside highlight
 * with it. Children stay mounted in the same tree position when `enabled`
 * toggles so disclosure focus and scroll state are preserved.
 */
function DiffHighlighting({
  languages,
  enabled = true,
  children,
}: {
  languages: readonly LanguageInput[];
  enabled?: boolean;
  children: ReactNode;
}) {
  const [highlight, setHighlight] = useState<Highlight | null>(null);
  const onChange = useCallback(
    (next: Highlight | null) => setHighlight(() => next),
    [],
  );
  return (
    <>
      {enabled && languages.length > 0 && (
        <ShikiProvider engine="javascript" languages={[...languages]}>
          <HighlightBridge onChange={onChange} />
        </ShikiProvider>
      )}
      <DiffHighlight.Provider value={highlight}>
        {children}
      </DiffHighlight.Provider>
    </>
  );
}

/** Wraps word ranges in `<mark>` inside a highlighted line's HTML without breaking its tags. */
function markHtml(
  html: string,
  ranges: readonly DiffRange[],
  className: string,
) {
  let out = "";
  let position = 0;
  let range = 0;
  let open = false;
  let i = 0;
  while (i < html.length) {
    if (html[i] === "<") {
      if (open) {
        out += "</mark>";
        open = false;
      }
      const end = html.indexOf(">", i) + 1 || html.length;
      out += html.slice(i, end);
      i = end;
      continue;
    }
    let end = i + 1;
    if (html[i] === "&") {
      const semicolon = html.indexOf(";", i);
      if (semicolon > i && semicolon - i < 10) end = semicolon + 1;
    }
    while (range < ranges.length && ranges[range]![1] <= position) range++;
    const inside = range < ranges.length && ranges[range]![0] <= position;
    if (inside !== open) {
      out += inside ? `<mark class="${className}">` : "</mark>";
      open = inside;
    }
    out += html.slice(i, end);
    i = end;
    position++;
  }
  return open ? `${out}</mark>` : out;
}

function markText(
  text: string,
  ranges: readonly DiffRange[],
  className: string,
) {
  const parts: ReactNode[] = [];
  let at = 0;
  for (const [start, end] of ranges) {
    if (start > at) parts.push(text.slice(at, start));
    parts.push(
      <mark key={start} className={className}>
        {text.slice(start, end)}
      </mark>,
    );
    at = end;
  }
  if (at < text.length) parts.push(text.slice(at));
  return parts;
}

// =============================================================================
// Virtual rows
// =============================================================================

/** Files with more rows than this render only the rows near the viewport. */
const VIRTUALIZE_ROWS = 200;
const OVERSCAN_ROWS_UNIFIED = 32;
const OVERSCAN_ROWS_SPLIT = 20;
const INITIAL_ROWS = 60;

function isOverflowScrollableY(element: HTMLElement): boolean {
  const { overflowY } = getComputedStyle(element);
  return (
    overflowY === "auto" || overflowY === "scroll" || overflowY === "overlay"
  );
}

function scrollParent(element: HTMLElement): HTMLElement | null {
  for (let node = element.parentElement; node; node = node.parentElement) {
    if (node === document.body || node === document.documentElement) {
      return null;
    }
    if (isOverflowScrollableY(node)) {
      return node;
    }
  }
  return null;
}

/** The last row starting at or above `y`. */
function rowAt(offsets: Int32Array, y: number) {
  let lo = 0;
  let hi = offsets.length - 2;
  let found = 0;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (offsets[mid]! <= y) {
      found = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return found;
}

/** The rows to render: those on screen, plus `overscan` either side. */
function useRowWindow(
  ref: RefObject<HTMLElement | null>,
  offsets: Int32Array,
  enabled: boolean,
  overscan: number,
): readonly [number, number] {
  const count = offsets.length - 1;
  const [range, setRange] = useState<readonly [number, number]>(() => [
    0,
    Math.min(count, INITIAL_ROWS),
  ]);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!enabled || !element) return undefined;
    const clip = scrollParent(element);
    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = element.getBoundingClientRect();
      const view = clip?.getBoundingClientRect();
      const top = Math.max(view?.top ?? 0, 0) - rect.top;
      const bottom =
        Math.min(view?.bottom ?? window.innerHeight, window.innerHeight) -
        rect.top;
      const from = Math.max(0, rowAt(offsets, top) - overscan);
      const to = Math.min(
        count,
        rowAt(offsets, Math.max(top, bottom)) + 1 + overscan,
      );
      setRange((previous) =>
        previous[0] === from && previous[1] === to ? previous : [from, to],
      );
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    // Capture sees scrolls of any ancestor, not just the window.
    window.addEventListener("scroll", schedule, {
      capture: true,
      passive: true,
    });
    window.addEventListener("resize", schedule, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule, { capture: true });
      window.removeEventListener("resize", schedule);
    };
  }, [ref, offsets, enabled, count, overscan]);
  return enabled
    ? [Math.min(range[0], count), Math.min(range[1], count)]
    : [0, count];
}

// =============================================================================
// Lines view: the default `DiffView`
// =============================================================================

const TONES = {
  context: { row: "", gutter: "", sign: "", symbol: "" },
  add: {
    row: "bg-kumo-success-tint",
    gutter: "bg-kumo-success-tint",
    sign: "text-kumo-success",
    symbol: "+",
  },
  del: {
    row: "bg-kumo-danger-tint",
    gutter: "bg-kumo-danger-tint",
    sign: "text-kumo-danger",
    symbol: "-",
  },
} as const;

const MARK = {
  add: "rounded-xs bg-kumo-success/20 text-kumo-success",
  del: "rounded-xs bg-kumo-danger/20 text-kumo-danger",
} as const;

const FOCUS_RING =
  "focus-visible:ring-2 focus-visible:ring-kumo-brand focus-visible:outline-none focus-visible:ring-inset";

interface RowContext {
  digits: number;
  labels: ArtifactsLabels;
  htmlFor: (line: DiffLine) => string | null;
  rangesFor: (line: DiffLine, pair: DiffLine | null) => readonly DiffRange[];
  expand: (gap: number, direction: "up" | "down" | "all") => void;
}

function LineCode({
  line,
  pair,
  context,
}: {
  line: DiffLine;
  pair: DiffLine | null;
  context: RowContext;
}) {
  const { labels } = context;
  const html = context.htmlFor(line);
  const ranges = line.type === "context" ? [] : context.rangesFor(line, pair);
  const mark = line.type === "add" ? MARK.add : MARK.del;
  const cue =
    line.type === "add"
      ? labels.lineAdded
      : line.type === "del"
        ? labels.lineRemoved
        : null;
  return (
    <span
      className="pr-4 text-kumo-default"
      // Inline too: Kumo's standalone CSS has no `whitespace-pre`.
      style={{ whiteSpace: "pre" }}
    >
      {cue && <span className="sr-only">{`${cue} `}</span>}
      {html !== null ? (
        <span
          className="kumo-shiki"
          dangerouslySetInnerHTML={{
            __html: ranges.length ? markHtml(html, ranges, mark) : html,
          }}
        />
      ) : ranges.length ? (
        markText(line.text, ranges, mark)
      ) : (
        line.text
      )}
    </span>
  );
}

function LineNumber({
  value,
  digits,
}: {
  value: number | null;
  digits: number;
}) {
  return (
    <span
      className="shrink-0 px-2 text-right text-kumo-subtle"
      style={{ width: `${digits + 2}ch` }}
    >
      {value ?? ""}
    </span>
  );
}

/** Line numbers stay put while the code scrolls sideways under them. */
function Gutter({ tone, children }: { tone: string; children: ReactNode }) {
  return (
    <span className="sticky left-0 z-[1] flex shrink-0 bg-kumo-base select-none">
      <span className={cn("flex", tone)}>{children}</span>
    </span>
  );
}

function Sign({ type }: { type: DiffLineType }) {
  return (
    <span
      aria-hidden
      className={cn("w-5 shrink-0 text-center", TONES[type].sign)}
    >
      {TONES[type].symbol}
    </span>
  );
}

function GapRow({
  row,
  context,
  width,
  controls = true,
}: {
  row: Extract<DiffRow, { kind: "gap" }>;
  context: RowContext;
  width: string;
  controls?: boolean;
}) {
  const { labels, expand } = context;
  const expandable = controls && (row.up || row.down);
  return (
    <div
      data-diff-gap=""
      className="flex items-center border-y border-kumo-hairline bg-kumo-elevated text-kumo-subtle"
      style={{ height: GAP_HEIGHT }}
      aria-hidden={controls ? undefined : true}
    >
      {controls && (
        <div
          data-diff-gap-content=""
          className="sticky left-0 z-[1] flex h-full items-center bg-kumo-elevated"
          style={{ maxWidth: "100cqi" }}
        >
          <span
            className="flex h-full shrink-0 items-center gap-0.5 px-1"
            style={{ width }}
          >
            {expandable && row.down && (
              <Button
                size="xs"
                variant="ghost"
                shape="square"
                icon={ArrowLineDownIcon}
                title={labels.expandDown}
                onClick={() => expand(row.gap, "down")}
              />
            )}
            {expandable && row.up && (
              <Button
                size="xs"
                variant="ghost"
                shape="square"
                icon={ArrowLineUpIcon}
                title={labels.expandUp}
                onClick={() => expand(row.gap, "up")}
              />
            )}
            {expandable && row.hidden > EXPAND_STEP && (
              <Button
                size="xs"
                variant="ghost"
                shape="square"
                icon={ArrowsOutLineVerticalIcon}
                title={labels.expandAll}
                onClick={() => expand(row.gap, "all")}
              />
            )}
          </span>
          <span className="truncate px-2" style={{ whiteSpace: "pre" }}>
            {row.header ?? labels.hiddenLines(row.hidden)}
          </span>
        </div>
      )}
    </div>
  );
}

function UnifiedRow({ row, context }: { row: DiffRow; context: RowContext }) {
  const { digits } = context;
  if (row.kind === "gap") {
    return (
      <GapRow
        row={row}
        context={context}
        width={`calc(${2 * (digits + 2)}ch + 1.25rem)`}
      />
    );
  }
  if (row.kind !== "line") return null;
  const { line } = row;
  const tone = TONES[line.type];
  return (
    <div className={cn("flex", tone.row)} style={{ height: LINE_HEIGHT }}>
      <Gutter tone={tone.gutter}>
        <LineNumber value={line.oldNumber} digits={digits} />
        <LineNumber value={line.newNumber} digits={digits} />
        <Sign type={line.type} />
      </Gutter>
      <LineCode line={line} pair={row.pair} context={context} />
    </div>
  );
}

// 10×10px tile divides the 20px row height evenly so consecutive empty rows
// join with zero seams at 1× and 2× DPR.
const SPLIT_EMPTY_HATCH =
  "linear-gradient(-45deg, var(--color-kumo-hairline) 0, var(--color-kumo-hairline) 0.5px, transparent 0.5px, transparent calc(50% - 0.5px), var(--color-kumo-hairline) calc(50% - 0.5px), var(--color-kumo-hairline) calc(50% + 0.5px), transparent calc(50% + 0.5px), transparent calc(100% - 0.5px), var(--color-kumo-hairline) calc(100% - 0.5px), var(--color-kumo-hairline) 100%)";
const SPLIT_EMPTY_HATCH_SIZE = "10px 10px";

function SplitHalf({
  row,
  side,
  context,
}: {
  row: DiffRow;
  side: "old" | "new";
  context: RowContext;
}) {
  const { digits } = context;
  if (row.kind === "gap") {
    return (
      <GapRow
        row={row}
        context={context}
        width={`calc(${digits + 2}ch + 1.25rem)`}
        controls={side === "old"}
      />
    );
  }
  if (row.kind !== "split") return null;
  const line = side === "old" ? row.left : row.right;
  if (!line) {
    return (
      <div
        aria-hidden
        data-diff-empty=""
        className="bg-kumo-base"
        style={{
          height: LINE_HEIGHT,
          backgroundImage: SPLIT_EMPTY_HATCH,
          backgroundSize: SPLIT_EMPTY_HATCH_SIZE,
        }}
      />
    );
  }
  const pair = side === "old" ? row.right : row.left;
  const tone = TONES[line.type];
  return (
    <div className={cn("flex", tone.row)} style={{ height: LINE_HEIGHT }}>
      <Gutter tone={tone.gutter}>
        <LineNumber
          value={side === "old" ? line.oldNumber : line.newNumber}
          digits={digits}
        />
        <Sign type={line.type} />
      </Gutter>
      <LineCode
        line={line}
        pair={line.type === "context" || pair?.type === "context" ? null : pair}
        context={context}
      />
    </div>
  );
}

function DiffNote({ children }: { children: ReactNode }) {
  return (
    <p className="border-b border-kumo-hairline bg-kumo-recessed px-3 py-1.5 text-xs text-kumo-subtle">
      {children}
    </p>
  );
}

function DiffPlaceholder({ children }: { children: ReactNode }) {
  return (
    <p className="px-4 py-6 text-center text-sm text-kumo-subtle">{children}</p>
  );
}

/** Stands in for the rows outside the window, at their height. */
const spacer = (height: number) =>
  height > 0 && <div aria-hidden style={{ height, contain: "strict" }} />;

/**
 * The built-in diff lines for one file, and `DiffView`'s default: split or
 * unified rows, hunk expansion when both full texts are known, word
 * highlights, and syntax highlighting inside a `ShikiProvider`. Long files
 * render only the rows near the viewport.
 */
export function ArtifactsDiffLines(input: ArtifactsRenderDiffInput) {
  const labels = useLabels();
  const { path, patch, oldContents, newContents, mode } = input;
  const kind = input.kind ?? "text";
  const diff = useMemo(() => {
    if (kind !== "text") return null;
    if (patch) return parseUnifiedPatch(patch)[0] ?? null;
    if (oldContents === undefined && newContents === undefined) return null;
    return computeFileDiff(oldContents ?? "", newContents ?? "");
  }, [kind, patch, oldContents, newContents]);
  const oldLines = useMemo(
    () => (oldContents === undefined ? null : splitText(oldContents).lines),
    [oldContents],
  );
  const newLines = useMemo(
    () => (newContents === undefined ? null : splitText(newContents).lines),
    [newContents],
  );
  const [expansions, setExpansions] = useState<ReadonlyMap<number, Expansion>>(
    () => new Map(),
  );
  const [expandedFor, setExpandedFor] = useState(diff);
  if (expandedFor !== diff) {
    setExpandedFor(diff);
    setExpansions(new Map());
  }
  const rows = useMemo(
    () =>
      diff ? buildRows(diff, mode, expansions, { oldLines, newLines }) : [],
    [diff, mode, expansions, oldLines, newLines],
  );
  const offsets = useMemo(() => {
    const out = new Int32Array(rows.length + 1);
    rows.forEach((row, i) => {
      out[i + 1] = out[i]! + (row.kind === "gap" ? GAP_HEIGHT : LINE_HEIGHT);
    });
    return out;
  }, [rows]);
  const body = useRef<HTMLDivElement>(null);
  const virtual = rows.length > VIRTUALIZE_ROWS;
  const [first, last] = useRowWindow(
    body,
    offsets,
    virtual,
    mode === "split" ? OVERSCAN_ROWS_SPLIT : OVERSCAN_ROWS_UNIFIED,
  );
  const visible = virtual ? rows.slice(first, last) : rows;

  // Syntax highlighting
  const highlight = useContext(DiffHighlight);
  const lang = codeLanguage(path);
  const sides = useMemo(() => {
    const hunks = diff?.hunks ?? [];
    const sparse = !patch || patch.length <= MAX_HIGHLIGHT_CHARS;
    const fits = (text: string | undefined, lines: readonly string[] | null) =>
      text === undefined
        ? sparse
        : text.length <= MAX_HIGHLIGHT_CHARS &&
          (lines?.length ?? 0) <= MAX_LINES;
    return {
      old: createSide(fits(oldContents, oldLines), oldLines, hunks, "old"),
      new: createSide(fits(newContents, newLines), newLines, hunks, "new"),
    };
  }, [diff, patch, oldContents, newContents, oldLines, newLines]);
  const [, setPainted] = useState(0);
  const find = (line: DiffLine) => {
    if (!lang) return null;
    if (line.type === "del") return locate(sides.old, lang, line.oldNumber!);
    if (line.type === "add") return locate(sides.new, lang, line.newNumber!);
    return (
      locate(sides.new, lang, line.newNumber!) ??
      locate(sides.old, lang, line.oldNumber!)
    );
  };
  const pending = new Map<string, Chunk>();
  if (highlight && lang) {
    for (const row of visible) {
      for (const line of row.kind === "line"
        ? [row.line]
        : row.kind === "split"
          ? [row.left, row.right]
          : []) {
        const found = line && find(line);
        if (found && !cachedHighlight(found.chunk.key)) {
          pending.set(found.chunk.key, found.chunk);
        }
      }
    }
  }
  const pendingKey = [...pending.keys()].join("\n");
  const pendingRef = useRef(pending);
  pendingRef.current = pending;
  useEffect(() => {
    if (!highlight || !lang || !pendingKey) return undefined;
    const queue = [...pendingRef.current.values()];
    let cancel = () => {};
    const step = (timeLeft: () => number) => {
      do {
        const chunk = queue.shift()!;
        if (!cachedHighlight(chunk.key)) {
          storeHighlight(chunk.key, highlightChunk(highlight, chunk, lang));
        }
      } while (queue.length && timeLeft() > 2);
      setPainted((n) => n + 1);
      if (queue.length) cancel = scheduleIdle(step);
    };
    cancel = scheduleIdle(step);
    return () => cancel();
  }, [highlight, lang, pendingKey]);

  // Word diffs, only for rows on screen.
  // Removed lines are stable objects of `diff`, so they key the cache.
  const [words] = useState(() => new WeakMap<DiffLine, WordDiffRanges>());
  const context: RowContext = {
    digits: String(
      Math.max(oldLines?.length ?? 0, newLines?.length ?? 0, lastNumber(diff)),
    ).length,
    labels,
    htmlFor: (line) => {
      const found = highlight && find(line);
      if (!found || found.long) return null;
      return cachedHighlight(found.chunk.key)?.[found.index] ?? null;
    },
    rangesFor: (line, pair) => {
      if (!pair) return [];
      const removed = line.type === "del" ? line : pair;
      const added = line.type === "del" ? pair : line;
      let ranges = words.get(removed);
      if (!ranges) {
        ranges = computeWordDiffRanges(removed.text, added.text);
        words.set(removed, ranges);
      }
      return line.type === "del" ? ranges.oldRanges : ranges.newRanges;
    },
    expand: (gap, direction) =>
      setExpansions((previous) => {
        const current = previous.get(gap) ?? { fromStart: 0, fromEnd: 0 };
        const next = new Map(previous);
        next.set(
          gap,
          direction === "all"
            ? { fromStart: Number.POSITIVE_INFINITY, fromEnd: 0 }
            : direction === "up"
              ? { ...current, fromEnd: current.fromEnd + EXPAND_STEP }
              : { ...current, fromStart: current.fromStart + EXPAND_STEP },
        );
        return next;
      }),
  };

  const approximate = Boolean(input.approximate || diff?.approximate);
  const binary = kind === "binary" || Boolean(diff?.binary);
  let placeholder: string | null = null;
  if (binary) placeholder = labels.diffBinary;
  else if (kind === "too_large") placeholder = labels.diffTooLarge;
  else if (!diff?.hunks.length) {
    const oldMode = input.oldMode ?? diff?.oldMode;
    const newMode = input.newMode ?? diff?.newMode;
    placeholder =
      oldMode && newMode && oldMode !== newMode
        ? labels.diffModeOnly(oldMode, newMode)
        : input.status === "renamed"
          ? labels.diffRenameOnly
          : labels.diffEmpty;
  }
  if (placeholder) {
    return (
      <div data-artifacts-part="diff-lines">
        <DiffPlaceholder>{placeholder}</DiffPlaceholder>
      </div>
    );
  }

  const name = baseName(path);
  const top = virtual ? offsets[first]! : 0;
  const bottom = virtual ? offsets[rows.length]! - offsets[last]! : 0;
  return (
    <div data-artifacts-part="diff-lines">
      {approximate && <DiffNote>{labels.approximateDiffNote}</DiffNote>}
      {mode === "split" ? (
        <div
          ref={body}
          role="group"
          aria-label={labels.changesTo(name)}
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrolling region must take focus so keyboard users can scroll it
          tabIndex={0}
          className={cn(
            "font-mono text-xs leading-5 @max-[640px]/artifacts:overflow-x-auto",
            FOCUS_RING,
          )}
        >
          <div className="grid grid-cols-2 @max-[640px]/artifacts:min-w-[34rem]">
            {(["old", "new"] as const).map((side) => (
              <div
                key={side}
                role="group"
                aria-label={
                  side === "old"
                    ? labels.diffOldSide(name)
                    : labels.diffNewSide(name)
                }
                // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrolling region must take focus so keyboard users can scroll it
                tabIndex={0}
                className={cn(
                  "min-w-0 overflow-x-auto",
                  side === "new" && "border-l border-kumo-hairline",
                  FOCUS_RING,
                )}
                style={{ contain: "content", containerType: "inline-size" }}
              >
                <div className="w-max min-w-full">
                  {spacer(top)}
                  {visible.map((row, i) => (
                    <SplitHalf
                      key={first + i}
                      row={row}
                      side={side}
                      context={context}
                    />
                  ))}
                  {spacer(bottom)}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div
          ref={body}
          role="group"
          aria-label={labels.changesTo(name)}
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrolling region must take focus so keyboard users can scroll it
          tabIndex={0}
          className={cn(
            "overflow-x-auto font-mono text-xs leading-5",
            FOCUS_RING,
          )}
          style={{ contain: "content", containerType: "inline-size" }}
        >
          <div className="w-max min-w-full">
            {spacer(top)}
            {visible.map((row, i) => (
              <UnifiedRow key={first + i} row={row} context={context} />
            ))}
            {spacer(bottom)}
          </div>
        </div>
      )}
    </div>
  );
}

function lastNumber(diff: ParsedFileDiff | null) {
  const hunk = diff?.hunks[diff.hunks.length - 1];
  return hunk
    ? Math.max(hunk.oldStart + hunk.oldLines, hunk.newStart + hunk.newLines)
    : 0;
}

/**
 * Override the diff lines locally, such as with another diff library. The
 * root's `renderDiff` sets it for the whole block.
 */
export const DiffView =
  createContext<ComponentType<ArtifactsRenderDiffInput>>(ArtifactsDiffLines);

// =============================================================================
// File header, single-file diff and multi-file list
// =============================================================================

function DiffStatsText({
  additions,
  deletions,
}: {
  additions: number;
  deletions: number;
}) {
  const labels = useLabels();
  return (
    <span className="shrink-0 font-mono text-xs tabular-nums">
      <span aria-hidden className="text-kumo-success">
        +{additions.toLocaleString("en-US")}
      </span>{" "}
      <span aria-hidden className="text-kumo-danger">
        −{deletions.toLocaleString("en-US")}
      </span>
      <span className="sr-only">{labels.diffStats(additions, deletions)}</span>
    </span>
  );
}

function DiffFileName({
  path,
  oldPath,
}: {
  path: string;
  oldPath?: string | undefined;
}) {
  const labels = useLabels();
  const renamed = oldPath !== undefined && oldPath !== path;
  return (
    <span
      className="min-w-0 truncate font-mono text-xs"
      title={renamed ? labels.renamedFrom(oldPath) : undefined}
    >
      {renamed && (
        <>
          <span className="text-kumo-subtle">{oldPath}</span>
          <span aria-hidden className="text-kumo-subtle">
            {" → "}
          </span>
          <span className="sr-only">{`, ${labels.renamedFrom(oldPath)}, `}</span>
        </>
      )}
      {path}
    </span>
  );
}

function DiffBadges({ approximate }: { approximate: boolean }) {
  const labels = useLabels();
  if (!approximate) return null;
  return <Badge variant="secondary">≈ {labels.approximateDiff}</Badge>;
}

function DiffOptionsMenu({
  mode,
  onModeChange,
  anyExpanded,
  onExpandAll,
  onCollapseAll,
}: {
  mode: ArtifactsDiffMode;
  onModeChange: (mode: ArtifactsDiffMode) => void;
  anyExpanded?: boolean;
  onExpandAll?: () => void;
  onCollapseAll?: () => void;
}) {
  const labels = useLabels();
  const canToggleFiles = Boolean(onExpandAll && onCollapseAll);
  return (
    <DropdownMenu>
      <DropdownMenu.Trigger
        render={
          <Button
            size="sm"
            shape="square"
            variant="ghost"
            icon={<DotsThreeIcon weight="bold" />}
            aria-label={labels.diffOptions}
            title={labels.diffOptions}
          />
        }
      />
      <DropdownMenu.Content>
        <DropdownMenu.RadioGroup
          value={mode}
          onValueChange={(value) =>
            onModeChange(value === "split" ? "split" : "unified")
          }
        >
          <DropdownMenu.RadioItem value="unified">
            {labels.diffUnified}
            <DropdownMenu.RadioItemIndicator />
          </DropdownMenu.RadioItem>
          <DropdownMenu.RadioItem value="split">
            {labels.diffSplit}
            <DropdownMenu.RadioItemIndicator />
          </DropdownMenu.RadioItem>
        </DropdownMenu.RadioGroup>
        {canToggleFiles && (
          <>
            <DropdownMenu.Separator />
            <DropdownMenu.Item
              onClick={anyExpanded ? onCollapseAll : onExpandAll}
            >
              {anyExpanded ? labels.collapseAllFiles : labels.expandAllFiles}
            </DropdownMenu.Item>
          </>
        )}
      </DropdownMenu.Content>
    </DropdownMenu>
  );
}

const HEADER =
  "sticky top-0 z-10 flex min-h-10 items-center gap-2 bg-kumo-elevated px-4 py-1.5 text-kumo-default";

export interface ArtifactsDiffProps extends Omit<
  ArtifactsRenderDiffInput,
  "mode"
> {
  /** Layout mode. Default `"split"`. */
  mode?: ArtifactsDiffMode | undefined;
  className?: string | undefined;
}

/**
 * One file's diff in a card: a sticky header with the path and counts, the
 * Unified/Split switch when `onModeChange` is given, and the lines from
 * `DiffView`.
 */
export function ArtifactsDiff({
  className,
  mode = "split",
  ...input
}: ArtifactsDiffProps) {
  const Lines = useContext(DiffView);
  const lang = codeLanguage(input.path);
  const lines = <Lines {...input} mode={mode} />;
  return (
    <div
      data-artifacts-part="diff"
      className={cn(
        "rounded-lg border border-kumo-hairline bg-kumo-base",
        className,
      )}
    >
      <div className={cn(HEADER, "rounded-t-lg border-b border-kumo-hairline")}>
        <ArtifactsFileIcon path={input.path} />
        <DiffFileName path={input.path} oldPath={input.oldPath} />
        {input.additions !== undefined && input.deletions !== undefined && (
          <DiffStatsText
            additions={input.additions}
            deletions={input.deletions}
          />
        )}
        <DiffBadges approximate={Boolean(input.approximate)} />
        {input.onModeChange && (
          <span className="ml-auto">
            <DiffOptionsMenu mode={mode} onModeChange={input.onModeChange} />
          </span>
        )}
      </div>
      {Lines === ArtifactsDiffLines && lang ? (
        <DiffHighlighting languages={[lang]}>{lines}</DiffHighlighting>
      ) : (
        lines
      )}
    </div>
  );
}

/** Lists with more files than this mount only the files near the viewport. */
const VIRTUALIZE_FILES = 20;
const AUTO_EXPAND_LIST_SIZE = 10;
const AUTO_EXPAND_FILES = 5;
/** A file counts as small enough to open by itself up to this many changed lines. */
const SMALL_FILE_LINES = 400;
const HEADER_HEIGHT = 41;

function initiallyExpanded(files: readonly ArtifactsDiffFile[]) {
  const open = new Set<string>();
  if (files.length > AUTO_EXPAND_LIST_SIZE) return open;
  for (const file of files) {
    if (open.size >= AUTO_EXPAND_FILES) break;
    if (
      file.kind === "text" &&
      !file.isBinary &&
      file.additions + file.deletions <= SMALL_FILE_LINES
    ) {
      open.add(file.path);
    }
  }
  return open;
}

export interface ArtifactsDiffToolbarProps {
  files: readonly ArtifactsDiffFile[];
  stats?: ArtifactsDiffStats | undefined;
  truncated?: boolean | undefined;
  omittedFiles?: number | undefined;
  mode: ArtifactsDiffMode;
  onModeChange: (mode: ArtifactsDiffMode) => void;
  anyExpanded: boolean;
  onExpandAll: () => void;
  onCollapseAll: () => void;
  /** Optional leading content, such as Compare's Files changed / Commits tabs. */
  leading?: ReactNode;
  /** Hide diff-only controls while keeping `leading` rendered. */
  hideControls?: boolean | undefined;
  className?: string | undefined;
}

/**
 * Single flush hairline toolbar for diff views: optional leading tabs,
 * changed-file count and diff stats, and a Diff options overflow menu
 * (Unified/Split radio group and Collapse/Expand all).
 */
export function ArtifactsDiffToolbar({
  files,
  stats,
  truncated,
  omittedFiles,
  mode,
  onModeChange,
  anyExpanded,
  onExpandAll,
  onCollapseAll,
  leading,
  hideControls = false,
  className,
}: ArtifactsDiffToolbarProps) {
  const labels = useLabels();
  const totals = useMemo(
    () =>
      stats ?? {
        filesChanged: files.length,
        additions: files.reduce((sum, file) => sum + file.additions, 0),
        deletions: files.reduce((sum, file) => sum + file.deletions, 0),
      },
    [stats, files],
  );
  // Loader stats cover only the files listed, so a truncated list never
  // claims to be the whole change.
  const fileCount = !truncated
    ? labels.filesChanged(totals.filesChanged)
    : omittedFiles
      ? labels.filesChanged(files.length + omittedFiles)
      : labels.filesChangedAtLeast(files.length);

  return (
    <div
      data-artifacts-part="diff-toolbar"
      className={cn(
        "flex min-h-10 shrink-0 flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-kumo-hairline px-4",
        !leading && "py-1.5",
        className,
      )}
    >
      {leading}
      {!hideControls && (
        <div
          className={cn(
            "flex flex-wrap items-center gap-x-3 gap-y-1.5",
            leading
              ? "ml-auto py-1.5 @max-[640px]/artifacts:ml-0 @max-[640px]/artifacts:w-full"
              : "min-w-0 flex-1",
          )}
        >
          <span className="text-xs font-medium text-kumo-default">
            {fileCount}
          </span>
          <DiffStatsText
            additions={totals.additions}
            deletions={totals.deletions}
          />
          <span
            className={cn(
              "flex items-center gap-2",
              leading ? "@max-[640px]/artifacts:ml-auto" : "ml-auto",
            )}
          >
            <DiffOptionsMenu
              mode={mode}
              onModeChange={onModeChange}
              {...(files.length > 0 && {
                anyExpanded,
                onExpandAll,
                onCollapseAll,
              })}
            />
          </span>
        </div>
      )}
    </div>
  );
}

function estimateHeight(file: ArtifactsDiffFile, expanded: boolean) {
  if (!expanded) return HEADER_HEIGHT;
  if (file.kind !== "text") return HEADER_HEIGHT + 80;
  return HEADER_HEIGHT + (file.additions + file.deletions + 8) * LINE_HEIGHT;
}

function diffInput(
  file: ArtifactsDiffFile,
  mode: ArtifactsDiffMode,
  onModeChange: (mode: ArtifactsDiffMode) => void,
): ArtifactsRenderDiffInput {
  return {
    path: file.path,
    oldPath: file.oldPath,
    status: file.status,
    kind: file.isBinary ? "binary" : file.kind,
    patch: file.patch,
    oldContents: file.oldFile?.contents,
    newContents: file.newFile?.contents,
    oldMode: file.oldMode,
    newMode: file.newMode,
    additions: file.additions,
    deletions: file.deletions,
    approximate: file.approximate,
    mode,
    onModeChange,
  };
}

const DiffFileCard = memo(function DiffFileCard({
  file,
  expanded,
  isLast,
  onToggle,
  mode,
  onModeChange,
  Lines,
}: {
  file: ArtifactsDiffFile;
  expanded: boolean;
  isLast: boolean;
  onToggle: (path: string) => void;
  mode: ArtifactsDiffMode;
  onModeChange: (mode: ArtifactsDiffMode) => void;
  Lines: ComponentType<ArtifactsRenderDiffInput>;
}) {
  const bodyId = useId();
  const Caret = expanded ? CaretDownIcon : CaretRightIcon;
  return (
    <div data-artifacts-part="diff-file" className="bg-kumo-base">
      <div
        className={cn(
          HEADER,
          (expanded || !isLast) && "border-b border-kumo-hairline",
        )}
      >
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={expanded ? bodyId : undefined}
          onClick={() => onToggle(file.path)}
          className={cn(
            "flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-sm text-left",
            FOCUS_RING,
          )}
        >
          <Caret aria-hidden className="shrink-0 text-kumo-subtle" />
          <ArtifactsFileIcon path={file.path} />
          <DiffFileName path={file.path} oldPath={file.oldPath} />
        </button>
        <DiffBadges approximate={Boolean(file.approximate)} />
        <DiffStatsText additions={file.additions} deletions={file.deletions} />
      </div>
      {expanded && (
        <div
          id={bodyId}
          className={cn(!isLast && "border-b border-kumo-hairline")}
        >
          <Lines {...diffInput(file, mode, onModeChange)} />
        </div>
      )}
    </div>
  );
});

export interface ArtifactsDiffListProps {
  files: readonly ArtifactsDiffFile[];
  /** Controlled layout. */
  mode?: ArtifactsDiffMode | undefined;
  /** Uncontrolled starting layout. Default `"split"`. */
  defaultMode?: ArtifactsDiffMode | undefined;
  onModeChange?: ((mode: ArtifactsDiffMode) => void) | undefined;
  /** Totals from the loader; summed from `files` when left out. */
  stats?: ArtifactsDiffStats | undefined;
  /** Limits left out some files. */
  truncated?: boolean | undefined;
  omittedFiles?: number | undefined;
  /** Opens this file and scrolls to it whenever it changes. */
  jumpToPath?: string | null | undefined;
  /** Hide the built-in toolbar when an enclosing view renders a consolidated toolbar. */
  hideToolbar?: boolean | undefined;
  /** Notifies an enclosing consolidated toolbar when expanded state changes. */
  onAnyExpandedChange?: ((anyExpanded: boolean) => void) | undefined;
  className?: string | undefined;
}

export interface ArtifactsDiffListHandle {
  /** Opens a file and scrolls it into view. */
  scrollToPath: (path: string) => void;
  expandAll: () => void;
  collapseAll: () => void;
}

/**
 * Every changed file of a commit or compare, with totals, Collapse all /
 * Expand all and the Unified/Split switch. Small lists open their first
 * small files; long lists start collapsed and mount only files near the
 * viewport.
 */
export const ArtifactsDiffList = forwardRef<
  ArtifactsDiffListHandle,
  ArtifactsDiffListProps
>(function ArtifactsDiffList(
  {
    files,
    mode: controlledMode,
    defaultMode = "split",
    onModeChange,
    stats,
    truncated,
    omittedFiles,
    jumpToPath,
    hideToolbar = false,
    onAnyExpandedChange,
    className,
  },
  ref,
) {
  const labels = useLabels();
  const Lines = useContext(DiffView);
  const [ownMode, setOwnMode] = useState(defaultMode);
  const mode = controlledMode ?? ownMode;
  const modeChange = useRef(onModeChange);
  modeChange.current = onModeChange;
  const changeMode = useCallback((next: ArtifactsDiffMode) => {
    setOwnMode(next);
    modeChange.current?.(next);
  }, []);

  const [expanded, setExpanded] = useState(() => initiallyExpanded(files));
  // Keyed by paths, so an inline `files` array keeps what the user opened.
  const filesKey = files.map((file) => file.path).join("\n");
  const [shownKey, setShownKey] = useState(filesKey);
  if (shownKey !== filesKey) {
    setShownKey(filesKey);
    setExpanded(initiallyExpanded(files));
  }
  const toggle = useCallback((path: string) => {
    setExpanded((previous) => {
      const next = new Set(previous);
      if (!next.delete(path)) next.add(path);
      return next;
    });
  }, []);
  const expandAll = useCallback(
    () => setExpanded(new Set(files.map((file) => file.path))),
    [files],
  );
  const collapseAll = useCallback(() => setExpanded(new Set()), []);

  // File-level virtualization
  const virtual = files.length > VIRTUALIZE_FILES;
  const elements = useRef(new Map<string, HTMLElement>());
  const heights = useRef(new Map<string, number>());
  const [near, setNear] = useState<ReadonlySet<string>>(
    () => new Set(files.slice(0, VIRTUALIZE_FILES).map((file) => file.path)),
  );
  const observers = useRef<{
    intersection: IntersectionObserver;
    resize: ResizeObserver | null;
  } | null>(null);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!virtual || typeof IntersectionObserver === "undefined")
      return undefined;
    const root =
      list.current &&
      (isOverflowScrollableY(list.current)
        ? list.current
        : scrollParent(list.current));
    const intersection = new IntersectionObserver(
      (entries) =>
        setNear((previous) => {
          let next: Set<string> | null = null;
          for (const entry of entries) {
            const path =
              entry.target instanceof HTMLElement
                ? entry.target.dataset.diffPath
                : undefined;
            if (
              path === undefined ||
              entry.isIntersecting === previous.has(path)
            )
              continue;
            next ??= new Set(previous);
            if (entry.isIntersecting) next.add(path);
            else next.delete(path);
          }
          return next ?? previous;
        }),
      { root, rootMargin: "1200px 0px" },
    );
    const resize =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver((entries) => {
            for (const entry of entries) {
              const target = entry.target;
              const path =
                target instanceof HTMLElement
                  ? target.dataset.diffPath
                  : undefined;
              if (path !== undefined && target.firstElementChild) {
                heights.current.set(
                  path,
                  target.getBoundingClientRect().height,
                );
              }
            }
          });
    observers.current = { intersection, resize };
    for (const element of elements.current.values()) {
      intersection.observe(element);
      resize?.observe(element);
    }
    return () => {
      intersection.disconnect();
      resize?.disconnect();
      observers.current = null;
    };
  }, [virtual]);
  const register = useCallback((path: string, element: HTMLElement | null) => {
    const previous = elements.current.get(path);
    if (previous && previous !== element) {
      observers.current?.intersection.unobserve(previous);
      observers.current?.resize?.unobserve(previous);
      elements.current.delete(path);
    }
    if (element && previous !== element) {
      elements.current.set(path, element);
      observers.current?.intersection.observe(element);
      observers.current?.resize?.observe(element);
    }
  }, []);
  // One callback per path, so React doesn't detach and re-attach every
  // card's ref (and re-observe it) on each render.
  const refs = useRef(new Map<string, (element: HTMLElement | null) => void>());
  const refFor = (path: string) => {
    let callback = refs.current.get(path);
    if (!callback) {
      callback = (element) => register(path, element);
      refs.current.set(path, callback);
    }
    return callback;
  };

  // Jump to a file
  const [jump, setJump] = useState<{ path: string; at: number } | null>(null);
  const scrollToPath = useCallback((path: string) => {
    setExpanded((previous) =>
      previous.has(path) ? previous : new Set(previous).add(path),
    );
    setJump((previous) => ({ path, at: (previous?.at ?? 0) + 1 }));
  }, []);
  useEffect(() => {
    if (jumpToPath) scrollToPath(jumpToPath);
  }, [jumpToPath, scrollToPath]);
  useLayoutEffect(() => {
    if (!jump) return;
    const target = elements.current.get(jump.path);
    if (target) scrollElementIntoContainer(target, { block: "start" });
  }, [jump]);
  useImperativeHandle(ref, () => ({ scrollToPath, expandAll, collapseAll }), [
    scrollToPath,
    expandAll,
    collapseAll,
  ]);

  const languages = useMemo(
    () => [
      ...new Set(
        files.flatMap((file) => {
          const lang = file.kind === "text" ? codeLanguage(file.path) : null;
          return lang ? [lang] : [];
        }),
      ),
    ],
    [files],
  );
  const anyExpanded = expanded.size > 0;
  const anyExpandedChange = useRef(onAnyExpandedChange);
  anyExpandedChange.current = onAnyExpandedChange;
  useEffect(() => {
    anyExpandedChange.current?.(anyExpanded);
  }, [anyExpanded]);

  const cards = files.map((file, index) => {
    const open = expanded.has(file.path);
    const mounted = !virtual || near.has(file.path) || jump?.path === file.path;
    return (
      <div
        key={file.path}
        ref={refFor(file.path)}
        data-diff-path={file.path}
        className="shrink-0"
        style={
          mounted
            ? undefined
            : {
                height:
                  heights.current.get(file.path) ?? estimateHeight(file, open),
                contain: "strict",
              }
        }
      >
        {mounted && (
          <DiffFileCard
            file={file}
            expanded={open}
            isLast={index === files.length - 1}
            onToggle={toggle}
            mode={mode}
            onModeChange={changeMode}
            Lines={Lines}
          />
        )}
      </div>
    );
  });

  return (
    <div
      ref={list}
      data-artifacts-part="diff-list"
      className={cn("flex min-w-0 flex-col gap-0", className)}
    >
      {!hideToolbar && (
        <ArtifactsDiffToolbar
          files={files}
          stats={stats}
          truncated={truncated}
          omittedFiles={omittedFiles}
          mode={mode}
          onModeChange={changeMode}
          anyExpanded={anyExpanded}
          onExpandAll={expandAll}
          onCollapseAll={collapseAll}
        />
      )}
      {truncated && (
        <p className="m-0 border-b border-kumo-hairline px-4 py-2 text-xs text-kumo-subtle">
          {labels.diffTruncated(files.length, omittedFiles)}
        </p>
      )}
      <DiffHighlighting
        languages={languages}
        enabled={Lines === ArtifactsDiffLines && anyExpanded}
      >
        {cards}
      </DiffHighlighting>
    </div>
  );
});

/**
 * `ArtifactsDiffList` with the changed files tree beside it on wide
 * screens: choosing one opens it and scrolls to it. The commit and compare
 * views use it.
 */
export const ArtifactsDiffBrowser = forwardRef<
  ArtifactsDiffListHandle,
  ArtifactsDiffListProps
>(function ArtifactsDiffBrowser({ className, ...list }, ref) {
  const labels = useLabels();
  const diffs = useRef<ArtifactsDiffListHandle>(null);
  useImperativeHandle(
    ref,
    () => ({
      scrollToPath: (path) => diffs.current?.scrollToPath(path),
      expandAll: () => diffs.current?.expandAll(),
      collapseAll: () => diffs.current?.collapseAll(),
    }),
    [],
  );
  const nav = list.files.length > 1;
  const paths = useMemo(
    () => list.files.map((file) => file.path),
    [list.files],
  );
  const filesKey = paths.join("\n");
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [shownKey, setShownKey] = useState(filesKey);
  if (shownKey !== filesKey) {
    setShownKey(filesKey);
    setSelectedPath(null);
  }
  const filesByPath = useMemo(
    () => new Map(list.files.map((file) => [file.path, file])),
    [list.files],
  );
  return (
    <div
      data-artifacts-part="diff-browser"
      className={cn(
        "flex min-h-0 min-w-0 flex-1 flex-col",
        nav &&
          "@min-[1024px]/artifacts:grid @min-[1024px]/artifacts:grid-cols-[18rem_minmax(0,1fr)] @min-[1024px]/artifacts:grid-rows-[minmax(0,1fr)]",
        className,
      )}
    >
      {nav && (
        <nav
          aria-label={labels.changedFiles}
          className="hidden min-h-0 self-stretch border-r border-kumo-hairline bg-kumo-base @min-[1024px]/artifacts:block"
        >
          <div className="sticky top-0 flex h-full max-h-[calc(100dvh-4rem)] min-h-0 flex-col">
            <FileTree
              key={filesKey}
              aria-label={labels.changedFiles}
              className="min-h-0 flex-1"
              paths={paths}
              selectedPath={selectedPath}
              defaultExpandAll
              compactFolders
              stickyFolders
              onSelect={(path) => {
                setSelectedPath(path);
                diffs.current?.scrollToPath(path);
              }}
              renderIcon={({ directory, path }) =>
                directory ? undefined : (
                  <ArtifactsFileIcon path={path} className="size-4" />
                )
              }
              renderLabel={({ directory, label }) =>
                directory ? undefined : <ArtifactsFileLabel name={label} />
              }
              renderTrailing={({ directory, path }) => {
                if (directory) return null;
                const file = filesByPath.get(path);
                if (!file) return null;
                return (
                  <DiffStatsText
                    additions={file.additions}
                    deletions={file.deletions}
                  />
                );
              }}
            />
          </div>
        </nav>
      )}
      <ArtifactsDiffList
        ref={diffs}
        {...list}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
      />
    </div>
  );
});
