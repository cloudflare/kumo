import { render } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { Code } from "./code";

describe("Code.Block", () => {
  it("preserves whitespace and renders markup as literal text", () => {
    const code = "<div>\n  Hello\n</div>";
    const { container } = render(<Code.Block code={code} lang="tsx" />);

    expect(container.querySelector("pre")?.textContent).toBe(code);
  });
});
