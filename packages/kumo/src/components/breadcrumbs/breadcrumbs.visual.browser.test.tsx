import { afterEach, describe, expect, test } from "vite-plus/test";
import { page } from "vite-plus/test/browser";
import { render } from "vitest-browser-react";
import { Breadcrumbs } from "./index";

afterEach(async () => {
  await page.viewport(1280, 720);
});

async function renderTrail({
  dir,
  className,
}: {
  dir: "ltr" | "rtl";
  className?: string;
}) {
  const screen = await render(
    <div dir={dir}>
      <Breadcrumbs className={className}>
        <Breadcrumbs.Link href="/">Home</Breadcrumbs.Link>
        <Breadcrumbs.Separator />
        <Breadcrumbs.Current>Settings</Breadcrumbs.Current>
      </Breadcrumbs>
    </div>,
  );
  const nav = screen.getByRole("navigation", { name: "breadcrumb" }).element();
  return { nav, style: getComputedStyle(nav) };
}

function getSeparatorRotation(nav: Element) {
  const separator = Array.from(
    nav.querySelectorAll('span[aria-hidden="true"] svg'),
  ).find((svg) => svg.getBoundingClientRect().width > 0);
  if (!separator) {
    throw new Error("Breadcrumbs test separator not found");
  }
  return getComputedStyle(separator).rotate;
}

describe("Breadcrumbs direction", () => {
  test("keeps the separator unrotated and the end margin on the right in LTR", async () => {
    const { nav, style } = await renderTrail({ dir: "ltr" });

    expect(getSeparatorRotation(nav)).toBe("none");
    expect(style.marginRight).toBe("16px");
    expect(style.marginLeft).toBe("0px");
  });

  test("lets className='mr-0' remove the end margin in LTR", async () => {
    const { style } = await renderTrail({ dir: "ltr", className: "mr-0" });

    expect(style.marginRight).toBe("0px");
  });

  test("mirrors the separator and the end margin in RTL", async () => {
    const { nav, style } = await renderTrail({ dir: "rtl" });

    expect(getSeparatorRotation(nav)).toBe("180deg");
    expect(style.marginLeft).toBe("16px");
    expect(style.marginRight).toBe("0px");
  });

  test("preserves the orientation of a custom separator in RTL", async () => {
    const screen = await render(
      <div dir="rtl">
        <Breadcrumbs>
          <Breadcrumbs.Link href="/">Home</Breadcrumbs.Link>
          <Breadcrumbs.Separator>
            <svg width="16" height="16" viewBox="0 0 16 16">
              <path d="M10 2L6 14" stroke="currentColor" />
            </svg>
          </Breadcrumbs.Separator>
          <Breadcrumbs.Current>Settings</Breadcrumbs.Current>
        </Breadcrumbs>
      </div>,
    );
    const nav = screen
      .getByRole("navigation", { name: "breadcrumb" })
      .element();

    expect(getSeparatorRotation(nav)).toBe("none");
  });
});

describe("Breadcrumbs custom separators", () => {
  test("preserves custom text and icons when the trail collapses on mobile", async () => {
    await page.viewport(1024, 768);
    const screen = await render(
      <Breadcrumbs>
        <Breadcrumbs.Link href="/">Home</Breadcrumbs.Link>
        <Breadcrumbs.Separator>|</Breadcrumbs.Separator>
        <Breadcrumbs.Link href="/docs">Docs</Breadcrumbs.Link>
        <Breadcrumbs.Separator>/</Breadcrumbs.Separator>
        <Breadcrumbs.Link href="/docs/projects">Projects</Breadcrumbs.Link>
        <Breadcrumbs.Separator>
          <svg width="16" height="16" viewBox="0 0 16 16">
            <path d="M10 2L6 14" stroke="currentColor" />
          </svg>
        </Breadcrumbs.Separator>
        <Breadcrumbs.Current>Settings</Breadcrumbs.Current>
      </Breadcrumbs>,
    );
    const nav = screen
      .getByRole("navigation", { name: "breadcrumb" })
      .element();
    const visibleSeparators = () =>
      Array.from(nav.querySelectorAll('span[aria-hidden="true"]'))
        .filter((separator) => separator.getBoundingClientRect().width > 0)
        .map((separator) =>
          separator.querySelector("svg") ? "icon" : separator.textContent,
        );

    expect(visibleSeparators()).toEqual(["|", "/", "icon"]);

    await page.viewport(375, 667);

    expect(visibleSeparators()).toEqual(["...", "/", "icon"]);
    expect(
      Array.from(nav.querySelectorAll("a"))
        .filter((link) => link.getBoundingClientRect().width > 0)
        .map((link) => link.textContent),
    ).toEqual(["Projects"]);
  });
});
