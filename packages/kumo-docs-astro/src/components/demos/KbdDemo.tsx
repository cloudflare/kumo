import { InputGroup, Kbd } from "@cloudflare/kumo";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";

export function KbdBasicDemo() {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Kbd meta>K</Kbd>
      <Kbd meta shift>
        P
      </Kbd>
      <Kbd esc />
      <Kbd enter />
    </div>
  );
}

export function KbdVariantsDemo() {
  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className="flex items-center gap-2">
        <Kbd variant="default" meta>
          K
        </Kbd>
        <span className="text-xs text-kumo-subtle">default</span>
      </div>
      <div className="flex items-center gap-2">
        <Kbd variant="subtle" meta>
          K
        </Kbd>
        <span className="text-xs text-kumo-subtle">subtle</span>
      </div>
      <div className="flex items-center gap-2">
        <Kbd variant="ghost" meta>
          K
        </Kbd>
        <span className="text-xs text-kumo-subtle">ghost</span>
      </div>
    </div>
  );
}

export function KbdTextSizeDemo() {
  return (
    <div className="flex flex-col gap-3 text-kumo-default">
      <p className="text-xs">
        Press <Kbd meta>K</Kbd> to search in extra small text.
      </p>
      <p className="text-sm">
        Press <Kbd meta>K</Kbd> to search in small text.
      </p>
      <p className="text-base">
        Press <Kbd meta>K</Kbd> to search in base text.
      </p>
      <p className="text-lg">
        Press <Kbd meta>K</Kbd> to search in large text.
      </p>
    </div>
  );
}

export function KbdKeysDemo() {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Kbd meta shift>
        P
      </Kbd>
      <Kbd alt>F</Kbd>
      <Kbd ctrl>C</Kbd>
      <Kbd meta enter />
      <Kbd esc />
      <Kbd tab />
      <Kbd space />
      <Kbd backspace />
      <Kbd left />
      <Kbd up />
      <Kbd down />
      <Kbd right />
    </div>
  );
}

export function KbdInContextDemo() {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-kumo-default">
        Press <Kbd meta>K</Kbd> to open search, or <Kbd>G</Kbd> then{" "}
        <Kbd>D</Kbd> to jump to the dashboard.
      </p>
      <div className="max-w-xs">
        <InputGroup>
          <InputGroup.Addon>
            <MagnifyingGlassIcon />
          </InputGroup.Addon>
          <InputGroup.Input
            placeholder="Search..."
            aria-label="Search"
            aria-keyshortcuts="Meta+K Control+K"
          />
          <InputGroup.Addon align="end">
            <Kbd variant="ghost" meta>
              K
            </Kbd>
          </InputGroup.Addon>
        </InputGroup>
      </div>
      <div className="flex flex-wrap items-center gap-4 text-xs text-kumo-subtle">
        <span className="flex items-baseline gap-1">
          <Kbd up />
          <Kbd down />
          <span>navigate</span>
        </span>
        <span className="flex items-baseline gap-1">
          <Kbd enter />
          <span>open</span>
        </span>
        <span className="flex items-baseline gap-1">
          <Kbd esc />
          <span>close</span>
        </span>
      </div>
    </div>
  );
}
