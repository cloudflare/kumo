import { ArtifactsEmpty, ArtifactsErrorState } from "./artifacts-shared";
import {
  WarningIcon,
  ArrowClockwiseIcon,
  CheckIcon,
  CopyIcon,
  DotsThreeVerticalIcon,
  DownloadSimpleIcon,
  GitForkIcon,
  LockSimpleIcon,
  TerminalIcon,
  TrashIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactElement,
  type RefObject,
} from "react";
import { Banner } from "../../components/banner";
import { Button, type ButtonProps } from "../../components/button";
import { ClipboardText } from "../../components/clipboard-text";
import { DropdownMenu } from "../../components/dropdown";
import { Input } from "../../components/input";
import { LayerDialog } from "../../components/layer-dialog";
import { Loader } from "../../components/loader";
import { Popover } from "../../components/popover";
import { cn } from "../../utils/cn";
import { useActionLifetime, useArtifactsView } from "./artifacts-context";
import { toError } from "./artifacts-data";
import {
  canDownload,
  FileDetails,
  useDisplayedFilePath,
  useFileView,
} from "./artifacts-files";
import {
  ArtifactsFileLabel,
  SHEET_ROW_CLASSES,
  useCopyText,
} from "./artifacts-shared";
import type {
  ArtifactsNewToken,
  ArtifactsRepo,
  ArtifactsTokenScope,
} from "./artifacts-types";
import {
  baseName,
  downloadFile,
  defaultCloneCommands,
  httpsRemote,
  NAME_MAX_LENGTH,
  NAME_PATTERN,
  quotaErrorMessage,
} from "./artifacts-utils";

/** Kumo Button props the action parts pass to their trigger. */
export type ArtifactsActionButtonProps = Pick<
  ButtonProps,
  "variant" | "size" | "className"
> & {
  /** The trigger's text. */
  label?: string;
};

/** Fork, as a button that opens a dialog asking for the new name. Calls `onForkRepo`, then opens the fork. */
export function ArtifactsForkButton({
  variant,
  size = "sm",
  className,
  label,
}: ArtifactsActionButtonProps) {
  const { location, props, labels } = useArtifactsView();
  const [open, setOpen] = useState(false);
  if (!props.onForkRepo || !location) return null;
  return (
    <>
      <Button
        size={size}
        {...(variant && { variant })}
        className={cn(className)}
        icon={<GitForkIcon />}
        onClick={() => setOpen(true)}
      >
        {label ?? labels.fork}
      </Button>
      <ForkDialog open={open} onOpenChange={setOpen} />
    </>
  );
}

/** Delete, as a button that opens a dialog asking to confirm. Calls `onDeleteRepo`, then goes back to the list. */
export function ArtifactsDeleteButton({
  variant = "secondary-destructive",
  size = "sm",
  className,
  label,
}: ArtifactsActionButtonProps) {
  const { location, props, labels } = useArtifactsView();
  const [open, setOpen] = useState(false);
  if (!props.onDeleteRepo || !location) return null;
  return (
    <>
      <Button
        size={size}
        {...(variant && { variant })}
        className={cn(className)}
        icon={<TrashIcon />}
        {...(label
          ? { children: label }
          : {
              shape: "square" as const,
              "aria-label": labels.deleteLabel(location.repo),
            })}
        onClick={() => setOpen(true)}
      />
      <DeleteDialog open={open} onOpenChange={setOpen} />
    </>
  );
}

// Let the same container query size the controls and choose their interaction.
// clientWidth rounds fractional widths and can disagree with CSS near 640px.
const ACTION_LAYOUT =
  "@max-[640px]/artifacts:[--artifacts-compact:1] @min-[640px]/artifacts:[--artifacts-compact:0]";

function isCompact(trigger: HTMLElement | null) {
  if (trigger) {
    const compact = getComputedStyle(trigger)
      .getPropertyValue("--artifacts-compact")
      .trim();
    if (compact) return compact === "1";
  }
  // Standalone controls outside an Artifacts container follow the viewport.
  return (
    typeof window.matchMedia === "function" &&
    !window.matchMedia("(min-width: 640px)").matches
  );
}

type RepoDialog = "actions" | "clone" | "fork" | "delete";

/**
 * The ⋮ menu: Fork and Delete (with `onForkRepo`, `onDeleteRepo`), each
 * opening a dialog. Below 640px the same button opens an action sheet instead:
 * Clone (with `onCreateToken`), Fork and Tokens, then the open file’s
 * alternate view, Copy path and Download, then Delete.
 */
export function ArtifactsRepoMenu({ className }: { className?: string }) {
  const {
    location,
    props,
    labels,
    queries,
    toolbarMode,
    repoState,
    navigate,
    canClone,
  } = useArtifactsView();
  const path = useDisplayedFilePath();
  const [menuOpen, setMenuOpen] = useState(false);
  const [dialog, setDialog] = useState<RepoDialog | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const mobile = toolbarMode === "mobile";
  // Portaled actions can outlive a hidden trigger when a panel is resized.
  useEffect(() => {
    if (mobile) setMenuOpen(false);
    else setDialog((current) => (current === "actions" ? null : current));
  }, [mobile]);
  if (!location) return null;
  const hasClone = !repoState.isEmptyRepo && canClone;
  const hasDesktopActions = Boolean(
    props.onForkRepo ||
    props.onDeleteRepo ||
    (repoState.isEmptyRepo && props.tokens),
  );
  const hasOpenFile = Boolean(path && queries.file?.data);
  const hasPhoneActions =
    hasDesktopActions || hasClone || Boolean(props.tokens) || hasOpenFile;
  if (!hasPhoneActions) return null;
  const onOpenChange = (open: boolean) => !open && setDialog(null);
  return (
    <>
      <DropdownMenu
        open={menuOpen}
        onOpenChange={(open) => {
          if (open && isCompact(trigger.current)) setDialog("actions");
          else setMenuOpen(open);
        }}
      >
        <DropdownMenu.Trigger
          render={
            <Button
              ref={trigger}
              size="sm"
              shape="square"
              variant="ghost"
              // A thumb-sized target on phones; Button has no per-breakpoint size.
              className={cn(
                ACTION_LAYOUT,
                !hasDesktopActions && "@min-[640px]/artifacts:hidden",
                "@max-[640px]/artifacts:size-10",
                className,
              )}
              // The same 20px as the back arrow beside it on phones.
              icon={
                <DotsThreeVerticalIcon
                  weight="bold"
                  className="@max-[640px]/artifacts:size-5"
                />
              }
              aria-label={labels.repositoryActions}
              title={labels.repositoryActions}
            />
          }
        />
        <DropdownMenu.Content>
          {repoState.isEmptyRepo && props.tokens && (
            <DropdownMenu.Item
              icon={LockSimpleIcon}
              onClick={() => navigate({ ...location, tab: "tokens" })}
            >
              {labels.tokens}
            </DropdownMenu.Item>
          )}
          {props.onForkRepo && (
            <DropdownMenu.Item
              icon={GitForkIcon}
              onClick={() => setDialog("fork")}
            >
              {labels.fork}
            </DropdownMenu.Item>
          )}
          {props.onDeleteRepo && (
            <DropdownMenu.Item
              icon={TrashIcon}
              variant="danger"
              onClick={() => setDialog("delete")}
            >
              {labels.delete}
            </DropdownMenu.Item>
          )}
        </DropdownMenu.Content>
      </DropdownMenu>
      <LayerDialog open={dialog === "actions"} onOpenChange={onOpenChange}>
        {/* During a handoff the next dialog owns focus, including through the exit animation. */}
        <LayerDialog.Content
          finalFocus={dialog && dialog !== "actions" ? false : trigger}
        >
          <LayerDialog.Title>{labels.repositoryActions}</LayerDialog.Title>
          <LayerDialog.Body>
            <RepoActionRows choose={setDialog} />
          </LayerDialog.Body>
        </LayerDialog.Content>
      </LayerDialog>
      {hasClone && (
        <CloneSheet
          open={dialog === "clone"}
          onOpenChange={onOpenChange}
          finalFocus={trigger}
        />
      )}
      {props.onForkRepo && (
        <ForkDialog
          open={dialog === "fork"}
          onOpenChange={onOpenChange}
          finalFocus={trigger}
        />
      )}
      {props.onDeleteRepo && (
        <DeleteDialog
          open={dialog === "delete"}
          onOpenChange={onOpenChange}
          finalFocus={trigger}
        />
      )}
    </>
  );
}

/** One row of the phone action sheet. */
export function SheetAction({
  icon: Icon,
  label,
  hint,
  danger,
  disabled,
  onClick,
}: {
  icon: typeof TerminalIcon;
  label: string;
  hint?: string;
  danger?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        disabled={disabled}
        onClick={onClick}
        className={cn(
          SHEET_ROW_CLASSES,
          "disabled:cursor-default disabled:opacity-50",
          danger && "text-kumo-danger",
        )}
      >
        <Icon
          aria-hidden
          className={cn(
            "size-5 shrink-0",
            danger ? "text-kumo-danger" : "text-kumo-subtle",
          )}
        />
        <span className="grid min-w-0 flex-1">
          <span className="truncate">{label}</span>
          {hint && (
            <ArtifactsFileLabel
              name={hint}
              className="text-sm text-kumo-subtle"
            />
          )}
        </span>
      </button>
    </li>
  );
}

/** The action sheet's rows, grouped: the repository, the open file, then Delete on its own. */
function RepoActionRows({
  choose,
}: {
  choose: (next: RepoDialog | null) => void;
}) {
  const {
    queries,
    location,
    props,
    labels,
    navigate,
    repoState: { isEmptyRepo: emptyRepo },
    canClone: cloneAllowed,
  } = useArtifactsView();
  const path = useDisplayedFilePath();
  const { data: file, alternate } = useFileView(path);
  const { copy, copied, fallback } = useCopyText(path ?? "");
  if (!location) return null;
  const groups: ReactElement[] = [];
  const canClone = !emptyRepo && cloneAllowed;
  if (canClone || props.onForkRepo || Boolean(props.tokens)) {
    groups.push(
      <ul key="repo" className="m-0 list-none p-0">
        {canClone && (
          <SheetAction
            icon={TerminalIcon}
            label={labels.clone}
            disabled={!queries.repo?.data}
            onClick={() => choose("clone")}
          />
        )}
        {props.onForkRepo && (
          <SheetAction
            icon={GitForkIcon}
            label={labels.fork}
            onClick={() => choose("fork")}
          />
        )}
        {Boolean(props.tokens) && (
          <SheetAction
            icon={LockSimpleIcon}
            label={labels.tokens}
            onClick={() => {
              choose(null);
              navigate(
                { repo: location.repo, ref: location.ref, tab: "tokens" },
                { focus: false },
              );
            }}
          />
        )}
      </ul>,
    );
  }
  if (file) {
    groups.push(
      <ul
        key="file"
        className="m-0 min-w-0 list-none p-0 [contain:inline-size]"
      >
        <li className="grid min-w-0 gap-0.5 py-1 text-xs text-kumo-subtle">
          <ArtifactsFileLabel
            name={baseName(file.path)}
            className="font-medium"
          />
          <span>
            <FileDetails file={file} />
          </span>
        </li>
        {alternate && (
          <SheetAction
            icon={alternate.icon}
            label={alternate.label}
            onClick={() => {
              choose(null);
              alternate.onClick();
            }}
          />
        )}
        <SheetAction
          icon={copied ? CheckIcon : CopyIcon}
          label={copied ? labels.copied : labels.copyPath}
          hint={file.path}
          onClick={copy}
        />
        {canDownload(file) && (
          <SheetAction
            icon={DownloadSimpleIcon}
            label={labels.download}
            onClick={() => downloadFile(file)}
          />
        )}
      </ul>,
    );
  }
  if (props.onDeleteRepo) {
    groups.push(
      <ul key="delete" className="m-0 list-none p-0">
        <SheetAction
          icon={TrashIcon}
          label={labels.deleteRepository}
          danger
          onClick={() => choose("delete")}
        />
      </ul>,
    );
  }
  return (
    <>
      {fallback}
      {groups.map((group, index) => (
        <div key={group.key}>
          {index > 0 && <LayerDialog.Separator />}
          {group}
        </div>
      ))}
    </>
  );
}

function cloneScope(allowWriteTokens?: boolean): ArtifactsTokenScope {
  return allowWriteTokens ? "write" : "read";
}

/** Clone in a LayerDialog: a bottom sheet on phones. */
function CloneSheet({ open, onOpenChange, finalFocus }: ActionDialogProps) {
  const { location, labels, props } = useArtifactsView();
  return (
    <LayerDialog open={open} onOpenChange={onOpenChange}>
      <LayerDialog.Content finalFocus={finalFocus}>
        <LayerDialog.Title>
          {labels.cloneTitle(location?.repo ?? "")}
        </LayerDialog.Title>
        <LayerDialog.Description>
          <span className="block text-pretty">
            {labels.cloneDescription(cloneScope(props.allowWriteTokens))}
          </span>
        </LayerDialog.Description>
        <LayerDialog.Body>
          <div className="grid gap-3.5 text-pretty">
            {open && <CloneBody size="lg" />}
          </div>
        </LayerDialog.Body>
      </LayerDialog.Content>
    </LayerDialog>
  );
}

interface ActionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Where focus goes on close. The menu passes its trigger, since the item that opened the dialog is gone. */
  finalFocus?: RefObject<HTMLElement | null>;
}

/** Ask for the new name and restore the suggestion when the dialog closes. */
function ForkDialog({ open, onOpenChange, finalFocus }: ActionDialogProps) {
  const { location, props, labels, navigate, target } = useArtifactsView();
  const active = useActionLifetime();
  const formId = useId();
  const source = location?.repo ?? "";
  const suggestion = `${source.slice(0, NAME_MAX_LENGTH - "-fork".length)}-fork`;
  const [name, setName] = useState(suggestion);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const valid = NAME_PATTERN.test(name.trim());
  const nameError = name.trim() && !valid ? labels.nameRule : undefined;

  const close = () => {
    setName(suggestion);
    setError(undefined);
    onOpenChange(false);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!valid || pending || !props.onForkRepo || !target) return;
    setPending(true);
    setError(undefined);
    try {
      const fork = await props.onForkRepo(name.trim(), target);
      if (!active.current) return;
      close();
      navigate({ repo: fork.name });
    } catch (cause) {
      if (!active.current) return;
      setError(quotaErrorMessage(toError(cause)) ?? labels.somethingWentWrong);
    } finally {
      if (active.current) setPending(false);
    }
  };

  return (
    <LayerDialog
      open={open}
      dismissDisabled={pending}
      onOpenChange={(next) => !next && close()}
    >
      <LayerDialog.Content size="sm" finalFocus={finalFocus}>
        <LayerDialog.Title>
          <span className="line-clamp-2 wrap-anywhere">
            {labels.forkTitle(source)}
          </span>
        </LayerDialog.Title>
        <LayerDialog.Body>
          <form
            id={formId}
            className="grid gap-4 text-pretty"
            onSubmit={submit}
          >
            <Input
              label={labels.forkName}
              maxLength={NAME_MAX_LENGTH}
              required
              spellCheck={false}
              disabled={pending}
              value={name}
              {...(nameError && { error: nameError })}
              onChange={(event) => setName(event.target.value)}
            />
            {error && (
              <Banner
                variant="error"
                title={labels.forkFailed}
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
            disabled={!valid || pending}
          >
            {labels.forkRepository}
          </LayerDialog.Action>
        </LayerDialog.Actions>
      </LayerDialog.Content>
    </LayerDialog>
  );
}

/** Confirm the name while retaining the full target for deletion. Outside clicks cannot dismiss the alert. */
function DeleteDialog({ open, onOpenChange, finalFocus }: ActionDialogProps) {
  const { location, props, labels, navigate, target } = useArtifactsView();
  const active = useActionLifetime();
  const formId = useId();
  const [confirmationInput, setConfirmationInput] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const name = location?.repo ?? "";
  const { copy, copied, resetCopy, fallback } = useCopyText(name);
  const isConfirmed = confirmationInput === name && name.length > 0;

  const reset = () => {
    setConfirmationInput("");
    resetCopy();
    setError(undefined);
  };

  const remove = async (event: FormEvent) => {
    event.preventDefault();
    if (!isConfirmed || pending || !props.onDeleteRepo || !target) return;
    setPending(true);
    setError(undefined);
    try {
      await props.onDeleteRepo(name, target);
      if (!active.current) return;
      reset();
      onOpenChange(false);
      navigate(null);
    } catch (cause) {
      if (!active.current) return;
      setError(quotaErrorMessage(toError(cause)) ?? labels.somethingWentWrong);
    } finally {
      if (active.current) setPending(false);
    }
  };

  return (
    <LayerDialog.Alert
      open={open}
      dismissDisabled={pending}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
    >
      <LayerDialog.Content size="sm" finalFocus={finalFocus}>
        <LayerDialog.Title>{labels.deleteRepository}</LayerDialog.Title>
        <LayerDialog.Description>
          <span className="block text-pretty">{labels.deleteDescription}</span>
        </LayerDialog.Description>
        <LayerDialog.Body>
          {fallback}
          <form
            id={formId}
            onSubmit={remove}
            className="grid min-w-0 gap-3 text-pretty"
          >
            {error && (
              <Banner
                icon={<WarningCircleIcon />}
                variant="error"
                title={labels.deleteFailed}
                description={error}
              />
            )}
            <button
              type="button"
              className="flex w-full min-w-0 cursor-pointer items-start gap-2 rounded-md bg-kumo-tint p-2 text-left font-mono text-sm hover:bg-kumo-fill"
              onClick={copy}
              disabled={pending}
              aria-label={labels.copyToClipboard(name)}
            >
              <span className="min-w-0 flex-1 break-all">{name}</span>
              {copied ? (
                <CheckIcon
                  size={16}
                  weight="bold"
                  className="mt-0.5 shrink-0"
                />
              ) : (
                <CopyIcon
                  size={16}
                  className="mt-0.5 shrink-0 text-kumo-subtle group-hover:text-kumo-default"
                />
              )}
            </button>
            <Input
              label={labels.deleteConfirmLabel}
              value={confirmationInput}
              onChange={(event) => setConfirmationInput(event.target.value)}
              disabled={pending}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              className="w-full"
            />
          </form>
        </LayerDialog.Body>
        <LayerDialog.Actions dismissLabel={labels.cancel}>
          <LayerDialog.Action
            type="submit"
            form={formId}
            variant="destructive"
            disabled={!isConfirmed || pending}
            loading={pending}
          >
            {labels.deleteRepository}
          </LayerDialog.Action>
        </LayerDialog.Actions>
      </LayerDialog.Content>
    </LayerDialog.Alert>
  );
}

// =============================================================================
// CloneButton: Primary CTA ("Copy clone command") + Kumo ClipboardText Git URL
// =============================================================================

const COPIED_RESET_MS = 2500;

function ClonePanel({
  repo,
  size = "base",
}: {
  repo: ArtifactsRepo;
  size?: "base" | "lg";
}) {
  const { queries, props, labels, target, namespace } = useArtifactsView();
  const { onCreateToken, allowWriteTokens } = props;
  const active = useActionLifetime();
  const [token, setToken] = useState<ArtifactsNewToken>();
  const [minting, setMinting] = useState(false);
  const [tokenError, setTokenError] = useState<string>();
  const [copiedText, setCopiedText] = useState<string>();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const remote = httpsRemote(repo.remote);

  if (!remote) {
    return (
      <ArtifactsEmpty
        className="text-center"
        icon={<WarningIcon size={32} aria-hidden />}
        title={labels.noRemote}
        description={labels.noRemoteDescription}
      />
    );
  }

  const activeScope = cloneScope(allowWriteTokens);

  const copyWithToken = async () => {
    if (minting || !onCreateToken || !target) return;
    let minted: ArtifactsNewToken | undefined =
      token?.scope === activeScope && Date.parse(token.expires_at) > Date.now()
        ? token
        : undefined;
    setTokenError(undefined);
    if (!minted) setMinting(true);

    const getCommand = async () => {
      if (!minted) {
        const created = await onCreateToken(activeScope, target);
        if (
          !active.current ||
          created.scope !== activeScope ||
          !(Date.parse(created.expires_at) > Date.now())
        ) {
          throw new Error(labels.tokenFailed);
        }
        void queries.tokens?.refetch?.();
        minted = created;
        setToken(created);
      }
      const input = {
        repo,
        remote,
        namespace: namespace ?? undefined,
        token: minted,
      };
      return defaultCloneCommands(input).git;
    };

    try {
      const clipboard = navigator.clipboard;
      if (
        !clipboard ||
        (typeof clipboard.writeText !== "function" &&
          (typeof ClipboardItem !== "function" ||
            typeof clipboard.write !== "function"))
      ) {
        setTokenError(labels.cloneCopyFailed);
        return;
      }
      if (
        !minted &&
        typeof ClipboardItem === "function" &&
        typeof clipboard?.write === "function"
      ) {
        // Start the clipboard write inside the click gesture so Safari accepts an async mint.
        const commandPromise = getCommand();
        const item = new ClipboardItem({
          "text/plain": commandPromise.then(
            (text) => new Blob([text], { type: "text/plain" }),
          ),
        });
        try {
          await clipboard.write([item]);
          await commandPromise;
        } catch (cause) {
          const command = await commandPromise;
          await clipboard.writeText(command).catch(() => {
            throw cause;
          });
        }
      } else {
        const command = await getCommand();
        await clipboard.writeText(command);
      }
      if (active.current && minted) {
        const time = new Date(minted.expires_at).toLocaleTimeString([], {
          hour: "numeric",
          minute: "2-digit",
        });
        setCopiedText(labels.copiedUntil(time));
        clearTimeout(timer.current);
        timer.current = setTimeout(
          () => setCopiedText(undefined),
          COPIED_RESET_MS,
        );
      }
    } catch (cause) {
      setCopiedText(undefined);
      setTokenError(
        minted
          ? labels.cloneCopyFailed
          : (quotaErrorMessage(toError(cause)) ?? labels.tokenFailed),
      );
    } finally {
      setMinting(false);
    }
  };

  return (
    <>
      <div className="relative">
        <Button
          variant="primary"
          size={size}
          className={cn(
            "w-full justify-center transition-opacity duration-150 motion-reduce:transition-none",
            copiedText && "opacity-0",
          )}
          loading={minting}
          icon={tokenError ? <ArrowClockwiseIcon /> : <CopyIcon />}
          onClick={() => {
            void copyWithToken();
          }}
        >
          {tokenError ? labels.tryAgain : labels.copyCloneCommand}
        </Button>
        <output
          aria-live="polite"
          className={
            copiedText
              ? "pointer-events-none absolute inset-0 flex items-center justify-center gap-1.5 rounded-lg border border-kumo-success/30 bg-kumo-success-tint px-3 text-sm font-medium text-kumo-success"
              : "sr-only"
          }
        >
          {copiedText && (
            <CheckIcon aria-hidden="true" className="size-4 shrink-0" />
          )}
          {copiedText ?? ""}
        </output>
      </div>

      {tokenError && (
        <Banner
          role="alert"
          variant="error"
          size="sm"
          icon={<WarningCircleIcon size={16} />}
          description={tokenError}
        />
      )}

      <div className="grid gap-1.5">
        <span className="text-xs font-medium text-kumo-subtle">
          {labels.gitUrl}
        </span>
        <ClipboardText
          text={remote}
          size={size}
          className="w-full"
          labels={{ copyAction: labels.copyRow(labels.gitUrl) }}
        />
      </div>
    </>
  );
}

export interface ArtifactsCloneButtonProps extends ArtifactsActionButtonProps {
  /** Below 640px, render as an icon-only button with `aria-label`. Used in `RepoHeader`. */
  compactOnPhone?: boolean;
}

/**
 * Clone, in a popover without an arrow (a LayerDialog in compact layouts): primary
 * "Copy clone command" CTA that mints a short-lived token lazily on click,
 * followed by Kumo's `ClipboardText` for the Git URL. Hidden when
 * `onCreateToken` is not provided.
 */
export function ArtifactsCloneButton({
  variant = "primary",
  size = "sm",
  className,
  label,
  compactOnPhone = false,
}: ArtifactsCloneButtonProps) {
  const { queries, location, props, canClone, labels, repoState } =
    useArtifactsView();
  const [popover, setPopover] = useState(false);
  const [sheet, setSheet] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  if (!location || !canClone) return null;
  const repo = queries.repo;
  const text = label ?? labels.clone;
  if (repoState.isEmptyRepo)
    return (
      <>
        <Button
          ref={trigger}
          variant="primary"
          size={size}
          icon={<TerminalIcon aria-hidden />}
          onClick={() => setSheet(true)}
        >
          {text}
        </Button>
        <CloneSheet open={sheet} onOpenChange={setSheet} finalFocus={trigger} />
      </>
    );

  return (
    <>
      <Popover.Root
        open={popover}
        onOpenChange={(open) => {
          // Compact layouts use LayerDialog instead.
          if (open && isCompact(trigger.current)) setSheet(true);
          else setPopover(open);
        }}
      >
        <Popover.Trigger
          render={
            <Button
              ref={trigger}
              variant={variant}
              size={size}
              className={cn(
                ACTION_LAYOUT,
                // A thumb-sized icon-only target on phones; Button has no per-breakpoint size.
                compactOnPhone &&
                  "@max-[640px]/artifacts:size-10 @max-[640px]/artifacts:px-0",
                className,
              )}
              icon={
                <TerminalIcon
                  className={
                    compactOnPhone ? "@max-[640px]/artifacts:size-5" : undefined
                  }
                />
              }
              aria-label={compactOnPhone ? text : undefined}
              disabled={!repo?.data}
            />
          }
        >
          <span
            className={
              compactOnPhone ? "@max-[640px]/artifacts:sr-only" : undefined
            }
          >
            {text}
          </span>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner side="bottom" align="end" sideOffset={6}>
            <Popover.Popup className="grid w-[min(22rem,calc(100vw-2rem))] gap-3 p-4 text-pretty">
              <div className="grid gap-0.5">
                <Popover.Title className="m-0 text-sm leading-5 font-semibold text-kumo-default">
                  {labels.cloneTitle(location.repo)}
                </Popover.Title>
                <Popover.Description className="m-0 text-xs leading-4 text-kumo-subtle">
                  {labels.cloneDescription(cloneScope(props.allowWriteTokens))}
                </Popover.Description>
              </div>
              {popover && <CloneBody />}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
      <CloneSheet open={sheet} onOpenChange={setSheet} finalFocus={trigger} />
    </>
  );
}

/** The clone panel once the repository has loaded. */
function CloneBody({ size = "base" }: { size?: "base" | "lg" }) {
  const { queries, props, labels } = useArtifactsView();
  const repo = queries.repo;
  return repo?.data ? (
    // The root scopes us to a target. A new remote or permission also invalidates the command.
    <ClonePanel
      key={JSON.stringify([repo.data.remote, !!props.allowWriteTokens])}
      repo={repo.data}
      size={size}
    />
  ) : repo?.error ? (
    <ArtifactsErrorState
      title={labels.loadRepositoriesFailed}
      error={repo.error}
      onRetry={repo.refetch}
    />
  ) : (
    <Loader />
  );
}
