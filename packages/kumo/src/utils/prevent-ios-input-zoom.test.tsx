import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import type { ReactElement } from "react";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { Autocomplete } from "../components/autocomplete/autocomplete";
import { Combobox } from "../components/combobox/combobox";
import { CommandPalette } from "../components/command-palette/command-palette";
import { DateRangePicker } from "../components/date-range-picker/date-range-picker";
import { Input } from "../components/input/input";
import { InputArea } from "../components/input/input-area";
import { InputGroup } from "../components/input-group/input-group";
import { SensitiveInput } from "../components/sensitive-input/sensitive-input";
import { TagInput } from "../components/tag-input/tag-input";
import {
  PREVENT_FOCUS_ZOOM_ATTR,
  registerPreventIOSInputZoom,
  resetPreventIOSInputZoomForTests,
} from "./prevent-ios-input-zoom";

const DEFAULT_VIEWPORT = "width=device-width, initial-scale=1";
const CAPPED_VIEWPORT = `${DEFAULT_VIEWPORT}, maximum-scale=1`;
const MARKED_FIELD = `[${PREVENT_FOCUS_ZOOM_ATTR}]`;

function addViewport(content = DEFAULT_VIEWPORT) {
  const meta = document.createElement("meta");
  meta.name = "viewport";
  meta.content = content;
  document.head.append(meta);
  return meta;
}

// iOS is detected with CSS.supports("-webkit-touch-callout", "none").
// happy-dom's CSS.supports returns true for everything, so stub it.
function mockIOS(isIOS: boolean) {
  vi.stubGlobal("CSS", { supports: () => isIOS });
}

function kumoField(container: ParentNode = document) {
  const field = container.querySelector<HTMLElement>(MARKED_FIELD);
  if (!field) throw new Error("No marked field rendered");
  return field;
}

function focus(element: HTMLElement) {
  act(() => element.focus());
}

function blur(element: HTMLElement) {
  act(() => element.blur());
}

describe("preventIOSInputZoom", () => {
  let viewport: HTMLMetaElement;

  beforeEach(() => {
    viewport = addViewport();
  });

  afterEach(() => {
    (document.activeElement as HTMLElement | null)?.blur();
    cleanup();
    resetPreventIOSInputZoomForTests();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.head
      .querySelectorAll('meta[name="viewport"]')
      .forEach((meta) => meta.remove());
  });

  it("leaves the viewport tag alone outside iOS", () => {
    mockIOS(false);
    const { container } = render(<Input aria-label="Name" />);
    focus(kumoField(container));
    expect(viewport.content).toBe(DEFAULT_VIEWPORT);
  });

  it("caps zoom only while a field has focus", () => {
    mockIOS(true);
    const { container } = render(<Input aria-label="Name" />);
    expect(viewport.content).toBe(DEFAULT_VIEWPORT);

    const field = kumoField(container);
    focus(field);
    expect(viewport.content).toBe(CAPPED_VIEWPORT);

    blur(field);
    expect(viewport.content).toBe(DEFAULT_VIEWPORT);
  });

  it.each<[string, () => ReactElement]>([
    ["Input", () => <Input aria-label="Field" />],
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
  ])("caps zoom on iOS when %s has focus", (_name, renderField) => {
    mockIOS(true);
    render(renderField());
    // Some fields render in a portal, so search the whole document.
    focus(kumoField());
    expect(viewport.content).toBe(CAPPED_VIEWPORT);
  });

  it("keeps the cap when focus moves straight to another Kumo field", () => {
    mockIOS(true);
    const { getByLabelText } = render(
      <>
        <Input aria-label="First" />
        <InputArea aria-label="Second" />
      </>,
    );
    focus(getByLabelText("First"));

    // Record every change to the tag while switching fields.
    const observer = new MutationObserver(() => {});
    observer.observe(viewport, {
      attributeFilter: ["content"],
      attributeOldValue: true,
    });
    focus(getByLabelText("Second"));
    const changes = observer.takeRecords();
    observer.disconnect();

    expect(viewport.content).toBe(CAPPED_VIEWPORT);
    expect(changes).toHaveLength(0);
  });

  it("removes the cap when focus moves to a non-Kumo field", () => {
    mockIOS(true);
    const { getByLabelText } = render(
      <>
        <Input aria-label="Kumo" />
        <input aria-label="Plain" />
      </>,
    );
    focus(getByLabelText("Kumo"));
    expect(viewport.content).toBe(CAPPED_VIEWPORT);

    focus(getByLabelText("Plain"));
    expect(viewport.content).toBe(DEFAULT_VIEWPORT);
  });

  it("marks fields on every platform so server and client markup match", () => {
    mockIOS(false);
    const { container } = render(<Input aria-label="Name" />);
    expect(
      container.querySelector("input")?.getAttribute(PREVENT_FOCUS_ZOOM_ATTR),
    ).toBe("");
  });

  it("ignores unmarked fields", () => {
    mockIOS(true);
    const { getByLabelText } = render(
      <>
        <Input aria-label="Kumo" />
        <input aria-label="Plain" />
      </>,
    );
    focus(getByLabelText("Plain"));
    expect(viewport.content).toBe(DEFAULT_VIEWPORT);
  });

  it("removes the cap when the focused field is removed", async () => {
    mockIOS(true);
    const { container, rerender } = render(<Input aria-label="Name" />);
    focus(kumoField(container));
    expect(viewport.content).toBe(CAPPED_VIEWPORT);

    rerender(<span />);
    await waitFor(() => expect(viewport.content).toBe(DEFAULT_VIEWPORT));
  });

  it("still caps when a consumer stops focus event propagation", () => {
    mockIOS(true);
    const { container } = render(
      <Input
        aria-label="Name"
        onFocus={(event) => event.stopPropagation()}
        onBlur={(event) => event.stopPropagation()}
      />,
    );
    const field = kumoField(container);

    focus(field);
    expect(viewport.content).toBe(CAPPED_VIEWPORT);

    blur(field);
    expect(viewport.content).toBe(DEFAULT_VIEWPORT);
  });

  it("caps zoom for an autoFocus field", () => {
    mockIOS(true);
    // oxlint-disable-next-line no-autofocus -- testing autoFocus ordering
    render(<Input aria-label="Search" autoFocus />);
    expect(viewport.content).toBe(CAPPED_VIEWPORT);
  });

  it("caps zoom for a field that had focus before registration", () => {
    mockIOS(true);
    const field = document.createElement("input");
    field.setAttribute(PREVENT_FOCUS_ZOOM_ATTR, "");
    document.body.append(field);
    field.focus();

    registerPreventIOSInputZoom();
    expect(viewport.content).toBe(CAPPED_VIEWPORT);

    field.remove();
  });

  it("caps zoom for a consumer's own marked field", () => {
    mockIOS(true);
    const { getByLabelText } = render(
      <>
        <Input aria-label="Kumo" />
        <input aria-label="Own" {...{ [PREVENT_FOCUS_ZOOM_ATTR]: "" }} />
      </>,
    );
    focus(getByLabelText("Own"));
    expect(viewport.content).toBe(CAPPED_VIEWPORT);
  });

  it("lets a consumer unmark a Kumo field", () => {
    mockIOS(true);
    const { container } = render(
      <Input aria-label="Name" {...{ [PREVENT_FOCUS_ZOOM_ATTR]: undefined }} />,
    );
    const field = container.querySelector("input")!;
    expect(field.hasAttribute(PREVENT_FOCUS_ZOOM_ATTR)).toBe(false);

    focus(field);
    expect(viewport.content).toBe(DEFAULT_VIEWPORT);
  });

  it("registers its listeners once however many fields mount", () => {
    mockIOS(true);
    const addEventListener = vi.spyOn(document, "addEventListener");
    render(
      <>
        <Input aria-label="One" />
        <Input aria-label="Two" />
        <InputArea aria-label="Three" />
      </>,
    );
    const focusInCalls = addEventListener.mock.calls.filter(
      ([type]) => type === "focusin",
    );
    expect(focusInCalls).toHaveLength(1);
  });

  it("keeps a maximum-scale the page already sets", () => {
    mockIOS(true);
    viewport.content = `${DEFAULT_VIEWPORT}, maximum-scale=5`;
    const { container } = render(<Input aria-label="Name" />);
    const field = kumoField(container);

    focus(field);
    expect(viewport.content).toBe(`${DEFAULT_VIEWPORT}, maximum-scale=5`);

    blur(field);
    expect(viewport.content).toBe(`${DEFAULT_VIEWPORT}, maximum-scale=5`);
  });

  it("does nothing on pages without a viewport tag", () => {
    mockIOS(true);
    viewport.remove();
    const { container } = render(<Input aria-label="Name" />);
    expect(() => focus(kumoField(container))).not.toThrow();
  });

  it("does nothing when CSS is undefined, as in jsdom", () => {
    vi.stubGlobal("CSS", undefined);
    const { container } = render(<Input aria-label="Name" />);
    expect(() => focus(kumoField(container))).not.toThrow();
    expect(viewport.content).toBe(DEFAULT_VIEWPORT);
  });
});
