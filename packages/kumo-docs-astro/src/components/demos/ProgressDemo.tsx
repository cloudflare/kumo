import { Progress } from "@cloudflare/kumo";

export function ProgressBasicDemo() {
  return <Progress label="Uploading files" value={65} />;
}

export function ProgressIndeterminateDemo() {
  return <Progress label="Deploying worker..." value={null} />;
}

export function ProgressSizesDemo() {
  return (
    <div className="flex w-full flex-col gap-5">
      <Progress label="Small" value={45} size="sm" />
      <Progress label="Base (default)" value={65} size="base" />
      <Progress label="Large" value={85} size="lg" />
    </div>
  );
}

export function ProgressCustomValueDemo() {
  return (
    <Progress
      label="Syncing assets"
      value={3}
      max={5}
      customValue="3 / 5 files"
    />
  );
}

export function ProgressHiddenValueDemo() {
  return (
    <div className="flex w-full flex-col gap-5">
      <Progress label="Processing job" value={40} showValue={false} />
      <Progress
        aria-label="Compact task progress"
        value={70}
        showValue={false}
      />
    </div>
  );
}

export function ProgressCompleteDemo() {
  return (
    <Progress
      label="Build complete"
      value={100}
      indicatorClassName="bg-kumo-success"
    />
  );
}
