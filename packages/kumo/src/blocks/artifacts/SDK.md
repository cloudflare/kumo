# Artifacts SDK integration contract

```tsx
import { useArtifactsLoaders } from "@cloudflare/artifacts/react";
import { Artifacts } from "./components/kumo/artifacts/artifacts";

export default function Repositories() {
  const loaders = useArtifactsLoaders();
  return <Artifacts {...loaders} />;
}
```

```tsx
import { ArtifactsProvider } from "@cloudflare/artifacts/react";
import Repositories from "./Repositories";

// Change this opaque key whenever the viewer or their permissions change.
export default function App({ sessionKey }: { sessionKey: string }) {
  return (
    <ArtifactsProvider
      key={sessionKey}
      sessionKey={sessionKey}
      baseUrl="/api/artifacts"
      namespace="acme"
    >
      <Repositories />
    </ArtifactsProvider>
  );
}
```

```ts
type Load<Args, Result> = (
  args: Args,
  options?: { signal?: AbortSignal },
) => Promise<Result>;
type Target = { namespace: string; repo: string };
type Revision = Target & { ref: string };
type AtPath = Revision & { path: string };
type Paging = { offset: number; cursor?: string | undefined };
type Page<T> = {
  items: readonly T[];
  hasMore: boolean;
  cursor?: string;
  totalCount?: number;
  partial?: boolean; // A scope failed. Retry from page one.
};

type Repo = {
  name: string;
  namespace?: string;
  description?: string | null;
  default_branch?: string;
  last_push_at?: string | null;
  source?: string | null;
  remote?: string;
};
type Ref = { name: string; hash: string };
type Refs = {
  defaultBranch: string | null;
  branches: readonly Ref[];
  tags: readonly Ref[];
};
type Entry = {
  name: string;
  type: "tree" | "blob" | "symlink" | "gitlink" | "exec";
  hash?: string;
  mode?: string;
};
type FileResult = {
  path: string;
  file: { contents: string };
  isBinary?: boolean;
  size?: number;
  lineCount?: number;
  ref: string;
  url?: string;
};
type Person = { name: string; email: string };
type Commit = {
  hash: string;
  message: string;
  author: Person;
  committedAt: string | number;
  committer?: Person;
  parents?: readonly string[];
  authoredAt?: string | number;
};
type ChangedFile = {
  path: string;
  oldPath?: string;
  status: "added" | "modified" | "deleted" | "renamed";
};
type Detail = {
  commit: Commit;
  parent: { hash: string } | null;
  readonly files?: readonly ChangedFile[];
  parentMissing?: boolean;
  truncated?: boolean;
  omittedFiles?: number;
};
type DiffContents = {
  readonly contents: string;
  readonly name?: string;
  readonly cacheKey?: string;
  readonly lang?: string;
};
type DiffFile = {
  path: string;
  oldPath?: string;
  status: "added" | "modified" | "deleted" | "renamed";
  kind: "text" | "binary" | "too_large";
  additions: number;
  deletions: number;
  patch: string;
  oldFile?: DiffContents;
  newFile?: DiffContents;
  oldHash?: string | null;
  newHash?: string | null;
  oldMode?: string | null;
  newMode?: string | null;
  isBinary?: boolean;
  approximate?: boolean;
};
type DiffStats = { filesChanged: number; additions: number; deletions: number };
type CommitDiff = {
  commit: Commit;
  parent: Commit | null;
  parentMissing?: boolean;
  files: readonly DiffFile[];
  truncated?: boolean;
  omittedFiles?: number;
  stats?: DiffStats;
};
type CompareArgs = Target & {
  base: string;
  head: string;
  mode?: "branch" | "commit" | undefined;
};
type Compare = {
  base: Commit;
  head: Commit;
  files: readonly DiffFile[];
  mergeBase?: Commit;
  baseTip?: Commit;
  commits?: readonly Commit[];
  truncated?: boolean;
  omittedFiles?: number;
  stats?: DiffStats;
};

export interface ArtifactsLoaders {
  repos: Load<
    { namespaces: readonly string[]; query: string } & Paging,
    Page<Repo>
  >;
  repo: Load<Target, Repo>;
  refs: Load<Target, Refs>;
  tree: Load<AtPath, readonly Entry[]>;
  file: Load<AtPath, FileResult>;
  paths: Load<Revision, readonly string[]>;
  commits: Load<Revision & Paging, Page<Commit>>;
  commit: Load<Target & { hash: string }, Detail>;
  commitDiff: Load<Target & { hash: string }, CommitDiff>;
  compare: Load<CompareArgs, Compare>;
}

// Exported from `@cloudflare/artifacts/react`.
export declare function useArtifactsLoaders(): ArtifactsLoaders & {
  namespace?: string;
};
export declare const ArtifactsProvider: import("react").ComponentType<{
  baseUrl?: string;
  namespace?: string;
  sessionKey?: string | number | null;
  children: import("react").ReactNode;
}>;
```
