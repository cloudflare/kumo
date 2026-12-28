/// <reference types="node" />
import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { expect, it, onTestFinished } from "vite-plus/test";
import { getBlockFiles } from "../../scripts/component-registry/utils";
import { hashRegistryInputs } from "../../scripts/component-registry/cache";
import { builtins } from "../../src/blocks/artifacts/artifacts-previews";
import type { ComponentRegistry } from "../../src/registry/types";

const DOCS_PAGE = "../kumo-docs-astro/src/pages/blocks/artifacts.mdx";
const DOCS_MIRROR_DIR = "../kumo-docs-astro/src/components/kumo/artifacts";

it("excludes tooling from installs and invalidates metadata for part and example edits", () => {
  const root = mkdtempSync(join(tmpdir(), "kumo-block-source-"));
  onTestFinished(() => rmSync(root, { recursive: true, force: true }));
  const dir = join(root, "example");
  mkdirSync(dir);
  for (const file of [
    "index.ts",
    "example.tsx",
    "part.ts",
    "example.stories.tsx",
    "example.test.tsx",
    "example.visual.browser.test.tsx",
  ]) {
    writeFileSync(join(dir, file), "original");
  }
  const files = getBlockFiles(root, "example");
  expect(files).toEqual(["example/example.tsx", "example/part.ts"]);
  const before = hashRegistryInputs(root, files, ["first"]);
  expect(hashRegistryInputs(root, files, ["second"])).not.toBe(before);
  writeFileSync(join(dir, "part.ts"), "updated");
  expect(hashRegistryInputs(root, files, ["first"])).not.toBe(before);
});

// The PR and React compatibility jobs both run this suite with the built package.
it("installs the packed block without init and compiles the CLI, SDK and docs examples in a strict consumer", () => {
  const cwd = mkdtempSync(join(tmpdir(), "kumo-artifacts-"));
  onTestFinished(() => rmSync(cwd, { recursive: true, force: true }));
  const modules = join(cwd, "node_modules");
  const pkg = join(modules, "@cloudflare/kumo");
  mkdirSync(pkg, { recursive: true });
  execFileSync("npm", [
    "pack",
    "--ignore-scripts",
    "--loglevel=error",
    "--cache",
    join(cwd, ".npm"),
    "--pack-destination",
    cwd,
  ]);
  const tarball = readdirSync(cwd).find((file) => file.endsWith(".tgz"))!;
  execFileSync("tar", [
    "-xzf",
    join(cwd, tarball),
    "-C",
    pkg,
    "--strip-components=1",
  ]);
  // Use the CI matrix's pinned peers. No network or workspace source imports.
  const manifest = JSON.parse(readFileSync(join(pkg, "package.json"), "utf8"));
  for (const dep of [
    ...Object.keys(manifest.dependencies),
    "react",
    "react-dom",
    "@types/react",
    "@types/react-dom",
    "@phosphor-icons/react",
  ]) {
    const path = join(modules, dep);
    mkdirSync(dirname(path), { recursive: true });
    symlinkSync(realpathSync(resolve("node_modules", dep)), path, "junction");
  }
  const cli = (...args: string[]) =>
    execFileSync(process.execPath, [join(pkg, "bin/kumo.js"), ...args], {
      cwd,
      input: "\n",
      encoding: "utf8",
    });
  const installed = cli("add", "artifacts");
  expect(readdirSync(cwd)).not.toContain("kumo.json");
  expect(installed).toContain(
    'import { Artifacts } from "./components/kumo/artifacts/artifacts"',
  );
  const registry: ComponentRegistry = JSON.parse(
    readFileSync(join(pkg, "ai/component-registry.json"), "utf8"),
  );
  const block = registry.blocks!.Artifacts;
  expect(block.installCommand).toBe("kumo add Artifacts");
  expect(block.importPath).toBe("artifacts/artifacts");
  expect(block.files.length).toBeGreaterThan(1);
  const files = readdirSync(join(cwd, "src/components/kumo/artifacts"));
  expect(files.map((file) => "artifacts/" + file).sort()).toEqual(
    [...block.files].sort(),
  );
  expect(files.some((file) => /\.(test|stories)\.|^index\./.test(file))).toBe(
    false,
  );
  // Keep the docs mirror in parity with `kumo add Artifacts` (modulo formatter wrapping/trailing commas).
  const normalizeFormatted = (source: string) =>
    source.replace(/\s+/g, " ").replace(/,\s*}/g, " }").trim();
  const mirrorFiles = readdirSync(DOCS_MIRROR_DIR).sort();
  expect(mirrorFiles).toEqual([...files].sort());
  for (const file of mirrorFiles) {
    const installedSource = readFileSync(
      join(cwd, "src/components/kumo/artifacts", file),
      "utf8",
    );
    const mirrorSource = readFileSync(join(DOCS_MIRROR_DIR, file), "utf8");
    expect(
      normalizeFormatted(mirrorSource),
      `docs mirror drifted from \`kumo add Artifacts\` for ${file}`,
    ).toBe(normalizeFormatted(installedSource));
  }
  writeFileSync(join(cwd, "kumo.json"), JSON.stringify({ blocksDir: "ui" }));
  cli("add", "PageHeader");
  expect(readdirSync(join(cwd, "ui/page-header"))).toContain("page-header.tsx");
  expect(block.props).not.toHaveProperty("searchRepos");
  for (const read of [
    "repos",
    "repo",
    "refs",
    "tree",
    "paths",
    "file",
    "commits",
    "commit",
  ]) {
    expect(block.props[read].required).toBe(true);
  }
  expect(block.props.file.type).toContain("ArtifactsLoader");
  expect(block.props).not.toHaveProperty("previews");
  expect(block.props).not.toHaveProperty("readme");
  for (const action of [
    "onForkRepo",
    "onDeleteRepo",
    "onCreateToken",
    "onRevokeToken",
  ]) {
    expect(block.props[action].type).toContain("ArtifactsRepoTarget");
  }
  expect(Object.keys(block.subComponents ?? {})).toEqual([]);
  expect(cli("docs")).toContain("kumo add Artifacts");
  const examples = [
    ...cli("doc", "artifacts").matchAll(/```tsx\n([\s\S]*?)\n```/g),
  ].map((m) => m[1].trim());
  expect(examples).toEqual(block.examples.map((code) => code.trim()));
  expect(examples).toHaveLength(3);
  examples.forEach((code, i) =>
    writeFileSync(join(cwd, "src", `Example${i}.tsx`), code),
  );
  // The SDK is unreleased. Compile the actual handoff examples against its
  // independent proposed declarations, without adding it as a dependency.
  const brief = readFileSync("src/blocks/artifacts/SDK.md", "utf8");
  const declarations = brief.match(/```ts\n([\s\S]*?)\n```/)?.[1];
  const sdkExamples = [...brief.matchAll(/```tsx\n([\s\S]*?)\n```/g)];
  expect(declarations).toBeDefined();
  expect(sdkExamples).toHaveLength(2);
  writeFileSync(join(cwd, "src/sdk-react.ts"), declarations!);
  writeFileSync(join(cwd, "src/Repositories.tsx"), sdkExamples[0][1]);
  writeFileSync(join(cwd, "src/App.tsx"), sdkExamples[1][1]);
  // JSX spread permits extra keys. Check that every loader is still a prop.
  writeFileSync(
    join(cwd, "src/compatibility.ts"),
    `import type { ArtifactsLoaders } from "@cloudflare/artifacts/react";
     import type { ArtifactsError, ArtifactsProps } from "./components/kumo/artifacts/artifacts";
     declare const loaders: ArtifactsLoaders;
     const props: ArtifactsProps = loaders;
     declare const incomplete: Omit<ArtifactsLoaders,"file">;
     // @ts-expect-error a file route must always have its reader
     const invalid: ArtifactsProps = incomplete;
     // Known codes autocomplete, and any other string or number still fits.
     const known: Extract<ArtifactsError["code"], "FORBIDDEN" | "NOT_FOUND" | "REF_NOT_FOUND" | "IS_DIRECTORY" | 403 | 404>[] =
       ["FORBIDDEN", "NOT_FOUND", "REF_NOT_FOUND", "IS_DIRECTORY", 403, 404];
     const custom: ArtifactsError[] = [{ message: "", code: "RATE_LIMITED" }, { message: "", code: 503 }];`,
  );
  // Compile the docs page's TS and TSX fences too, except ```tsx partial
  // fragments. A leading `// name.tsx` comment names the file to import.
  const fences = [
    ...readFileSync(DOCS_PAGE, "utf8").matchAll(
      /```(tsx?)(.*)\n([\s\S]*?)\n```/g,
    ),
  ].filter(([, , meta]) => !/\bpartial\b/.test(meta));
  expect(fences.length).toBeGreaterThan(0);
  fences.forEach(([, lang, , code], i) => {
    const name = /^\/\/ ([\w-]+\.tsx?)\n/.exec(code)?.[1];
    writeFileSync(join(cwd, "src", name ?? `docs-${i}.${lang}`), code);
  });
  // Third-party modules the fences import, typed only where a fence needs it.
  writeFileSync(
    join(cwd, "src/docs-modules.d.ts"),
    `declare module "@cloudflare/artifacts/server" {
       export type ArtifactsWorkerBinding = unknown;
       export function handleArtifacts(request: Request, options: object): Promise<Response>;
     }
     declare module "next/link";
     declare module "next/navigation";
     declare module "react-router";
     declare module "yaml";
     declare module "smol-toml";
     declare module "mermaid" {
       const mermaid: {
         initialize(config: object): void;
         render(id: string, text: string): Promise<{ svg: string }>;
       };
       export default mermaid;
     }`,
  );
  writeFileSync(
    join(cwd, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        target: "ES2022",
        module: "ESNext",
        moduleResolution: "bundler",
        paths: {
          "@cloudflare/artifacts/react": ["./src/sdk-react.ts"],
          "@/*": ["./src/*"],
        },
        jsx: "react-jsx",
        noEmit: true,
        skipLibCheck: true,
        strict: true,
        noUncheckedIndexedAccess: true,
        exactOptionalPropertyTypes: true,
        verbatimModuleSyntax: true,
      },
      include: ["src"],
    }),
  );
  execFileSync(
    process.execPath,
    [resolve("node_modules/typescript/bin/tsc"), "--pretty", "false"],
    { cwd, stdio: "inherit" },
  );
}, 45000);

it("keeps file and symbol names in the Artifacts docs and JSDoc real", () => {
  const files = new Map(
    getBlockFiles("src/blocks", "artifacts").map((file) => [
      file.slice("artifacts/".length),
      readFileSync(join("src/blocks", file), "utf8"),
    ]),
  );
  const exported = new Map(
    [...files].map(([file, source]) => [
      file,
      new Set(
        [
          ...source.matchAll(
            /^export (?:async )?(?:function|const|class|interface|type) (\w+)|^export (?:type )?\{([^}]+)\}/gm,
          ),
        ].flatMap(([, name, list]) =>
          name ? [name] : list.split(",").map((n) => n.trim().split(" ").pop()),
        ),
      ),
    ]),
  );
  // Docs may also name SDK types from SDK.md or error names normalized in toError.
  const known = new Set([
    ...[...exported.values()].flatMap((names) => [...names]),
    ...(readFileSync("src/blocks/artifacts/SDK.md", "utf8").match(
      /\bArtifacts\w*/g,
    ) ?? []),
    ...[
      ...(files.get("artifacts-data.ts") ?? "").matchAll(
        /"(Artifacts\w*Error)"/g,
      ),
    ].map(([, name]) => name),
  ]);
  const docs: [string, string][] = [
    ["artifacts.mdx", readFileSync(DOCS_PAGE, "utf8")],
    ...[...files].map(([file, source]): [string, string] => [
      file,
      source.match(/\/\*\*[\s\S]*?\*\//g)?.join("\n") ?? "",
    ]),
  ];
  const wrong: string[] = [];
  for (const [doc, text] of docs) {
    for (const [, file] of text.matchAll(/\b(artifacts[\w-]*\.tsx?)\b/g)) {
      if (!files.has(file)) wrong.push(`${doc}: no file ${file}`);
    }
    const prose = text.replace(/```[\s\S]*?```/g, "");
    // `Artifacts` has no subcomponents, so `Artifacts.Link` is wrong too.
    for (const [, name, member] of prose.matchAll(
      /(?:`|<code>\s*)<?(Artifacts\w*)(\.\w+)?/g,
    )) {
      if (!known.has(name) || (name === "Artifacts" && member)) {
        wrong.push(`${doc}: no export ${name}${member ?? ""}`);
      }
    }
    for (const [, name, file] of prose.matchAll(
      /(?:`|<code>\s*)(\w+)(?:\.\w+)?\s*(?:`|<\/code>) (?:in|from) (?:`|<code>\s*)(artifacts[\w-]*\.tsx?)/g,
    )) {
      if (!exported.get(file)?.has(name)) {
        wrong.push(`${doc}: ${file} does not export ${name}`);
      }
    }
  }
  for (const [file, source] of files) {
    for (const { index } of source.matchAll(
      /\/\*\*(?:[^*]|\*(?!\/))*\*\/\s*[}\])]/g,
    )) {
      const line = source.slice(0, index).split("\n").length;
      wrong.push(
        `${file}:${line}: JSDoc before a closing bracket documents nothing`,
      );
    }
  }
  expect(wrong, "Artifacts docs out of step with the block").toEqual([]);
});

it("keeps the built-in preview table in artifacts.mdx in step with builtins", () => {
  const mdx = readFileSync(DOCS_PAGE, "utf8");
  const table = mdx.match(
    /\| Built-in \(`id`\) \| Files \| Needs \| Shows \|\n\|.*\n((?:\|.*\n)+)/,
  )?.[1];
  expect(table, "artifacts.mdx has no built-in preview table").toBeDefined();
  const rows = table!
    .trim()
    .split("\n")
    .map((row) =>
      row
        .replaceAll("`", "")
        .split("|")
        .slice(1, -1)
        .map((cell) => cell.trim()),
    );
  const actualIds = rows.map(([id]) => id);
  const expectedIds = Object.values(builtins).map((preview) => preview.id);
  const mismatch = expectedIds.findIndex((id, i) => actualIds[i] !== id);
  if (mismatch !== -1 || actualIds.length !== expectedIds.length) {
    const i = mismatch === -1 ? expectedIds.length : mismatch;
    expect.fail(
      `built-in preview table row ${i + 1}: expected "${expectedIds[i] ?? "(end)"}", got "${actualIds[i] ?? "(end)"}" (expected order: ${expectedIds.join(", ")})`,
    );
  }
  const pdfMib = readFileSync(
    "src/blocks/artifacts/artifacts-previews.tsx",
    "utf8",
  ).match(/const MAX_PDF_MIB = (\d+);/)?.[1];
  for (const [id, extensions, needs, shows] of rows) {
    const preview = builtins[id as keyof typeof builtins];
    expect(
      extensions.split(", ").map((ext) => ext.slice(1)),
      `${id} files`,
    ).toEqual(preview.match.extensions);
    expect(needs, `${id} needs`).toBe(
      "needs" in preview ? preview.needs : "text",
    );
    if ("maxBytes" in preview || id === "pdf") {
      const mib = "maxBytes" in preview ? preview.maxBytes / 2 ** 20 : pdfMib;
      expect(shows, `${id} size limit`).toContain(`up to ${mib} MiB`);
    }
  }
  const ownerByExt = new Map(
    Object.values(builtins).flatMap((preview) =>
      preview.match.extensions.map((ext) => [ext.toLowerCase(), preview.id]),
    ),
  );
  const collisions: string[] = [];
  for (const [, code] of mdx.matchAll(/```tsx?.*\n([\s\S]*?)\n```/g)) {
    for (let i = 0; i < code.length; i++) {
      if (code[i] !== "{") continue;
      let depth = 0;
      let top = "";
      let end = i;
      for (; end < code.length; end++) {
        const ch = code[end];
        if (ch === "{") depth++;
        else if (ch === "}") {
          if (--depth === 0) break;
        } else if (depth === 1) top += ch;
      }
      if (depth !== 0 || !/\b(?:match|render)\s*:|\.\.\.builtins\./.test(top)) {
        continue;
      }
      const spread = /\.\.\.builtins\.(\w+)/.exec(top)?.[1];
      const id = /\bid\s*:\s*["']([^"']+)["']/.exec(top)?.[1];
      if (id && id in builtins && spread !== id) {
        collisions.push(
          `recipe "${id}" duplicates built-in "${id}" without spreading builtins.${id}`,
        );
      }
      const exts = /\bmatch\s*:\s*\{[^}]*\bextensions\s*:\s*\[([^\]]*)\]/.exec(
        code.slice(i + 1, end),
      )?.[1];
      if (exts) {
        for (const [, raw] of exts.matchAll(/["']([^"']+)["']/g)) {
          const owner = ownerByExt.get(raw.toLowerCase());
          if (owner && spread !== owner) {
            collisions.push(
              `recipe "${id ?? raw}" registers ".${raw}", already owned by builtins.${owner}`,
            );
          }
        }
      }
    }
  }
  expect(collisions, "artifacts.mdx recipe collisions with builtins").toEqual(
    [],
  );
});
