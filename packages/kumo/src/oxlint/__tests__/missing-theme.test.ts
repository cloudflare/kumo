import { describe, expect, it, vi } from "vite-plus/test";
import { runOxlintRule } from "./test-utils";

vi.mock("node:fs", async (importOriginal) => ({
  ...(await importOriginal<typeof import("node:fs")>()),
  existsSync: () => false,
}));

describe("kumo/no-primitive-colors without theme CSS", () => {
  it("skips the kumo-* check, warns once, and still reports palette colors", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { noPrimitiveColorsRule } =
      await import("../rules/no-primitive-colors");

    const kumo = `export const A = () => <div className="bg-kumo-base" />;`;
    const palette = `export const A = () => <div className="bg-blue-500" />;`;
    expect(runOxlintRule(noPrimitiveColorsRule, kumo)).toHaveLength(0);
    expect(runOxlintRule(noPrimitiveColorsRule, palette)).toHaveLength(1);
    expect(warn).toHaveBeenCalledTimes(1);

    warn.mockRestore();
  });
});
