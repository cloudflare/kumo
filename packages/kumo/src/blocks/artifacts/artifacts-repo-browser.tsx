import {
  CaretDownIcon,
  CaretLeftIcon,
  CaretUpDownIcon,
  CheckIcon,
  DotsThreeIcon,
  FolderIcon,
  GitBranchIcon,
  GitCommitIcon,
  GitDiffIcon,
  LockSimpleIcon,
} from "@phosphor-icons/react";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from "react";
import { Banner } from "../../components/banner";
import { Breadcrumbs } from "../../components/breadcrumbs";
import { Button, buttonVariants } from "../../components/button";
import { Combobox } from "../../components/combobox";
import { DropdownMenu } from "../../components/dropdown";
import { LayerCard } from "../../components/layer-card";
import { LayerDialog } from "../../components/layer-dialog";
import { Popover } from "../../components/popover";
import { Tabs } from "../../components/tabs";
import { cn } from "../../utils/cn";
import { ArtifactsFileIcon } from "./artifacts-file-icon";
import { useLinkComponent } from "../../utils/link-provider";
import { ArtifactsCloneButton, ArtifactsRepoMenu } from "./artifacts-actions";
import { ArtifactsCommits, ArtifactsCommitView } from "./artifacts-commits";
import { ArtifactsCompare } from "./artifacts-compare";
import {
  ArtifactsLink,
  useArtifactsView,
  useArtifacts,
  isModifiedClick,
} from "./artifacts-context";
import { useRepositories } from "./artifacts-data";
import { ArtifactsFileSheet, ArtifactsFileTree } from "./artifacts-file-tree";
import {
  ArtifactsFileControls,
  useDisplayedFilePath,
  ArtifactsFiles,
  ArtifactsFileView,
  ArtifactsFinder,
} from "./artifacts-files";
import {
  useCurrentRef,
  useRefChoices,
  type RefChoice,
  type RefChoiceGroup,
} from "./artifacts-refs";
import {
  ArtifactsErrorState,
  ArtifactsFileLabel,
  ArtifactsSearchMorph,
  ArtifactsSheetGroup,
  ArtifactsSheetSearch,
  ArtifactsSkeletonText,
  onRowKeyDown,
  scrollElementIntoContainer,
  SHEET_BODY_CLASSES,
  SHEET_ROW_CLASSES,
  TITLE_CLASSES,
} from "./artifacts-shared";
import { ArtifactsTokens } from "./artifacts-tokens";
import type { ArtifactsTab } from "./artifacts-types";
import {
  baseName,
  formatLocation,
  quotaErrorMessage,
  refLabel,
} from "./artifacts-utils";

/**
 * One row, always 44px: Kumo's smallest breadcrumbs are 40px, so with padding
 * a file's path would make the bar taller than at the root.
 */
const BAR_CLASSES =
  "flex h-11 shrink-0 items-center gap-2 border-b border-kumo-hairline px-4";

// =============================================================================
// RepoBrowser: the default layout of one repository
// =============================================================================

export interface ArtifactsRepoBrowserProps {
  className?: string;
  /**
   * Show the back arrow to the repository list. Default `true`; pass
   * `false` to embed one repository on its own.
   */
  back?: boolean;
}

/**
 * The view for the current place in a repository: Files, a file, the
 * finder, Compare, Commits, one commit, or Tokens. Use it in your own layout
 * instead of copying the switch.
 */
export function ArtifactsRepoContent() {
  const { queries, location, finderOpen, repoState, hasFileSidebar } =
    useArtifactsView();
  if (!location) return null;
  if (location.tab === "tokens") return <ArtifactsTokens />;
  if (location.tab === "compare") return <ArtifactsCompare />;
  if (location.tab === "commits") {
    return location.commit ? <ArtifactsCommitView /> : <ArtifactsCommits />;
  }
  // An empty repository has no tree to show: just its empty state.
  if (!hasFileSidebar) {
    if (!repoState.isEmptyRepo && finderOpen) return <ArtifactsFinder />;
    return location.file ? (
      <ArtifactsFileView toolbar={false} />
    ) : (
      <ArtifactsFiles
        emptyActions={
          repoState.isEmptyRepo ? (
            <ArtifactsCloneButton size="base" variant="primary" />
          ) : undefined
        }
      />
    );
  }
  const readme = !location.file ? repoState.readmePath : undefined;
  const listing = queries.tree && !queries.tree.data && !queries.tree.error;
  const asReadme = Boolean(!location.file && (readme || listing));
  // Search replaces only the file pane so the sidebar remains usable.
  return (
    <div className="flex min-h-36 flex-1 flex-col @min-[640px]/artifacts:grid @min-[640px]/artifacts:grid-cols-[auto_minmax(0,1fr)] @min-[640px]/artifacts:grid-rows-[minmax(0,1fr)]">
      <TreeColumn current={readme} />
      <div className="h-full min-h-0 min-w-0 flex-1">
        {finderOpen && (
          <ArtifactsFinder className="h-full overflow-auto overscroll-contain" />
        )}
        {/* Keep media and scroll position when the user cancels search. */}
        <div hidden={finderOpen} className="h-full">
          {location.file || asReadme ? (
            <ArtifactsFileView
              readme={!location.file}
              toolbar={false}
              className="h-full"
            />
          ) : (
            <ArtifactsFiles className="h-full overflow-auto overscroll-contain" />
          )}
        </div>
      </div>
    </div>
  );
}

// Follow the CSS column's visibility so hidden trees never request the full index.
function TreeColumn({ current }: { current: string | undefined }) {
  const { sidebarId, sidebarOpen } = useArtifactsView();
  const column = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const element = column.current;
    if (!element) return undefined;
    const sync = () => setVisible(getComputedStyle(element).display !== "none");
    sync();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(sync);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <div
      ref={column}
      className="min-h-0 self-stretch @max-[640px]/artifacts:hidden"
    >
      {/* Keep the tree mounted so reopening restores expanded folders and scroll. */}
      <div
        id={sidebarId}
        hidden={!sidebarOpen}
        className="h-full w-64 border-r border-kumo-hairline"
      >
        {visible && <ArtifactsFileTree current={current} className="h-full" />}
      </div>
    </div>
  );
}

/**
 * One repository: header, tabs, the path bar, then `RepoContent`. Compose
 * the parts yourself for another layout.
 */
export function ArtifactsRepoBrowser({
  back = true,
  className,
}: ArtifactsRepoBrowserProps) {
  const { queries, location, labels, repoState, hasFileSidebar } =
    useArtifactsView();
  if (!location) return null;
  const beforePush = repoState.isEmptyRepo && location.tab === "files";
  const { repo } = queries;
  const hasSplitPane =
    hasFileSidebar ||
    location.tab === "compare" ||
    (location.tab === "commits" && Boolean(location.commit));
  return (
    <LayerCard
      data-artifacts-part="repo-browser"
      data-tab={location.tab}
      className={cn(
        "flex min-h-0 grow flex-col overflow-clip",
        // Bound split-pane views even when their host has no explicit height.
        hasSplitPane &&
          !(repo?.error && !repo.data) &&
          "h-[calc(100dvh-1.5rem)] max-h-full overflow-y-auto @min-[640px]/artifacts:h-[calc(100dvh-3rem)]",
        className,
      )}
    >
      {repo?.error && !repo.data ? (
        <ArtifactsErrorState
          title={labels.openFailed(location.repo)}
          error={repo.error}
          onRetry={repo.refetch}
          retrying={repo.isFetching}
          actions={
            back ? (
              <ArtifactsLink
                to={null}
                button={{
                  size: "sm",
                  variant: "secondary",
                }}
              >
                {labels.backToRepositories}
              </ArtifactsLink>
            ) : undefined
          }
        />
      ) : (
        <>
          <ArtifactsRepoHeader
            back={back}
            actions={beforePush ? <ArtifactsRepoMenu /> : undefined}
            className={cn(beforePush && "border-b border-kumo-hairline")}
          />
          {!beforePush && (
            <>
              <ArtifactsRepoTabs />
              <ArtifactsPathBar />
            </>
          )}
          <ArtifactsRepoContent />
        </>
      )}
    </LayerCard>
  );
}

/** Repositories the switcher lists before "All repositories". */
const SWITCHER_LIMIT = 50;

/**
 * The repository name as a ghost menu button listing the loaded
 * repositories of every namespace, like the explorer's switcher.
 */
function RepoSwitcher() {
  const { location, props, labels, namespaces, generation } =
    useArtifactsView();
  const [open, setOpen] = useState(false);
  const repos = useRepositories(props.repos, namespaces, generation, !open);
  if (!location) return null;
  const name = (
    <span className="truncate font-medium text-kumo-default">
      {location.repo}
    </span>
  );
  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenu.Trigger
        render={
          <Button
            variant="ghost"
            size="sm"
            className="max-w-64 min-w-0 shrink"
            title={labels.switchRepository}
          />
        }
      >
        {name}
        <CaretUpDownIcon className="size-3.5 shrink-0 text-kumo-subtle" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Content align="start">
        <RepoSwitcherItems current={location.repo} repos={repos} />
      </DropdownMenu.Content>
    </DropdownMenu>
  );
}

/** The switcher owns the request so reopening the popup can reuse its rows. */
function RepoSwitcherItems({
  current,
  repos,
}: {
  current: string;
  repos: ReturnType<typeof useRepositories>;
}) {
  const { labels, navigate, namespace } = useArtifactsView();
  const items = repos?.data?.items;
  if (!items && !repos?.error) {
    return <DropdownMenu.Item disabled>{labels.loading}</DropdownMenu.Item>;
  }
  // The open repository is where you are, so it isn't offered.
  const others = (items ?? []).filter(
    (repo) =>
      repo.name !== current ||
      (repo.namespace !== undefined && repo.namespace !== namespace),
  );
  const shown = others.slice(0, SWITCHER_LIMIT);
  // Use the same description as the list to distinguish duplicate names.
  const names = new Set([current]);
  const duplicates = new Set<string>();
  for (const { name } of shown) {
    if (names.has(name)) duplicates.add(name);
    names.add(name);
  }
  const more =
    !!repos?.error || others.length > shown.length || repos?.data?.hasMore;
  return (
    <>
      {shown.map((repo) => (
        <DropdownMenu.Item
          key={`${repo.namespace ?? ""}/${repo.name}`}
          onClick={() =>
            navigate({ namespace: repo.namespace, repo: repo.name })
          }
        >
          <span className="grid max-w-80 min-w-0 gap-0.5">
            <span className="truncate">{repo.name}</span>
            {duplicates.has(repo.name) && repo.description && (
              <span className="truncate text-xs text-kumo-subtle">
                {repo.description}
              </span>
            )}
          </span>
        </DropdownMenu.Item>
      ))}
      {/* With nothing else loaded, the list is the way to another repository. */}
      {(more || shown.length === 0) && (
        <>
          {shown.length > 0 && <DropdownMenu.Separator />}
          <DropdownMenu.Item onClick={() => navigate(null)}>
            {labels.allRepositories}
          </DropdownMenu.Item>
        </>
      )}
    </>
  );
}

// =============================================================================
// RepoHeader
// =============================================================================

export interface ArtifactsRepoHeaderProps {
  className?: string;
  /**
   * Show the `Repositories / repo` crumbs: the first goes back to the list,
   * the name switches repository. Below 640px, a back arrow
   * instead. Default `true`.
   */
  back?: boolean;
  /**
   * Replaces the ⋮ menu and Clone. Compose the action parts with your own
   * Kumo Button props. Include `ArtifactsRepoMenu` for phone file actions.
   */
  actions?: ReactNode;
}

/** Offer Show more only when the description exceeds two lines. */
function RepoDescription({
  description,
  hideOnMobile,
}: {
  description: string;
  hideOnMobile: boolean;
}) {
  const { labels } = useArtifactsView();
  const id = useId();
  const ref = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const [shown, setShown] = useState(description);
  const visibility = hideOnMobile && "@max-[640px]/artifacts:hidden";
  if (description !== shown) {
    setShown(description);
    setExpanded(false);
  }

  useLayoutEffect(() => {
    if (expanded) return undefined;
    const el = ref.current;
    if (!el) return undefined;
    const check = () => setOverflows(el.scrollHeight > el.clientHeight);
    check();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(check);
    observer.observe(el);
    return () => observer.disconnect();
  }, [description, expanded]);

  return (
    <>
      <p
        ref={ref}
        id={id}
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- expanded descriptions scroll inside height-constrained panels
        tabIndex={expanded ? 0 : undefined}
        className={cn(
          "m-0 min-w-0 text-sm text-pretty wrap-anywhere text-kumo-subtle",
          expanded
            ? "max-h-36 overflow-y-auto focus-visible:ring-2 focus-visible:ring-kumo-brand focus-visible:outline-none focus-visible:ring-inset"
            : "line-clamp-2",
          visibility,
        )}
      >
        {description}
      </p>
      {overflows && (
        <Button
          type="button"
          variant="ghost"
          size="xs"
          aria-expanded={expanded}
          aria-controls={id}
          onClick={() => setExpanded((was) => !was)}
          className={cn(
            "-ml-1.5 justify-self-start @max-[640px]/artifacts:min-h-8",
            visibility,
          )}
        >
          {expanded ? labels.showLess : labels.showMore}
        </Button>
      )}
    </>
  );
}

/**
 * `Repositories / repo` crumbs with the ⋮ menu and Clone on their row, then
 * the name and the description. Below 640px the header puts actions in a sheet. Folders and
 * commit views keep the repository description.
 */
export function ArtifactsRepoHeader({
  back = true,
  actions,
  className,
}: ArtifactsRepoHeaderProps) {
  const { queries, location, labels, namespace, arrival } = useArtifactsView();
  const heading = useRef<HTMLHeadingElement>(null);
  // Claim focus before the file or folder effect can scroll a tall README.
  useLayoutEffect(() => {
    const title = heading.current;
    if (!title || arrival.current !== "repository") return;
    arrival.current = false;
    title.focus({ preventScroll: true });
    const header = title.closest<HTMLElement>(
      '[data-artifacts-part="repo-header"]',
    );
    if (header) scrollElementIntoContainer(header, { block: "nearest" });
  }, [arrival, location?.repo, namespace]);
  if (!location) return null;
  const info = queries.repo?.data;
  const name = location.repo;
  const hideMobileDescription =
    Boolean(location.file) || location.tab === "tokens";

  return (
    <div
      data-artifacts-part="repo-header"
      className={cn(
        "grid shrink-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-1 gap-y-2 pt-3 pr-2 pb-2 pl-1 @min-[640px]/artifacts:grid-cols-[minmax(0,1fr)_auto] @min-[640px]/artifacts:gap-x-3 @min-[640px]/artifacts:px-4",
        // Keep the back and menu buttons beside the name as the description grows.
        info?.description &&
          !hideMobileDescription &&
          "@max-[640px]/artifacts:items-start",
        className,
      )}
    >
      {back && (
        <>
          <ArtifactsLink
            to={null}
            aria-label={labels.backToRepositories}
            className={cn(
              buttonVariants({
                variant: "ghost",
                size: "lg",
                shape: "square",
              }),
              "col-start-1 row-start-1 @min-[640px]/artifacts:hidden",
            )}
          >
            <CaretLeftIcon aria-hidden className="size-5" />
          </ArtifactsLink>
          {/* `Repositories / repo`: the first leads back to the list, the
                name switches repository across namespaces. */}
          <nav
            aria-label={labels.repositoryCrumbs}
            // Pulled left so the ghost text lines up with the title below.
            className="-ml-2 flex min-w-0 items-center gap-0.5 @max-[640px]/artifacts:hidden @min-[640px]/artifacts:col-start-1 @min-[640px]/artifacts:row-start-1"
          >
            {/* The repository name gives way first. */}
            <ArtifactsLink
              to={null}
              title={labels.backToRepositories}
              className={cn(
                buttonVariants({ variant: "ghost", size: "sm" }),
                "max-w-[40%] min-w-0 shrink-0",
              )}
            >
              <span className="truncate">{labels.repositories}</span>
            </ArtifactsLink>
            <span aria-hidden className="text-kumo-subtle select-none">
              /
            </span>
            <RepoSwitcher />
          </nav>
        </>
      )}
      {/* Limit the line length when the description is expanded. */}
      <div
        className={cn(
          "col-start-2 row-start-1 grid max-w-xl min-w-0 gap-0.5",
          back
            ? "@min-[640px]/artifacts:col-span-2 @min-[640px]/artifacts:col-start-1 @min-[640px]/artifacts:row-start-2"
            : "@max-[640px]/artifacts:pl-3 @min-[640px]/artifacts:col-start-1",
        )}
      >
        {/* One line; the full name on hover, as GitHub's repo title does. */}
        <h2
          ref={heading}
          tabIndex={-1}
          className={cn(TITLE_CLASSES, "@max-[640px]/artifacts:text-lg")}
          title={name}
        >
          <span className="truncate">{name}</span>
        </h2>
        {!info && !queries.repo?.error && (
          <ArtifactsSkeletonText
            size="sm"
            width={100}
            className={cn(
              "w-72 max-w-full",
              hideMobileDescription && "@max-[640px]/artifacts:hidden",
            )}
          />
        )}
        {info?.description && (
          <RepoDescription
            key={`${namespace}\n${name}`}
            description={info.description}
            hideOnMobile={hideMobileDescription}
          />
        )}
      </div>
      {/* One set of actions: beside the crumbs, or beside the title. On phones Clone lives inside the ⋮ sheet. */}
      <div className="col-start-3 row-start-1 ml-auto flex shrink-0 items-center gap-1 @min-[640px]/artifacts:col-start-2 @min-[640px]/artifacts:gap-2">
        {actions ?? (
          <>
            <ArtifactsRepoMenu />
            <ArtifactsCloneButton className="@max-[640px]/artifacts:hidden" />
          </>
        )}
      </div>
    </div>
  );
}

// =============================================================================
// RepoTabs: Files, Compare, Commits, Tokens
// =============================================================================

/**
 * Files, Compare (when the root has `compare`), Commits, and Tokens (when it
 * has `tokens`), as Kumo underline tabs. With `getHref` each tab is a link.
 */
export function ArtifactsRepoTabs({ className }: { className?: string }) {
  const {
    location,
    navigate,
    hrefFor,
    withNamespace,
    place,
    props,
    labels,
    hasCompare,
  } = useArtifactsView();
  const LinkComponent = useLinkComponent();
  if (!location) return null;

  const items: {
    value: ArtifactsTab;
    label: string;
    icon: typeof FolderIcon;
  }[] = [{ value: "files", label: labels.files, icon: FolderIcon }];
  if (hasCompare) {
    items.push({ value: "compare", label: labels.compare, icon: GitDiffIcon });
  }
  items.push({
    value: "commits",
    label: labels.commits,
    icon: GitCommitIcon,
  });
  if (props.tokens) {
    items.push({ value: "tokens", label: labels.tokens, icon: LockSimpleIcon });
  }
  // Phones reach Tokens from the action sheet; the tab shows only while open.
  const phoneHidden = (value: ArtifactsTab) =>
    value === "tokens" && location.tab !== "tokens"
      ? "@max-[640px]/artifacts:hidden"
      : undefined;
  const routerOwnsClicks =
    props.location !== undefined && props.onLocationChange === undefined;

  // Compare starts with the open branch against the default branch.
  const target = (tab: ArtifactsTab) => ({
    repo: location.repo,
    ref: location.ref,
    tab,
    ...(tab === "compare" &&
      location.tab !== "compare" && { head: location.ref }),
    ...(tab === "compare" &&
      location.tab === "compare" && {
        base: location.base,
        head: location.head,
        compareMode: location.compareMode,
      }),
  });

  return (
    <div
      data-artifacts-part="repo-tabs"
      className={cn("flex shrink-0 items-center", className)}
    >
      <Tabs
        className="min-w-0 flex-1"
        variant="underline"
        aria-label={labels.repositoryTabs}
        // Top padding sits inside the scrolling tablist (not on the wrapper)
        // so the 2px :focus-visible ring is never clipped by overflow-y-hidden.
        listClassName="h-9.5 px-3 pt-2"
        value={location.tab}
        onValueChange={(tab) => {
          // Focus stays on the tab, as tabs do.
          if (tab !== location.tab) {
            navigate(target(tab as ArtifactsTab), { focus: false });
          }
        }}
        tabs={items.map(({ value, label, icon: Icon }) => {
          const href = hrefFor(target(value));
          return {
            value,
            className: cn("text-kumo-default", phoneHidden(value)),
            label: (
              <span className="inline-flex items-center gap-1.5">
                <Icon className="size-3.5" />
                {label}
              </span>
            ),
            ...(href !== undefined && {
              nativeButton: false,
              render: (tabProps: HTMLAttributes<HTMLAnchorElement>) => (
                <LinkComponent
                  {...tabProps}
                  href={href}
                  onClick={(event: MouseEvent<HTMLAnchorElement>) => {
                    if (isModifiedClick(event)) return;
                    if (routerOwnsClicks) {
                      if (
                        formatLocation(withNamespace(target(value))) === place
                      )
                        event.preventDefault();
                      return;
                    }
                    event.preventDefault();
                    tabProps.onClick?.(event);
                  }}
                />
              ),
            }),
          };
        })}
      />
    </div>
  );
}

// =============================================================================
// PathBar: the ref picker, breadcrumbs, Find a file
// =============================================================================

const CRUMB_LINK =
  "min-w-0 truncate text-kumo-subtle no-underline hover:text-kumo-default";

function ParentFolderPopover({
  folders,
}: {
  folders: { name: string; path: string }[];
}) {
  const { location, labels } = useArtifactsView();
  if (!location) return null;
  const root = { repo: location.repo, ref: location.ref };
  return (
    <Popover.Root>
      <Popover.Trigger
        render={
          <Button
            variant="ghost"
            shape="square"
            size="sm"
            className="shrink-0"
            icon={<DotsThreeIcon weight="bold" />}
            aria-label={labels.parentFolders}
            title={labels.parentFolders}
          />
        }
      />
      <Popover.Portal>
        <Popover.Positioner align="start" sideOffset={6}>
          <Popover.Popup className="grid max-h-[min(22rem,var(--available-height))] w-52 overflow-y-auto p-1">
            <Popover.Title className="sr-only">
              {labels.parentFolders}
            </Popover.Title>
            {folders.map((folder) => (
              <ArtifactsLink
                key={folder.path}
                to={{ ...root, path: folder.path }}
                title={folder.path}
                className={cn(
                  buttonVariants({ size: "sm", variant: "ghost" }),
                  "w-full min-w-0 justify-start gap-2",
                )}
              >
                <FolderIcon className="size-3.5 shrink-0 text-kumo-subtle" />
                <span className="truncate">{folder.name}</span>
              </ArtifactsLink>
            ))}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** Keep the root and current page visible. More than two folders use one popover. */
export function ArtifactsBreadcrumbs({ className }: { className?: string }) {
  const { location, labels } = useArtifactsView();
  if (!location) return null;
  const path = location.file ?? location.path;
  const parts = path.split("/").filter(Boolean);
  // The last part counts toward folder depth only when viewing a folder.
  const depth = location.file ? parts.length - 1 : parts.length;
  const current = parts.pop();
  const root = { repo: location.repo, ref: location.ref };
  const folders = parts.map((name, index) => ({
    name,
    path: parts.slice(0, index + 1).join("/"),
  }));

  return (
    <Breadcrumbs
      size="sm"
      aria-label={labels.path}
      className={cn("min-w-0 flex-[1_1_12rem]", className)}
    >
      {current ? (
        <>
          <ArtifactsLink
            to={root}
            title={location.repo}
            className={cn(CRUMB_LINK, "max-w-[25%] shrink-0")}
          >
            {location.repo}
          </ArtifactsLink>
          <Breadcrumbs.Separator />
          {depth > 2 ? (
            <>
              <ParentFolderPopover key={path} folders={folders} />
              <Breadcrumbs.Separator />
            </>
          ) : (
            folders.map((folder) => [
              <ArtifactsLink
                key={folder.path}
                to={{ ...root, path: folder.path }}
                className={cn(CRUMB_LINK, "max-w-[18%]")}
                title={folder.path}
              >
                {folder.name}
              </ArtifactsLink>,
              <Breadcrumbs.Separator key={`${folder.path}-sep`} />,
            ])
          )}
          <Breadcrumbs.Current>
            {location.file ? (
              <ArtifactsFileLabel key={current} name={current} />
            ) : (
              current
            )}
          </Breadcrumbs.Current>
        </>
      ) : (
        <Breadcrumbs.Current>{location.repo}</Breadcrumbs.Current>
      )}
    </Breadcrumbs>
  );
}

const BRANCH_MOTION =
  "duration-200 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none";

/** Measure the ref at its final width so long names stay stable during the
 * phone animation. Beside the sidebar toggle, the picker changes instantly. */
function CompactBranchButton({
  name,
  className,
  onOpenSheet,
}: {
  name: string;
  className?: string | undefined;
  onOpenSheet?: () => void;
}) {
  const { location, labels } = useArtifactsView();
  const expanded = location?.tab === "commits";
  const mobile = Boolean(onOpenSheet);
  const Caret = mobile ? CaretDownIcon : CaretUpDownIcon;
  const button = (
    <Button
      variant="secondary"
      size={mobile ? "lg" : "sm"}
      className={cn(
        "justify-start overflow-hidden p-0",
        mobile && ["transition-[width]", BRANCH_MOTION],
        mobile ? "w-10" : "w-6.5",
        expanded && (mobile ? "w-full" : "w-44"),
        className,
      )}
      aria-label={labels.refButton(name)}
      title={labels.refButton(name)}
      aria-haspopup={mobile ? "dialog" : undefined}
      onClick={onOpenSheet}
    >
      <span
        aria-hidden
        className={cn(
          "flex shrink-0 items-center",
          mobile ? "w-[100cqw] pr-3" : "w-44 pr-2",
        )}
      >
        <span
          className={cn(
            "flex shrink-0 justify-center",
            mobile ? "w-10" : "w-6.5",
          )}
        >
          <GitBranchIcon />
        </span>
        <span
          className={cn(
            "flex min-w-0 flex-1 items-center gap-2",
            !expanded && "invisible opacity-0",
            mobile &&
              "transition-[opacity,visibility] duration-75 ease-out motion-reduce:transition-none",
            mobile && expanded && "delay-[125ms]",
          )}
        >
          <ArtifactsFileLabel
            name={name}
            className={cn("flex-1", !mobile && "font-mono")}
          />
          <Caret
            className={cn(
              "shrink-0 text-kumo-subtle",
              mobile ? "size-4" : "size-3.5",
            )}
          />
        </span>
      </span>
    </Button>
  );
  return mobile ? button : <Combobox.Trigger render={button} />;
}

/**
 * Search branches and tags by name in a Kumo `Combobox`.
 * An empty `location.ref` selects the default branch.
 */
export function ArtifactsRefPicker({
  className,
  compact = false,
  open: popupOpen,
  onOpenChange,
  value: selected,
  onValueChange,
  label,
}: {
  className?: string;
  /** Collapse to an icon beside the file controls on narrow desktops. */
  compact?: boolean;
  /** Whether the list is open. Pair with `onOpenChange`. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** The selected revision instead of `location.ref`. `""` is the default branch. */
  value?: string | undefined;
  /** Called with the picked revision instead of opening it. */
  onValueChange?: ((ref: string) => void) | undefined;
  /** The trigger's accessible name. Default `labels.branchOrTag`. */
  label?: string | undefined;
}) {
  const { location, labels } = useArtifactsView();
  const [query, setQuery] = useState("");
  const { current, currentChoice, groups, pick, refsError, refetchRefs } =
    useRefChoices(query, { ref: selected, onPick: onValueChange });
  if (!location) return null;
  const name = label ?? labels.branchOrTag;

  return (
    <div className={cn("min-w-0", compact ? "w-fit" : "w-44", className)}>
      <Combobox
        items={groups}
        filter={null}
        value={currentChoice}
        isItemEqualToValue={(item: RefChoice, value: RefChoice) =>
          item.ref === value.ref
        }
        size="sm"
        // Enter opens the first matching option.
        autoHighlight
        open={popupOpen}
        onOpenChange={(next: boolean) => onOpenChange?.(next)}
        inputValue={query}
        onInputValueChange={(next: string) => setQuery(next)}
        onValueChange={(next: RefChoice | null) => {
          if (next) pick(next.ref);
          setQuery("");
        }}
        itemToStringLabel={(value: RefChoice) => value.label}
        itemToStringValue={(value: RefChoice) => value.key}
      >
        {compact ? (
          <CompactBranchButton name={refLabel(current) || labels.branchOrTag} />
        ) : (
          <Combobox.TriggerValue
            className="w-full"
            render={
              <button
                type="button"
                aria-label={name}
                title={current ? labels.refButton(refLabel(current)) : name}
              />
            }
          >
            {(value: unknown) => {
              const shown =
                value &&
                typeof value === "object" &&
                "ref" in value &&
                typeof value.ref === "string"
                  ? value.ref
                  : current;
              return (
                <span className="flex min-w-0 items-center gap-1.5">
                  <GitBranchIcon className="size-3.5 shrink-0 text-kumo-subtle" />
                  <span className="min-w-0 truncate font-mono text-xs">
                    {refLabel(shown) || labels.branchOrTag}
                  </span>
                </span>
              );
            }}
          </Combobox.TriggerValue>
        )}
        <Combobox.Content className="w-72 text-pretty" align="start">
          <Combobox.Input
            placeholder={labels.findRef}
            aria-label={labels.findRef}
            spellCheck={false}
            onKeyDown={(event) => {
              // Keep an empty search open so the user can correct it.
              if (
                event.key === "Enter" &&
                !groups.length &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault();
                event.preventBaseUIHandler();
              }
            }}
          />
          {refsError && (
            <RefError
              hasChoices={groups.length > 0}
              error={refsError}
              onRetry={refetchRefs}
            />
          )}
          {!refsError && <Combobox.Empty>{labels.noRefMatches}</Combobox.Empty>}
          <Combobox.List>
            {(group: RefChoiceGroup) => (
              <Combobox.Group key={group.kind} items={group.items}>
                <Combobox.GroupLabel>{group.value}</Combobox.GroupLabel>
                <Combobox.Collection>
                  {(item: RefChoice) => (
                    <Combobox.Item
                      key={item.key}
                      value={item}
                      className="grid-cols-[minmax(0,1fr)_16px]"
                    >
                      <span className="flex min-w-0 items-baseline gap-2">
                        <ArtifactsFileLabel
                          name={item.label}
                          className="font-mono text-xs"
                        />
                        {item.hint && (
                          <span className="ml-auto shrink-0 text-xs text-kumo-subtle">
                            {item.hint}
                          </span>
                        )}
                      </span>
                    </Combobox.Item>
                  )}
                </Combobox.Collection>
              </Combobox.Group>
            )}
          </Combobox.List>
        </Combobox.Content>
      </Combobox>
    </div>
  );
}

/**
 * Below 640px, the branch button expands to full width on Commits and
 * opens a Kumo `LayerDialog` sheet of branches and tags. The keyboard stays
 * down until you tap the search field. Typing filters the available options.
 */
export function ArtifactsBranchSheet({ className }: { className?: string }) {
  const { location, labels } = useArtifactsView();
  const [open, setOpen] = useState(false);
  const ref = location?.ref;
  const [shown, setShown] = useState(ref);
  const current = useCurrentRef();
  if (ref !== shown) {
    setShown(ref);
    setOpen(false);
  }
  if (!location) return null;
  return (
    <>
      <CompactBranchButton
        name={refLabel(current) || labels.branchOrTag}
        className={className}
        onOpenSheet={() => setOpen(true)}
      />
      <LayerDialog open={open} onOpenChange={setOpen}>
        <LayerDialog.Content>
          <LayerDialog.Title>{labels.switchBranch}</LayerDialog.Title>
          <LayerDialog.Body>
            <BranchSheetBody close={() => setOpen(false)} />
          </LayerDialog.Body>
        </LayerDialog.Content>
      </LayerDialog>
    </>
  );
}

function BranchSheetBody({ close }: { close: () => void }) {
  const { location, labels } = useArtifactsView();
  const [query, setQuery] = useState("");
  const rows = useRef<HTMLDivElement>(null);
  const { groups, pick, refsError, refetchRefs } = useRefChoices(query);
  if (!location) return null;

  const onPick = (next: string) => {
    close();
    pick(next);
  };

  return (
    <div className={SHEET_BODY_CLASSES}>
      <ArtifactsSheetSearch
        value={query}
        onValueChange={setQuery}
        label={labels.findRef}
        placeholder={labels.findRef}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.nativeEvent.isComposing) {
            event.preventDefault();
            rows.current
              ?.querySelector<HTMLElement>("[data-artifacts-row]")
              ?.click();
          }
        }}
      />
      {refsError && (
        <RefError
          hasChoices={groups.length > 0}
          error={refsError}
          onRetry={refetchRefs}
        />
      )}
      <div ref={rows} data-artifacts-rows="" className="[contain:inline-size]">
        {groups.map((group) => (
          <ArtifactsSheetGroup key={group.kind} title={group.value}>
            {group.items.map((item) => (
              <li key={item.key}>
                <button
                  type="button"
                  data-artifacts-row=""
                  onKeyDown={onRowKeyDown}
                  data-current={item.current ? "" : undefined}
                  aria-current={item.current ? "true" : undefined}
                  className={SHEET_ROW_CLASSES}
                  onClick={() => onPick(item.ref)}
                >
                  <span className="grid min-w-0 flex-1">
                    <ArtifactsFileLabel
                      name={item.label}
                      className="font-mono text-sm"
                    />
                    {item.hint && (
                      <span className="truncate text-sm font-normal text-kumo-subtle">
                        {item.hint}
                      </span>
                    )}
                  </span>
                  {item.current && (
                    <CheckIcon aria-hidden className="size-5 shrink-0" />
                  )}
                </button>
              </li>
            ))}
          </ArtifactsSheetGroup>
        ))}
        {!refsError && groups.length === 0 && (
          <p className="m-0 py-6 text-center text-sm text-kumo-subtle">
            {labels.noRefMatches}
          </p>
        )}
      </div>
    </div>
  );
}

/** The Finder's first match, for Enter and Arrow Down in the path bar's search. */
const firstFinderResult = (from: HTMLElement) =>
  from
    .closest("[data-artifacts-root]")
    ?.querySelector<HTMLElement>(
      '[data-artifacts-part="finder"] [data-artifacts-row]',
    );

/**
 * The branch picker, breadcrumbs and file finder sit under the tabs.
 * Below 640px the branch and file dropdowns open Kumo LayerDialogs.
 */
export function ArtifactsPathBar({ className }: { className?: string }) {
  const {
    location,
    repoState,
    labels,
    finderOpen,
    finderQuery,
    setFinderQuery,
    setFinderOpen,
    hasFileSidebar,
    sidebarId,
    toolbarMode,
    setToolbarMode,
    sidebarOpen,
    setSidebarOpen,
  } = useArtifacts();
  // Observe the bar, which still resizes when its picker and sidebar are
  // hidden. CSS determines the mode from the Artifacts container width.
  const path = useDisplayedFilePath();
  const bar = useRef<HTMLDivElement>(null);
  const files = location?.tab === "files";
  const hasBar =
    location?.tab === "commits" || (files && !repoState.isEmptyRepo);
  useLayoutEffect(() => {
    const element = bar.current;
    if (!element) {
      // Search may have opened before we learned the repository was empty.
      if (finderOpen) setFinderOpen(false);
      return undefined;
    }
    const sync = () => {
      const mode = getComputedStyle(element)
        .getPropertyValue("--artifacts-toolbar")
        .trim();
      setToolbarMode(mode === "narrow" || mode === "mobile" ? mode : "wide");
      // A hidden finder would leave the user stuck on the results screen.
      if (mode === "mobile" && finderOpen) setFinderOpen(false);
    };
    sync();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(sync);
    observer.observe(element);
    return () => observer.disconnect();
  }, [hasBar, finderOpen, setFinderOpen, setToolbarMode]);

  // Slash belongs to the focused browser. Never steal typing, dialog keys
  // or a shortcut intended for another embedded repository.
  useEffect(() => {
    const root = bar.current?.closest<HTMLElement>("[data-artifacts-root]");
    if (!root || !files || !hasFileSidebar) return undefined;
    const doc = root.ownerDocument;
    const shortcut = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey
      )
        return;
      const target = event.target;
      if (
        !(target instanceof HTMLElement) ||
        target.isContentEditable ||
        target.closest(
          "textarea,input,select,[role=textbox],[role=combobox],[role=dialog],[role=menu]",
        )
      )
        return;
      if (
        !root.contains(target) &&
        (target !== doc.body ||
          doc.querySelectorAll("[data-artifacts-root]").length !== 1)
      )
        return;
      if (event.key === "Escape" && finderOpen) {
        event.preventDefault();
        setFinderOpen(false);
        bar.current
          ?.querySelector<HTMLElement>("[data-artifacts-finder-trigger]")
          ?.focus();
      } else if (event.key === "/") {
        // CSS may already have switched modes before ResizeObserver runs.
        const phone = bar.current?.querySelector<HTMLElement>(
          "[data-artifacts-file-sheet]",
        );
        const trigger = phone?.getClientRects().length
          ? phone
          : bar.current?.querySelector<HTMLElement>(
              "[data-artifacts-finder-trigger]",
            );
        if (!trigger) return;
        event.preventDefault();
        trigger.click();
      }
    };
    doc.addEventListener("keydown", shortcut);
    return () => doc.removeEventListener("keydown", shortcut);
  }, [files, hasFileSidebar, finderOpen, setFinderOpen]);

  if (!hasBar) return null;
  const narrowDesktop = toolbarMode === "narrow";
  // Returning controls only need to wait when the branch picker moves.
  const fileControl = files
    ? "motion-safe:transition-[opacity,visibility] motion-safe:delay-150 motion-safe:duration-75"
    : "invisible opacity-0";
  const deep = Boolean(location.file ?? location.path);
  const sidebarLabel = sidebarOpen
    ? labels.collapseFileSidebar
    : labels.expandFileSidebar;

  return (
    <div
      ref={bar}
      data-artifacts-part="path-bar"
      className={cn(
        BAR_CLASSES,
        "@max-[640px]/artifacts:h-14 @max-[640px]/artifacts:[--artifacts-toolbar:mobile]",
        "@min-[640px]/artifacts:@max-[768px]/artifacts:[--artifacts-toolbar:narrow]",
        className,
      )}
    >
      <div className="relative flex shrink-0 items-center @max-[640px]/artifacts:hidden">
        <div className={cn("absolute left-0", !narrowDesktop && fileControl)}>
          {hasFileSidebar && (
            <Button
              type="button"
              size="sm"
              shape="square"
              variant="secondary"
              className="group/sidebar"
              icon={
                // Split the 12px sidebar outline so only its divider moves.
                <svg
                  aria-hidden
                  width="12"
                  height="12"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="0.75"
                >
                  <rect x="1.5" y="2.25" width="9" height="7.5" rx="0.375" />
                  <path
                    d="M4.125 2.25v7.5"
                    className={cn(
                      "transition-transform duration-200 ease-in-out motion-reduce:transition-none",
                      sidebarOpen
                        ? "group-hover/sidebar:-translate-x-px"
                        : "group-hover/sidebar:translate-x-px",
                    )}
                  />
                </svg>
              }
              aria-label={sidebarLabel}
              title={sidebarLabel}
              aria-expanded={sidebarOpen}
              aria-controls={sidebarId}
              onClick={() => setSidebarOpen(!sidebarOpen)}
            />
          )}
        </div>
        <ArtifactsRefPicker
          compact={narrowDesktop}
          className={cn(
            "w-fit max-w-44",
            !narrowDesktop && ["transition-[margin-left]", BRANCH_MOTION],
            hasFileSidebar && "ml-8.5",
          )}
        />
      </div>
      {files && toolbarMode !== "mobile" && (
        <ArtifactsFileControls
          finder={
            hasFileSidebar && (
              <ArtifactsSearchMorph
                className="col-start-1 row-start-1 justify-self-end"
                openClassName="w-full"
                open={finderOpen}
                onOpenChange={setFinderOpen}
                value={finderQuery}
                onValueChange={setFinderQuery}
                label={labels.findFileByName}
                placeholder={labels.findFileByName}
                cancelLabel={labels.cancelSearch}
                triggerProps={{
                  "data-artifacts-finder-trigger": "",
                  "aria-keyshortcuts": "/",
                }}
                inputProps={{ "data-artifacts-finder-input": "" }}
                onKeyDown={(event) => {
                  // Empty, the first row is a recent file: Enter waits for a query.
                  if (event.key === "Enter" && finderQuery.trim())
                    firstFinderResult(event.currentTarget)?.click();
                  if (event.key === "ArrowDown") {
                    event.preventDefault();
                    firstFinderResult(event.currentTarget)?.focus();
                  }
                }}
              />
            )
          }
        >
          {deep && <ArtifactsBreadcrumbs className="flex-1" />}
          {!deep && path && (
            <span className="flex min-w-0 flex-1 items-center gap-1.5 font-medium">
              <ArtifactsFileIcon path={path} className="size-3.5" />
              <ArtifactsFileLabel name={baseName(path)} />
            </span>
          )}
        </ArtifactsFileControls>
      )}
      <div className="@container relative flex min-w-0 flex-1 items-center @min-[640px]/artifacts:hidden">
        <ArtifactsBranchSheet />
        <div
          className={cn("absolute right-0 w-[calc(100%-3rem)]", fileControl)}
        >
          {hasFileSidebar && <ArtifactsFileSheet className="w-full" />}
        </div>
      </div>
    </div>
  );
}

function RefError({
  hasChoices,
  error,
  onRetry,
}: {
  hasChoices: boolean;
  error: NonNullable<ReturnType<typeof useRefChoices>["refsError"]>;
  onRetry: ReturnType<typeof useRefChoices>["refetchRefs"];
}) {
  const { labels } = useArtifactsView();
  if (!hasChoices)
    return (
      <ArtifactsErrorState
        title={labels.refsFailed}
        error={error}
        onRetry={onRetry}
      />
    );
  return (
    <Banner
      variant="error"
      description={quotaErrorMessage(error) ?? labels.refsFailed}
      action={
        onRetry ? (
          <Banner.Action variant="secondary" onClick={onRetry}>
            {labels.tryAgain}
          </Banner.Action>
        ) : undefined
      }
    />
  );
}
