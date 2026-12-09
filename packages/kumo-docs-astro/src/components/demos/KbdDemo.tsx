import { InputGroup, Kbd } from "@cloudflare/kumo";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";

export function KbdBasicDemo() {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Kbd meta>K</Kbd>
      <Kbd meta shift>
        P
      </Kbd>
      <Kbd>Esc</Kbd>
      <Kbd>↵</Kbd>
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

export function KbdSizesDemo() {
  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className="flex items-center gap-2">
        <Kbd size="xs" meta>
          K
        </Kbd>
        <span className="text-xs text-kumo-subtle">xs</span>
      </div>
      <div className="flex items-center gap-2">
        <Kbd size="sm" meta>
          K
        </Kbd>
        <span className="text-xs text-kumo-subtle">sm</span>
      </div>
      <div className="flex items-center gap-2">
        <Kbd size="base" meta>
          K
        </Kbd>
        <span className="text-xs text-kumo-subtle">base</span>
      </div>
    </div>
  );
}

export function KbdPlatformDemo() {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="w-28 text-xs text-kumo-subtle">macOS</span>
        <Kbd platform="mac" meta>
          K
        </Kbd>
        <Kbd platform="mac" meta shift>
          P
        </Kbd>
        <Kbd platform="mac" alt>
          F
        </Kbd>
        <Kbd platform="mac" ctrl>
          C
        </Kbd>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="w-28 text-xs text-kumo-subtle">Windows / Linux</span>
        <Kbd platform="other" meta>
          K
        </Kbd>
        <Kbd platform="other" meta shift>
          P
        </Kbd>
        <Kbd platform="other" alt>
          F
        </Kbd>
        <Kbd platform="other" ctrl>
          C
        </Kbd>
      </div>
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
        <span className="flex items-center gap-1">
          <Kbd size="xs">↑</Kbd>
          <Kbd size="xs">↓</Kbd>
          <span>navigate</span>
        </span>
        <span className="flex items-center gap-1">
          <Kbd size="xs">↵</Kbd>
          <span>open</span>
        </span>
        <span className="flex items-center gap-1">
          <Kbd size="xs">Esc</Kbd>
          <span>close</span>
        </span>
      </div>
    </div>
  );
}
