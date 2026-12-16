import {
  DotsThreeVerticalIcon,
  LockSimpleIcon,
  ProhibitIcon,
} from "@phosphor-icons/react";
import { useMemo, useRef, useState } from "react";
import { Badge } from "../../components/badge";
import { Button } from "../../components/button";
import { LayerDialog } from "../../components/layer-dialog";
import { cn } from "../../utils/cn";
import { SheetAction } from "./artifacts-actions";
import { useArrivalFocus, useArtifactsView } from "./artifacts-context";
import { toError } from "./artifacts-data";
import { useLabels } from "./artifacts-labels";
import {
  ArtifactsEmpty,
  ArtifactsErrorBanner,
  ArtifactsSkeletonRows,
  ArtifactsSkeletonShape,
  ArtifactsSkeletonText,
  LIST_CLASSES,
  resourceState,
  ROW_CLASSES,
  SKELETON_WIDTHS,
  staleError,
  statusOf,
} from "./artifacts-shared";
import type { ArtifactsError, ArtifactsToken } from "./artifacts-types";

const TOKEN_ROW = cn(
  ROW_CLASSES,
  "@max-[360px]/artifacts:gap-1 @max-[360px]/artifacts:pr-2",
);

function tokenTime(value: string) {
  return new Date(value).toLocaleString([], {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

const STATE_BADGE = {
  active: "success",
  expired: "warning",
  revoked: "error",
} as const;

/** The public ID leads on phones and sits beside the metadata on desktop. */
function TokenSummary({ token }: { token: ArtifactsToken }) {
  const labels = useLabels();
  const scope = labels.tokenScope(token.scope);
  const created = labels.created(labels.timeAgo(Date.parse(token.created_at)));
  const expiry =
    token.state === "revoked"
      ? null
      : token.state === "expired"
        ? labels.expired(labels.timeAgo(Date.parse(token.expires_at)))
        : labels.expires(tokenTime(token.expires_at));

  return (
    <span className="grid min-w-0 flex-1 items-center gap-x-2 gap-y-0.5 @min-[640px]/artifacts:grid-cols-[minmax(0,1fr)_auto]">
      <span className="flex min-w-0 items-center gap-2 @min-[640px]/artifacts:contents">
        <span
          className="min-w-0 font-mono font-medium wrap-anywhere @min-[640px]/artifacts:col-start-2 @min-[640px]/artifacts:row-span-2 @min-[640px]/artifacts:row-start-1 @min-[640px]/artifacts:max-w-40 @min-[640px]/artifacts:text-xs @min-[640px]/artifacts:font-normal @min-[640px]/artifacts:text-kumo-subtle"
          title={token.id}
        >
          {token.id}
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <span className="hidden font-medium @min-[640px]/artifacts:inline">
            {scope}
          </span>
          <Badge variant={STATE_BADGE[token.state]}>
            {labels.tokenState[token.state]}
          </Badge>
        </span>
      </span>
      <span
        className="min-w-0 text-xs text-pretty text-kumo-subtle @min-[640px]/artifacts:truncate"
        suppressHydrationWarning
      >
        <span className="@min-[640px]/artifacts:hidden">
          {scope} · {expiry ?? created}
        </span>
        <span className="hidden @min-[640px]/artifacts:inline">
          {created} · {expiry ?? labels.tokenState.revoked}
        </span>
      </span>
    </span>
  );
}

/** Match the two-line row and its action while the list loads. */
function TokenRowSkeleton(index: number) {
  const delay = index * 0.08;
  return (
    <div className={TOKEN_ROW}>
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="flex items-center gap-2">
          <ArtifactsSkeletonText
            width={100}
            delay={delay}
            className="w-24 @max-[640px]/artifacts:w-32"
          />
          <ArtifactsSkeletonShape
            className="h-5 w-12 rounded-full"
            delay={delay}
          />
        </span>
        <ArtifactsSkeletonText
          size="xs"
          width={SKELETON_WIDTHS[index]!}
          delay={delay}
        />
      </span>
      <ArtifactsSkeletonText
        size="xs"
        width={100}
        delay={delay}
        className="hidden w-28 shrink-0 @min-[640px]/artifacts:flex"
      />
      <ArtifactsSkeletonShape
        className="ml-auto h-6.5 w-16 rounded-md @max-[640px]/artifacts:size-10"
        delay={delay}
      />
    </div>
  );
}

export type ArtifactsTokensProps = { className?: string };

/**
 * All repository tokens, active first and newest first within each group.
 * Only active tokens offer Revoke when the root has `onRevokeToken`.
 * Reads `tokens`. The block never shows a token's secret here.
 */
export function ArtifactsTokens({ className }: ArtifactsTokensProps) {
  const { queries, props, labels, location } = useArtifactsView();
  const { onRevokeToken } = props;
  const { tokens } = queries;
  const [confirming, setConfirming] = useState<string | null>(null);
  const [sheetId, setSheetId] = useState<string | null>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const container = useRef<HTMLDivElement>(null);
  const selected =
    onRevokeToken &&
    tokens?.data?.find(
      (token) => token.id === sheetId && token.state === "active",
    );
  const pending = Boolean(tokens?.revoking);
  const confirmation = tokens?.revoking ?? confirming;
  const [failure, setFailure] = useState<ArtifactsError | null>(null);
  const status = statusOf(tokens, (list) => list.length === 0);
  const focus = useArrivalFocus(status !== "loading" || !props.tokens);

  const sortedTokens = useMemo(() => {
    const rows = [...(tokens?.data ?? [])];
    rows.sort((a, b) => {
      const aActive = a.state === "active";
      const bActive = b.state === "active";
      if (aActive !== bActive) return aActive ? -1 : 1;
      return Date.parse(b.created_at) - Date.parse(a.created_at);
    });
    return rows;
  }, [tokens?.data]);

  const closeSheet = () => {
    setSheetId(null);
    setConfirming(null);
    setFailure(null);
  };

  const revoke = async (id: string) => {
    if (pending || !tokens) return;
    setFailure(null);
    try {
      await tokens.revoke(id);
      closeSheet();
    } catch (cause) {
      setFailure(toError(cause));
    }
  };

  let body = resourceState(tokens, {
    title: labels.loadTokensFailed,
    skeleton: <ArtifactsSkeletonRows count={3} row={TokenRowSkeleton} />,
  });
  if (!body && tokens?.data) {
    body = (
      <>
        {staleError(tokens, labels.loadTokensFailed)}
        {failure && !selected && (
          <ArtifactsErrorBanner title={labels.revokeFailed} error={failure} />
        )}
        {sortedTokens.length === 0 ? (
          <ArtifactsEmpty
            icon={<LockSimpleIcon size={32} />}
            title={labels.noTokens}
            description={labels.noTokensHint}
          />
        ) : (
          <ul className={LIST_CLASSES}>
            {sortedTokens.map((token) => (
              <li key={token.id}>
                <div className={TOKEN_ROW} data-state={token.state}>
                  <TokenSummary token={token} />
                  {token.state === "active" && onRevokeToken && (
                    <>
                      <Button
                        type="button"
                        size="lg"
                        shape="square"
                        variant="ghost"
                        className="size-10 shrink-0 @min-[640px]/artifacts:hidden"
                        icon={
                          <DotsThreeVerticalIcon
                            weight="bold"
                            className="size-5"
                          />
                        }
                        aria-label={labels.tokenActionsFor(token.id)}
                        aria-haspopup="dialog"
                        disabled={pending}
                        onClick={(event) => {
                          trigger.current = event.currentTarget;
                          setFailure(null);
                          setConfirming(null);
                          setSheetId(token.id);
                        }}
                      />
                      <span className="ml-auto hidden shrink-0 items-center gap-1.5 @min-[640px]/artifacts:flex">
                        <Button
                          type="button"
                          size="sm"
                          aria-label={
                            confirmation === token.id
                              ? labels.keep
                              : labels.revokeTokenFor(token.id)
                          }
                          disabled={pending}
                          onClick={() => {
                            setFailure(null);
                            setConfirming(
                              confirmation === token.id ? null : token.id,
                            );
                          }}
                        >
                          {confirmation === token.id
                            ? labels.keep
                            : labels.revoke}
                        </Button>
                        {confirmation === token.id && (
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            aria-label={labels.revokeTokenFor(token.id)}
                            loading={pending}
                            onClick={() => void revoke(token.id)}
                          >
                            {labels.revokeToken}
                          </Button>
                        )}
                      </span>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </>
    );
  }

  return (
    <div
      {...focus}
      ref={container}
      data-artifacts-part="tokens"
      data-status={status}
      className={cn("outline-none", className)}
    >
      {body}
      <LayerDialog
        open={Boolean(selected)}
        dismissDisabled={pending}
        onOpenChange={(open) => {
          if (!open) closeSheet();
        }}
      >
        <LayerDialog.Content
          finalFocus={() =>
            trigger.current?.getClientRects().length
              ? trigger.current
              : container.current
          }
        >
          <LayerDialog.Title>
            {confirmation ? labels.revokeTokenTitle : labels.tokenActions}
          </LayerDialog.Title>
          <LayerDialog.Description>
            <span className="block text-pretty wrap-anywhere">
              {location?.repo}
            </span>
          </LayerDialog.Description>
          <LayerDialog.Body>
            {selected && (
              <>
                <div className="grid gap-1 text-sm text-pretty text-kumo-subtle">
                  <span className="font-mono wrap-anywhere text-kumo-default">
                    {selected.id}
                  </span>
                  <span>
                    {labels.tokenScope(selected.scope)} ·{" "}
                    {labels.tokenState[selected.state]}
                  </span>
                  <span>{labels.created(tokenTime(selected.created_at))}</span>
                  <span>{labels.expires(tokenTime(selected.expires_at))}</span>
                </div>
                {confirmation ? (
                  <p
                    aria-live="polite"
                    className="mt-3 mb-0 text-sm text-pretty"
                  >
                    {labels.revokeTokenHint}
                  </p>
                ) : (
                  <>
                    <LayerDialog.Separator />
                    <ul className="m-0 list-none p-0">
                      <SheetAction
                        icon={ProhibitIcon}
                        label={labels.revokeToken}
                        danger
                        onClick={() => setConfirming(selected.id)}
                      />
                    </ul>
                  </>
                )}
                {failure && (
                  <ArtifactsErrorBanner
                    title={labels.revokeFailed}
                    error={failure}
                  />
                )}
              </>
            )}
          </LayerDialog.Body>
          {selected && confirmation && (
            <LayerDialog.Actions dismissLabel={labels.keep}>
              <LayerDialog.Action
                variant="destructive"
                loading={pending}
                aria-label={labels.revokeTokenFor(selected.id)}
                onClick={() => void revoke(selected.id)}
              >
                {labels.revokeToken}
              </LayerDialog.Action>
            </LayerDialog.Actions>
          )}
        </LayerDialog.Content>
      </LayerDialog>
    </div>
  );
}
