import { useState } from "react";
import { FileIcon } from "@phosphor-icons/react";
import { Link, MiddleTruncation, Tooltip } from "@cloudflare/kumo";

const IDENTIFIERS = [
  {
    label: "Account ID",
    value: "f86b3f10-32e9-4db7-ae95-84a1b2c3d4e5",
    mono: true,
  },
  {
    label: "SHA-256",
    value: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    mono: true,
  },
  {
    label: "File path",
    value:
      "apps/dashboard/src/components/settings/billing/invoice-history-table.tsx",
    mono: false,
  },
  {
    label: "Hostname",
    value: "very-long-subdomain.example-origin.example.com",
    mono: false,
  },
];

/** Truncates long IDs, hashes, file paths, and hostnames while keeping both ends readable. */
export function MiddleTruncationBasicDemo() {
  return (
    <dl className="grid w-full max-w-xs grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-4 gap-y-2.5 text-sm">
      {IDENTIFIERS.map((item) => (
        <div key={item.label} className="contents">
          <dt className="text-kumo-subtle">{item.label}</dt>
          <dd className="min-w-0">
            <MiddleTruncation
              className={
                item.mono ? "font-mono text-kumo-default" : "text-kumo-default"
              }
            >
              {item.value}
            </MiddleTruncation>
          </dd>
        </div>
      ))}
    </dl>
  );
}

const WIDTHS = [
  { label: "140px", width: 140 },
  { label: "220px", width: 220 },
  { label: "360px", width: 360 },
];

/** Adapts automatically to container width without a pre-paint script. */
export function MiddleTruncationWidthsDemo() {
  return (
    <div className="flex w-full flex-col gap-3">
      {WIDTHS.map(({ label, width }) => (
        <div key={label} className="flex items-center gap-3">
          <span className="w-12 shrink-0 font-mono text-xs text-kumo-subtle">
            {label}
          </span>
          <div
            style={{ width }}
            className="flex items-center gap-2 rounded-md bg-kumo-base px-2.5 py-1.5 ring ring-kumo-line"
          >
            <FileIcon className="size-4 shrink-0 text-kumo-subtle" />
            <MiddleTruncation className="text-sm text-kumo-default">
              quarterly-revenue-report-2026-final-approved.pdf
            </MiddleTruncation>
          </div>
        </div>
      ))}
    </div>
  );
}

const BRANCHES = ["main", "feature/eng-11204-middle-truncation-component"];

function BranchLink({ branch }: { branch: string }) {
  const [truncated, setTruncated] = useState(false);

  return (
    <Tooltip
      content={<span className="max-w-96 break-all">{branch}</span>}
      disabled={!truncated}
      render={
        <Link
          href="#custom-tooltip"
          className="inline-flex max-w-full min-w-0 font-mono text-sm"
        />
      }
    >
      <MiddleTruncation tooltip={false} onTruncatedChange={setTruncated}>
        {branch}
      </MiddleTruncation>
    </Tooltip>
  );
}

/** Delegate tooltip and focus to an interactive parent with `tooltip={false}` and `onTruncatedChange`. */
export function MiddleTruncationCustomTooltipDemo() {
  return (
    <div className="flex w-56 flex-col items-start gap-2">
      {BRANCHES.map((branch) => (
        <BranchLink key={branch} branch={branch} />
      ))}
    </div>
  );
}
