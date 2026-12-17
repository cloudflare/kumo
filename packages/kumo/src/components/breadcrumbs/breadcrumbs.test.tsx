import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vite-plus/test";
import {
  KumoLocaleProvider,
  type KumoTranslations,
} from "../../utils/locale-provider";
import { Breadcrumbs } from "./index";

function Trail(props: { "aria-label"?: string }) {
  return (
    <Breadcrumbs {...props}>
      <Breadcrumbs.Link href="/">Home</Breadcrumbs.Link>
      <Breadcrumbs.Separator />
      <Breadcrumbs.Current>Settings</Breadcrumbs.Current>
      <Breadcrumbs.Clipboard text="/settings" />
    </Breadcrumbs>
  );
}

describe("Breadcrumbs", () => {
  it.each([undefined, null])(
    "keeps the default chevron when separator children are %s",
    (children) => {
      const { container } = render(
        <Breadcrumbs.Separator>{children}</Breadcrumbs.Separator>,
      );

      expect(container.querySelectorAll("svg")).toHaveLength(1);
      expect(container.firstElementChild?.getAttribute("aria-hidden")).toBe(
        "true",
      );
    },
  );

  it("replaces the chevron with decorative text", () => {
    const { container } = render(
      <Breadcrumbs.Separator>/</Breadcrumbs.Separator>,
    );

    expect(container.textContent).toBe("/");
    expect(container.querySelector("svg")).toBeNull();
    expect(container.firstElementChild?.getAttribute("aria-hidden")).toBe(
      "true",
    );
  });

  it("replaces the chevron with a custom icon", () => {
    const { container } = render(
      <Breadcrumbs.Separator>
        <svg data-testid="custom-separator" viewBox="0 0 16 16">
          <path d="M10 2L6 14" />
        </svg>
      </Breadcrumbs.Separator>,
    );

    expect(container.querySelectorAll("svg")).toHaveLength(1);
    expect(screen.getByTestId("custom-separator")).toBeTruthy();
  });

  it("retains the separators before the visible mobile items and preserves extras", () => {
    const { container } = render(
      <Breadcrumbs>
        <Breadcrumbs.Link href="/">Home</Breadcrumbs.Link>
        <Breadcrumbs.Separator>|</Breadcrumbs.Separator>
        <Breadcrumbs.Link href="/docs">Docs</Breadcrumbs.Link>
        <Breadcrumbs.Separator>/</Breadcrumbs.Separator>
        <Breadcrumbs.Link href="/docs/projects">Projects</Breadcrumbs.Link>
        <Breadcrumbs.Separator>:</Breadcrumbs.Separator>
        <Breadcrumbs.Current>Settings</Breadcrumbs.Current>
        <Breadcrumbs.Clipboard text="/docs/projects/settings" />
      </Breadcrumbs>,
    );
    const mobileTrail = container.querySelector(".sm\\:hidden");

    expect(mobileTrail?.textContent).toBe(".../Projects:Settings");
    expect(
      mobileTrail?.querySelectorAll('span[aria-hidden="true"]'),
    ).toHaveLength(3);
    expect(
      mobileTrail?.querySelector('button[aria-label="Copy"]'),
    ).toBeTruthy();
  });

  it("keeps custom separators in short mobile trails", () => {
    const { container } = render(
      <Breadcrumbs>
        <Breadcrumbs.Link href="/">Home</Breadcrumbs.Link>
        <Breadcrumbs.Separator>/</Breadcrumbs.Separator>
        <Breadcrumbs.Current>Settings</Breadcrumbs.Current>
      </Breadcrumbs>,
    );
    const mobileTrail = container.querySelector(".sm\\:hidden");

    expect(mobileTrail?.textContent).toBe("Home/Settings");
    expect(mobileTrail?.querySelector("svg")).toBeNull();
  });

  it("uses default mobile separators when the retained items have none", () => {
    const { container } = render(
      <Breadcrumbs>
        <Breadcrumbs.Link href="/">Home</Breadcrumbs.Link>
        <Breadcrumbs.Link href="/projects">Projects</Breadcrumbs.Link>
        <Breadcrumbs.Current>Settings</Breadcrumbs.Current>
      </Breadcrumbs>,
    );
    const mobileTrail = container.querySelector(".sm\\:hidden");

    expect(mobileTrail?.textContent).toBe("...ProjectsSettings");
    expect(mobileTrail?.querySelectorAll("svg")).toHaveLength(2);
  });

  it("keeps the default English labels", () => {
    render(<Trail />);

    expect(screen.getByRole("navigation", { name: "breadcrumb" })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Copy" })[0]).toBeTruthy();
  });

  it("uses labels from KumoLocaleProvider", () => {
    render(
      <KumoLocaleProvider
        translations={{
          breadcrumbs: { label: "Fil d'Ariane", copy: "Copier" },
        }}
      >
        <Trail />
      </KumoLocaleProvider>,
    );

    expect(
      screen.getByRole("navigation", { name: "Fil d'Ariane" }),
    ).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Copier" })[0]).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Copy" })).toBeNull();
  });

  it("shows the translated copy tooltip on hover", async () => {
    render(
      <KumoLocaleProvider
        translations={{ breadcrumbs: { copyTooltip: "Cliquer pour copier" } }}
      >
        <Trail />
      </KumoLocaleProvider>,
    );
    const user = userEvent.setup();

    await user.hover(screen.getAllByRole("button", { name: "Copy" })[0]);

    expect(await screen.findByText("Cliquer pour copier")).toBeTruthy();
  });

  it("accepts existing full translation objects without breadcrumbs translations", () => {
    const translations: KumoTranslations = {
      layerDialog: { close: "Fermer", cancel: "Annuler" },
    };

    render(
      <KumoLocaleProvider translations={translations}>
        <Trail />
      </KumoLocaleProvider>,
    );

    expect(screen.getByRole("navigation", { name: "breadcrumb" })).toBeTruthy();
  });

  it("prefers the aria-label prop over the provider label", () => {
    render(
      <KumoLocaleProvider
        translations={{ breadcrumbs: { label: "Fil d'Ariane" } }}
      >
        <Trail aria-label="Chemin de la page" />
      </KumoLocaleProvider>,
    );

    expect(
      screen.getByRole("navigation", { name: "Chemin de la page" }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("navigation", { name: "Fil d'Ariane" }),
    ).toBeNull();
  });
});
