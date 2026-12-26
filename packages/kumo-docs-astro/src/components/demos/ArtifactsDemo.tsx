import { CheckSquareIcon, SquareIcon } from "@phosphor-icons/react";
import {
  forwardRef,
  useEffect,
  useMemo,
  useRef,
  useState,
  type AnchorHTMLAttributes,
  type ReactNode,
  type MouseEvent,
} from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Badge, Button, LinkProvider, Select, Text } from "@cloudflare/kumo";
import {
  Artifacts,
  ArtifactsLayout,
  formatLocation,
  parseLocation,
  type ArtifactsLocation,
  type ArtifactsPreviewInput,
  type ArtifactsPreview,
  type ArtifactsProps,
} from "../kumo/artifacts/artifacts";
import {
  ArtifactsProvider,
  ArtifactsLink,
} from "../kumo/artifacts/artifacts-context";
import {
  ArtifactsRepoContent,
  ArtifactsRepoHeader,
  ArtifactsRepoTabs,
  ArtifactsPathBar,
} from "../kumo/artifacts/artifacts-repo-browser";
import {
  ArtifactsCloneButton,
  ArtifactsForkButton,
  ArtifactsRepoMenu,
} from "../kumo/artifacts/artifacts-actions";
import {
  LabelsContext,
  ARTIFACTS_DEFAULT_LABELS,
  type ArtifactsLabels,
} from "../kumo/artifacts/artifacts-labels";
import { AuthorDirectory } from "../kumo/artifacts/artifacts-authors";
import {
  builtins,
  previews,
  FilePreviews,
} from "../kumo/artifacts/artifacts-previews";
import {
  DEMO_NAMESPACES,
  createDemoApi,
  createDemoLoadAuthors,
  demoCommitHash,
  demoGetAuthor,
  demoGetAuthorWithPhotos,
  type DemoApi,
  type DemoMode,
} from "./artifacts-mock";

function starterLoaders() {
  const files = new Map([
    ["README.md", "# First repository\n\nOpen [config.json](config.json)."],
    ["config.json", JSON.stringify({ theme: "light" }, null, 2)],
  ]);
  const commit = {
    hash: "abc123456789",
    message: "Add example configuration",
    author: { name: "Sam", email: "sam@example.com" },
    committedAt: "2026-12-01T12:00:00Z",
  };
  const entries = [...files.keys()].map((name) => ({
    name,
    type: "blob" as const,
  }));
  return {
    repos: async ({ query }) => ({
      items: [{ name: "docs" }].filter((row) =>
        row.name.includes(query.toLowerCase()),
      ),
    }),
    repo: async ({ repo }) => ({ name: repo, default_branch: "main" }),
    refs: async () => ({
      defaultBranch: "main",
      branches: [{ name: "main", hash: commit.hash }],
      tags: [],
    }),
    tree: async ({ path }) => (path ? [] : entries),
    paths: async () => [...files.keys()],
    file: async ({ path }) => {
      const contents = files.get(path);
      if (contents === undefined)
        throw Object.assign(new Error("File unavailable"), {
          code: "NOT_FOUND",
        });
      return { path, file: { contents } };
    },
    commits: async () => ({ items: [commit] }),
    commit: async ({ hash }) => {
      if (hash !== commit.hash)
        throw Object.assign(new Error("Commit unavailable"), {
          code: "NOT_FOUND",
        });
      return {
        commit,
        files: entries.map(({ name }) => ({
          path: name,
          status: "added" as const,
        })),
      };
    },
  } satisfies ArtifactsProps;
}

/** @standalone */
export function ArtifactsStarterDemo() {
  return <Artifacts {...starterLoaders()} />;
}

/** @standalone */
export function ArtifactsRepositoryDemo() {
  return <Artifacts {...starterLoaders()} defaultLocation={{ repo: "docs" }} />;
}

/** @standalone */
export function ArtifactsHashDemo() {
  const [location, setLocation] = useState<ArtifactsLocation | null>(null);
  const [message, setMessage] = useState("");
  const [repos, setRepos] = useState([
    { namespace: "alpha", name: "guides" },
    { namespace: "beta", name: "docs" },
  ]);
  useEffect(() => {
    const read = () => setLocation(parseLocation(window.location.hash));
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  return (
    <>
      <output>{message}</output>
      <Artifacts
        {...starterLoaders()}
        namespace={["alpha", "beta"]}
        repos={async ({ query }) => ({
          items: repos.filter(({ name }) =>
            name.toLowerCase().includes(query.toLowerCase()),
          ),
        })}
        repo={async ({ namespace, repo }) => ({ name: repo, namespace })}
        onForkRepo={async (name, source) => {
          setMessage(`Forked ${source.repo} into ${name}`);
          setRepos((rows) => [...rows, { name, namespace: source.namespace }]);
          return { name };
        }}
        location={location}
        getHref={(next) => `#${formatLocation(next)}`}
        onLocationChange={(next, { replace }) => {
          const hash = `#${formatLocation(next)}`;
          if (replace) window.history.replaceState(null, "", hash);
          else window.history.pushState(null, "", hash);
          setLocation(next);
        }}
      />
    </>
  );
}

/** Every data prop and action, wired to the made-up API. */
function demoProps(api: DemoApi): ArtifactsProps {
  return {
    repos: api.repos,
    repo: api.repo,
    refs: api.refs,
    tree: api.tree,
    file: api.file,
    paths: api.paths,
    commits: api.commits,
    commit: api.commit,
    commitDiff: api.commitDiff,
    compare: api.compare,
    tokens: api.tokens,
    onCreateRepo: api.createRepo,
    onForkRepo: (name, source) =>
      api.forkRepo(source.repo, name, source.namespace),
    onDeleteRepo: (name, target) => api.deleteRepo(name, target.namespace),
    onCreateToken: (scope, target) =>
      api.createToken(target.repo, scope, target.namespace),
    onRevokeToken: (id, target) =>
      api.revokeToken(target.repo, id, target.namespace),
    onImportRepo: api.createRepo,
  };
}

const MODES: Record<DemoMode, string> = {
  normal: "Works",
  slow: "Slow (2.5 s)",
  fails: "API is down",
  "older-fail": "Older commits fail",
};

type AvatarMode = "default" | "static" | "async";

const AVATAR_MODES: Record<AvatarMode, string> = {
  default: "Default (no props)",
  static: "Static map (getAuthor)",
  async: "Async lookup (loadAuthors, 1.5 s)",
};

/**
 * The whole block on made-up data, across two namespaces listed together.
 */
export function ArtifactsHeroDemo() {
  const [location, setLocation] = useState<ArtifactsLocation | null>({
    namespace: DEMO_NAMESPACES[0],
    repo: "agent-checkout-app",
  });
  const api = useMemo(
    () => createDemoApi({ namespace: DEMO_NAMESPACES[0], mode: "normal" }),
    [],
  );

  return (
    <Artifacts
      {...demoProps(api)}
      namespace={DEMO_NAMESPACES}
      location={location}
      onLocationChange={setLocation}
      className="min-h-[560px]"
    />
  );
}

/** (a) Plain `useState`. The block knows nothing about URLs. */
export function ArtifactsStateDemo() {
  const [location, setLocation] = useState<ArtifactsLocation | null>(null);

  return (
    <Artifacts
      {...starterLoaders()}
      namespace="acme-sites"
      location={location}
      onLocationChange={setLocation}
      className="min-h-[520px]"
    />
  );
}

// A stand-in for a router's Link (TanStack Router, Next.js): it takes `to`
// and navigates without a page load.
function useMiniRouter() {
  const [url, setUrl] = useState("/repos");
  const RouterLink = useMemo(
    () =>
      forwardRef<
        HTMLAnchorElement,
        AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }
      >(function MiniRouterLink({ to, onClick, children, ...rest }, ref) {
        return (
          <a
            ref={ref}
            href={to}
            data-astro-prefetch="false"
            {...rest}
            onClick={(event: MouseEvent<HTMLAnchorElement>) => {
              onClick?.(event);
              if (
                event.defaultPrevented ||
                event.button !== 0 ||
                event.metaKey ||
                event.ctrlKey ||
                event.shiftKey ||
                event.altKey
              )
                return;
              event.preventDefault();
              setUrl(to);
            }}
          >
            {children}
          </a>
        );
      }),
    [],
  );
  return { url, setUrl, RouterLink };
}

/**
 * (c) Your router's Link through Kumo's `LinkProvider`. The router owns the
 * URL; the block reads `location` from it and renders its rows with your Link.
 */
export function ArtifactsRouterLinkDemo() {
  const { url, setUrl, RouterLink } = useMiniRouter();
  const location = parseLocation(url.split("?")[1] ?? "");

  // Kumo's LinkProvider passes `href`; this router's Link wants `to`.
  const AppLink = useMemo(
    () =>
      forwardRef<HTMLAnchorElement, AnchorHTMLAttributes<HTMLAnchorElement>>(
        function RouterAppLink({ href = "", ...rest }, ref) {
          return <RouterLink ref={ref} to={href} {...rest} />;
        },
      ),
    [RouterLink],
  );

  return (
    <div className="flex w-full flex-col gap-3">
      <Text variant="secondary" size="sm">
        Router URL: <code className="text-kumo-default">{url}</code>
      </Text>
      <LinkProvider component={AppLink}>
        <Artifacts
          {...starterLoaders()}
          namespace="acme-sites"
          location={location}
          getHref={(next) => `/repos?${formatLocation(next)}`}
          onLocationChange={(next) => setUrl(`/repos?${formatLocation(next)}`)}
          className="min-h-[520px]"
        />
      </LinkProvider>
    </div>
  );
}

/** Simulate server responses. Retry recovers from a single failed request. */
export function ArtifactsLoadStatesDemo() {
  const [state, setState] = useState<"ready" | "loading" | "error" | "empty">(
    "ready",
  );
  const repos = useMemo<NonNullable<ArtifactsProps["repos"]>>(() => {
    let fail = state === "error";
    return async ({ query }, { signal }) => {
      if (state === "loading")
        return new Promise<never>((_, reject) =>
          signal.addEventListener("abort", () => reject(signal.reason), {
            once: true,
          }),
        );
      if (fail) {
        fail = false;
        throw new Error("503 Service Unavailable");
      }
      if (state === "empty") return { items: [] };
      return {
        items: [
          {
            name: "marketing-site",
            description: "The public marketing site",
            last_push_at: new Date(Date.now() - 7_200_000).toISOString(),
          },
          {
            name: "blog",
            description: "Posts, one Markdown file each",
            last_push_at: new Date(Date.now() - 86_400_000).toISOString(),
          },
        ].filter(({ name, description }) =>
          [name, description].some((value) =>
            value.toLowerCase().includes(query.toLowerCase()),
          ),
        ),
      };
    };
  }, [state]);

  return (
    <div className="flex w-full flex-col gap-3">
      <Select
        label="Repository list"
        size="sm"
        className="w-48"
        value={state}
        onValueChange={(value) => setState((value as typeof state) ?? "ready")}
        items={{
          ready: "Loaded",
          loading: "Loading",
          error: "Failed",
          empty: "Empty",
        }}
      />
      <Artifacts
        key={state}
        {...starterLoaders()}
        repos={repos}
        onCreateRepo={async (input) => input}
        className="min-h-[280px]"
      />
    </div>
  );
}

function GfmMarkdown({ text, linkTo }: ArtifactsPreviewInput) {
  return (
    <article className="prose prose-sm kumo-prose max-w-none px-6 py-5">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          li: ({ className, children }) => (
            <li className={className}>
              {className?.includes("task-list-item") ? (
                <label>{children}</label>
              ) : (
                children
              )}
            </li>
          ),
          a: ({ href = "", children }) => {
            const to = linkTo(href);
            if (to) return <ArtifactsLink to={to}>{children}</ArtifactsLink>;
            if (/^https?:/.test(href)) {
              return (
                <a href={href} target="_blank" rel="noopener noreferrer">
                  {children}
                </a>
              );
            }
            return <span>{children}</span>;
          },
          // Leave images out, like the default renderer: no requests to other hosts.
          img: ({ alt }) => <span>{alt}</span>,
        }}
      >
        {text}
      </ReactMarkdown>
    </article>
  );
}

/** A type the block doesn't know: `[x] done` / `[ ] open` lines as a checklist. */
function TodoPreview({ text }: ArtifactsPreviewInput) {
  const items = text
    .split("\n")
    .map((line) => line.match(/^\s*\[( |x)\]\s+(.*)$/i))
    .filter((match) => match !== null);
  return (
    <ul className="flex flex-col gap-2 px-4 py-3 text-sm">
      {items.map(([, mark, label], i) => {
        const done = mark.toLowerCase() === "x";
        const Icon = done ? CheckSquareIcon : SquareIcon;
        return (
          <li key={i} className="flex items-center gap-2">
            <Icon
              aria-label={done ? "Done" : "Open"}
              weight={done ? "fill" : "regular"}
              className={
                done ? "size-4 text-kumo-success" : "size-4 text-kumo-subtle"
              }
            />
            <span className={done ? "text-kumo-subtle line-through" : ""}>
              {label}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Overrides one built-in (Markdown through react-markdown), turns on HTML
 * (opt-in), and adds one type the block doesn't know (`.todo`). The other
 * built-ins stay.
 */
const DEMO_PREVIEWS: readonly ArtifactsPreview[] = [
  ...previews.filter(({ id }) => id !== "markdown"),
  { ...builtins.markdown, render: (input) => <GfmMarkdown {...input} /> },
  builtins.html,
  {
    id: "todo",
    match: { extensions: ["todo"] },
    label: "Checklist",
    render: (input) => <TodoPreview {...input} />,
  },
];

function DemoRenderers({ children }: { children: ReactNode }) {
  return (
    <FilePreviews.Provider value={DEMO_PREVIEWS}>
      {children}
    </FilePreviews.Provider>
  );
}

export function ArtifactsRenderersDemo() {
  const api = useMemo(() => createDemoApi({ namespace: "acme-agents" }), []);
  const [location, setLocation] = useState<ArtifactsLocation | null>({
    repo: "agent-checkout-app",
    file: "data/orders.csv",
  });

  return (
    <DemoRenderers>
      <Artifacts
        {...demoProps(api)}
        location={location}
        onLocationChange={setLocation}
        className="min-h-[560px]"
      />
    </DemoRenderers>
  );
}

const FRENCH: Partial<ArtifactsLabels> = {
  files: "Fichiers",
  deleteConfirmLabel: "Saisissez le nom complet pour confirmer",
  commits: "Commits",
  tokens: "Jetons",
  clone: "Cloner",
  fork: "Dupliquer",
  findFile: "Trouver un fichier",
  fileActions: "Actions du fichier",
  repositoryActions: "Actions du dépôt",
  view: "Affichage",
  preview: "Aperçu",
  showPreview: "Afficher l’aperçu",
  showCode: "Afficher le code",
  lines: (count) => `${count} ligne${count > 1 ? "s" : ""}`,
  copyPath: "Copier le chemin",
  download: "Télécharger",
  backToRepositories: "Retour aux dépôts",
  loadMore: "Charger plus",
  browseFiles: "Parcourir les fichiers",
  browseFilesAt: (hash) => `Parcourir les fichiers à ${hash}`,
  allCommits: "Retour",
  agent: "agent",
  noCommits: "Aucun commit",
  filesChanged: (count) =>
    `${count.toLocaleString("fr-FR")} fichier${count > 1 ? "s" : ""} modifié${count > 1 ? "s" : ""}`,
  fileStatus: {
    added: "Ajouté",
    modified: "Modifié",
    deleted: "Supprimé",
    renamed: "Renommé",
  },
  timeAgo: (ms) => {
    const minutes = Math.round((Date.now() - ms) / 60_000);
    if (minutes < 60) return `il y a ${minutes} min`;
    const hours = Math.round(minutes / 60);
    return hours < 48
      ? `il y a ${hours} h`
      : `il y a ${Math.round(hours / 24)} j`;
  },
  committed: (ago) => `commit ${ago}`,
};

/** A repository layout with a French sidebar. The other routes keep their defaults. */
export function ArtifactsComposedDemo() {
  const api = useMemo(() => createDemoApi({ namespace: "acme-agents" }), []);
  const [location, setLocation] = useState<ArtifactsLocation | null>({
    repo: "agent-checkout-app",
    tab: "commits",
  });

  return (
    <LabelsContext.Provider value={{ ...ARTIFACTS_DEFAULT_LABELS, ...FRENCH }}>
      <ArtifactsProvider
        props={{
          ...demoProps(api),
          location,
          onLocationChange: setLocation,
          className: "min-h-[520px]",
        }}
      >
        <ArtifactsLayout
          repository={
            <div className="grid gap-4 md:grid-cols-[1fr_16rem]">
              <div className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-kumo-hairline bg-kumo-base">
                <ArtifactsRepoHeader
                  actions={
                    <>
                      <ArtifactsRepoMenu className="@min-[640px]/artifacts:hidden" />
                      <ArtifactsCloneButton
                        variant="primary"
                        size="sm"
                        className="@max-[640px]/artifacts:hidden"
                      />
                    </>
                  }
                />
                <ArtifactsRepoTabs />
                <ArtifactsPathBar />
                <ArtifactsRepoContent />
              </div>
              <aside
                lang="fr"
                className="flex flex-col gap-2 rounded-lg border border-kumo-hairline bg-kumo-elevated p-4"
              >
                <Text bold>À propos</Text>
                <Text variant="secondary" size="sm">
                  Une barre latérale à vous, dans le même contexte.
                </Text>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="secondary">
                    {location && "tab" in location
                      ? (location.tab ?? "files")
                      : "files"}
                  </Badge>
                </div>
                <ArtifactsForkButton
                  variant="outline"
                  label="Dupliquer ce dépôt"
                />
              </aside>
            </div>
          }
        />
      </ArtifactsProvider>
    </LabelsContext.Provider>
  );
}

// =============================================================================
// Viewport review: /tests/artifacts-viewports frames /tests/artifacts-frame
// =============================================================================

const isDemoMode = (value: string | null): value is DemoMode =>
  value !== null && value in MODES;

/**
 * The whole block on its own page, for one iframe of the viewport review.
 * `?mode=` picks the demo API, `?ns=` one namespace (default: both,
 * listed together) and `?avatars=` default, static (photos) or async, as in
 * the hero. Code and previews use the installed defaults. The place lives in the URL fragment,
 * so each frame keeps its own and Back works inside it.
 */
export function ArtifactsViewportFrame() {
  const params = new URLSearchParams(window.location.search);
  const mode = params.get("mode");
  const only = params.get("ns");
  const [avatars, setAvatars] = useState(params.get("avatars") ?? "default");
  // The same-origin review page can change appearance without replacing
  // the document, its history, or the in-memory mock repository.
  useEffect(() => {
    const apply = (event: MessageEvent) => {
      if (
        event.origin !== window.location.origin ||
        event.source !== window.parent ||
        event.data?.type !== "artifacts-appearance"
      )
        return;
      const { theme, avatars: nextAvatars } = event.data;
      if (theme === "light" || theme === "dark") {
        document.documentElement.setAttribute("data-mode", theme);
      }
      if (
        nextAvatars === "default" ||
        nextAvatars === "async" ||
        nextAvatars === "static"
      )
        setAvatars(nextAvatars);
    };
    window.addEventListener("message", apply);
    return () => window.removeEventListener("message", apply);
  }, []);
  const loadAuthors = useMemo(() => createDemoLoadAuthors(() => {}), []);
  const authors =
    avatars === "default"
      ? {}
      : avatars === "async"
        ? { getAuthor: demoGetAuthor, loadAuthors }
        : { getAuthor: demoGetAuthorWithPhotos };
  const api = useMemo(
    () =>
      createDemoApi({
        namespace: only ?? DEMO_NAMESPACES[0],
        mode: isDemoMode(mode) ? mode : "normal",
      }),
    [only, mode],
  );
  const [location, setLocation] = useState(() =>
    parseLocation(window.location.hash),
  );
  useEffect(() => {
    const read = () => setLocation(parseLocation(window.location.hash));
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  return (
    <main className="isolate min-h-screen p-3 sm:px-0 sm:py-5 md:py-6 lg:px-6">
      <AuthorDirectory.Provider value={authors}>
        <Artifacts
          {...demoProps(api)}
          namespace={only ?? DEMO_NAMESPACES}
          location={location}
          getHref={(next) => `#${formatLocation(next)}`}
          onLocationChange={(next, { replace }) => {
            const url = `${window.location.search}#${formatLocation(next)}`;
            if (replace) window.history.replaceState(null, "", url);
            else window.history.pushState(null, "", url);
            setLocation(next);
          }}
        />
      </AuthorDirectory.Provider>
    </main>
  );
}

const VIEWPORTS = [
  { name: "Wide", width: 1920, height: 1080 },
  { name: "Regular", width: 1280, height: 800 },
  { name: "Tablet", width: 640, height: 960 },
  { name: "Mobile", width: 390, height: 844 },
] as const;

/** One sample file per built-in preview. */
const PREVIEW_SAMPLES: Record<string, string> = {
  Markdown: "README.md",
  SVG: "assets/logo.svg",
  PNG: "assets/dot.png",
  CSV: "data/orders.csv",
  TSV: "data/regions.tsv",
  JSON: "data/prices.json",
  JSONC: "wrangler.jsonc",
  Patch: "patches/tax-by-region.patch",
  PDF: "docs/runbook.pdf",
  Audio: "assets/chime.wav",
  Video: "assets/clip.webm",
};

const START_PLACES: Record<string, ArtifactsLocation | null> = {
  "Repository list": null,
  "Repository files": { repo: "agent-checkout-app" },
  Folder: { repo: "agent-checkout-app", path: "src/lib" },
  "Code file": { repo: "agent-checkout-app", file: "src/lib/pricing.ts" },
  "Markdown file": { repo: "agent-checkout-app", file: "README.md" },
  "Binary file": { repo: "agent-checkout-app", file: "assets/receipt.png" },
  ...Object.fromEntries(
    Object.entries(PREVIEW_SAMPLES).map(([label, file]) => [
      `Preview: ${label}`,
      { repo: "agent-checkout-app", file },
    ]),
  ),
  Commits: { repo: "agent-checkout-app", tab: "commits" },
  "Commit diff": {
    repo: "agent-checkout-app",
    tab: "commits",
    commit: demoCommitHash("agent-checkout-app", 2),
  },
  Compare: {
    repo: "agent-checkout-app",
    tab: "compare",
    head: "feature/stripe-webhooks",
  },
  "Compare, empty repository": { repo: "empty-repo", tab: "compare" },
  Tokens: { repo: "agent-checkout-app", tab: "tokens" },
  "Create form": { view: "create" },
  "Empty repository": { repo: "empty-repo" },
  "Repository that fails": { repo: "locked-repo" },
};

/** One viewport: an iframe at its real size, scaled down to fit when asked. */
function ViewportFrame({
  name,
  width,
  height,
  src,
  fit,
}: {
  name: string;
  width: number;
  height: number;
  src: string;
  fit: boolean;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  // Keep the original query for same-document hash navigation. A change of
  // backend or an explicit Reload all creates a fresh frame.
  const [initial] = useState(() => src.split("#")[0]);
  const hash = src.split("#")[1] ?? "";
  const updateAppearance = () => {
    const params = new URL(src, window.location.href).searchParams;
    frame.current?.contentWindow?.postMessage(
      {
        type: "artifacts-appearance",
        theme: params.get("theme"),
        avatars: params.get("avatars"),
      },
      window.location.origin,
    );
  };
  useEffect(updateAppearance, [src]);
  const [box, setBox] = useState<HTMLDivElement | null>(null);
  const [room, setRoom] = useState(width);
  useEffect(() => {
    if (!box) return undefined;
    const observer = new ResizeObserver(([entry]) =>
      setRoom(entry.contentRect.width),
    );
    observer.observe(box);
    return () => observer.disconnect();
  }, [box]);
  const scale = fit ? Math.min(1, room / width) : 1;

  return (
    <section className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <Text bold>{name}</Text>
        <Text variant="secondary" size="sm">
          {width} × {height}
          {scale < 1 ? ` · shown at ${Math.round(scale * 100)}%` : ""}
        </Text>
        <a
          href={src}
          target="_blank"
          rel="noreferrer"
          className="text-sm text-kumo-link hover:underline"
        >
          Open alone
        </a>
      </div>
      <div ref={setBox} className={fit ? "w-full" : "w-full overflow-x-auto"}>
        <div
          className="overflow-hidden rounded-lg border border-kumo-line bg-kumo-canvas"
          style={{ width: width * scale + 2, height: height * scale + 2 }}
        >
          <iframe
            title={`${name}, ${width} pixels wide`}
            ref={frame}
            onLoad={updateAppearance}
            src={initial + "#" + hash}
            width={width}
            height={height}
            className="block origin-top-left border-0"
            style={{ transform: `scale(${scale})` }}
          />
        </div>
      </div>
    </section>
  );
}

/**
 * The block at four screen sizes, each in its own iframe so Tailwind's
 * breakpoints see that frame's width. A review page, not product docs.
 */
export function ArtifactsViewportsReview() {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [mode, setMode] = useState<DemoMode>("normal");
  const [place, setPlace] = useState("Repository files");
  const [fit, setFit] = useState(true);
  const [avatars, setAvatars] = useState<AvatarMode>("default");
  const [reload, setReload] = useState(0);

  const query = new URLSearchParams({
    theme,
    mode,
    avatars,
    r: String(reload),
  });
  const src = `/tests/artifacts-frame?${query}#${formatLocation(START_PLACES[place] ?? null)}`;

  return (
    <div className="isolate flex flex-col gap-6">
      <div className="sticky top-0 z-10 -mx-4 flex flex-wrap items-end gap-3 border-b border-kumo-hairline bg-kumo-canvas px-4 py-3">
        <Select
          label="Theme"
          size="sm"
          className="w-32"
          value={theme}
          onValueChange={(value) =>
            setTheme(value === "dark" ? "dark" : "light")
          }
          items={{ light: "Light", dark: "Dark" }}
        />
        <Select
          label="Demo API"
          size="sm"
          className="w-44"
          value={mode}
          onValueChange={(value) =>
            setMode(isDemoMode(value) ? value : "normal")
          }
          items={MODES}
        />
        <Select
          label="Start at"
          size="sm"
          className="w-52"
          value={place}
          onValueChange={(value) => setPlace(value ?? "Repository files")}
          items={Object.fromEntries(
            Object.keys(START_PLACES).map((p) => [p, p]),
          )}
        />
        <Select
          label="Size"
          size="sm"
          className="w-40"
          value={fit ? "fit" : "actual"}
          onValueChange={(value) => setFit(value !== "actual")}
          items={{ fit: "Fit to page", actual: "Actual size" }}
        />
        <Select
          label="Avatars"
          size="sm"
          className="w-64"
          value={avatars}
          onValueChange={(value) =>
            setAvatars((value as AvatarMode) ?? "default")
          }
          items={AVATAR_MODES}
        />
        <Button size="sm" onClick={() => setReload((n) => n + 1)}>
          Reload all
        </Button>
        <div className="flex w-full flex-wrap items-center gap-1.5">
          <Text variant="secondary" size="sm">
            Previews:
          </Text>
          {Object.keys(PREVIEW_SAMPLES).map((label) => (
            <Button
              key={label}
              size="xs"
              variant={place === `Preview: ${label}` ? "primary" : "secondary"}
              onClick={() => setPlace(`Preview: ${label}`)}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>
      {VIEWPORTS.map((viewport) => (
        <ViewportFrame
          key={`${viewport.name}:${mode}:${reload}`}
          {...viewport}
          src={src}
          fit={fit}
        />
      ))}
    </div>
  );
}
