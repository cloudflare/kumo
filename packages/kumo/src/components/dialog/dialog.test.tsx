import { render } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { Dialog, dialogVariants } from "./dialog";

describe("dialogVariants", () => {
  it("positions dialogs closer to the top on small viewports", () => {
    const classes = dialogVariants().split(" ");

    expect(classes).toContain("fixed");
    expect(classes).toContain("top-8");
    expect(classes).toContain("sm:top-16");
    expect(classes).not.toContain("top-1/2");
    expect(classes).not.toContain("-translate-y-1/2");
  });
});

describe("Dialog.Title", () => {
  it("applies text-pretty by default for dialog and alertdialog roles", () => {
    const { getByRole, unmount } = render(
      <Dialog.Root open>
        <Dialog>
          <Dialog.Title>Confirm changes</Dialog.Title>
        </Dialog>
      </Dialog.Root>,
    );

    expect(
      getByRole("heading", { name: "Confirm changes" }).className,
    ).toContain("text-pretty");
    unmount();

    const alert = render(
      <Dialog.Root open role="alertdialog">
        <Dialog>
          <Dialog.Title>Delete resource</Dialog.Title>
        </Dialog>
      </Dialog.Root>,
    );

    expect(
      alert.getByRole("heading", { name: "Delete resource" }).className,
    ).toContain("text-pretty");
    alert.unmount();
  });

  it("merges and allows overriding text-pretty via className", () => {
    const { getByRole } = render(
      <Dialog.Root open>
        <Dialog>
          <Dialog.Title className="font-semibold text-balance">
            Custom title
          </Dialog.Title>
        </Dialog>
      </Dialog.Root>,
    );

    const heading = getByRole("heading", { name: "Custom title" });
    expect(heading.className).toContain("text-balance");
    expect(heading.className).toContain("font-semibold");
    expect(heading.className).not.toContain("text-pretty");
  });
});
