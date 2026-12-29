import { createContext, useContext } from "react";
import { timeAgo } from "./artifacts-utils";

/** Edit the copy here, or provide a translated set around a browser. */
export const ARTIFACTS_DEFAULT_LABELS = {
  // Shared
  loading: "Loading…",
  somethingWentWrong: "Something went wrong.",
  actionUnavailable: "Action unavailable",
  permissionDenied: "Permission denied",
  searchUnavailable: "File search unavailable",
  accessDenied: "You don’t have permission to view this resource.",
  temporarilyUnavailable:
    "The service is temporarily unavailable. Try again in a moment.",
  missingResource:
    "We couldn’t find this item. It may have moved or been deleted.",
  refreshFailed: "Refresh failed",
  searchFailed: "Couldn’t search repositories",
  retryPage: "Failed to load. Try again",
  retryCommits: "Failed...try again?",
  createFromScratch: "Create from scratch",
  importFromExisting: "Import from existing",
  importExisting: "Import existing",
  searchRepositories: "Search repositories",
  matchCount: (shown: number, total: number) =>
    String(shown) + " of " + total + (total === 1 ? " match" : " matches"),
  tryAgain: "Try again",
  loadMore: "Load more",
  /** How long ago a time (Unix milliseconds) was. */
  timeAgo: (ms: number): string => timeAgo(ms / 1000),

  // Repository list
  repositories: "Repositories",
  newRepository: "New repository",
  partialRepositories: "Some repositories could not be loaded",
  partialListTitle: "Couldn’t load all repositories",
  partialListHint:
    "Some namespaces didn’t load. Try again to see the full list.",
  partialSearchTitle: "Search incomplete",
  partialSearchHint: "Some namespaces didn’t load. There may still be matches.",
  loadRepositoriesFailed: "Couldn’t load repositories",
  loadMoreRepositoriesFailed: "Couldn’t load more repositories",
  noRepositories: "No repositories yet",
  noRepositoriesCanCreate: "Create one or import an existing Git repository.",
  noRepositoriesHint: "Repositories you can access will appear here.",
  noRepositoryMatches: (query: string) => `No repositories match “${query}”`,
  pushed: (ago: string) => `Pushed ${ago}`,
  noPushes: "No pushes yet",

  // Create form
  howToStart: "How to start",
  startEmpty: "Empty",
  startImport: "Import",
  sourceUrl: "Source URL",
  sourceUrlRule: "Use an HTTPS git URL.",
  branch: "Branch",
  branchPlaceholder: "The remote's default branch",
  name: "Name",
  nameRule:
    "Start with a letter or number. Then letters, numbers, dots, hyphens and underscores.",
  description: "Description",
  cancel: "Cancel",
  createRepository: "Create repository",
  importRepository: "Import repository",
  createFailed: "Couldn’t create the repository",
  importFailed: "Couldn’t import the repository",

  // Repository header and actions
  switchRepository: "Switch repository",
  allRepositories: "All repositories",
  repositoryCrumbs: "Repository",
  backToRepositories: "Back to repositories",
  openFailed: (repo: string) => `Couldn’t open ${repo}`,
  fork: "Fork",
  forkDescription: (repo: string) => `Create a copy of ${repo}.`,
  forkName: "Name for the fork",
  forkRepository: "Fork repository",
  forkFailed: "Couldn’t fork",
  delete: "Delete",
  repositoryActions: "Repository actions",
  close: "Close",
  copyToClipboard: (name: string) => `Copy ${name} to clipboard`,
  deleteLabel: (repo: string) => `Delete ${repo}`,
  deleteDescription:
    "This permanently deletes the repository and all its tokens. You can’t undo this action.",
  deleteConfirmLabel: "Type the full name to confirm",
  keepRepository: "Keep repository",
  deleteRepository: "Delete repository",
  deleteFailed: "Couldn’t delete",
  showMore: "Show more",
  showLess: "Show less",

  // Clone menu
  clone: "Clone",
  cloneRepository: "Clone repository",
  // Keep each permission together when the clone description wraps.
  cloneDescription: (scope: "read" | "write", repo: string) =>
    scope === "write"
      ? `Copying creates a temporary read\u2011write token for ${repo}.`
      : `Copying creates a temporary read\u2011only token for ${repo}.`,
  copyCloneCommand: "Copy clone command",
  noRemote: "No remote",
  noRemoteDescription:
    "This repository has no git remote URL, so there is nothing to clone.",
  gitUrl: "Git URL",
  tokenFailed: "Couldn’t mint a token. Try again or copy the URL below.",
  copyRow: (name: string) => `Copy ${name}`,
  copied: "Copied",
  copiedUntil: (time: string) => `Copied · works until ${time}`,

  // Tabs and path bar
  repositoryTabs: "Repository",
  files: "Files",
  collapseFileSidebar: "Collapse file sidebar",
  expandFileSidebar: "Expand file sidebar",
  commits: "Commits",
  tokens: "Tokens",
  path: "Path",
  parentFolders: "Parent folders",
  findFile: "Find a file",
  branchOrTag: "Branch or tag",
  branches: "Branches",
  tags: "Tags",
  commitRef: "Commit",
  findRef: "Find a branch or tag",
  noRefMatches: "No matches",
  refsFailed: "Couldn’t load branches and tags.",
  refButton: (ref: string) => `Branch or tag: ${ref}`,
  switchBranch: "Switch branch",
  defaultBranch: "Default",
  filesButton: (path: string) => `Files: ${path}`,
  fileSheetDescription: (ref: string, count: number) =>
    `${ref} · ${count.toLocaleString("en-US")} file${count === 1 ? "" : "s"}`,
  recentFiles: "Recent",

  // Files
  listFilesFailed: "Couldn’t list the files",
  openFolderFailed: (path: string) => `Couldn’t open ${path}`,
  emptyRepository: "This repository is empty",
  cloneHint: "Clone this repository to get started.",
  emptyRepositoryHint:
    "Use Clone to get its remote and a token, then push your first commit.",
  emptyFolder: "This folder is empty",
  submodule: "Submodule",
  symlink: "Symlink",

  // File view
  openFileFailed: (name: string) => `Couldn’t open ${name}`,
  lines: (count: number) =>
    `${count.toLocaleString("en-US")} line${count === 1 ? "" : "s"}`,
  view: "View",
  preview: "Preview",
  code: "Code",
  copyFailed: "Couldn’t copy",
  copyFailedDescription: "Clipboard access was blocked. Copy the text below.",
  textToCopy: "Text to copy",
  cloneCopyFailed:
    "Couldn’t copy the command. Allow clipboard access and try again.",
  copyPath: "Copy path",
  download: "Download",
  contentsOf: (name: string) => `Contents of ${name}`,
  binaryFile: "This is a binary file",
  binaryFileHint: "Download it to view the contents.",
  binaryNoDownload: "It can't be shown here.",
  showingRows: (shown: number, total: number) =>
    `Showing the first ${shown.toLocaleString("en-US")} of ${total.toLocaleString("en-US")} rows`,
  jsonEntries: (count: number, list: boolean) =>
    `${count.toLocaleString("en-US")} ${list ? (count === 1 ? "item" : "items") : count === 1 ? "key" : "keys"}`,
  showingJsonEntries: (shown: number, total: number, list: boolean) =>
    `Showing the first ${shown.toLocaleString("en-US")} of ${total.toLocaleString("en-US")} ${list ? "items" : "keys"}`,
  hiddenEntries: (count: number) =>
    `${count.toLocaleString("en-US")} entries hidden across groups`,
  moreJsonEntries: (count: number) => `${count.toLocaleString("en-US")} more`,
  showingLines: (shown: number, total: number) =>
    `Showing the first ${shown.toLocaleString()} of ${total.toLocaleString()} lines.`,
  openAsPlainText: "Open as plain text",
  largeFileHint:
    "This file is too large for a highlighted preview. Read it in a new tab or save a copy.",
  viewRaw: "View raw",
  showAllLines: (count: number) =>
    "Show all " + count.toLocaleString() + " lines",
  pdfTooLarge: "PDF too large to preview",
  pdfLimit: (limit: number, size?: string) =>
    size
      ? `This PDF is ${size}. The limit is ${limit} MB.`
      : `This PDF exceeds the ${limit} MB preview limit.`,
  tooLargeToPreview: (size: string) =>
    `This file is too large to preview (${size}).`,
  showAnyway: "Show anyway",
  loadingPreview: "Loading preview…",
  previewFailed: "This file can't be previewed",
  showCode: "Show code",
  showPreview: "Show preview",
  fileActions: "File actions",
  readmeFailed: (name: string) => `Couldn’t load ${name}`,
  image: "Image",
  table: "Table",
  noMessage: "(no message)",

  // Finder
  revealInTree: (path: string) => `Reveal ${path} in file tree`,
  findFileByName: "Find a file by name",
  cancelSearch: "Cancel search",
  readFileListFailed: "Full file tree unavailable",
  readMobileTreeFailed: "Full tree unavailable",
  fileListInlineError: "Couldn’t read the file list.",
  fileNotifications: "File notifications",
  dismiss: "Dismiss",
  retrying: "Retrying…",
  searchTooLarge:
    "This repository is too large to search by folder. Browse files using the file tree.",
  readingFileList: "Reading the file list…",
  fileCount: (count: number) =>
    `${count} file${count === 1 ? "" : "s"}. Type part of a name.`,
  noFileMatches: (query: string) => `No file matches “${query}”`,
  noMatchInFolders: (count: number) =>
    `No match in the ${count.toLocaleString("en-US")} ${count === 1 ? "folder" : "folders"} read so far`,
  keepSearching: "Keep searching",

  // Commits
  loadCommitsFailed: "Couldn’t load the history",
  loadMoreCommitsFailed: "Couldn’t load older commits",
  noCommits: "No commits yet",
  noCommitsHint: "Nothing has been pushed to this branch.",
  committed: (ago: string) => `committed ${ago}`,
  browseFiles: "Browse files",
  browseFilesAt: (hash: string) => `Browse files at ${hash}`,
  agent: "Agent",

  // One commit
  allCommits: "Back",
  loadCommitFailed: "Couldn’t load this commit",
  parentMissing: "parent not stored (shallow import)",
  parent: "parent",
  firstCommit: "first commit",
  filesChanged: (count: number) =>
    `${count.toLocaleString()} file${count === 1 ? "" : "s"} changed`,
  /** The count when limits left out an unknown number of files. */
  filesChangedAtLeast: (count: number) =>
    `${count.toLocaleString()}+ files changed`,
  noFilesChanged: "This commit changed no files.",
  tooManyFilesChanged: "Too many changed files to list here",
  changedFiles: "Changed files",
  fileStatus: {
    added: "Added",
    modified: "Modified",
    deleted: "Deleted",
    renamed: "Renamed",
  },

  // Diffs
  diffOptions: "Diff options",
  diffLayout: "Diff layout",
  diffUnified: "Unified",
  diffSplit: "Split",
  /** The diff lines' accessible name. */
  changesTo: (name: string) => `Changes to ${name}`,
  diffOldSide: (name: string) => `${name} before`,
  diffNewSide: (name: string) => `${name} after`,
  lineAdded: "Added",
  lineRemoved: "Removed",
  diffStats: (additions: number, deletions: number) =>
    `${additions.toLocaleString("en-US")} addition${additions === 1 ? "" : "s"}, ${deletions.toLocaleString("en-US")} deletion${deletions === 1 ? "" : "s"}`,
  renamedFrom: (path: string) => `Renamed from ${path}`,
  expandUp: "Show 20 lines above",
  expandDown: "Show 20 lines below",
  expandAll: "Show all hidden lines",
  hiddenLines: (count: number) =>
    `${count.toLocaleString("en-US")} hidden line${count === 1 ? "" : "s"}`,
  diffBinary: "Binary file not shown.",
  diffTooLarge: "This diff is too large to show.",
  diffModeOnly: (from: string, to: string) =>
    `File mode changed from ${from} to ${to}.`,
  diffRenameOnly: "File renamed without changes.",
  diffEmpty: "No content changes.",
  approximateDiff: "Approximate",
  approximateDiffNote:
    "This change spans too many lines to compare exactly, so it shows as removed and re-added lines.",
  diffTruncated: (shown: number, omitted?: number) =>
    omitted
      ? `Showing ${shown.toLocaleString("en-US")} changed files. ${omitted.toLocaleString("en-US")} more were left out.`
      : `Showing the first ${shown.toLocaleString("en-US")} changed files. More were left out.`,
  collapseAllFiles: "Collapse all",
  expandAllFiles: "Expand all",
  loadDiffFailed: "Couldn’t load the changes",

  // Compare
  compare: "Compare",
  compareTitle: "Compare changes",
  compareBase: "Base",
  compareHead: "Compare",
  compareFailed: "Couldn’t compare these revisions",
  compareEmpty: "Nothing to compare",
  compareEmptyHint:
    "These revisions are identical. Choose a different branch, tag or commit.",
  compareNothingHint:
    "Push commits to a branch, then compare it with another branch, tag or commit.",
  compareFiles: "Files changed",
  compareCommits: "Commits",
  compareViews: "Changes",
  commitsAhead: (count: number) =>
    `${count.toLocaleString("en-US")} commit${count === 1 ? "" : "s"}`,

  // Tokens
  loadTokensFailed: "Couldn’t load tokens",
  noTokens: "No tokens yet",
  noTokensHint: "Tokens appear here when someone uses Clone.",
  tokenScope: (scope: "read" | "write") =>
    scope === "write" ? "Read-write" : "Read-only",
  tokenState: {
    active: "Active",
    expired: "Expired",
    revoked: "Revoked",
  },
  created: (ago: string) => `Created ${ago}`,
  expires: (date: string) => `Expires ${date}`,
  expired: (ago: string) => `Expired ${ago}`,
  revoke: "Revoke",
  tokenActions: "Token actions",
  tokenActionsFor: (id: string) => `Actions for token ${id}`,
  revokeTokenTitle: "Revoke token?",
  revokeTokenHint: "Anyone using this token will lose access immediately.",
  revokeTokenFor: (id: string) => `Revoke token ${id}`,
  revokeToken: "Revoke token",
  keep: "Keep",
  revokeFailed: "Couldn’t revoke the token",
};

export type ArtifactsLabels = typeof ARTIFACTS_DEFAULT_LABELS;
export const LabelsContext = createContext(ARTIFACTS_DEFAULT_LABELS);
export function useLabels() {
  return useContext(LabelsContext);
}
