import { describe, it, expect } from "vite-plus/test";
import { createRef } from "react";
import { render, screen } from "@testing-library/react";
import { Avatar } from "./avatar";

describe("Avatar", () => {
  it("exports compound parts with display names and forwards refs", () => {
    expect(Avatar.displayName).toBe("Avatar");
    expect(Avatar.Root).toBe(Avatar);
    expect(Avatar.Image.displayName).toBe("Avatar.Image");
    expect(Avatar.Fallback.displayName).toBe("Avatar.Fallback");
    expect(Avatar.Group.displayName).toBe("Avatar.Group");
    expect(Avatar.Overflow.displayName).toBe("Avatar.Overflow");

    const rootRef = createRef<HTMLSpanElement>();
    const groupRef = createRef<HTMLDivElement>();
    render(
      <Avatar.Group ref={groupRef} aria-label="Team">
        <Avatar ref={rootRef} aria-label="Ada Lovelace">
          <Avatar.Fallback>AL</Avatar.Fallback>
        </Avatar>
      </Avatar.Group>,
    );

    expect(groupRef.current).toBeInstanceOf(HTMLDivElement);
    expect(rootRef.current).toBeInstanceOf(HTMLSpanElement);
    expect(rootRef.current?.getAttribute("data-kumo-component")).toBe("Avatar");
    expect(groupRef.current?.getAttribute("data-kumo-part")).toBe("group");
  });

  it('sets role="img" only when an accessible name is provided', () => {
    const { container } = render(
      <div>
        <Avatar aria-label="Ada Lovelace">
          <Avatar.Fallback>AL</Avatar.Fallback>
        </Avatar>
        <Avatar>
          <Avatar.Fallback>GH</Avatar.Fallback>
        </Avatar>
      </div>,
    );

    expect(screen.getByRole("img", { name: "Ada Lovelace" })).toBeTruthy();
    const avatars = container.querySelectorAll(
      '[data-kumo-component="Avatar"]',
    );
    // First avatar has role="img"; second (decorative) has no role attribute
    const rootNodes = Array.from(avatars).filter(
      (el) => !el.hasAttribute("data-kumo-part"),
    );
    expect(rootNodes[0]?.getAttribute("role")).toBe("img");
    expect(rootNodes[1]?.hasAttribute("role")).toBe(false);
  });

  it("applies size, shape, and variant classes and merges className", () => {
    render(
      <Avatar
        aria-label="Workspace"
        size="lg"
        shape="rounded"
        variant="brand"
        className="custom-avatar"
      >
        <Avatar.Fallback>CF</Avatar.Fallback>
      </Avatar>,
    );

    const root = screen.getByRole("img", { name: "Workspace" });
    expect(root.className).toContain("size-10");
    expect(root.className).toContain("rounded-lg");
    expect(root.className).toContain("bg-kumo-info-tint");
    expect(root.className).toContain("custom-avatar");
  });

  it("propagates size and shape from Avatar.Group while allowing child overrides", () => {
    render(
      <Avatar.Group aria-label="Collaborators" size="sm" shape="rounded">
        <Avatar aria-label="Inherited">
          <Avatar.Fallback>IN</Avatar.Fallback>
        </Avatar>
        <Avatar aria-label="Overridden" size="lg" shape="circle">
          <Avatar.Fallback>OV</Avatar.Fallback>
        </Avatar>
      </Avatar.Group>,
    );

    const inherited = screen.getByRole("img", { name: "Inherited" });
    const overridden = screen.getByRole("img", { name: "Overridden" });

    expect(inherited.className).toContain("size-6.5");
    expect(inherited.className).toContain("rounded-lg");
    expect(overridden.className).toContain("size-10");
    expect(overridden.className).toContain("rounded-full");
  });

  it("limits visible avatars with max and renders default or custom overflow", () => {
    const { rerender } = render(
      <Avatar.Group aria-label="Members" max={2}>
        <Avatar aria-label="Ada">
          <Avatar.Fallback>AL</Avatar.Fallback>
        </Avatar>
        <Avatar aria-label="Grace">
          <Avatar.Fallback>GH</Avatar.Fallback>
        </Avatar>
        <Avatar aria-label="Linus">
          <Avatar.Fallback>LT</Avatar.Fallback>
        </Avatar>
        <Avatar aria-label="Margaret">
          <Avatar.Fallback>MH</Avatar.Fallback>
        </Avatar>
      </Avatar.Group>,
    );

    expect(screen.getByText("AL")).toBeTruthy();
    expect(screen.getByText("GH")).toBeTruthy();
    expect(screen.queryByText("LT")).toBeNull();
    expect(screen.getByLabelText("2 more").textContent).toBe("+2");

    rerender(
      <Avatar.Group
        aria-label="Members"
        max={2}
        renderOverflow={(count) => (
          <button type="button">Show {count} more</button>
        )}
      >
        <Avatar aria-label="Ada">
          <Avatar.Fallback>AL</Avatar.Fallback>
        </Avatar>
        <Avatar aria-label="Grace">
          <Avatar.Fallback>GH</Avatar.Fallback>
        </Avatar>
        <Avatar aria-label="Linus">
          <Avatar.Fallback>LT</Avatar.Fallback>
        </Avatar>
      </Avatar.Group>,
    );

    expect(screen.getByRole("button", { name: "Show 1 more" })).toBeTruthy();
  });
});
