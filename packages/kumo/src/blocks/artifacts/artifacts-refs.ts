import { useArtifactsView } from "./artifacts-context";
import { resolveCurrentRef, resolveDefaultBranch } from "./artifacts-data";
import type { ArtifactsLabels } from "./artifacts-labels";
import type {
  ArtifactsRef,
  ArtifactsRefs,
  ArtifactsRepo,
} from "./artifacts-types";
import { refLabel } from "./artifacts-utils";

export type RefChoiceKind = "branch" | "tag" | "commit";

export interface RefChoice {
  /** Unique key within the picker list (e.g. `branch:main`, `tag:v1.0.0`). */
  key: string;
  /** Branch name, tag name, or commit hash to navigate to. */
  ref: string;
  /** Display text (shortened commit hash or ref name). */
  label: string;
  /** Localized label for the default branch. */
  hint?: string | undefined;
  kind: RefChoiceKind;
  /** True when this choice is the currently open ref. */
  current: boolean;
}

export interface RefChoiceGroup {
  kind: "branches" | "tags" | "commit";
  /** Group heading shown in both desktop `Combobox` and phone `LayerDialog`. */
  value: string;
  items: RefChoice[];
}

export type RefChoiceLabels = Pick<
  ArtifactsLabels,
  "branches" | "tags" | "commitRef" | "defaultBranch"
>;

export interface RefChoicesInput {
  refs?: ArtifactsRefs | null | undefined;
  repo?: Pick<ArtifactsRepo, "default_branch"> | null | undefined;
  /** Current `location.ref` (`""` means the default branch). */
  ref?: string | undefined;
  query: string;
  labels: RefChoiceLabels;
}

export interface RefChoicesModel {
  defaultBranch: string;
  current: string;
  currentChoice: RefChoice;
  groups: RefChoiceGroup[];
}

/** Maps a chosen ref to `location.ref` (`""` represents the default branch). */
export function refForLocation(next: string, defaultBranch: string): string {
  return next === defaultBranch || next === `refs/heads/${defaultBranch}`
    ? ""
    : next;
}

/**
 * Filter the available branches, tags and current revision for both pickers.
 * The query itself is never a navigation target.
 */
export function buildRefChoices({
  refs,
  repo,
  ref,
  query,
  labels,
}: RefChoicesInput): RefChoicesModel {
  const defaultBranch = resolveDefaultBranch(refs, repo);
  const requested = resolveCurrentRef(ref, refs, repo);
  const branches: readonly ArtifactsRef[] = refs?.branches.length
    ? refs.branches
    : defaultBranch
      ? [{ name: defaultBranch, hash: "" }]
      : [];
  const tags: readonly ArtifactsRef[] = refs?.tags ?? [];
  // Keep ordinary URLs short. A colliding branch and tag need their full
  // Git ref names in routes, loader keys and picker selection.
  const heads = new Set(branches.map((item) => item.name));
  const tagNames = new Set(tags.map((item) => item.name));
  const branchRef = (name: string) =>
    tagNames.has(name) ? `refs/heads/${name}` : name;
  const tagRef = (name: string) =>
    heads.has(name) ? `refs/tags/${name}` : name;
  const current = heads.has(requested) ? branchRef(requested) : requested;
  const kind = branches.some(({ name }) => branchRef(name) === current)
    ? "branch"
    : tags.some(({ name }) => tagRef(name) === current)
      ? "tag"
      : "commit";

  const lower = query.trim().toLowerCase();
  const matches = (name: string) =>
    !lower || name.toLowerCase().includes(lower);

  const branchItems: RefChoice[] = branches
    .filter((item) => matches(item.name))
    .map((item) => ({
      key: `branch:${item.name}`,
      ref: branchRef(item.name),
      label: refLabel(item.name),
      hint: item.name === defaultBranch ? labels.defaultBranch : undefined,
      kind: "branch",
      current: branchRef(item.name) === current,
    }));

  const tagItems: RefChoice[] = tags
    .filter((item) => matches(item.name))
    .map((item) => ({
      key: `tag:${item.name}`,
      ref: tagRef(item.name),
      label: refLabel(item.name),
      kind: "tag",
      current: tagRef(item.name) === current,
    }));

  const groups: RefChoiceGroup[] = [];
  if (branchItems.length > 0) {
    groups.push({
      kind: "branches",
      value: labels.branches,
      items: branchItems,
    });
  }
  if (tagItems.length > 0) {
    groups.push({
      kind: "tags",
      value: labels.tags,
      items: tagItems,
    });
  }
  if (current && kind === "commit" && matches(current)) {
    groups.push({
      kind: "commit",
      value: labels.commitRef,
      items: [
        {
          key: `commit:${current}`,
          ref: current,
          label: refLabel(current),
          kind: "commit",
          current: true,
        },
      ],
    });
  }

  const currentChoice: RefChoice = {
    key: `current:${current}`,
    ref: current,
    label: refLabel(current),
    kind,
    current: true,
  };

  return { defaultBranch, current, currentChoice, groups };
}

/** The active ref name for the current location, with default-branch fallback. */
export function useCurrentRef(): string {
  return useArtifactsView().repoState.currentRef;
}

/**
 * Shared ref-choice state and navigation action for desktop and phone
 * pickers. Pass `ref` and `onPick` to pick another revision than the open
 * one, such as a side of Compare; `onPick` gets `""` for the default branch.
 */
export function useRefChoices(
  query: string,
  {
    ref,
    onPick,
  }: {
    ref?: string | undefined;
    onPick?: ((ref: string) => void) | undefined;
  } = {},
) {
  const { queries, location, labels, navigate } = useArtifactsView();
  const model = buildRefChoices({
    refs: queries.refs?.data,
    repo: queries.repo?.data,
    ref: ref ?? location?.ref,
    query,
    labels,
  });

  const pick = (next: string): boolean => {
    if (!location || !next || next === model.current) return false;
    if (onPick) {
      onPick(refForLocation(next, model.defaultBranch));
      return true;
    }
    navigate(
      {
        repo: location.repo,
        tab: location.tab,
        ref: refForLocation(next, model.defaultBranch),
      },
      { focus: false },
    );
    return true;
  };

  return {
    ...model,
    pick,
    refsError: queries.refs?.error,
    refetchRefs: queries.refs?.refetch,
  };
}
