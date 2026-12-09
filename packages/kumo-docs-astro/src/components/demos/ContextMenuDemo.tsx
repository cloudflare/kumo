import { useState } from "react";
import { ContextMenu } from "@cloudflare/kumo";
import {
  ArrowSquareOutIcon,
  BookOpenIcon,
  CopyIcon,
  ExportIcon,
  FolderIcon,
  GearIcon,
  PencilSimpleIcon,
  ShareNetworkIcon,
  TrashIcon,
} from "@phosphor-icons/react";

export function ContextMenuBasicDemo() {
  const [lastAction, setLastAction] = useState<string | null>(null);

  return (
    <div className="flex flex-col items-center gap-2">
      <ContextMenu>
        <ContextMenu.Trigger className="flex h-36 w-72 items-center justify-center rounded-lg border border-dashed border-kumo-line bg-kumo-elevated text-sm text-kumo-subtle select-none">
          Right-click here
        </ContextMenu.Trigger>
        <ContextMenu.Content>
          <ContextMenu.Item
            icon={PencilSimpleIcon}
            onClick={() => setLastAction("Renamed")}
          >
            Rename
            <ContextMenu.Shortcut>⌘R</ContextMenu.Shortcut>
          </ContextMenu.Item>
          <ContextMenu.Item
            icon={CopyIcon}
            onClick={() => setLastAction("Duplicated")}
          >
            Duplicate
            <ContextMenu.Shortcut>⌘D</ContextMenu.Shortcut>
          </ContextMenu.Item>
          <ContextMenu.Item
            icon={ShareNetworkIcon}
            onClick={() => setLastAction("Copied link")}
          >
            Copy link
          </ContextMenu.Item>
          <ContextMenu.Separator />
          <ContextMenu.Item
            icon={TrashIcon}
            variant="danger"
            onClick={() => setLastAction("Deleted")}
          >
            Delete
            <ContextMenu.Shortcut>⌫</ContextMenu.Shortcut>
          </ContextMenu.Item>
        </ContextMenu.Content>
      </ContextMenu>
      <p className="text-sm text-kumo-subtle">
        {lastAction ? (
          <>
            Last action: <span className="text-kumo-default">{lastAction}</span>
          </>
        ) : (
          "Right-click the box to open the menu"
        )}
      </p>
    </div>
  );
}

export function ContextMenuCheckboxDemo() {
  const [showGrid, setShowGrid] = useState(true);
  const [showRulers, setShowRulers] = useState(false);
  const [snapToGrid, setSnapToGrid] = useState(true);

  return (
    <ContextMenu>
      <ContextMenu.Trigger className="flex h-32 w-72 items-center justify-center rounded-lg border border-dashed border-kumo-line bg-kumo-elevated text-sm text-kumo-subtle select-none">
        Right-click for view options
      </ContextMenu.Trigger>
      <ContextMenu.Content>
        <ContextMenu.Group>
          <ContextMenu.Label>Canvas</ContextMenu.Label>
          <ContextMenu.CheckboxItem
            checked={showGrid}
            onCheckedChange={setShowGrid}
          >
            Show grid
          </ContextMenu.CheckboxItem>
          <ContextMenu.CheckboxItem
            checked={showRulers}
            onCheckedChange={setShowRulers}
          >
            Show rulers
          </ContextMenu.CheckboxItem>
          <ContextMenu.CheckboxItem
            checked={snapToGrid}
            onCheckedChange={setSnapToGrid}
          >
            Snap to grid
          </ContextMenu.CheckboxItem>
        </ContextMenu.Group>
      </ContextMenu.Content>
    </ContextMenu>
  );
}

const folders = [
  { id: "production", label: "Production" },
  { id: "staging", label: "Staging" },
  { id: "archive", label: "Archive" },
];

export function ContextMenuNestedDemo() {
  const [folder, setFolder] = useState("production");

  return (
    <ContextMenu>
      <ContextMenu.Trigger className="flex h-32 w-72 items-center justify-center rounded-lg border border-dashed border-kumo-line bg-kumo-elevated text-sm text-kumo-subtle select-none">
        Right-click for nested menu
      </ContextMenu.Trigger>
      <ContextMenu.Content>
        <ContextMenu.Item icon={PencilSimpleIcon}>Edit</ContextMenu.Item>
        <ContextMenu.Item icon={CopyIcon}>Duplicate</ContextMenu.Item>

        <ContextMenu.Sub>
          <ContextMenu.SubTrigger icon={FolderIcon}>
            Move to
          </ContextMenu.SubTrigger>
          <ContextMenu.SubContent>
            <ContextMenu.Group>
              <ContextMenu.RadioGroup value={folder} onValueChange={setFolder}>
                {folders.map((item) => (
                  <ContextMenu.RadioItem key={item.id} value={item.id}>
                    {item.label}
                    <ContextMenu.RadioItemIndicator />
                  </ContextMenu.RadioItem>
                ))}
              </ContextMenu.RadioGroup>
            </ContextMenu.Group>
          </ContextMenu.SubContent>
        </ContextMenu.Sub>

        <ContextMenu.Sub>
          <ContextMenu.SubTrigger icon={ExportIcon}>
            Export as
          </ContextMenu.SubTrigger>
          <ContextMenu.SubContent>
            <ContextMenu.Item>JSON</ContextMenu.Item>
            <ContextMenu.Item>CSV</ContextMenu.Item>
            <ContextMenu.Item>Markdown</ContextMenu.Item>
          </ContextMenu.SubContent>
        </ContextMenu.Sub>

        <ContextMenu.Separator />
        <ContextMenu.Item icon={TrashIcon} variant="danger">
          Delete
        </ContextMenu.Item>
      </ContextMenu.Content>
    </ContextMenu>
  );
}

export function ContextMenuLinkItemDemo() {
  return (
    <ContextMenu>
      <ContextMenu.Trigger className="flex h-32 w-72 items-center justify-center rounded-lg border border-dashed border-kumo-line bg-kumo-elevated text-sm text-kumo-subtle select-none">
        Right-click for links
      </ContextMenu.Trigger>
      <ContextMenu.Content>
        <ContextMenu.LinkItem href="/settings" icon={GearIcon}>
          Settings
        </ContextMenu.LinkItem>
        <ContextMenu.LinkItem href="/docs" icon={BookOpenIcon}>
          Documentation
        </ContextMenu.LinkItem>
        <ContextMenu.Separator />
        <ContextMenu.LinkItem
          href="https://developers.cloudflare.com"
          target="_blank"
          icon={ArrowSquareOutIcon}
        >
          Developer Docs
        </ContextMenu.LinkItem>
      </ContextMenu.Content>
    </ContextMenu>
  );
}
