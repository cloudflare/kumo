# KUMO KNOWLEDGE BASE

**Generated:** 2026-03-18 | **Commit:** 38518e34 | **Branch:** rozenmd/fix-preview

## OVERVIEW

Cloudflare's React component library (`@cloudflare/kumo`). pnpm monorepo: component library (Base UI + Tailwind v4), Astro docs site, Figma plugin, screenshot worker. ESM-only, Node 24+.

## STRUCTURE

```
kumo/
├── packages/
│   ├── kumo/                     # Component library → see packages/kumo/AGENTS.md
│   ├── kumo-docs-astro/          # Astro docs site → see packages/kumo-docs-astro/AGENTS.md
│   ├── kumo-figma/               # Figma plugin → see packages/kumo-figma/AGENTS.md
│   └── kumo-screenshot-worker/   # Visual regression Worker → see packages/kumo-screenshot-worker/AGENTS.md
├── ci/                           # CI/CD scripts → see ci/AGENTS.md
├── lint/                         # Custom oxlint rules (5 rules in package, 4 at root)
├── .changeset/                   # Changeset files
├── .github/workflows/            # 6 workflow YAMLs (release, pullrequest, preview, etc.)
└── .vite-hooks/                  # Git hooks (Vite+): pre-commit codegen+staged, pre-push changeset validation
```

## WHERE TO LOOK

| Task                 | Location                                         | Notes                                                    |
| -------------------- | ------------------------------------------------ | -------------------------------------------------------- |
| Component API        | `packages/kumo/ai/component-registry.{json,md}`  | Source of truth. Query with `jq` or CLI                  |
| Component source     | `packages/kumo/src/components/{name}/{name}.tsx` | Standard pattern                                         |
| Blocks (installable) | `packages/kumo/src/blocks/`                      | Installed via CLI; DeleteResource also has a root export |
| Semantic tokens      | `packages/kumo/src/styles/theme-kumo.css`        | AUTO-GENERATED; edit `scripts/theme-generator/config.ts` |
| Custom lint rules    | `lint/` (4 rules) + `packages/kumo/lint/` (+1)   | Package copy adds `no-deprecated-props`                  |
| Demo examples        | `packages/kumo-docs-astro/src/components/demos/` | Feed into registry codegen                               |
| CI scripts           | `ci/`                                            | Reporter system, versioning, deployment                  |
| Figma generators     | `packages/kumo-figma/src/generators/`            | 37 component generators                                  |

## CONVENTIONS

### Styling

Kumo themes every surface through semantic tokens, so a raw color breaks light/dark mode and the FedRAMP theme, and lint rejects it.

- Use semantic tokens such as `bg-kumo-base`, `text-kumo-default`, `border-kumo-line`, `ring-kumo-hairline`, not raw Tailwind colors like `bg-blue-500` or `text-gray-900`. Exceptions: `bg-white`, `bg-black`, `text-white`, `text-black`, `transparent`.
- Skip the `dark:` variant: tokens switch automatically through `light-dark()` in the CSS custom properties.
- Compose classNames with `cn("base", conditional && "extra", className)`.
- Surface hierarchy: `bg-kumo-base` → `bg-kumo-elevated` → `bg-kumo-recessed`.
- Mode/theme: `data-mode="light"|"dark"` + `data-theme="fedramp"` on a parent element.

### Portal stacking

- Kumo floating components portal to `document.body`. Consumers create an app-root stacking context with `isolation: isolate` (Tailwind: `className="isolate"`).
- A popup that appears below consumer content is a consumer stacking problem: fix it there, not with `z-index` on Kumo popups, Base UI data attributes, or `isolation` on `<body>`.

### Components

- Scaffold new components with `pnpm --filter @cloudflare/kumo new:component`; it also updates vite, package.json and the index.
- Check `component-registry.json` before using or changing a component.
- See `packages/kumo/AGENTS.md` for component conventions (variants, forwardRef, displayName).

### Imports

- Import other packages as `@cloudflare/kumo`, not `../../kumo/src/...` (lint-enforced).
- ESM only: `"type": "module"` throughout.

### Changesets

- **Enforced for `packages/kumo/`**: Pre-push hook requires changeset for npm-published library
- **Optional for `kumo-docs-astro`**: Version appears in `/api/version` endpoint (debugging) but nothing depends on it
- **Not needed for `kumo-figma`**: Figma plugin, not published to npm
- **Pre-push hook**: `.vite-hooks/pre-push` validates before push. Bypass: `git push --no-verify` (or `VITE_GIT_HOOKS=0`)
- **AI agents NEVER**: `pnpm version`, `pnpm release`, `pnpm publish:beta`, `pnpm release:production`

### Pull Request Descriptions

PR descriptions are validated by CI. Include this checklist at the end of your PR body:

```markdown
- Reviews
- [ ] clanky has reviewed the change
- [x] automated review not possible because: <your reason here>
- Tests
- [ ] Tests included/updated
- [ ] Automated tests not possible - manual testing has been completed as follows: <description>
- [x] Additional testing not necessary because: <your reason here>
```

Rules:

- Check ONE option in each section (Reviews and Tests)
- If providing a justification (`because:` or `as follows:`), text must follow on the same line
- Indentation is flexible — nested under headers is fine
- Skip validation entirely with the `skip-pr-description-validation` label

## ANTI-PATTERNS

| Pattern                        | Why                                                          | Instead                                     |
| ------------------------------ | ------------------------------------------------------------ | ------------------------------------------- |
| `bg-blue-500`, `text-gray-*`   | Breaks theming, fails lint                                   | `bg-kumo-brand`, `text-kumo-default`        |
| `dark:bg-black`                | Redundant; tokens auto-adapt                                 | Remove `dark:` prefix                       |
| Missing `displayName`          | Breaks React DevTools                                        | Set `.displayName` on forwardRef components |
| Manual component file creation | Misses vite/package.json/index updates                       | Use scaffolding tool                        |
| Editing auto-generated files   | `theme-kumo.css`, `ai/schemas.ts`, `ai/component-registry.*` | Edit source configs, run codegen            |

## COMMANDS

```bash
# Cross-cutting
pnpm dev                                          # Docs dev server (localhost:4321)
pnpm lint                                         # oxlint + custom rules
pnpm typecheck                                    # TypeScript check all packages
pnpm changeset                                    # Create changeset (required for kumo changes)

# Package-specific (see child AGENTS.md for full lists)
pnpm --filter @cloudflare/kumo build              # Build library
pnpm --filter @cloudflare/kumo test               # Vitest
pnpm --filter @cloudflare/kumo codegen:registry   # Regenerate component-registry
pnpm --filter @cloudflare/kumo-figma build        # Build Figma plugin
```

## BUILD PIPELINE

```
kumo-docs-astro demos → dist/demo-metadata.json
                              ↓
kumo codegen:registry → ai/component-registry.{json,md} + ai/schemas.ts
                              ↓
kumo-figma build:data → generated/*.json → vp pack (tsdown) → code.js (IIFE, ES2017)
```

Cross-package dependency: registry codegen requires docs demo metadata. Run `codegen:demos` in docs before `codegen:registry` in kumo.

## TOOLCHAIN

| Tool       | Version  | Notes                                                     |
| ---------- | -------- | --------------------------------------------------------- |
| Node       | ^24.12.0 | Engine constraint (`.node-version`)                       |
| pnpm       | ^12.3.4  | Workspace manager                                         |
| Vite+      | 1.3.0    | Unified toolchain (`vp` CLI): build, test, lint, fmt      |
| TypeScript | 5.9.2    | Via pnpm catalog                                          |
| Vite       | 8.x      | Bundled via vite-plus; library mode (kumo), docs server   |
| Tailwind   | 4.1.17   | v4 with `light-dark()` tokens                             |
| Oxlint     | bundled  | Via `vp lint`; config in vite.config.ts + custom JS rules |
| Oxfmt      | bundled  | Via `vp fmt`; replaced Prettier                           |
| Vitest     | 5.x      | Via `vp test`; happy-dom env, v8 coverage                 |
| Changesets | latest   | Version management                                        |
| Astro      | 7.x      | Docs framework                                            |

Lint/format/test config lives in `vite.config.ts` (root and per-package) — there
are no `.oxlintrc.json` / `.prettierrc` files. `vp check` runs format + lint.
The [global Vite+ CLI](https://viteplus.dev/) is optional but recommended for contributors: the binary ships with the local `vite-plus` dependency (`pnpm vp …`), and hooks resolve it from `node_modules/.bin`.

## SECURITY

- **NEVER commit** Figma tokens, npm tokens, or API keys
- `.env` files are gitignored
- `wrangler.jsonc` contains Cloudflare account IDs (not secret but don't expose)

## NOTES

- `ai/component-registry.json`, `ai/component-registry.md` are auto-generated at build time and gitignored (shipped in npm package). `ai/schemas.ts` is a stub for fresh clones (full version generated during build)
- `src/primitives/` (40 files) are auto-generated Base UI re-exports
- Install blocks in `src/blocks/` with `kumo add`. `DeleteResource` can also be imported from the package root.
- `src/catalog/` is a runtime JSON-UI rendering module (separate concern from component library)
- Single linter: Oxlint via `vp lint` (custom kumo JS rules + native jsx-a11y rules; type-aware + type-checked)
- `PLOP_INJECT_EXPORT` and `PLOP_INJECT_COMPONENT_ENTRY` markers in source for scaffolding
- GitHub Actions workflows live in `.github/workflows/`, including release, PR validation, and previews. Automated PR review is handled by the Clanky GitHub App (configured outside this repo)
