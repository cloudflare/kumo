import { describe, it, expect } from "vite-plus/test";
import { plugin, preset, rules, KUMO_OXLINT_RULES } from "../index";
import { runOxlintRule } from "./test-utils";

describe("@cloudflare/kumo/oxlint preset", () => {
  it("exports plugin, preset, and all 7 rules", () => {
    expect(plugin.meta.name).toBe("kumo");
    expect(Object.keys(rules).sort()).toEqual([
      "no-deprecated-components",
      "no-deprecated-props",
      "no-list-child-spacing",
      "no-onclick-navigation",
      "no-primitive-colors",
      "no-tailwind-dark-variant",
      "tooltip-no-interactive-content",
    ]);
    expect(preset.jsPlugins).toHaveLength(1);
    expect(preset.rules).toEqual(KUMO_OXLINT_RULES);
  });
});

describe("kumo/no-primitive-colors", () => {
  const rule = rules["no-primitive-colors"];

  it("allows Kumo semantic tokens, builtins, and non-color utilities", () => {
    const valid = `
      export const A = () => (
        <div className="bg-kumo-base text-kumo-default border-kumo-line bg-white text-black text-sm border-2 bg-linear-to-r" />
      );
    `;
    expect(runOxlintRule(rule, valid)).toHaveLength(0);
  });

  it("flags Tailwind primitive colors", () => {
    const invalid = `export const A = () => <div className="bg-blue-500 text-gray-900" />;`;
    const reports = runOxlintRule(rule, invalid);
    expect(reports).toHaveLength(1);
    expect(reports[0].messageId).toBe("no-primitive-colors");
  });

  it("flags unknown kumo-* color tokens", () => {
    const invalidKumo = `export const A = () => <div className="bg-kumo-nonexistent" />;`;
    expect(runOxlintRule(rule, invalidKumo)).toHaveLength(1);
  });

  it("names the kumo-* token it does not know", () => {
    const reports = runOxlintRule(
      rule,
      `export const A = () => <div className="focus:ring-kumo-ring" />;`,
    );
    expect(reports[0].messageId).toBe("invalid-color-token");
    expect(reports[0].data?.tokenName).toBe("kumo-ring");
  });

  it.each([
    "bg-not-a-token",
    "bg-cl1-gray-9 text-muted border-border",
    "text-start text-end",
    "bg-cover bg-no-repeat bg-gradient-to-r",
    "border-s-2 border-b-kumo-line border-t-kumo-hairline",
  ])("ignores app tokens and non-color utilities: %s", (className) => {
    const code = `export const A = () => <div className="${className}" />;`;
    expect(runOxlintRule(rule, code)).toHaveLength(0);
  });

  it.each([
    "border-b-red-500",
    "border-t-blue-200",
    "border-x-gray-100",
    "border-s-neutral-900/50",
    "border-red-500",
    "border-sky-500",
  ])("flags palette colors with side prefixes: %s", (className) => {
    const code = `export const A = () => <div className="${className}" />;`;
    expect(runOxlintRule(rule, code)).toHaveLength(1);
  });

  it("flags unknown kumo-* tokens with side prefixes", () => {
    const code = `export const A = () => <div className="border-b-kumo-nope" />;`;
    expect(runOxlintRule(rule, code)).toHaveLength(1);
  });
});

describe("kumo/no-tailwind-dark-variant", () => {
  const rule = rules["no-tailwind-dark-variant"];

  it("allows semantic tokens and non-Tailwind objects with a dark key", () => {
    const valid = `
      const theme = { dark: "vesper", light: "github-light" };
      export const A = () => <div className="bg-kumo-base text-kumo-default" data-t={theme.dark} />;
    `;
    expect(runOxlintRule(rule, valid)).toHaveLength(0);
  });

  it("flags dark:* variants in other JSX attributes", () => {
    const prefix = "dark";
    const code = `
      export const A = () => (
        <Foo
          containerClassName="${prefix}:bg-black"
          classNames={{ root: "${prefix}:text-white" }}
          surfaceClassName={\`p-2 ${prefix}:bg-black\`}
        />
      );
    `;
    expect(runOxlintRule(rule, code)).toHaveLength(3);
  });

  it("reports classes inside template interpolations once", () => {
    const prefix = "dark";
    const interpolated = `\`p-2 \${on ? "${prefix}:bg-black bg-blue-500" : ""}\``;
    const inClass = `export const A = () => <div className={${interpolated}} />;`;
    expect(runOxlintRule(rule, inClass)).toHaveLength(1);
    expect(runOxlintRule(rules["no-primitive-colors"], inClass)).toHaveLength(
      1,
    );
    expect(
      runOxlintRule(rule, `export const cls = ${interpolated};`),
    ).toHaveLength(1);
  });

  it("flags dark:* variants in className and standalone strings", () => {
    const prefix = "dark";
    const inClass = `export const A = () => <div className="bg-white ${prefix}:bg-black" />;`;
    expect(runOxlintRule(rule, inClass)).toHaveLength(1);

    const inVar = `export const cls = "text-black ${prefix}:text-white";`;
    expect(runOxlintRule(rule, inVar)).toHaveLength(1);
  });
});

describe("kumo/no-deprecated-components", () => {
  const rule = rules["no-deprecated-components"];

  it("flags deprecated subcomponents", () => {
    const invalid = `
      import { InputGroup, LayerDialog } from "@cloudflare/kumo";
      export const A = () => (
        <>
          <InputGroup.Label>https://</InputGroup.Label>
          <InputGroup.Description>.com</InputGroup.Description>
          <LayerDialog.Actions.Primary>Save</LayerDialog.Actions.Primary>
        </>
      );
    `;
    expect(runOxlintRule(rule, invalid)).toHaveLength(3);
  });

  it("flags the Dialog parts exported under their own names", () => {
    const invalid = `
      import { DialogRoot, DialogTrigger, DialogTitle, DialogDescription, DialogClose } from "@cloudflare/kumo";
    `;
    expect(runOxlintRule(rule, invalid)).toHaveLength(5);
  });

  it("allows CodeHighlighted, server CodeBlock, type-only imports, and non-Kumo components", () => {
    const valid = `
      import { CodeHighlighted, ShikiProvider } from "@cloudflare/kumo/code";
      import { CodeBlock, highlightCode } from "@cloudflare/kumo/code/server";
      import type { CodeProps } from "@cloudflare/kumo";
      import { Code, Surface } from "./local-ui";
      export const A = ({ html }: { html: string }) => (
        <>
          <ShikiProvider languages={["tsx"]}>
            <CodeHighlighted code="const x = 1;" lang="tsx" />
          </ShikiProvider>
          <CodeBlock html={html} />
          <Code>local</Code>
          <Surface>local</Surface>
        </>
      );
    `;
    expect(runOxlintRule(rule, valid)).toHaveLength(0);
  });

  it("flags importing or rendering deprecated Kumo components with replacement guidance", () => {
    const invalid = `
      import { Code, CodeBlock, DateRangePicker, Dialog, MenuBar, Surface } from "@cloudflare/kumo";
      import { CodeBlock as SubpathCodeBlock } from "@cloudflare/kumo/components/code";
      import * as Kumo from "@cloudflare/kumo";
      export const A = () => (
        <>
          <Code code="const x = 1;" lang="ts" />
          <Code.Block code="const x = 1;" lang="ts" />
          <CodeBlock code="const x = 1;" lang="ts" />
          <SubpathCodeBlock code="const x = 1;" lang="ts" />
          <Kumo.CodeBlock code="const x = 1;" lang="ts" />
          <DateRangePicker />
          <Dialog />
          <MenuBar />
          <Surface />
        </>
      );
    `;
    const reports = runOxlintRule(rule, invalid);
    expect(reports.map((r) => r.data?.component)).toEqual([
      // 7 import specifiers
      "Code",
      "CodeBlock",
      "DateRangePicker",
      "Dialog",
      "MenuBar",
      "Surface",
      "CodeBlock",
      // 9 JSX elements
      "Code",
      "Code.Block",
      "CodeBlock",
      "CodeBlock",
      "CodeBlock",
      "DateRangePicker",
      "Dialog",
      "MenuBar",
      "Surface",
    ]);

    const codeHint = reports[0].data?.hint ?? "";
    expect(codeHint).toContain("CodeHighlighted");
    expect(codeHint).toContain("@cloudflare/kumo/code");
    expect(codeHint).toContain("@cloudflare/kumo/code/server");
    expect(codeHint).toContain(
      "https://kumo-ui.com/components/code-highlighted",
    );
  });
});

describe("kumo/no-deprecated-props", () => {
  const rule = rules["no-deprecated-props"];

  it("allows current props on Kumo components and ignores non-Kumo components", () => {
    const valid = `
      import { Banner, Checkbox, Table } from "@cloudflare/kumo";
      import { Select } from "./local-select";
      export const A = () => (
        <>
          <Banner title="Heads up" description="Saved." />
          <Checkbox onCheckedChange={() => {}} />
          <Select hideLabel />
          <Table.CheckCell onChange={() => {}} />
        </>
      );
    `;
    expect(runOxlintRule(rule, valid)).toHaveLength(0);
  });

  it("flags deprecated props on Kumo components including aliased and subpath imports", () => {
    const invalid = `
      import { Banner as KumoBanner, DropdownMenu, Surface, Table, Tooltip } from "@cloudflare/kumo";
      import { Select } from "@cloudflare/kumo/components/select";
      export const A = () => (
        <>
          <KumoBanner text="Old" />
          <DropdownMenu.Item href="/settings">Settings</DropdownMenu.Item>
          <Tooltip asChild content="Tip"><button>Hi</button></Tooltip>
          <Select hideLabel />
          <Surface as="section" />
          <Table.CheckCell onValueChange={() => {}} />
          <Table.CheckHead onValueChange={() => {}} />
        </>
      );
    `;
    const reports = runOxlintRule(rule, invalid);
    expect(reports.map((r) => `${r.data?.component}.${r.data?.prop}`)).toEqual([
      "Banner.text",
      "DropdownMenu.Item.href",
      "Tooltip.asChild",
      "Select.hideLabel",
      "Surface.as",
      "Table.CheckCell.onValueChange",
      "Table.CheckHead.onValueChange",
    ]);
  });
});

describe("kumo/no-onclick-navigation", () => {
  const rule = rules["no-onclick-navigation"];

  it("allows non-navigation handlers, multi-step handlers, reload, history deltas, and non-Kumo buttons", () => {
    const valid = `
      import { Button } from "@cloudflare/kumo";
      import { Button as LocalButton } from "./button";
      export const A = ({ navigate, save }: any) => (
        <>
          <Button onClick={() => save()}>Save</Button>
          <Button onClick={() => { save(); navigate("/done"); }}>Save & go</Button>
          <Button onClick={() => navigate(-1)}>Back</Button>
          <Button onClick={() => window.location.reload()}>Reload</Button>
          <LocalButton onClick={() => navigate("/local")}>Local</LocalButton>
        </>
      );
    `;
    expect(runOxlintRule(rule, valid)).toHaveLength(0);
  });

  it("flags Kumo Buttons whose onClick only navigates", () => {
    const invalid = `
      import { Button } from "@cloudflare/kumo";
      import * as Kumo from "@cloudflare/kumo";
      export const A = ({ navigate, router }: any) => (
        <>
          <Button onClick={() => navigate("/settings")}>Settings</Button>
          <Button onClick={() => { router.push("/docs"); }}>Docs</Button>
          <Button onClick={() => window.open("https://cloudflare.com")}>CF</Button>
          <Button onClick={() => { window.location.href = "/home"; }}>Home</Button>
          <Kumo.Button onClick={() => location.assign("/login")}>Login</Kumo.Button>
        </>
      );
    `;
    const reports = runOxlintRule(rule, invalid);
    expect(reports).toHaveLength(5);
    expect(reports.every((r) => r.messageId === "no-onclick-navigation")).toBe(
      true,
    );
  });
});

describe("kumo/tooltip-no-interactive-content", () => {
  const rule = rules["tooltip-no-interactive-content"];

  it("allows non-interactive content in Tooltip and interactive triggers as children", () => {
    const valid = `
      import { Tooltip, Button } from "@cloudflare/kumo";
      export const A = () => (
        <>
          <Tooltip content="Save changes" render={<Button />}>Save</Tooltip>
          <Tooltip content={<span>Press <strong>Cmd+S</strong></span>}>
            <Button>Save</Button>
          </Tooltip>
        </>
      );
    `;
    expect(runOxlintRule(rule, valid)).toHaveLength(0);
  });

  it("flags interactive elements inside Tooltip content prop and Tooltip.Popup primitive", () => {
    const invalid = `
      import { Tooltip, Link } from "@cloudflare/kumo";
      import { Tooltip as TooltipPrimitive } from "@cloudflare/kumo/primitives/tooltip";
      export const A = () => (
        <>
          <Tooltip content={<a href="/docs">Read docs</a>}>Info</Tooltip>
          <Tooltip content={<div>See <Link href="/docs">docs</Link></div>}>Info</Tooltip>
          <Tooltip content={<span onClick={() => {}}>Click</span>}>Info</Tooltip>
          <Tooltip content={<span tabIndex={0}>Focus</span>}>Info</Tooltip>
          <TooltipPrimitive.Popup><button type="button">Close</button></TooltipPrimitive.Popup>
        </>
      );
    `;
    const reports = runOxlintRule(rule, invalid);
    expect(reports.map((r) => r.data?.element)).toEqual([
      "a",
      "Link",
      "span",
      "span",
      "button",
    ]);
  });
});

describe("kumo/no-list-child-spacing", () => {
  const rule = rules["no-list-child-spacing"];

  it("allows auto margins that push content to the row end", () => {
    const valid = `
      import { DropdownMenu } from "@cloudflare/kumo";
      export const A = () => (
        <DropdownMenu.Item>
          <span className="ml-auto">⌘K</span>
          <span className="sm:ms-auto">on</span>
        </DropdownMenu.Item>
      );
    `;
    expect(runOxlintRule(rule, valid)).toHaveLength(0);
  });

  it("allows unmargined direct children, nested margins, and non-Kumo items", () => {
    const valid = `
      import { Combobox, DropdownMenu } from "@cloudflare/kumo";
      import { Item } from "./custom-menu";
      export const A = () => (
        <>
          <DropdownMenu.Item>
            <svg className="size-4" />
            <span>Edit</span>
          </DropdownMenu.Item>
          <DropdownMenu.Item>
            <p className="m-0">Zero reset is fine</p>
            <div><span className="ml-2">Nested is fine</span></div>
          </DropdownMenu.Item>
          <Combobox.Item value="a">
            <svg className="mr-2" />
            Needed: this row has no gap between its children
          </Combobox.Item>
          <Item><span className="mr-2">Non-Kumo</span></Item>
        </>
      );
    `;
    expect(runOxlintRule(rule, valid)).toHaveLength(0);
  });

  it("flags margin utilities on direct children of Kumo list row components", () => {
    const invalid = `
      import { DropdownMenu, CommandPalette } from "@cloudflare/kumo";
      export const A = ({ show }: { show: boolean }) => (
        <>
          <DropdownMenu.Item>
            <svg className="size-4 mr-2" />
            Edit
          </DropdownMenu.Item>
          <DropdownMenu.LinkItem href="/a">
            {show && <span className="ms-1.5">Tag</span>}
          </DropdownMenu.LinkItem>
          <CommandPalette.Item value="c">
            <span className="sm:me-2">Action</span>
          </CommandPalette.Item>
        </>
      );
    `;
    const reports = runOxlintRule(rule, invalid);
    expect(reports.map((r) => `${r.data?.parent}:${r.data?.margin}`)).toEqual([
      "DropdownMenu.Item:mr-2",
      "DropdownMenu.LinkItem:ms-1.5",
      "CommandPalette.Item:sm:me-2",
    ]);
  });
});
