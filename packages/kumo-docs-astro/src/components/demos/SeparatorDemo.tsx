import { Button, Separator } from "@cloudflare/kumo";

export function SeparatorBasicDemo() {
  return (
    <div className="flex w-full max-w-md flex-col gap-3 text-sm text-kumo-default">
      <div>
        <div className="font-medium">Workers</div>
        <p className="text-kumo-subtle">
          Run serverless code across the global network.
        </p>
      </div>
      <Separator />
      <div>
        <div className="font-medium">Pages</div>
        <p className="text-kumo-subtle">
          Deploy static sites and full-stack applications.
        </p>
      </div>
    </div>
  );
}

export function SeparatorVariantsDemo() {
  return (
    <div className="flex w-full max-w-md flex-col gap-4 text-sm text-kumo-subtle">
      <div className="flex flex-col gap-2">
        <span>Solid (default)</span>
        <Separator variant="solid" />
      </div>
      <div className="flex flex-col gap-2">
        <span>Dashed</span>
        <Separator variant="dashed" />
      </div>
    </div>
  );
}

export function SeparatorVerticalDemo() {
  return (
    <div className="flex items-center gap-3 text-sm text-kumo-default">
      <span>Overview</span>
      <Separator orientation="vertical" />
      <span>Analytics</span>
      <Separator orientation="vertical" variant="dashed" />
      <span>Settings</span>
    </div>
  );
}

export function SeparatorLabelDemo() {
  return (
    <div className="flex w-full max-w-xs flex-col gap-3">
      <Button variant="secondary" className="w-full">
        Continue with SSO
      </Button>
      <Separator>or</Separator>
      <Button variant="primary" className="w-full">
        Continue with email
      </Button>
    </div>
  );
}
