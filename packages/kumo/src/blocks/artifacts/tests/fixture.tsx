import { Artifacts as Browser, type ArtifactsProps } from "../artifacts";

/** A complete read-only adapter. Tests replace individual responses. */
export const defaults: ArtifactsProps = {
  repos: async () => ({ items: [] }),
  repo: async ({ repo }) => ({ name: repo }),
  refs: async () => ({
    defaultBranch: "main",
    branches: [{ name: "main", hash: "abc1234" }],
    tags: [],
  }),
  paths: async () => [],
  tree: async () => [],
  file: async ({ path }) => ({ path, file: { contents: "" } }),
  commits: async () => ({ items: [] }),
  commit: async ({ hash }) => ({
    files: [],
    commit: {
      hash,
      message: "Initial commit",
      author: { name: "Sam", email: "sam@example.com" },
      committedAt: "2026-01-01",
    },
  }),
};
export function Artifacts(props: Partial<ArtifactsProps>) {
  return <Browser {...defaults} {...props} />;
}
