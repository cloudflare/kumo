import { render, waitFor } from "@testing-library/react";
import { createRef } from "react";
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

describe("Dialog focus", () => {
  it("moves focus to initialFocus on open and finalFocus on close", async () => {
    const nameRef = createRef<HTMLInputElement>();
    const nextRef = createRef<HTMLButtonElement>();
    const dialog = (open: boolean) => (
      <>
        <button ref={nextRef} type="button">
          Next step
        </button>
        <Dialog.Root open={open}>
          <Dialog initialFocus={nameRef} finalFocus={nextRef}>
            <Dialog.Title>Rename</Dialog.Title>
            <button type="button">Help</button>
            <input ref={nameRef} aria-label="Name" />
          </Dialog>
        </Dialog.Root>
      </>
    );

    const { rerender } = render(dialog(true));
    await waitFor(() => expect(document.activeElement).toBe(nameRef.current));

    rerender(dialog(false));
    await waitFor(() => expect(document.activeElement).toBe(nextRef.current));
  });
});
