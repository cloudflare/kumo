import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import type { ReactElement } from "react";
import { cleanup, render } from "@testing-library/react";
import { Autocomplete } from "../components/autocomplete/autocomplete";
import { Combobox } from "../components/combobox/combobox";
import { CommandPalette } from "../components/command-palette/command-palette";
import { DateRangePicker } from "../components/date-range-picker/date-range-picker";
import { Input } from "../components/input/input";
import { InputArea } from "../components/input/input-area";
import { InputGroup } from "../components/input-group/input-group";
import { SensitiveInput } from "../components/sensitive-input/sensitive-input";
import { TagInput } from "../components/tag-input/tag-input";

const DEFAULT_VIEWPORT = "width=device-width, initial-scale=1";
const CAPPED_VIEWPORT = `${DEFAULT_VIEWPORT}, maximum-scale=1`;

function addViewport(content = DEFAULT_VIEWPORT) {
  const meta = document.createElement("meta");
  meta.name = "viewport";
  meta.content = content;
  document.head.append(meta);
  return meta;
}

// The hook detects iOS with CSS.supports("-webkit-touch-callout", "none").
// happy-dom's CSS.supports returns true for everything, so stub it.
function mockIOS(isIOS: boolean) {
  vi.stubGlobal("CSS", { supports: () => isIOS });
}

describe("usePreventIOSInputZoom", () => {
  let viewport: HTMLMetaElement;

  beforeEach(() => {
    viewport = addViewport();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.head
      .querySelectorAll('meta[name="viewport"]')
      .forEach((meta) => meta.remove());
  });

  it("leaves the viewport tag alone outside iOS", () => {
    mockIOS(false);
    render(<Input aria-label="Name" />);
    expect(viewport.content).toBe(DEFAULT_VIEWPORT);
  });

  it("caps zoom on iOS while a field is mounted", () => {
    mockIOS(true);
    const first = render(<Input aria-label="First" />);
    const second = render(<Input aria-label="Second" />);
    expect(viewport.content).toBe(CAPPED_VIEWPORT);

    first.unmount();
    expect(viewport.content).toBe(CAPPED_VIEWPORT);

    second.unmount();
    expect(viewport.content).toBe(DEFAULT_VIEWPORT);
  });

  it.each<[string, () => ReactElement]>([
    ["InputArea", () => <InputArea aria-label="Field" />],
    [
      "InputGroup.Input",
      () => (
        <InputGroup>
          <InputGroup.Input aria-label="Field" />
        </InputGroup>
      ),
    ],
    ["SensitiveInput", () => <SensitiveInput aria-label="Field" />],
    ["TagInput", () => <TagInput aria-label="Field" />],
    [
      "Combobox.TriggerInput",
      () => (
        <Combobox items={["Apple"]}>
          <Combobox.TriggerInput aria-label="Field" />
        </Combobox>
      ),
    ],
    [
      "Combobox.Input",
      () => (
        <Combobox items={["Apple"]} defaultOpen>
          <Combobox.TriggerValue />
          <Combobox.Content>
            <Combobox.Input aria-label="Field" />
          </Combobox.Content>
        </Combobox>
      ),
    ],
    [
      "Combobox.TriggerMultipleWithInput",
      () => (
        <Combobox items={["Apple"]} multiple>
          <Combobox.TriggerMultipleWithInput
            aria-label="Field"
            renderItem={(item: string) => (
              <Combobox.Chip key={item}>{item}</Combobox.Chip>
            )}
          />
        </Combobox>
      ),
    ],
    [
      "Autocomplete.InputGroup",
      () => (
        <Autocomplete items={["Apple"]}>
          <Autocomplete.InputGroup />
        </Autocomplete>
      ),
    ],
    [
      "CommandPalette.Input",
      () => (
        <CommandPalette.Root open onOpenChange={() => {}} items={[]}>
          <CommandPalette.Input autoFocus={false} />
        </CommandPalette.Root>
      ),
    ],
    [
      "DateRangePicker",
      () => (
        <DateRangePicker
          onStartDateChange={() => {}}
          onEndDateChange={() => {}}
        />
      ),
    ],
  ])("caps zoom on iOS for %s", (_name, renderField) => {
    mockIOS(true);
    render(renderField());
    expect(viewport.content).toBe(CAPPED_VIEWPORT);
  });

  it("caps zoom before an autoFocus field is focused", () => {
    mockIOS(true);
    let contentAtFocus: string | undefined;
    vi.spyOn(HTMLElement.prototype, "focus").mockImplementation(() => {
      contentAtFocus = viewport.content;
    });

    // oxlint-disable-next-line no-autofocus -- testing autoFocus ordering
    render(<Input aria-label="Search" autoFocus />);
    expect(contentAtFocus).toBe(CAPPED_VIEWPORT);
  });

  it("keeps a maximum-scale the page already sets", () => {
    mockIOS(true);
    viewport.content = `${DEFAULT_VIEWPORT}, maximum-scale=5`;
    const { unmount } = render(<Input aria-label="Name" />);
    expect(viewport.content).toBe(`${DEFAULT_VIEWPORT}, maximum-scale=5`);

    unmount();
    expect(viewport.content).toBe(`${DEFAULT_VIEWPORT}, maximum-scale=5`);
  });

  it("caps a viewport tag that replaced the original while fields are mounted", () => {
    mockIOS(true);
    render(<Input aria-label="First" />);

    viewport.remove();
    const replacement = addViewport();
    render(<Input aria-label="Second" />);
    expect(replacement.content).toBe(CAPPED_VIEWPORT);
  });

  it("does nothing when CSS is undefined, as in jsdom", () => {
    vi.stubGlobal("CSS", undefined);
    expect(() => render(<Input aria-label="Name" />)).not.toThrow();
    expect(viewport.content).toBe(DEFAULT_VIEWPORT);
  });

  it("does nothing on pages without a viewport tag", () => {
    mockIOS(true);
    viewport.remove();
    expect(() => render(<Input aria-label="Name" />)).not.toThrow();
  });
});
