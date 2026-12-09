import { Accordion, Button } from "@cloudflare/kumo";
import { useState } from "react";

const FAQ_ITEMS = [
  {
    value: "what-is-kumo",
    question: "What is Kumo?",
    answer:
      "Kumo is Cloudflare's React component library built on Base UI primitives and Tailwind CSS v4 semantic tokens.",
  },
  {
    value: "dark-mode",
    question: "How does dark mode work?",
    answer:
      "Semantic color tokens adapt automatically via CSS light-dark() when data-mode is toggled—no dark: prefixes needed.",
  },
  {
    value: "collapsible-vs-accordion",
    question: "When should I use Accordion instead of Collapsible?",
    answer:
      "Use Accordion for stacked, related sections where you want coordinated single- or multi-expand state and heading semantics. Use Collapsible for a single standalone disclosure.",
  },
];

export function AccordionBasicDemo() {
  return (
    <div className="w-full max-w-lg">
      <Accordion.Root defaultValue={["what-is-kumo"]}>
        {FAQ_ITEMS.map((item) => (
          <Accordion.Item key={item.value} value={item.value}>
            <Accordion.Header>
              <Accordion.Trigger>{item.question}</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>{item.answer}</Accordion.Panel>
          </Accordion.Item>
        ))}
      </Accordion.Root>
    </div>
  );
}

export function AccordionVariantsDemo() {
  const items = FAQ_ITEMS.slice(0, 2);

  return (
    <div className="flex w-full max-w-lg flex-col gap-6">
      <div className="space-y-2">
        <div className="text-xs font-medium text-kumo-subtle">default</div>
        <Accordion.Root variant="default" defaultValue={["what-is-kumo"]}>
          {items.map((item) => (
            <Accordion.Item key={item.value} value={item.value}>
              <Accordion.Header>
                <Accordion.Trigger>{item.question}</Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Panel>{item.answer}</Accordion.Panel>
            </Accordion.Item>
          ))}
        </Accordion.Root>
      </div>

      <div className="space-y-2">
        <div className="text-xs font-medium text-kumo-subtle">card</div>
        <Accordion.Root variant="card" defaultValue={["what-is-kumo"]}>
          {items.map((item) => (
            <Accordion.Item key={item.value} value={item.value}>
              <Accordion.Header>
                <Accordion.Trigger>{item.question}</Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Panel>{item.answer}</Accordion.Panel>
            </Accordion.Item>
          ))}
        </Accordion.Root>
      </div>

      <div className="space-y-2">
        <div className="text-xs font-medium text-kumo-subtle">separated</div>
        <Accordion.Root variant="separated" defaultValue={["what-is-kumo"]}>
          {items.map((item) => (
            <Accordion.Item key={item.value} value={item.value}>
              <Accordion.Header>
                <Accordion.Trigger>{item.question}</Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Panel>{item.answer}</Accordion.Panel>
            </Accordion.Item>
          ))}
        </Accordion.Root>
      </div>
    </div>
  );
}

export function AccordionSizesDemo() {
  const items = FAQ_ITEMS.slice(0, 2);

  return (
    <div className="flex w-full max-w-lg flex-col gap-6">
      <div className="space-y-2">
        <div className="text-xs font-medium text-kumo-subtle">base</div>
        <Accordion.Root
          variant="card"
          size="base"
          defaultValue={["what-is-kumo"]}
        >
          {items.map((item) => (
            <Accordion.Item key={item.value} value={item.value}>
              <Accordion.Header>
                <Accordion.Trigger>{item.question}</Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Panel>{item.answer}</Accordion.Panel>
            </Accordion.Item>
          ))}
        </Accordion.Root>
      </div>

      <div className="space-y-2">
        <div className="text-xs font-medium text-kumo-subtle">sm</div>
        <Accordion.Root
          variant="card"
          size="sm"
          defaultValue={["what-is-kumo"]}
        >
          {items.map((item) => (
            <Accordion.Item key={item.value} value={item.value}>
              <Accordion.Header>
                <Accordion.Trigger>{item.question}</Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Panel>{item.answer}</Accordion.Panel>
            </Accordion.Item>
          ))}
        </Accordion.Root>
      </div>
    </div>
  );
}

export function AccordionMultipleDemo() {
  return (
    <div className="w-full max-w-lg">
      <Accordion.Root
        variant="card"
        multiple
        defaultValue={["what-is-kumo", "dark-mode"]}
      >
        {FAQ_ITEMS.map((item) => (
          <Accordion.Item key={item.value} value={item.value}>
            <Accordion.Header>
              <Accordion.Trigger>{item.question}</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>{item.answer}</Accordion.Panel>
          </Accordion.Item>
        ))}
      </Accordion.Root>
    </div>
  );
}

export function AccordionControlledDemo() {
  const allValues = FAQ_ITEMS.map((item) => item.value);
  const [value, setValue] = useState<string[]>(["what-is-kumo"]);

  return (
    <div className="flex w-full max-w-lg flex-col gap-3">
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="secondary"
          onClick={() => setValue(allValues)}
        >
          Expand all
        </Button>
        <Button size="sm" variant="secondary" onClick={() => setValue([])}>
          Collapse all
        </Button>
      </div>
      <Accordion.Root
        variant="card"
        multiple
        value={value}
        onValueChange={setValue}
      >
        {FAQ_ITEMS.map((item) => (
          <Accordion.Item key={item.value} value={item.value}>
            <Accordion.Header>
              <Accordion.Trigger>{item.question}</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>{item.answer}</Accordion.Panel>
          </Accordion.Item>
        ))}
      </Accordion.Root>
    </div>
  );
}

export function AccordionDisabledDemo() {
  return (
    <div className="w-full max-w-lg">
      <Accordion.Root variant="card" defaultValue={["billing"]}>
        <Accordion.Item value="billing">
          <Accordion.Header>
            <Accordion.Trigger>Billing settings</Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel>
            Manage invoices, payment methods, and usage alerts for your account.
          </Accordion.Panel>
        </Accordion.Item>
        <Accordion.Item value="enterprise" disabled>
          <Accordion.Header>
            <Accordion.Trigger>
              Enterprise SSO (upgrade required)
            </Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel>
            Configure SAML identity providers and SCIM provisioning.
          </Accordion.Panel>
        </Accordion.Item>
        <Accordion.Item value="notifications">
          <Accordion.Header>
            <Accordion.Trigger>Notification preferences</Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel>
            Choose which alerts are delivered by email, webhook, or PagerDuty.
          </Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>
    </div>
  );
}
