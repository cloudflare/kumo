import {
  BookBookmarkIcon,
  CloudWarningIcon,
  WarningIcon,
  CaretRightIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  DownloadSimpleIcon,
  FilePlusIcon,
} from "@phosphor-icons/react";
import {
  useEffect,
  useId,
  type RefObject,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { Badge } from "../../components/badge";
import { Banner } from "../../components/banner";
import { Button } from "../../components/button";
import { Input } from "../../components/input";
import { LayerCard } from "../../components/layer-card";
import { LayerDialog } from "../../components/layer-dialog";
import { DropdownMenu } from "../../components/dropdown";
import { cn } from "../../utils/cn";
import {
  ArtifactsLink,
  useArrivalFocus,
  useArtifactsView,
} from "./artifacts-context";
import {
  toError,
  useRepositories,
  useRepositorySearch,
} from "./artifacts-data";
import {
  ArtifactsEmpty,
  ArtifactsErrorState,
  staleListError,
  ArtifactsSearchMorph,
  ArtifactsSkeleton,
  ArtifactsSkeletonRows,
  ArtifactsSkeletonShape,
  ArtifactsSkeletonText,
  ArtifactsListFooter,
  HEADER_CLASSES,
  INTERACTIVE_ROW_CLASSES,
  LIST_CLASSES,
  onRowKeyDown,
  ROW_CLASSES,
  SKELETON_WIDTHS,
  statusOf,
  TITLE_CLASSES,
} from "./artifacts-shared";
import type { ArtifactsRepo } from "./artifacts-types";
import {
  DESCRIPTION_MAX_LENGTH,
  httpsRemote,
  NAME_MAX_LENGTH,
  NAME_PATTERN,
  quotaErrorMessage,
  toMillis,
} from "./artifacts-utils";

// =============================================================================
// RepoList
// =============================================================================

export function ArtifactsRepoList() {
  const {
    props,
    labels,
    namespaces,
    generation,
    creating,
    createLocation,
    setCreating,
  } = useArtifactsView();
  const start = creating
    ? (createLocation?.mode ?? (props.onCreateRepo ? "empty" : "import"))
    : null;
  const trigger = useRef<HTMLButtonElement>(null);
  const canCreate = Boolean(props.onCreateRepo || props.onImportRepo);
  const importOnly = !props.onCreateRepo && Boolean(props.onImportRepo);
  const [filter, setFilter] = useState("");
  const [filtering, setFiltering] = useState(false);
  const filterOpen = filtering || filter !== "";
  const query = filter.trim();
  const list = useRepositories(props.repos, namespaces, generation, !!query);
  const search = useRepositorySearch(
    props.repos,
    namespaces,
    query,
    generation,
  );
  const response = query ? search : list;
  const pending =
    !!query && !search?.data && (!search?.error || search.isFetching);
  // Keep the most recent result visible during debounce and fetch. Its cursor
  // belongs to the previous query, so paging is disabled until the new one settles.
  const previous = useRef<{ source: typeof list; query: string } | null>(null);
  useLayoutEffect(() => {
    if (response?.data) previous.current = { source: response, query };
  }, [response, query]);
  const held = pending ? previous.current : null;
  const repos = held?.source ?? response;
  const shownQuery = held?.query ?? query;
  const items = repos?.data?.items;
  const hasMore = repos?.data?.hasMore ?? false;
  const visible = items ?? [];
  const partial = repos?.data?.partial;
  const total = partial
    ? 0
    : (repos?.data?.totalCount ?? (hasMore ? 0 : visible.length));
  const canPage =
    hasMore &&
    visible.length > 0 &&
    (repos?.data?.totalCount === undefined ||
      visible.length < repos.data.totalCount);
  const empty =
    !partial && !query && items?.length === 0 && !repos?.error && !filterOpen;
  const rows = useMemo(
    () =>
      items?.map((repo) => (
        <li key={JSON.stringify([repo.namespace, repo.name])}>
          <RepoRow repo={repo} />
        </li>
      )),
    [items],
  );
  const unavailable = !!repos?.error && !items?.length;
  const status = statusOf(repos, () => visible.length === 0);
  const focus = useArrivalFocus(status !== "loading");
  if (
    start &&
    !(start === "import" ? props.onImportRepo : props.onCreateRepo)
  ) {
    return (
      <LayerCard>
        <ArtifactsEmpty
          icon={<WarningIcon size={32} aria-hidden />}
          title={labels.actionUnavailable}
          contents={
            <ArtifactsLink
              to={null}
              button={{ size: "sm", variant: "secondary" }}
            >
              {labels.backToRepositories}
            </ArtifactsLink>
          }
        />
      </LayerCard>
    );
  }
  const body = unavailable ? (
    <ArtifactsErrorState
      title={query ? labels.searchFailed : labels.loadRepositoriesFailed}
      error={repos.error}
      onRetry={repos.retry}
      retrying={repos.isFetching}
    />
  ) : !items || (held && partial && !items.length) ? (
    <ArtifactsSkeleton>
      <ArtifactsSkeletonRows count={6} row={RepoRowSkeleton} />
    </ArtifactsSkeleton>
  ) : partial && !items.length && repos ? (
    <div role="status">
      <ArtifactsEmpty
        icon={
          <CloudWarningIcon
            size={40}
            weight="duotone"
            className="text-kumo-warning"
            aria-hidden
          />
        }
        title={shownQuery ? labels.partialSearchTitle : labels.partialListTitle}
        description={
          shownQuery ? labels.partialSearchHint : labels.partialListHint
        }
        contents={
          <Button
            type="button"
            variant="secondary"
            size="sm"
            loading={!!repos.isFetching}
            onClick={repos.retry}
          >
            {labels.tryAgain}
          </Button>
        }
      />
    </div>
  ) : items.length === 0 && !shownQuery ? (
    <ArtifactsEmpty
      className="text-center"
      icon={<BookBookmarkIcon size={32} />}
      title={labels.noRepositories}
      description={
        props.onCreateRepo && props.onImportRepo
          ? labels.noRepositoriesCanCreate
          : !canCreate
            ? labels.noRepositoriesHint
            : undefined
      }
      contents={
        canCreate && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            {props.onImportRepo && (
              <ArtifactsLink
                to={{ view: "create", mode: "import" }}
                button={{
                  size: "sm",
                  variant: props.onCreateRepo ? "secondary" : "primary",
                }}
              >
                {labels.importExisting}
              </ArtifactsLink>
            )}
            {props.onCreateRepo && (
              <ArtifactsLink
                to={{ view: "create", mode: "empty" }}
                button={{
                  size: "sm",
                  variant: "primary",
                  icon: <PlusIcon aria-hidden />,
                }}
              >
                {labels.newRepository}
              </ArtifactsLink>
            )}
          </div>
        )
      }
    />
  ) : !items.length ? (
    <ArtifactsEmpty
      icon={<MagnifyingGlassIcon size={32} />}
      className="text-center"
      title={labels.noRepositoryMatches(shownQuery)}
    />
  ) : (
    <ul className={LIST_CLASSES} data-artifacts-rows="" aria-busy={!!pending}>
      {rows}
    </ul>
  );

  return (
    <LayerCard
      {...focus}
      data-artifacts-part="repo-list"
      data-status={status}
      className="text-pretty outline-none"
    >
      {!empty && (!unavailable || !!query) && (
        <div
          className={cn(
            HEADER_CLASSES,
            "flex-nowrap @max-[360px]/artifacts:gap-1.5",
          )}
        >
          <h2
            className={cn(
              TITLE_CLASSES,
              filterOpen && "@max-[640px]/artifacts:hidden",
            )}
          >
            <span className="truncate">{labels.repositories}</span>
            {total > 0 && <Badge variant="secondary">{total}</Badge>}
          </h2>
          <span
            className={cn(
              "flex-1",
              filterOpen && "@max-[640px]/artifacts:hidden",
            )}
          />
          {/* Shown (disabled) while loading, so it doesn't pop in. */}
          {(filterOpen || !items || items.length > 0) && (
            <ArtifactsSearchMorph
              openClassName="min-w-0 flex-1 @min-[640px]/artifacts:w-64 @min-[640px]/artifacts:flex-none"
              disabled={!items && !filterOpen}
              open={filterOpen}
              busy={!!pending}
              onOpenChange={setFiltering}
              value={filter}
              onValueChange={setFilter}
              label={labels.searchRepositories}
              placeholder={labels.searchRepositories}
              cancelLabel={labels.cancelSearch}
            />
          )}
          {canCreate &&
            (props.onCreateRepo && props.onImportRepo ? (
              <DropdownMenu>
                <DropdownMenu.Trigger
                  render={
                    <Button
                      ref={trigger}
                      size="sm"
                      variant="primary"
                      icon={<PlusIcon aria-hidden />}
                    />
                  }
                >
                  {labels.newRepository}
                </DropdownMenu.Trigger>
                <DropdownMenu.Content
                  side="bottom"
                  align="end"
                  sideOffset={6}
                  className="w-52"
                >
                  <DropdownMenu.Item
                    icon={<FilePlusIcon />}
                    onClick={() => setCreating("empty")}
                  >
                    {labels.createFromScratch}
                  </DropdownMenu.Item>
                  <DropdownMenu.Item
                    icon={<DownloadSimpleIcon />}
                    onClick={() => setCreating("import")}
                  >
                    {labels.importFromExisting}
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu>
            ) : (
              <ArtifactsLink
                to={{ view: "create", mode: importOnly ? "import" : "empty" }}
                button={{
                  size: "sm",
                  variant: "primary",
                  icon: <PlusIcon aria-hidden />,
                }}
              >
                {importOnly ? labels.importRepository : labels.newRepository}
              </ArtifactsLink>
            ))}
        </div>
      )}
      {start && (
        <ArtifactsCreateRepo
          key={start}
          selectedMode={start}
          onClose={() => setCreating(null)}
          restoreTo={trigger}
        />
      )}
      {!held && partial && visible.length > 0 && repos && !repos.error && (
        <div className="p-4">
          <Banner
            variant="alert"
            size="sm"
            role="status"
            title={labels.partialRepositories}
            action={
              <Banner.Action
                variant="secondary"
                loading={!!repos.isFetching}
                onClick={repos.retry}
              >
                {labels.tryAgain}
              </Banner.Action>
            }
          />
        </div>
      )}
      {!held && staleListError(repos, labels.loadRepositoriesFailed)}
      {body}
      {canPage && (
        <ArtifactsListFooter
          list={repos}
          disabled={!!held}
          title={labels.loadMoreRepositoriesFailed}
        />
      )}
    </LayerCard>
  );
}

/** RepoRow's loading look: the same row, with bars for the name, description and pushed time. */
function RepoRowSkeleton(index: number) {
  const width = SKELETON_WIDTHS[index % SKELETON_WIDTHS.length]!;
  const delay = index * 0.08;
  return (
    <div className={ROW_CLASSES}>
      <span className="grid min-w-0 flex-1 gap-0.5 @min-[640px]/artifacts:mr-10">
        <ArtifactsSkeletonText width={width / 2} delay={delay} />
        <ArtifactsSkeletonText size="xs" width={width} delay={delay} />
      </span>
      <ArtifactsSkeletonText
        size="xs"
        width={100}
        delay={delay}
        className="w-20 shrink-0 @max-[640px]/artifacts:hidden"
      />
      <ArtifactsSkeletonShape className="size-3.5 rounded-sm" delay={delay} />
    </div>
  );
}

function RepoRow({ repo }: { repo: ArtifactsRepo }) {
  const { labels } = useArtifactsView();
  return (
    <ArtifactsLink
      to={{ namespace: repo.namespace, repo: repo.name }}
      data-artifacts-row=""
      onKeyDown={onRowKeyDown}
      className={cn(ROW_CLASSES, INTERACTIVE_ROW_CLASSES)}
    >
      {/* Extra room before "Pushed …", so a long name or description never runs into it. */}
      <span className="mr-4 grid min-w-0 flex-1 gap-0.5 @min-[640px]/artifacts:mr-10">
        <span className="max-w-xl min-w-0 truncate font-medium">
          {repo.name}
        </span>
        {repo.description && (
          <span className="max-w-xl truncate text-xs text-kumo-subtle">
            {repo.description}
          </span>
        )}
      </span>
      <span
        className="shrink-0 text-xs whitespace-nowrap text-kumo-subtle @max-[640px]/artifacts:hidden"
        suppressHydrationWarning
      >
        {repo.last_push_at
          ? labels.pushed(labels.timeAgo(toMillis(repo.last_push_at)))
          : labels.noPushes}
      </span>
      <CaretRightIcon className="size-3.5 shrink-0 text-kumo-subtle" />
    </ArtifactsLink>
  );
}

// =============================================================================
// CreateRepo
// =============================================================================

function ArtifactsCreateRepo({
  selectedMode: mode,
  onClose,
  restoreTo,
}: {
  selectedMode: "empty" | "import";
  onClose: () => void;
  restoreTo: RefObject<HTMLButtonElement | null>;
}) {
  const { props, labels, navigate, createLocation, namespaces } =
    useArtifactsView();
  const { onCreateRepo, onImportRepo } = props;
  const submission = useRef<symbol | null>(null);
  const namespace = createLocation?.namespace ?? namespaces[0] ?? "";
  const submitRepo = mode === "import" ? onImportRepo : onCreateRepo;
  const formId = useId();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [url, setUrl] = useState("");
  const [branch, setBranch] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  // A controlled Back or namespace change can replace the route during submit.
  // Keep the draft, but a result from the old route no longer owns this form.
  useEffect(() => {
    setPending(false);
    setError(undefined);
    return () => {
      submission.current = null;
    };
  }, [namespace, mode]);

  const trimmedName = name.trim();
  const nameError =
    trimmedName && !NAME_PATTERN.test(trimmedName)
      ? labels.nameRule
      : undefined;
  const trimmedUrl = url.trim();
  const remote = httpsRemote(trimmedUrl);
  const urlError = trimmedUrl && !remote ? labels.sourceUrlRule : undefined;
  const canSubmit =
    Boolean(submitRepo) &&
    !pending &&
    NAME_PATTERN.test(trimmedName) &&
    (mode === "empty" || remote !== null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSubmit || !submitRepo) return;
    const request = Symbol();
    submission.current = request;
    setPending(true);
    setError(undefined);
    try {
      const created = await submitRepo({
        mode,
        namespace,
        name: trimmedName,
        description: description.trim() || undefined,
        ...(mode === "import"
          ? { url: trimmedUrl, branch: branch.trim() || undefined }
          : {}),
      });
      if (submission.current !== request) return;
      navigate({
        ...((namespaces.length > 1 ||
          createLocation?.namespace !== undefined) && { namespace }),
        repo: created.name,
      });
    } catch (cause) {
      if (submission.current !== request) return;
      setError(quotaErrorMessage(toError(cause)) ?? labels.somethingWentWrong);
    } finally {
      if (submission.current === request) setPending(false);
    }
  };

  const title =
    mode === "import" ? labels.importRepository : labels.createRepository;
  return (
    <LayerDialog
      open
      dismissDisabled={pending}
      onOpenChange={(next) => {
        if (!next && !pending) onClose();
      }}
    >
      <LayerDialog.Content
        size="sm"
        finalFocus={restoreTo.current ? restoreTo : true}
      >
        <LayerDialog.Title>{title}</LayerDialog.Title>
        <LayerDialog.Body>
          <form
            id={formId}
            data-artifacts-part="create-repo"
            className="grid gap-4 text-pretty"
            onSubmit={submit}
            noValidate
          >
            {mode === "import" && (
              <>
                <Input
                  disabled={pending}
                  label={labels.sourceUrl}
                  type="url"
                  required
                  placeholder="https://github.com/owner/repo"
                  value={url}
                  {...(urlError && { error: urlError })}
                  onChange={(event) => setUrl(event.target.value)}
                />
                <Input
                  disabled={pending}
                  label={labels.branch}
                  required={false}
                  placeholder={labels.branchPlaceholder}
                  value={branch}
                  onChange={(event) => setBranch(event.target.value)}
                />
              </>
            )}
            <Input
              disabled={pending}
              label={labels.name}
              data-artifacts-focus=""
              required
              autoComplete="off"
              spellCheck={false}
              placeholder="my-repo"
              maxLength={NAME_MAX_LENGTH}
              value={name}
              {...(nameError && { error: nameError })}
              onChange={(event) => setName(event.target.value)}
            />
            <Input
              disabled={pending}
              label={labels.description}
              required={false}
              maxLength={DESCRIPTION_MAX_LENGTH}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
            {error && (
              <Banner
                variant="error"
                title={
                  mode === "import" ? labels.importFailed : labels.createFailed
                }
                description={error}
              />
            )}
          </form>
        </LayerDialog.Body>
        <LayerDialog.Actions dismissLabel={labels.cancel}>
          <LayerDialog.Action
            type="submit"
            form={formId}
            loading={pending}
            disabled={!canSubmit}
          >
            {title}
          </LayerDialog.Action>
        </LayerDialog.Actions>
      </LayerDialog.Content>
    </LayerDialog>
  );
}
