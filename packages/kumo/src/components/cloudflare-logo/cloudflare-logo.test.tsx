import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { CloudflareLogo } from "./cloudflare-logo";

describe("CloudflareLogo", () => {
  it("renders the full logo by default and a monochrome glyph on request", () => {
    const { rerender } = render(<CloudflareLogo />);
    const logo = screen.getByRole("img", { name: "Cloudflare logo" });

    expect(logo.getAttribute("viewBox")).toBe("0 0 425.6 143.63");
    expect(logo.querySelector('path[fill="#FF5E1F"]')).not.toBeNull();

    rerender(<CloudflareLogo variant="glyph" color="white" />);
    expect(logo.getAttribute("viewBox")).toBe("0 0 49 22");
    expect(logo.classList.contains("text-white")).toBe(true);
    expect(
      Array.from(logo.querySelectorAll("path"), (path) =>
        path.getAttribute("fill"),
      ),
    ).toEqual(["currentColor", "currentColor"]);
  });
});
