import { describe, it, expect } from "vite-plus/test";
import {
  buildSearchItems,
  filterSearchGroups,
  findHighlightRanges,
  getComponentUrl,
  groupByCategory,
  type ComponentRegistry,
} from "./search-index";

const sampleRegistry: ComponentRegistry = {
  version: "1.0.0",
  components: {
    Button: {
      name: "Button",
      type: "component",
      description: "Button component",
      category: "Action",
    },
    LayerCard: {
      name: "LayerCard",
      type: "component",
      description: "LayerCard component",
      category: "Layout",
    },
    Code: {
      name: "Code",
      type: "component",
      description: "Deprecated code component",
      category: "Display",
    },
  },
};

describe("search-index", () => {
  it("includes all registry components with /components/* URLs", () => {
    const items = buildSearchItems(sampleRegistry);
    const components = items.filter((item) => item.type === "component");

    expect(components).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: "Button",
          type: "component",
          category: "Action",
          url: "/components/button",
        }),
        expect.objectContaining({
          name: "LayerCard",
          type: "component",
          category: "Layout",
          url: "/components/layer-card",
        }),
      ]),
    );
  });

  it("derives component URLs from the registry name", () => {
    expect(getComponentUrl("component", "DropdownMenu")).toBe(
      "/components/dropdown",
    );
    expect(getComponentUrl("component", "ButtonGroup")).toBe(
      "/components/button-group",
    );
  });

  it("groups components by category when browsing", () => {
    const items = buildSearchItems(sampleRegistry);
    const groups = groupByCategory(items);

    const lastGroup = groups[groups.length - 1];
    expect(lastGroup.label).toBe("Layout");
    expect(lastGroup.items.map((item) => item.name)).toEqual(["LayerCard"]);
  });

  it("finds components by PascalCase, spaced words, and category queries", () => {
    const items = buildSearchItems(sampleRegistry);
    const searchNames = (query: string) =>
      filterSearchGroups(items, query).flatMap((g) =>
        g.items.map((item) => item.name),
      );

    expect(searchNames("Button")).toContain("Button");
    expect(searchNames("LayerCard")).toContain("LayerCard");
    expect(searchNames("layer card")).toContain("LayerCard");
    expect(searchNames("Action")).toContain("Button");
  });

  it("highlights exact and multi-word matches", () => {
    expect(findHighlightRanges("ButtonGroup", "button")).toEqual([[0, 5]]);
    expect(findHighlightRanges("ButtonGroup", "button group")).toEqual([
      [0, 5],
      [6, 10],
    ]);
  });
});
