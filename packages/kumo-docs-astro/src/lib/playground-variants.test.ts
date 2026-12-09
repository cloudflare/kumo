import { describe, expect, it } from "vite-plus/test";
import {
  extractVariantControls,
  formatJsxProps,
  getDefaultValues,
} from "./playground-variants";

describe("extractVariantControls", () => {
  it("extracts controls from nested variant objects and ignores internal keys", () => {
    const variants = {
      variant: {
        primary: { classes: "bg-kumo-brand", description: "Primary action" },
        secondary: { classes: "bg-kumo-base", description: "Default style" },
      },
      size: {
        sm: { classes: "h-6.5", description: "Small" },
        base: { classes: "h-9", description: "Default" },
      },
      compactSize: {
        sm: { classes: "size-6.5" },
        base: { classes: "size-9" },
      },
    } as const;

    const defaults = {
      variant: "secondary",
      size: "base",
    } as const;

    const controls = extractVariantControls(variants, defaults);

    expect(controls).toEqual([
      {
        name: "variant",
        type: "enum",
        defaultValue: "secondary",
        options: [
          { value: "primary", description: "Primary action" },
          { value: "secondary", description: "Default style" },
        ],
      },
      {
        name: "size",
        type: "enum",
        defaultValue: "base",
        options: [
          { value: "sm", description: "Small" },
          { value: "base", description: "Default" },
        ],
      },
    ]);
  });

  it("extracts controls from readonly array variants (Tabs shape)", () => {
    const variants = {
      variant: ["segmented", "underline"],
      size: ["base", "sm"],
    } as const;

    const defaults = {
      variant: "segmented",
      size: "base",
    } as const;

    const controls = extractVariantControls(variants, defaults);

    expect(controls).toEqual([
      {
        name: "variant",
        type: "enum",
        defaultValue: "segmented",
        options: [{ value: "segmented" }, { value: "underline" }],
      },
      {
        name: "size",
        type: "enum",
        defaultValue: "base",
        options: [{ value: "base" }, { value: "sm" }],
      },
    ]);
  });

  it("skips direct slot entries (Toast shape)", () => {
    const variants = {
      root: { classes: "rounded-lg", description: "Container" },
      variant: {
        default: { classes: "bg-kumo-base", description: "Default" },
        success: { classes: "ring-kumo-success", description: "Success" },
      },
    } as const;

    const defaults = { variant: "default" } as const;

    const controls = extractVariantControls(variants, defaults, {
      include: ["root", "variant"],
    });

    expect(controls).toHaveLength(1);
    expect(controls[0].name).toBe("variant");
    expect(controls[0].options.map((o) => o.value)).toEqual([
      "default",
      "success",
    ]);
  });
});

describe("formatJsxProps", () => {
  it("omits default values unless alwaysInclude is set", () => {
    const controls = [
      {
        name: "variant",
        type: "enum" as const,
        defaultValue: "secondary",
        options: [{ value: "primary" }, { value: "secondary" }],
      },
      {
        name: "size",
        type: "enum" as const,
        defaultValue: "base",
        options: [{ value: "sm" }, { value: "base" }],
      },
      {
        name: "disabled",
        type: "boolean" as const,
        defaultValue: false,
      },
    ];
    const defaults = getDefaultValues(controls);

    expect(
      formatJsxProps(
        { variant: "secondary", size: "sm", disabled: true },
        defaults,
        { alwaysInclude: ["variant"] },
      ),
    ).toBe('variant="secondary" size="sm" disabled');
  });
});
