/**
 * Proposal demos for `LayerDialog.Footer`.
 *
 * Deliberately not named `*Demo.tsx`, so registry codegen skips them. The docs
 * page at /proposals/layer-dialog-footer renders them through ComponentExample,
 * which finds demos by function name.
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
import {
  Button,
  DropdownMenu,
  Input,
  LayerDialog,
  Text,
} from "@cloudflare/kumo";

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

/** 1. Informational: no Footer, so the dialog shows an X. */
export function ProposalInformationalDemo() {
  return (
    <LayerDialog.Root>
      <LayerDialog.Trigger
        render={(props) => <Button {...props}>Keyboard shortcuts</Button>}
      />
      <LayerDialog.Content>
        <LayerDialog.Title>Keyboard shortcuts</LayerDialog.Title>
        <LayerDialog.Description>
          Use these shortcuts to navigate and search without leaving the
          keyboard.
        </LayerDialog.Description>
        <LayerDialog.Body>
          <Text variant="secondary">⌘K opens search. G then D opens DNS.</Text>
        </LayerDialog.Body>
      </LayerDialog.Content>
    </LayerDialog.Root>
  );
}

/** 2. Save: one action, dismiss defaults to "Close". */
export function ProposalSaveDemo() {
  const [open, setOpen] = useState(false);
  return (
    <LayerDialog.Root open={open} onOpenChange={setOpen}>
      <LayerDialog.Trigger
        render={(props) => <Button {...props}>Update hostname</Button>}
      />
      <LayerDialog.Content>
        <LayerDialog.Title>Update hostname settings</LayerDialog.Title>
        <LayerDialog.Body>
          <Input defaultValue="api.example.com" label="Hostname" />
        </LayerDialog.Body>
        <LayerDialog.Footer
          action={{ label: "Save", onClick: () => setOpen(false) }}
        />
      </LayerDialog.Content>
    </LayerDialog.Root>
  );
}

/** 3. Save + docs link: dismiss stays in the footer, no X. */
export function ProposalSaveWithLinkDemo() {
  const [open, setOpen] = useState(false);
  return (
    <LayerDialog.Root open={open} onOpenChange={setOpen}>
      <LayerDialog.Trigger
        render={(props) => <Button {...props}>Configure DNSSEC</Button>}
      />
      <LayerDialog.Content>
        <LayerDialog.Title>Configure DNSSEC</LayerDialog.Title>
        <LayerDialog.Description>
          Sign your zone records cryptographically to prevent spoofing.
        </LayerDialog.Description>
        <LayerDialog.Body>
          <Input defaultValue="example.com" label="Zone" />
        </LayerDialog.Body>
        <LayerDialog.Footer
          link={{ label: "Learn more", href: "#dnssec" }}
          action={{ label: "Save", onClick: () => setOpen(false) }}
        />
      </LayerDialog.Content>
    </LayerDialog.Root>
  );
}

/** 4. Form: submit through the form id, dismiss labelled "Cancel". */
export function ProposalFormDemo() {
  const [open, setOpen] = useState(false);
  const formId = useId();
  return (
    <LayerDialog.Root open={open} onOpenChange={setOpen}>
      <LayerDialog.Trigger
        render={(props) => <Button {...props}>Create API token</Button>}
      />
      <LayerDialog.Content>
        <LayerDialog.Title>Create API token</LayerDialog.Title>
        <LayerDialog.Description>
          Generate a scoped token for automated deployments and CI workflows.
        </LayerDialog.Description>
        <LayerDialog.Body>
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
        </LayerDialog.Body>
        <LayerDialog.Footer
          dismiss="Cancel"
          action={{ label: "Submit", type: "submit", form: formId }}
        />
      </LayerDialog.Content>
    </LayerDialog.Root>
  );
}

/** 5. Split action: related outcomes live in the action's menu. */
export function ProposalSplitActionDemo() {
  const [open, setOpen] = useState(false);
  const formId = useId();
  return (
    <LayerDialog.Root open={open} onOpenChange={setOpen}>
      <LayerDialog.Trigger
        render={(props) => <Button {...props}>Edit release notes</Button>}
      />
      <LayerDialog.Content>
        <LayerDialog.Title>Edit release notes</LayerDialog.Title>
        <LayerDialog.Body>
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
        </LayerDialog.Body>
        <LayerDialog.Footer
          dismiss="Cancel"
          action={{
            label: "Save and publish",
            type: "submit",
            form: formId,
            menu: [
              <DropdownMenu.Item key="draft" onClick={() => setOpen(false)}>
                Save as draft
              </DropdownMenu.Item>,
            ],
            menuLabel: "Save options",
          }}
        />
      </LayerDialog.Content>
    </LayerDialog.Root>
  );
}

/** 6. Onboarding: dismissing is the way forward, so it is explicitly primary. */
export function ProposalOnboardingDemo() {
  return (
    <LayerDialog.Root>
      <LayerDialog.Trigger
        render={(props) => <Button {...props}>Welcome dialog</Button>}
      />
      <LayerDialog.Content>
        <LayerDialog.Title>Welcome to Workers Analytics</LayerDialog.Title>
        <LayerDialog.Description>
          Monitor request volume, latency, and reliability in real time.
        </LayerDialog.Description>
        <LayerDialog.Body>
          <div className="flex flex-col gap-4">
            <Row icon={<ChartLineIcon size={18} />} title="Live traffic">
              Inspect request volume and p95 latency across every location.
            </Row>
            <Row icon={<FunnelIcon size={18} />} title="Slice by route">
              Filter invocations by script, status code, or region.
            </Row>
          </div>
        </LayerDialog.Body>
        <LayerDialog.Footer dismiss={{ label: "Got it", primary: true }} />
      </LayerDialog.Content>
    </LayerDialog.Root>
  );
}

/** 7. Actions in the body: the footer only offers a quiet way out. */
export function ProposalBodyActionsDemo() {
  return (
    <LayerDialog.Root>
      <LayerDialog.Trigger
        render={(props) => <Button {...props}>2FA setup</Button>}
      />
      <LayerDialog.Content size="lg">
        <LayerDialog.Title>Secure your account with 2FA</LayerDialog.Title>
        <LayerDialog.Description>
          Choose which method you prefer to protect your account.
        </LayerDialog.Description>
        <LayerDialog.Body>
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
        </LayerDialog.Body>
        <LayerDialog.Footer dismiss="Remind me later" />
      </LayerDialog.Content>
    </LayerDialog.Root>
  );
}

/** 8. Onboarding + docs link: adding the link changes nothing else. */
export function ProposalOnboardingWithLinkDemo() {
  return (
    <LayerDialog.Root>
      <LayerDialog.Trigger
        render={(props) => <Button {...props}>New DNS experience</Button>}
      />
      <LayerDialog.Content size="lg">
        <LayerDialog.Title>Welcome to the new DNS experience</LayerDialog.Title>
        <LayerDialog.Description>
          Records are easier to manage.
        </LayerDialog.Description>
        <LayerDialog.Body>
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
        </LayerDialog.Body>
        <LayerDialog.Footer
          link={{ label: "Learn more", href: "#dns" }}
          dismiss={{ label: "Got it", primary: true }}
        />
      </LayerDialog.Content>
    </LayerDialog.Root>
  );
}

/** 9. Alert: an action is required; dismiss defaults to "Cancel". */
export function ProposalAlertDemo() {
  const [open, setOpen] = useState(false);
  return (
    <LayerDialog.Alert open={open} onOpenChange={setOpen}>
      <LayerDialog.Trigger
        render={(props) => <Button {...props}>Promote build</Button>}
      />
      <LayerDialog.Content size="sm">
        <LayerDialog.Title>Promote build to production?</LayerDialog.Title>
        <LayerDialog.Body>
          <Text variant="secondary">
            Traffic switches immediately to build 2026.12.16. You can roll back
            at any time.
          </Text>
        </LayerDialog.Body>
        <LayerDialog.Footer
          action={{ label: "Promote", onClick: () => setOpen(false) }}
        />
      </LayerDialog.Content>
    </LayerDialog.Alert>
  );
}

/** 10. Alert that navigates: the action takes an href. */
export function ProposalAlertNavigateDemo() {
  return (
    <LayerDialog.Alert>
      <LayerDialog.Trigger
        render={(props) => <Button {...props}>Finish domain setup</Button>}
      />
      <LayerDialog.Content size="sm">
        <LayerDialog.Title>Finish domain configuration</LayerDialog.Title>
        <LayerDialog.Body>
          <Text variant="secondary">
            Your domain needs nameserver verification before traffic can route
            through Cloudflare.
          </Text>
        </LayerDialog.Body>
        <LayerDialog.Footer
          action={{ label: "Go to domains", href: "#domains" }}
        />
      </LayerDialog.Content>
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
      <LayerDialog.Content>
        <LayerDialog.Title>Rename Worker</LayerDialog.Title>
        <LayerDialog.Body>
          <Input defaultValue="billing-api" label="Name" />
        </LayerDialog.Body>
        <LayerDialog.Footer
          action={{ label: "Save", loading: saving, onClick: save }}
        />
      </LayerDialog.Content>
    </LayerDialog.Root>
  );
}
