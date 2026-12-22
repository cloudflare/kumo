/**
 * Demos for the LayerDialog API proposal (/proposals/layer-dialog).
 *
 * Deliberately not named `*Demo.tsx`, so registry codegen skips them.
 * ComponentExample finds each demo by function name.
 */
import { useId, useState, type ReactNode } from "react";
import {
  ChatCircleIcon,
  ChartLineIcon,
  FunnelIcon,
  GearIcon,
  KeyIcon,
  StackIcon,
} from "@phosphor-icons/react";
import { Button, Input, LayerDialog, Text } from "@cloudflare/kumo";

function Row({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="flex gap-3">
      <div className="mt-0.5 text-kumo-subtle">{icon}</div>
      <div className="flex flex-col">
        <Text bold>{title}</Text>
        <Text variant="secondary">{children}</Text>
      </div>
    </div>
  );
}

function MethodRow({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-kumo-line px-4 py-3 last:border-b-0">
      <div className="flex flex-col">
        <Text bold>{title}</Text>
        <Text variant="secondary">{description}</Text>
      </div>
      {action}
    </div>
  );
}

/** 1. Informational: no footer props. The header X is always available. */
export function ProposalInformationalDemo() {
  return (
    <LayerDialog.Root>
      <LayerDialog.Trigger
        render={(props) => <Button {...props}>Keyboard shortcuts</Button>}
      />
      <LayerDialog.Content
        title="Keyboard shortcuts"
        description="Use these shortcuts to navigate and search without leaving the keyboard."
      >
        <Text variant="secondary">⌘K opens search. G then D opens DNS.</Text>
      </LayerDialog.Content>
    </LayerDialog.Root>
  );
}

/** 2. Save: primaryAction on the right, header X to close. */
export function ProposalSaveDemo() {
  const [open, setOpen] = useState(false);
  return (
    <LayerDialog.Root open={open} onOpenChange={setOpen}>
      <LayerDialog.Trigger
        render={(props) => <Button {...props}>Update hostname</Button>}
      />
      <LayerDialog.Content
        title="Update hostname settings"
        primaryAction={{ label: "Save", onClick: () => setOpen(false) }}
      >
        <Input defaultValue="api.example.com" label="Hostname" />
      </LayerDialog.Content>
    </LayerDialog.Root>
  );
}

/** 3. Save with a docs link: secondaryAction link on the left, primaryAction on the right. */
export function ProposalSaveWithLinkDemo() {
  const [open, setOpen] = useState(false);
  return (
    <LayerDialog.Root open={open} onOpenChange={setOpen}>
      <LayerDialog.Trigger
        render={(props) => <Button {...props}>Configure DNSSEC</Button>}
      />
      <LayerDialog.Content
        title="Configure DNSSEC"
        description="Sign your zone records cryptographically to prevent spoofing."
        secondaryAction={{
          label: "Learn more",
          type: "link",
          href: "#dnssec",
        }}
        primaryAction={{ label: "Save", onClick: () => setOpen(false) }}
      >
        <Input defaultValue="example.com" label="Zone" />
      </LayerDialog.Content>
    </LayerDialog.Root>
  );
}

/** 4. Form: submit through the form id, explicit Cancel close action on the left. */
export function ProposalFormDemo() {
  const [open, setOpen] = useState(false);
  const formId = useId();
  return (
    <LayerDialog.Root open={open} onOpenChange={setOpen}>
      <LayerDialog.Trigger
        render={(props) => <Button {...props}>Create API token</Button>}
      />
      <LayerDialog.Content
        title="Create API token"
        description="Generate a scoped token for automated deployments and CI workflows."
        secondaryAction={{ label: "Cancel", type: "close" }}
        primaryAction={{ label: "Submit", type: "submit", form: formId }}
      >
        <form
          id={formId}
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            setOpen(false);
          }}
        >
          <Input label="Token name" placeholder="CI deploy token" required />
          <Input label="Expiration date" type="date" required />
        </form>
      </LayerDialog.Content>
    </LayerDialog.Root>
  );
}

/** 5. Split action: related outcomes live in primaryAction's menu. */
export function ProposalSplitActionDemo() {
  const [open, setOpen] = useState(false);
  const formId = useId();
  return (
    <LayerDialog.Root open={open} onOpenChange={setOpen}>
      <LayerDialog.Trigger
        render={(props) => <Button {...props}>Edit release notes</Button>}
      />
      <LayerDialog.Content
        title="Edit release notes"
        secondaryAction={{ label: "Cancel", type: "close" }}
        primaryAction={{
          label: "Save and publish",
          type: "submit",
          form: formId,
          menu: [{ label: "Save as draft", onClick: () => setOpen(false) }],
          menuLabel: "Save options",
        }}
      >
        <form
          id={formId}
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            setOpen(false);
          }}
        >
          <Input defaultValue="v2.22.0" label="Version" required />
          <Input
            defaultValue="LayerDialog spacing and mobile footer updates"
            label="Summary"
            required
          />
        </form>
      </LayerDialog.Content>
    </LayerDialog.Root>
  );
}

/** 6. Onboarding: closing is the way forward, so primaryAction has type "close". */
export function ProposalOnboardingDemo() {
  return (
    <LayerDialog.Root>
      <LayerDialog.Trigger
        render={(props) => <Button {...props}>Welcome dialog</Button>}
      />
      <LayerDialog.Content
        title="Welcome to Workers Analytics"
        description="Monitor request volume, latency, and reliability in real time."
        primaryAction={{ label: "Got it", type: "close" }}
      >
        <div className="flex flex-col gap-4">
          <Row icon={<ChartLineIcon size={18} />} title="Live traffic">
            Inspect request volume and p95 latency across every location.
          </Row>
          <Row icon={<FunnelIcon size={18} />} title="Slice by route">
            Filter invocations by script, status code, or region.
          </Row>
        </div>
      </LayerDialog.Content>
    </LayerDialog.Root>
  );
}

/** 7. Actions in the body: only a quiet secondary close action in the footer. */
export function ProposalBodyActionsDemo() {
  return (
    <LayerDialog.Root>
      <LayerDialog.Trigger
        render={(props) => <Button {...props}>2FA setup</Button>}
      />
      <LayerDialog.Content
        size="lg"
        title="Secure your account with 2FA"
        description="Choose which method you prefer to protect your account."
        secondaryAction={{
          label: "Remind me later",
          type: "close",
          // Record the snooze before the dialog closes.
          onClick: () => console.info("2FA reminder snoozed"),
        }}
      >
        <div className="rounded-lg border border-kumo-line">
          <MethodRow
            title="Security key"
            description="Add a hardware security key."
            action={<Button icon={<KeyIcon />}>Add key</Button>}
          />
          <MethodRow
            title="Mobile app"
            description="Use TOTP codes from an authenticator app."
            action={<Button icon={<GearIcon />}>Set up</Button>}
          />
          <MethodRow
            title="Email"
            description="Receive codes by email."
            action={<Button icon={<ChatCircleIcon />}>Enable</Button>}
          />
        </div>
      </LayerDialog.Content>
    </LayerDialog.Root>
  );
}

/** 8. Onboarding with a docs link: secondary link on the left, primary close on the right. */
export function ProposalOnboardingWithLinkDemo() {
  return (
    <LayerDialog.Root>
      <LayerDialog.Trigger
        render={(props) => <Button {...props}>New DNS experience</Button>}
      />
      <LayerDialog.Content
        size="lg"
        title="Welcome to the new DNS experience"
        description="Records are easier to manage."
        secondaryAction={{ label: "Learn more", type: "link", href: "#dns" }}
        primaryAction={{ label: "Got it", type: "close" }}
      >
        <div className="flex flex-col gap-4">
          <Row icon={<GearIcon size={18} />} title="Nameserver settings">
            All nameserver settings are now on the Settings tab.
          </Row>
          <Row
            icon={<StackIcon size={18} />}
            title="Load Balancing & Spectrum records"
          >
            These records now have their own section below the main table.
          </Row>
        </div>
      </LayerDialog.Content>
    </LayerDialog.Root>
  );
}

/** 9. Alert with only a description: no header X, default Cancel on the left. */
export function ProposalAlertDemo() {
  const [open, setOpen] = useState(false);
  return (
    <LayerDialog.Alert open={open} onOpenChange={setOpen}>
      <LayerDialog.Trigger
        render={(props) => <Button {...props}>Promote build</Button>}
      />
      <LayerDialog.AlertContent
        size="sm"
        title="Promote build to production?"
        description="Traffic switches immediately to build 2026.12.16. You can roll back at any time."
        primaryAction={{ label: "Promote", onClick: () => setOpen(false) }}
      />
    </LayerDialog.Alert>
  );
}

/** 10. Alert that navigates: primaryAction has type "link". */
export function ProposalAlertNavigateDemo() {
  return (
    <LayerDialog.Alert>
      <LayerDialog.Trigger
        render={(props) => <Button {...props}>Finish domain setup</Button>}
      />
      <LayerDialog.AlertContent
        size="sm"
        title="Finish domain configuration"
        description="Your domain needs nameserver verification before traffic can route through Cloudflare."
        primaryAction={{
          label: "Go to domains",
          type: "link",
          href: "#domains",
        }}
      />
    </LayerDialog.Alert>
  );
}

/** Destructive confirmation with custom secondary close label. */
export function ProposalDestructiveDemo() {
  const [open, setOpen] = useState(false);
  return (
    <LayerDialog.Alert open={open} onOpenChange={setOpen}>
      <LayerDialog.Trigger
        render={(props) => (
          <Button {...props} variant="secondary">
            Delete Worker
          </Button>
        )}
      />
      <LayerDialog.AlertContent
        size="sm"
        title="Delete billing-api?"
        description="This permanently removes the Worker and its routes. This cannot be undone."
        secondaryAction={{ label: "Keep editing" }}
        primaryAction={{
          label: "Delete",
          variant: "destructive",
          onClick: () => setOpen(false),
        }}
      />
    </LayerDialog.Alert>
  );
}

/** Async work: plain React state. `dismissDisabled` locks every way out. */
export function ProposalPendingDemo() {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    await new Promise((resolve) => setTimeout(resolve, 1500));
    setSaving(false);
    setOpen(false);
  };

  return (
    <LayerDialog.Root
      open={open}
      onOpenChange={setOpen}
      dismissDisabled={saving}
    >
      <LayerDialog.Trigger
        render={(props) => <Button {...props}>Rename Worker</Button>}
      />
      <LayerDialog.Content
        title="Rename Worker"
        secondaryAction={{ label: "Cancel", type: "close" }}
        primaryAction={{ label: "Save", loading: saving, onClick: save }}
      >
        <Input defaultValue="billing-api" label="Name" />
      </LayerDialog.Content>
    </LayerDialog.Root>
  );
}
