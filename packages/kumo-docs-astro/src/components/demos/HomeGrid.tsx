import { useState } from "react";
import {
  Accordion,
  Autocomplete,
  Badge,
  Banner,
  Button,
  ButtonGroup,
  Checkbox,
  ClipboardText,
  CloudflareLogo,
  Collapsible,
  Combobox,
  DatePicker,
  Dialog,
  DropdownMenu,
  Flow,
  Grid,
  GridItem,
  Input,
  InputArea,
  Label,
  LayerCard,
  LayerDialog,
  Link,
  Loader,
  Meter,
  Pagination,
  Popover,
  Radio,
  Select,
  SensitiveInput,
  SkeletonLine,
  Slider,
  Switch,
  Table,
  TableOfContents,
  TagInput,
  Tabs,
  Text,
  Toolbar,
  Toasty,
  Tooltip,
  TooltipProvider,
  useKumoToastManager,
} from "@cloudflare/kumo";
import { ShikiProvider, CodeHighlighted } from "@cloudflare/kumo/code";
import { CommandPaletteBasicDemo } from "~/components/demos/CommandPaletteDemo";
import { InputGroupDemo } from "~/components/demos/InputGroupDemo";
import {
  CaretDownIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  TranslateIcon,
  WarningIcon,
  WarningOctagonIcon,
  XIcon,
} from "@phosphor-icons/react";

const componentRoutes: Record<string, string> = {
  accordion: "/components/accordion",
  badge: "/components/badge",
  banner: "/components/banner",
  breadcrumbs: "/components/breadcrumbs",
  button: "/components/button",
  "button-group": "/components/button-group",
  checkbox: "/components/checkbox",
  "clipboard-text": "/components/clipboard-text",
  "cloudflare-logo": "/components/cloudflare-logo",
  "code-highlighted": "/components/code-highlighted",
  collapsible: "/components/collapsible",
  autocomplete: "/components/autocomplete",
  combobox: "/components/combobox",
  "command-palette": "/components/command-palette",
  "date-picker": "/components/date-picker",
  dialog: "/components/dialog",
  dropdown: "/components/dropdown",
  empty: "/components/empty",
  flow: "/components/flow",
  grid: "/components/grid",
  input: "/components/input",
  "input-area": "/components/input-area",
  "input-group": "/components/input-group",
  "tag-input": "/components/tag-input",
  label: "/components/label",
  "layer-card": "/components/layer-card",
  "layer-dialog": "/components/layer-dialog",
  link: "/components/link",
  loader: "/components/loader",
  meter: "/components/meter",
  pagination: "/components/pagination",
  popover: "/components/popover",
  radio: "/components/radio",
  select: "/components/select",
  "sensitive-input": "/components/sensitive-input",
  "skeleton-line": "/components/skeleton-line",
  slider: "/components/slider",
  switch: "/components/switch",
  table: "/components/table",
  "table-of-contents": "/components/table-of-contents",
  tabs: "/components/tabs",
  text: "/components/text",
  toolbar: "/components/toolbar",
  toast: "/components/toast",
  tooltip: "/components/tooltip",
};

function ToastTriggerButton() {
  const toastManager = useKumoToastManager();
  return (
    <Button
      onClick={() =>
        toastManager.add({
          title: `Toast created`,
          description: "This is a toast notification.",
          variant: "warning",
        })
      }
    >
      Give me a toast
    </Button>
  );
}

export function HomeGrid() {
  const [switchToggled, setSwitchToggled] = useState(true);
  const [checked, setChecked] = useState(true);
  const [collapsibleOpen, setCollapsibleOpen] = useState(false);
  const [paginationPage, setPaginationPage] = useState(1);
  const [value, setValue] = useState<{ id: string; value: string } | null>(
    null,
  );

  const components: Array<{
    name: string;
    id: string;
    Component: React.ReactNode;
  }> = [
    {
      name: "Button",
      id: "button",
      Component: (
        <div className="grid gap-3">
          <Button icon={PlusIcon}>Create Worker</Button>
          <Button variant="primary" icon={PlusIcon}>
            Create Worker
          </Button>
          <Button loading>Create Worker</Button>
        </div>
      ),
    },
    {
      name: "Button Group",
      id: "button-group",
      Component: (
        <ButtonGroup>
          <Button variant="primary">Deploy</Button>
          <Button variant="primary" shape="square" aria-label="More options">
            <CaretDownIcon />
          </Button>
        </ButtonGroup>
      ),
    },
    {
      name: "Input",
      id: "input",
      Component: (
        <div className="grid gap-3">
          <Input placeholder="Type something..." />
          <Input variant="error" value="Invalid!" />
        </div>
      ),
    },
    {
      name: "Tag Input",
      id: "tag-input",
      Component: (
        <TagInput
          className="w-[280px] max-w-full"
          defaultValue={["frontend", "priority"]}
          placeholder="Add a label"
        />
      ),
    },
    {
      name: "Select",
      id: "select",
      Component: (
        <Select
          aria-label="Select version"
          className="w-[200px]"
          placeholder="Select version"
          renderValue={(v) => {
            const labels: Record<string, string> = {
              all: "All deployed versions",
              active: "Active versions",
              specific: "Specific versions",
            };
            if (!v) return "Select a version...";
            return labels[v as string];
          }}
        >
          <Select.Option value="all">All deployed versions</Select.Option>
          <Select.Option value="active">Active versions</Select.Option>
          <Select.Option value="specific">Specific versions</Select.Option>
        </Select>
      ),
    },
    {
      name: "Toolbar",
      id: "toolbar",
      Component: (
        <Toolbar className="max-w-full">
          <Toolbar.Input
            aria-label="Search DNS records"
            placeholder="Search..."
          />
          <Toolbar.Button icon={MagnifyingGlassIcon} aria-label="Search" />
          <Toolbar.Button icon={PlusIcon} aria-label="Add" />
        </Toolbar>
      ),
    },
    {
      name: "Autocomplete",
      id: "autocomplete",
      Component: (
        <Autocomplete
          items={["Apple", "Banana", "Cherry", "Grape", "Mango", "Orange"]}
        >
          <Autocomplete.InputGroup placeholder="Search fruits…" />
          <Autocomplete.Content>
            <Autocomplete.List>
              {(item: string) => (
                <Autocomplete.Item key={item} value={item}>
                  {item}
                </Autocomplete.Item>
              )}
            </Autocomplete.List>
          </Autocomplete.Content>
        </Autocomplete>
      ),
    },
    {
      name: "Combobox",
      id: "combobox",
      Component: (
        <Combobox
          items={[
            { id: "bug", value: "bug" },
            { id: "docs", value: "documentation" },
            { id: "enhancement", value: "enhancement" },
            { id: "help-wanted", value: "help wanted" },
            { id: "good-first-issue", value: "good first issue" },
          ]}
          onValueChange={setValue}
          value={value}
        >
          <Combobox.TriggerInput placeholder="Select an issue..." />
          <Combobox.Content>
            <Combobox.List>
              {(item: { id: string; value: string }) => (
                <Combobox.Item key={item.id} value={item.value}>
                  {item.value}
                </Combobox.Item>
              )}
            </Combobox.List>
          </Combobox.Content>
        </Combobox>
      ),
    },
    {
      name: "Switch",
      id: "switch",
      Component: (
        <Switch
          checked={switchToggled}
          onClick={() => {
            setSwitchToggled(!switchToggled);
          }}
        />
      ),
    },
    {
      name: "Dialog",
      id: "dialog",
      Component: (
        <Dialog.Root>
          <Dialog.Trigger render={(p) => <Button {...p}>Delete</Button>} />
          <Dialog className="p-8">
            <div className="mb-4 flex items-start justify-between gap-4">
              <Dialog.Title className="text-2xl font-semibold">
                Delete Resource?
              </Dialog.Title>
              <Dialog.Close
                aria-label="Close"
                render={(props) => (
                  <Button
                    {...props}
                    variant="secondary"
                    shape="square"
                    icon={<XIcon />}
                    aria-label="Close"
                  />
                )}
              />
            </div>
            <Dialog.Description className="text-kumo-subtle">
              Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do
              eiusmod tempor incididunt ut labore et dolore magna aliqua.
            </Dialog.Description>
            <div className="mt-8 flex justify-end gap-2">
              <Dialog.Close
                render={(props) => (
                  <Button variant="secondary" {...props}>
                    Cancel
                  </Button>
                )}
              />
              <Dialog.Close
                render={(props) => (
                  <Button variant="destructive" {...props}>
                    Delete
                  </Button>
                )}
              />
            </div>
          </Dialog>
        </Dialog.Root>
      ),
    },
    {
      name: "Tooltip",
      id: "tooltip",
      Component: (
        <TooltipProvider>
          <div className="flex gap-2">
            <Tooltip
              content="Add"
              open
              render={
                <Button shape="square" icon={PlusIcon} aria-label="Add" />
              }
            />
            <Tooltip
              content="Change language"
              render={
                <Button
                  shape="square"
                  icon={TranslateIcon}
                  aria-label="Change language"
                />
              }
            />
          </div>
        </TooltipProvider>
      ),
    },
    {
      name: "Dropdown",
      id: "dropdown",
      Component: (
        <DropdownMenu>
          <DropdownMenu.Trigger render={<Button icon={PlusIcon}>Add</Button>} />
          <DropdownMenu.Content>
            <DropdownMenu.Item>Worker</DropdownMenu.Item>
            <DropdownMenu.Item>Pages</DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu>
      ),
    },
    {
      name: "Accordion",
      id: "accordion",
      Component: (
        <div className="w-56">
          <Accordion.Root variant="card" size="sm" defaultValue={["item-1"]}>
            <Accordion.Item value="item-1">
              <Accordion.Header>
                <Accordion.Trigger>What is Kumo?</Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Panel>Cloudflare's design system.</Accordion.Panel>
            </Accordion.Item>
            <Accordion.Item value="item-2">
              <Accordion.Header>
                <Accordion.Trigger>Is it accessible?</Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Panel>Built on Base UI primitives.</Accordion.Panel>
            </Accordion.Item>
          </Accordion.Root>
        </div>
      ),
    },
    {
      name: "Collapsible",
      id: "collapsible",
      Component: (
        <Collapsible.Root
          open={collapsibleOpen}
          onOpenChange={setCollapsibleOpen}
        >
          <Collapsible.DefaultTrigger>What is Kumo?</Collapsible.DefaultTrigger>
          <Collapsible.DefaultPanel>
            <Text>Kumo is Cloudflare's component library.</Text>
          </Collapsible.DefaultPanel>
        </Collapsible.Root>
      ),
    },
    {
      name: "Checkbox",
      id: "checkbox",
      Component: (
        <Checkbox
          label="Max bandwidth"
          checked={checked}
          onCheckedChange={(checked) => {
            setChecked(checked);
          }}
        />
      ),
    },
    {
      name: "LayerCard",
      id: "layer-card",
      Component: (
        <LayerCard className="w-[200px]">
          <LayerCard.Secondary>Next Steps</LayerCard.Secondary>
          <LayerCard.Primary>Hello</LayerCard.Primary>
        </LayerCard>
      ),
    },
    {
      name: "LayerDialog",
      id: "layer-dialog",
      Component: (
        <LayerDialog.Root>
          <LayerDialog.Trigger
            render={(props) => <Button {...props}>Open dialog</Button>}
          />
          <LayerDialog.Content size="sm">
            <LayerDialog.Title>Keyboard shortcuts</LayerDialog.Title>
            <LayerDialog.Description>
              Search components and jump to a page.
            </LayerDialog.Description>
            <LayerDialog.Body>
              <div className="flex items-center justify-between gap-4 rounded-lg bg-kumo-elevated px-3 py-2.5">
                <Text size="sm" variant="secondary">
                  Open command palette
                </Text>
                <span
                  aria-label="Command K"
                  className="flex shrink-0 items-center gap-1"
                >
                  <kbd className="min-w-6 rounded-md bg-kumo-base px-1.5 py-1 text-center text-xs font-medium text-kumo-default ring ring-kumo-line">
                    ⌘
                  </kbd>
                  <kbd className="min-w-6 rounded-md bg-kumo-base px-1.5 py-1 text-center text-xs font-medium text-kumo-default ring ring-kumo-line">
                    K
                  </kbd>
                </span>
              </div>
            </LayerDialog.Body>
          </LayerDialog.Content>
        </LayerDialog.Root>
      ),
    },
    {
      name: "Loader",
      id: "loader",
      Component: <Loader />,
    },
    {
      name: "SkeletonLine",
      id: "skeleton-line",
      Component: (
        <div className="mr-auto flex w-full max-w-[200px] flex-col gap-2">
          <SkeletonLine minWidth={50} maxWidth={100} />
          <SkeletonLine minWidth={100} />
          <SkeletonLine minWidth={50} maxWidth={75} />
        </div>
      ),
    },
    {
      name: "CodeHighlighted",
      id: "code-highlighted",
      Component: (
        <ShikiProvider engine="javascript" languages={["typescript"]}>
          <CodeHighlighted
            lang="typescript"
            code={`const sum = (a: number, b: number) => {
  return a + b;
};`}
          />
        </ShikiProvider>
      ),
    },
    {
      name: "Banner",
      id: "banner",
      Component: (
        <div className="flex flex-col gap-2">
          <Banner description="This is a default banner." />
          <Banner
            icon={<WarningIcon weight="fill" />}
            title="This is an alert banner."
            variant="alert"
          />
          <Banner
            icon={<WarningOctagonIcon weight="fill" />}
            title="This is an error banner."
            variant="error"
          />
        </div>
      ),
    },
    {
      name: "Tabs",
      id: "tabs",
      Component: (
        <Tabs
          tabs={[
            { value: "home", label: "Home" },
            { value: "about", label: "About" },
            { value: "contact", label: "Contact" },
          ]}
        />
      ),
    },
    {
      name: "Badge",
      id: "badge",
      Component: (
        <div className="flex flex-col gap-2">
          <Badge variant="blue">Blue</Badge>
          <Badge variant="green">Green</Badge>
          <Badge variant="orange">Orange</Badge>
          <Badge variant="neutral">Neutral</Badge>
          <Badge variant="red">Red</Badge>
        </div>
      ),
    },
    {
      name: "CloudflareLogo",
      id: "cloudflare-logo",
      Component: <CloudflareLogo className="w-48 max-w-full" />,
    },
    {
      name: "Toast",
      id: "toast",
      Component: (
        <Toasty>
          <ToastTriggerButton />
        </Toasty>
      ),
    },
    {
      name: "Pagination",
      id: "pagination",
      Component: (
        <Pagination
          page={paginationPage}
          perPage={10}
          totalCount={100}
          setPage={setPaginationPage}
          className="w-auto"
        >
          <Pagination.Controls />
        </Pagination>
      ),
    },
    {
      name: "InputArea",
      id: "input-area",
      Component: <InputArea placeholder="Enter your name" />,
    },
    {
      name: "InputGroup",
      id: "input-group",
      Component: <InputGroupDemo />,
    },
    {
      name: "Meter",
      id: "meter",
      Component: (
        <Meter value={75} label="My meter" customValue="100 / 5,000" />
      ),
    },
    {
      name: "Slider",
      id: "slider",
      Component: (
        <Slider
          defaultValue={[25, 75]}
          getAriaLabel={(index) => (index === 0 ? "Minimum" : "Maximum")}
          className="w-48"
        />
      ),
    },
    {
      name: "DatePicker",
      id: "date-picker",
      Component: (
        <div className="scale-85 bg-kumo-base p-4">
          <DatePicker mode="single" />
        </div>
      ),
    },
    {
      name: "Breadcrumbs",
      id: "breadcrumbs",
      Component: (
        <div className="flex items-center gap-1 text-sm">
          <span className="text-kumo-subtle">Home</span>
          <span className="text-kumo-inactive">/</span>
          <span className="text-kumo-subtle">Docs</span>
          <span className="text-kumo-inactive">/</span>
          <span className="font-medium">Page</span>
        </div>
      ),
    },
    {
      name: "ClipboardText",
      id: "clipboard-text",
      Component: <ClipboardText text="npx kumo add button" />,
    },
    {
      name: "CommandPalette",
      id: "command-palette",
      Component: <CommandPaletteBasicDemo />,
    },
    {
      name: "Flow",
      id: "flow",
      Component: (
        <Flow>
          <Flow.Node>Step 1</Flow.Node>
          <Flow.Node>Step 2</Flow.Node>
        </Flow>
      ),
    },
    {
      name: "Link",
      id: "link",
      Component: (
        <div className="flex flex-col gap-2 text-sm">
          <Link href="#">Default link</Link>
          <Link href="#" variant="current">
            Current color link
          </Link>
          <Link href="#" variant="plain">
            Plain link
          </Link>
        </div>
      ),
    },
    {
      name: "Empty",
      id: "empty",
      Component: (
        <div className="flex flex-col items-center gap-1 text-center">
          <span className="text-sm font-medium">No results</span>
          <span className="text-xs text-kumo-subtle">
            Try a different search
          </span>
        </div>
      ),
    },
    {
      name: "Grid",
      id: "grid",
      Component: (
        <Grid variant="side-by-side" gap="sm" className="w-[140px]">
          <GridItem className="rounded bg-kumo-control p-3 text-center text-xs">
            1
          </GridItem>
          <GridItem className="rounded bg-kumo-control p-3 text-center text-xs">
            2
          </GridItem>
          <GridItem className="rounded bg-kumo-control p-3 text-center text-xs">
            3
          </GridItem>
          <GridItem className="rounded bg-kumo-control p-3 text-center text-xs">
            4
          </GridItem>
        </Grid>
      ),
    },
    {
      name: "Label",
      id: "label",
      Component: (
        <div className="flex flex-col gap-2">
          <Label>Default Label</Label>
          <Label showOptional>Optional Field</Label>
          <Label tooltip="More info">With Tooltip</Label>
        </div>
      ),
    },
    {
      name: "Popover",
      id: "popover",
      Component: (
        <Popover>
          <Popover.Trigger render={<Button />}>Open Popover</Popover.Trigger>
          <Popover.Content>
            <Popover.Title>Popover Title</Popover.Title>
            <Popover.Description>This is a popover.</Popover.Description>
          </Popover.Content>
        </Popover>
      ),
    },
    {
      name: "Radio",
      id: "radio",
      Component: (
        <Radio.Group legend="Select option" defaultValue="option1">
          <Radio.Item value="option1" label="Option 1" />
          <Radio.Item value="option2" label="Option 2" />
        </Radio.Group>
      ),
    },
    {
      name: "SensitiveInput",
      id: "sensitive-input",
      Component: <SensitiveInput value="super-secret-api-key" readOnly />,
    },
    {
      name: "Table",
      id: "table",
      Component: (
        <LayerCard className="w-full max-w-[280px] p-0">
          <Table className="text-sm">
            <Table.Header variant="compact">
              <Table.Row>
                <Table.Head>Name</Table.Head>
                <Table.Head className="text-center">Status</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              <Table.Row>
                <Table.Cell>Worker 1</Table.Cell>
                <Table.Cell className="text-center">
                  <Badge appearance="dot" variant="success">
                    Active
                  </Badge>
                </Table.Cell>
              </Table.Row>
              <Table.Row>
                <Table.Cell>Worker 2</Table.Cell>
                <Table.Cell className="text-center">
                  <Badge appearance="dot" variant="neutral">
                    Paused
                  </Badge>
                </Table.Cell>
              </Table.Row>
              <Table.Row>
                <Table.Cell>Worker 3</Table.Cell>
                <Table.Cell className="text-center">
                  <Badge appearance="dot" variant="success">
                    Active
                  </Badge>
                </Table.Cell>
              </Table.Row>
            </Table.Body>
          </Table>
        </LayerCard>
      ),
    },
    {
      name: "TableOfContents",
      id: "table-of-contents",
      Component: (
        <TableOfContents>
          <TableOfContents.Title>On this page</TableOfContents.Title>
          <TableOfContents.List>
            <TableOfContents.Item active>Introduction</TableOfContents.Item>
            <TableOfContents.Item>Installation</TableOfContents.Item>
            <TableOfContents.Item>Usage</TableOfContents.Item>
          </TableOfContents.List>
        </TableOfContents>
      ),
    },
    {
      name: "Text",
      id: "text",
      Component: (
        <div className="flex flex-col gap-1">
          <Text size="lg" bold>
            Large Bold Text
          </Text>
          <Text size="base">Regular text content</Text>
          <Text size="sm" color="subtle">
            Small subtle text
          </Text>
        </div>
      ),
    },
  ];

  return (
    <ul
      data-vr-home-grid
      className="grid auto-rows-min grid-cols-1 gap-px bg-kumo-hairline md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
    >
      {components.map((c) => {
        const route = componentRoutes[c.id] || null;
        return (
          <li
            className="relative flex aspect-square w-full min-w-0 items-center justify-center self-stretch bg-kumo-canvas"
            key={c.name}
          >
            {route ? (
              <a
                href={route}
                className="absolute top-4 left-4 text-base font-medium text-kumo-subtle hover:text-kumo-default"
              >
                {c.name}
              </a>
            ) : (
              <span className="absolute top-4 left-4 text-base font-medium text-kumo-subtle italic">
                {c.name}
              </span>
            )}
            <div className="flex w-full min-w-0 items-center justify-center p-8 leading-normal tracking-normal">
              {c.Component ?? (
                <p className="text-base font-medium text-kumo-subtle">TBD</p>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
