import { useId, useState } from "react";
import {
  ChartLineIcon,
  ChatCircleIcon,
  FunnelIcon,
  GearIcon,
  KeyIcon,
} from "@phosphor-icons/react";
import {
  Button,
  Input,
  LayerDialog,
  Text,
  type KumoLayerDialogSize,
  type KumoLayerDialogVerticalAlign,
} from "@cloudflare/kumo";

function LongContent() {
  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-lg border border-kumo-line p-4 text-kumo-subtle">
        Navigation and command shortcuts
      </div>
      <Text variant="secondary">
        The title frame stays visible and receives a divider once content
        scrolls.
      </Text>
      <div className="h-96" />
    </div>
  );
}

export function LayerDialogInformationalDemo() {
  return (
    <LayerDialog.Root>
      <LayerDialog.Trigger
        render={(props) => <Button {...props}>Open keyboard shortcuts</Button>}
      />
      <LayerDialog.Content
        title="Keyboard shortcuts"
        description="Browse available shortcuts without changing a setting."
      >
        <LongContent />
      </LayerDialog.Content>
    </LayerDialog.Root>
  );
}

export function LayerDialogActionDemo() {
  const [name, setName] = useState("Production API");
  const [hostname, setHostname] = useState("api.example.com");

  return (
    <LayerDialog.Root>
      <LayerDialog.Trigger
        render={(props) => <Button {...props}>Open settings</Button>}
      />
      <LayerDialog.Content
        title="Configure custom hostname"
        description="Route requests for this hostname to your Worker."
        primaryAction={{
          label: "Save hostname",
          disabled: !hostname || !name,
          onClick: () => undefined,
        }}
      >
        <div className="flex flex-col gap-5">
          <Input
            label="Hostname"
            onChange={(event) => setHostname(event.target.value)}
            value={hostname}
          />
          <Input
            label="Display name"
            onChange={(event) => setName(event.target.value)}
            value={name}
          />
        </div>
      </LayerDialog.Content>
    </LayerDialog.Root>
  );
}

/** A docs link in the secondary slot. The header X stays. */
export function LayerDialogLinkDemo() {
  return (
    <LayerDialog.Root>
      <LayerDialog.Trigger
        render={(props) => <Button {...props}>Configure DNSSEC</Button>}
      />
      <LayerDialog.Content
        title="Configure DNSSEC"
        description="Sign your zone records cryptographically to prevent spoofing."
        secondaryAction={{
          label: "Learn more",
          type: "link",
          href: "https://developers.cloudflare.com/dns/dnssec/",
          target: "_blank",
        }}
        primaryAction={{ label: "Save", onClick: () => undefined }}
      >
        <Input defaultValue="example.com" label="Zone" />
      </LayerDialog.Content>
    </LayerDialog.Root>
  );
}

/** Closing is the way forward, so the primary action closes the dialog. */
export function LayerDialogOnboardingDemo() {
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
          <div className="flex gap-3">
            <ChartLineIcon
              size={18}
              className="mt-0.5 shrink-0 text-kumo-subtle"
            />
            <div>
              <Text bold>Live traffic</Text>
              <Text variant="secondary">
                Inspect request volume and p95 latency across every location.
              </Text>
            </div>
          </div>
          <div className="flex gap-3">
            <FunnelIcon
              size={18}
              className="mt-0.5 shrink-0 text-kumo-subtle"
            />
            <div>
              <Text bold>Slice by route</Text>
              <Text variant="secondary">
                Filter invocations by script, status code, or region.
              </Text>
            </div>
          </div>
        </div>
      </LayerDialog.Content>
    </LayerDialog.Root>
  );
}

/** Back and Next don't close the dialog, so one Content covers every step. */
export function LayerDialogBackNextDemo() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [name, setName] = useState("production-api");
  const [route, setRoute] = useState("");
  const isLast = step === 1;

  return (
    <LayerDialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (nextOpen) setStep(0);
      }}
    >
      <LayerDialog.Trigger
        render={(props) => <Button {...props}>Set up Worker</Button>}
      />
      <LayerDialog.Content
        title="Set up Worker"
        description={`Step ${step + 1} of 2`}
        secondaryAction={
          step > 0 ? { label: "Back", onClick: () => setStep(0) } : undefined
        }
        primaryAction={{
          label: isLast ? "Create" : "Next",
          onClick: () => (isLast ? setOpen(false) : setStep(1)),
        }}
      >
        {isLast ? (
          <Input
            key="route"
            label="Route"
            onChange={(event) => setRoute(event.target.value)}
            placeholder="api.example.com/*"
            value={route}
          />
        ) : (
          <Input
            key="name"
            label="Name"
            onChange={(event) => setName(event.target.value)}
            value={name}
          />
        )}
      </LayerDialog.Content>
    </LayerDialog.Root>
  );
}

/** Cancel closes the first step and Done closes the second, so each step has its own Content. */
export function LayerDialogStepsDemo() {
  const [created, setCreated] = useState(false);

  return (
    <LayerDialog.Root
      onOpenChange={(open) => {
        if (open) setCreated(false);
      }}
    >
      <LayerDialog.Trigger
        render={(props) => <Button {...props}>Create Worker</Button>}
      />
      {created ? (
        <LayerDialog.Content
          title="Worker created"
          description="Your Worker is live on the global network."
          primaryAction={{ label: "Done", type: "close" }}
        />
      ) : (
        <LayerDialog.Content
          title="Create Worker"
          description="You can change the name later."
          secondaryAction={{ label: "Cancel", type: "close" }}
          primaryAction={{ label: "Create", onClick: () => setCreated(true) }}
        >
          <Input defaultValue="production-api" label="Name" />
        </LayerDialog.Content>
      )}
    </LayerDialog.Root>
  );
}

/** The real actions are in the body, so the footer only closes the dialog. */
export function LayerDialogBodyActionsDemo() {
  const methods = [
    {
      title: "Security key",
      description: "Add a hardware security key.",
      action: <Button icon={<KeyIcon />}>Add key</Button>,
    },
    {
      title: "Mobile app",
      description: "Use TOTP codes from an authenticator app.",
      action: <Button icon={<GearIcon />}>Set up</Button>,
    },
    {
      title: "Email",
      description: "Receive codes by email.",
      action: <Button icon={<ChatCircleIcon />}>Enable</Button>,
    },
  ];

  return (
    <LayerDialog.Root>
      <LayerDialog.Trigger
        render={(props) => <Button {...props}>Set up 2FA</Button>}
      />
      <LayerDialog.Content
        size="lg"
        title="Secure your account with 2FA"
        description="Choose which method you prefer to protect your account."
        secondaryAction={{ label: "Remind me later", type: "close" }}
      >
        <div className="divide-y divide-kumo-line rounded-lg border border-kumo-line">
          {methods.map(({ title, description, action }) => (
            <div
              key={title}
              className="flex items-center justify-between gap-4 px-4 py-3"
            >
              <div>
                <Text bold>{title}</Text>
                <Text variant="secondary">{description}</Text>
              </div>
              {action}
            </div>
          ))}
        </div>
      </LayerDialog.Content>
    </LayerDialog.Root>
  );
}

export function LayerDialogFormDemo() {
  const formId = useId();

  return (
    <LayerDialog.Root>
      <LayerDialog.Trigger
        render={(props) => <Button {...props}>Create deployment</Button>}
      />
      <LayerDialog.Content
        title="Create deployment"
        description="The browser owns the form’s native validation and submission state."
        secondaryAction={{ label: "Cancel", type: "close" }}
        primaryAction={{
          label: "Create deployment",
          type: "submit",
          form: formId,
        }}
      >
        <form
          id={formId}
          className="flex flex-col gap-5"
          onSubmit={(event) => event.preventDefault()}
        >
          <Input
            label="Service name"
            name="serviceName"
            placeholder="production-api"
            required
          />
          <Input
            label="Compatibility date"
            name="compatibilityDate"
            required
            type="date"
          />
        </form>
      </LayerDialog.Content>
    </LayerDialog.Root>
  );
}

const WORKERS = [
  "production-api",
  "staging-api",
  "image-resizer",
  "auth-gateway",
  "email-router",
  "analytics-ingest",
];

/** Unlabeled search input as the first control in the body. */
export function LayerDialogSearchDemo() {
  const [query, setQuery] = useState("");
  const matches = WORKERS.filter((worker) =>
    worker.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <LayerDialog.Root>
      <LayerDialog.Trigger
        render={(props) => <Button {...props}>Choose a Worker</Button>}
      />
      <LayerDialog.Content
        title="Choose a Worker"
        description="Select the Worker that handles requests for this route."
      >
        <div className="flex flex-col gap-3">
          <Input
            aria-label="Search Workers"
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search Workers"
            type="search"
            value={query}
          />
          {matches.length > 0 ? (
            <ul className="flex flex-col divide-y divide-kumo-hairline rounded-lg border border-kumo-hairline">
              {matches.map((worker) => (
                <li key={worker} className="px-3 py-2 text-kumo-default">
                  {worker}
                </li>
              ))}
            </ul>
          ) : (
            <Text variant="secondary">No Workers match “{query}”.</Text>
          )}
        </div>
      </LayerDialog.Content>
    </LayerDialog.Root>
  );
}

export function LayerDialogSeparatorDemo() {
  return (
    <LayerDialog.Root>
      <LayerDialog.Trigger
        render={(props) => <Button {...props}>Review deployment</Button>}
      />
      <LayerDialog.Content
        title="Deployment summary"
        description="Review the configuration before deploying."
        primaryAction={{ label: "Deploy" }}
      >
        <Text variant="secondary">
          production-api will deploy to the global network.
        </Text>
        <LayerDialog.Separator />
        <Text variant="secondary">
          The deployment uses compatibility date 2026-10-26.
        </Text>
      </LayerDialog.Content>
    </LayerDialog.Root>
  );
}

export function LayerDialogSplitActionDemo() {
  return (
    <div className="flex flex-wrap justify-center gap-3">
      <LayerDialog.Root>
        <LayerDialog.Trigger
          render={(props) => <Button {...props}>Edit deployment</Button>}
        />
        <LayerDialog.Content
          title="Save deployment"
          description="Deploy these changes now, or keep them as a draft."
          secondaryAction={{ label: "Cancel", type: "close" }}
          primaryAction={{
            label: "Save and deploy",
            menu: [{ label: "Save as draft", onClick: () => undefined }],
            menuLabel: "Save options",
          }}
        >
          <Text variant="secondary">
            The alternate save outcome is related to the primary action, so it
            lives in its split-button menu rather than as an unrelated footer
            button.
          </Text>
        </LayerDialog.Content>
      </LayerDialog.Root>

      <LayerDialog.Root role="alertdialog">
        <LayerDialog.Trigger
          render={(props) => (
            <Button {...props} variant="secondary">
              Delete deployment
            </Button>
          )}
        />
        <LayerDialog.Content
          title="Delete deployment"
          description="This permanently removes the deployment and cannot be undone."
          secondaryAction={{ label: "Cancel", type: "close" }}
          primaryAction={{
            label: "Delete deployment",
            variant: "destructive",
            menu: [
              { label: "Delete and revoke tokens", onClick: () => undefined },
            ],
            menuLabel: "Delete options",
          }}
        >
          <Text variant="secondary">
            The destructive split button keeps every part of the action,
            including the menu trigger, visually consistent.
          </Text>
        </LayerDialog.Content>
      </LayerDialog.Root>

      <LayerDialog.Root>
        <LayerDialog.Trigger
          render={(props) => (
            <Button {...props} variant="secondary">
              Publish locked deployment
            </Button>
          )}
        />
        <LayerDialog.Content
          title="Publish deployment"
          description="This deployment is locked while a review is in progress."
          primaryAction={{
            label: "Publish now",
            disabled: true,
            menu: [
              {
                label: "Save as draft",
                disabled: true,
                onClick: () => undefined,
              },
              {
                label: "Schedule publish",
                disabled: true,
                onClick: () => undefined,
              },
            ],
            menuLabel: "Publish options",
          }}
        >
          <Text variant="secondary">
            When the action and every menu item are disabled, the menu trigger
            is disabled too, so the whole split button reads as unavailable.
          </Text>
        </LayerDialog.Content>
      </LayerDialog.Root>
    </div>
  );
}

export function LayerDialogCancelDemo() {
  const [email, setEmail] = useState("alex@example.com");
  const [name, setName] = useState("Alex Morgan");

  return (
    <LayerDialog.Root>
      <LayerDialog.Trigger
        render={(props) => <Button {...props}>Edit profile</Button>}
      />
      <LayerDialog.Content
        title="Edit profile"
        description="Update the profile information shown to your teammates. Changes are not saved until you confirm."
        secondaryAction={{ label: "Cancel", type: "close" }}
        primaryAction={{
          label: "Save changes",
          disabled: !email || !name,
          onClick: () => undefined,
        }}
      >
        <div className="flex flex-col gap-5">
          <Input
            label="Display name"
            onChange={(event) => setName(event.target.value)}
            value={name}
          />
          <Input
            label="Email address"
            onChange={(event) => setEmail(event.target.value)}
            type="email"
            value={email}
          />
        </div>
      </LayerDialog.Content>
    </LayerDialog.Root>
  );
}

export function LayerDialogAlertDemo() {
  const workerName = "example-worker";
  const [confirmation, setConfirmation] = useState("");

  return (
    <LayerDialog.Root
      role="alertdialog"
      onOpenChange={(open) => {
        if (open) setConfirmation("");
      }}
    >
      <LayerDialog.Trigger
        render={(props) => (
          <Button variant="secondary-destructive" {...props}>
            Delete Worker
          </Button>
        )}
      />
      <LayerDialog.Content
        title="Delete Worker"
        description={`Deleting ${workerName} is permanent.`}
        secondaryAction={{ label: "Cancel", type: "close" }}
        primaryAction={{
          label: "Delete Worker",
          variant: "destructive",
          disabled: confirmation !== workerName,
          onClick: () => undefined,
        }}
      >
        <div className="flex flex-col gap-5">
          <Text variant="secondary">
            This deletes the Worker, deployments, and configuration. If this
            Worker consumes Queues, those connections are removed first. Queues,
            D1 databases, and messages stay in your account.
          </Text>
          <Input
            label={
              <>
                Type{" "}
                <strong className="font-medium text-kumo-default">
                  {workerName}
                </strong>{" "}
                to confirm
              </>
            }
            onChange={(event) => setConfirmation(event.target.value)}
            placeholder={workerName}
            value={confirmation}
          />
        </div>
      </LayerDialog.Content>
    </LayerDialog.Root>
  );
}

/** The description says everything, so there is no body. */
export function LayerDialogAlertDescriptionDemo() {
  const [open, setOpen] = useState(false);

  return (
    <LayerDialog.Root role="alertdialog" open={open} onOpenChange={setOpen}>
      <LayerDialog.Trigger
        render={(props) => <Button {...props}>Promote build</Button>}
      />
      <LayerDialog.Content
        size="sm"
        title="Promote build to production?"
        description="Traffic switches to this build immediately. You can roll back at any time."
        secondaryAction={{ label: "Keep current build", type: "close" }}
        primaryAction={{ label: "Promote", onClick: () => setOpen(false) }}
      />
    </LayerDialog.Root>
  );
}

/** An alert whose primary action navigates. */
export function LayerDialogAlertLinkDemo() {
  return (
    <LayerDialog.Root role="alertdialog">
      <LayerDialog.Trigger
        render={(props) => <Button {...props}>Finish domain setup</Button>}
      />
      <LayerDialog.Content
        size="sm"
        title="Finish domain configuration"
        description="Your domain needs nameserver verification before traffic can route through Cloudflare."
        secondaryAction={{ label: "Cancel", type: "close" }}
        primaryAction={{
          label: "Go to domains",
          type: "link",
          href: "#domains",
        }}
      />
    </LayerDialog.Root>
  );
}

export function LayerDialogPendingDemo() {
  const [pending, setPending] = useState(false);
  return (
    <LayerDialog.Root dismissDisabled={pending}>
      <LayerDialog.Trigger
        render={(props) => <Button {...props}>Save a setting</Button>}
      />
      <LayerDialog.Content
        title="Save a setting"
        description="While saving, Cancel, Escape, backdrop, and mobile swipe dismissals are blocked together."
        secondaryAction={{ label: "Cancel", type: "close" }}
        primaryAction={{
          label: "Save changes",
          loading: pending,
          onClick: () => {
            setPending(true);
            window.setTimeout(() => setPending(false), 1500);
          },
        }}
      >
        <Text variant="secondary">
          Programmatic closes still work, so a successful save can dismiss the
          dialog through <code>actionsRef</code> or a controlled{" "}
          <code>open</code> prop.
        </Text>
      </LayerDialog.Content>
    </LayerDialog.Root>
  );
}

export function LayerDialogCleanupDemo() {
  const [open, setOpen] = useState(false);
  const [cleanupCount, setCleanupCount] = useState(0);
  return (
    <LayerDialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) setCleanupCount((count) => count + 1);
        setOpen(nextOpen);
      }}
    >
      <LayerDialog.Trigger
        render={(props) => <Button {...props}>Open draft</Button>}
      />
      <LayerDialog.Content title="Draft settings">
        <Text variant="secondary">
          Cleanup has run {cleanupCount} time{cleanupCount === 1 ? "" : "s"}.
        </Text>
      </LayerDialog.Content>
    </LayerDialog.Root>
  );
}

export function LayerDialogNestedDemo() {
  return (
    <LayerDialog.Root>
      <LayerDialog.Trigger
        render={(props) => <Button {...props}>Edit deployment</Button>}
      />
      <LayerDialog.Content
        title="Edit deployment"
        description="Review the deployment settings before saving."
        primaryAction={{ label: "Save changes" }}
      >
        <div className="flex flex-col gap-4">
          <Text variant="secondary">
            Opening a second dialog from this body should keep the first dialog
            beneath it and restore focus when it closes.
          </Text>
          <LayerDialog.Root role="alertdialog">
            <LayerDialog.Trigger
              render={(props) => (
                <Button variant="secondary-destructive" {...props}>
                  Discard changes
                </Button>
              )}
            />
            <LayerDialog.Content
              size="sm"
              title="Discard unsaved changes?"
              description="Your deployment edits will be permanently lost."
              secondaryAction={{ label: "Cancel", type: "close" }}
              primaryAction={{
                label: "Discard changes",
                variant: "destructive",
              }}
            >
              <Text variant="secondary">
                This nested alert is independently portaled and should dismiss
                back to the edit dialog.
              </Text>
            </LayerDialog.Content>
          </LayerDialog.Root>
        </div>
      </LayerDialog.Content>
    </LayerDialog.Root>
  );
}

export function LayerDialogTopAlignDemo() {
  return (
    <LayerDialog.Root>
      <LayerDialog.Trigger
        render={(props) => <Button {...props}>Open top-aligned dialog</Button>}
      />
      <LayerDialog.Content title="Top-aligned dialog" verticalAlign="top">
        <Text variant="secondary">Mobile dialogs remain bottom sheets.</Text>
      </LayerDialog.Content>
    </LayerDialog.Root>
  );
}

export function LayerDialogMaxHeightDemo() {
  const [verticalAlign, setVerticalAlign] =
    useState<KumoLayerDialogVerticalAlign>("center");
  const [open, setOpen] = useState(false);

  const openAt = (align: KumoLayerDialogVerticalAlign) => {
    setVerticalAlign(align);
    setOpen(true);
  };

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => openAt("center")}>Centered, tall content</Button>
        <Button onClick={() => openAt("top")}>Top-aligned, tall content</Button>
      </div>
      <LayerDialog.Root open={open} onOpenChange={setOpen}>
        <LayerDialog.Content
          verticalAlign={verticalAlign}
          title="Audit log"
          description="The dialog grows with its content until it reaches the viewport cap, then only the body scrolls."
          primaryAction={{ label: "Export log" }}
        >
          <ol className="flex flex-col gap-2">
            {Array.from({ length: 40 }, (_, index) => (
              <li
                key={index}
                className="rounded-lg border border-kumo-line px-3 py-2 text-kumo-subtle"
              >
                Entry {index + 1}
              </li>
            ))}
          </ol>
        </LayerDialog.Content>
      </LayerDialog.Root>
    </>
  );
}

export function LayerDialogSizeDemo() {
  const [open, setOpen] = useState(false);
  const [size, setSize] = useState<KumoLayerDialogSize>("base");

  const openAtSize = (nextSize: KumoLayerDialogSize) => {
    setSize(nextSize);
    setOpen(true);
  };

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => openAtSize("sm")}>Small</Button>
        <Button onClick={() => openAtSize("base")}>Default</Button>
        <Button onClick={() => openAtSize("lg")}>Large</Button>
        <Button onClick={() => openAtSize("xl")}>Extra large</Button>
      </div>
      <LayerDialog.Root open={open} onOpenChange={setOpen}>
        <LayerDialog.Content
          size={size}
          title="Review deployment configuration"
          description="Confirm the service details and routing configuration before this deployment is created."
          secondaryAction={{ label: "Cancel", type: "close" }}
          primaryAction={{ label: "Create deployment" }}
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <Input label="Service name" defaultValue="production-api" />
            <Input label="Environment" defaultValue="Production" />
            <Input label="Hostname" defaultValue="api.example.com" />
            <Input label="Compatibility date" defaultValue="2026-09-09" />
          </div>
        </LayerDialog.Content>
      </LayerDialog.Root>
    </>
  );
}
