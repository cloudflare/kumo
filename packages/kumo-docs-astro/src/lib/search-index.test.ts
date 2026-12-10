import { existsSync, readFileSync } from "fs";
import { join } from "path";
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
    CodeBlock: {
      name: "CodeBlock",
      type: "component",
      description: "Deprecated code block component",
      category: "Display",
    },
    Field: {
      name: "Field",
      type: "component",
      description: "Form field wrapper",
      category: "Form",
    },
  },
  blocks: {
    DeleteResource: {
      name: "DeleteResource",
      type: "block",
      description: "DeleteResource component",
      category: "Other",
      files: [
        "delete-resource/delete-resource.tsx",
        "delete-resource/delete-resource.test.tsx",
      ],
    },
    PageHeader: {
      name: "PageHeader",
      type: "block",
      description: "PageHeader component",
      category: "Layout",
      files: ["page-header/page-header.tsx"],
    },
    ResourceListPage: {
      name: "ResourceListPage",
      type: "block",
      description:
        "ResourceListPage - A layout component for resource list pages",
      category: "Layout",
      files: [
        "resource-list/resource-list.tsx",
        "resource-list/resource-list.test.tsx",
      ],
    },
  },
};

describe("search-index", () => {
  it("includes all registry blocks with /blocks/* URLs and Blocks category", () => {
    const items = buildSearchItems(sampleRegistry);
    const blocks = items.filter((item) => item.type === "block");

    expect(blocks).toEqual([
      expect.objectContaining({
        name: "DeleteResource",
        type: "block",
        category: "Blocks",
        url: "/blocks/delete-resource",
        description:
          "A confirmation dialog for safely deleting resources, requiring users to type the resource name to confirm.",
      }),
      expect.objectContaining({
        name: "PageHeader",
        type: "block",
        category: "Blocks",
        url: "/blocks/page-header",
        description: "Combines breadcrumbs and tabs for page navigation.",
      }),
      expect.objectContaining({
        name: "ResourceListPage",
        type: "block",
        category: "Blocks",
        url: "/blocks/resource-list",
        description:
          "A layout for displaying resource lists with title and sidebar.",
      }),
    ]);
  });

  it("lists Field and CodeHighlighted in search but hides the legacy code components", () => {
    const items = buildSearchItems(sampleRegistry);

    expect(
      items.some(({ name }) => name === "Code" || name === "CodeBlock"),
    ).toBe(false);

    expect(items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: "CodeHighlighted",
          url: "/components/code-highlighted",
        }),
        expect.objectContaining({ name: "Field", url: "/components/field" }),
      ]),
    );
  });

  it("derives block URLs from files directory when export name differs from folder", () => {
    expect(
      getComponentUrl("block", "ConfirmActionModal", [
        "confirm-action/confirm-action.tsx",
      ]),
    ).toBe("/blocks/confirm-action");
  });

  it("groups blocks under a dedicated Blocks section at the end when browsing", () => {
    const items = buildSearchItems(sampleRegistry);
    const groups = groupByCategory(items);

    const lastGroup = groups[groups.length - 1];
    expect(lastGroup.label).toBe("Blocks");
    expect(lastGroup.items.map((item) => item.name)).toEqual([
      "DeleteResource",
      "PageHeader",
      "ResourceListPage",
    ]);
  });

  it("finds blocks by PascalCase, spaced words, plurals, and category queries", () => {
    const items = buildSearchItems(sampleRegistry);
    const searchNames = (query: string) =>
      filterSearchGroups(items, query).flatMap((g) =>
        g.items.map((item) => item.name),
      );

    expect(searchNames("DeleteResource")).toContain("DeleteResource");
    expect(searchNames("delete")).toContain("DeleteResource");
    expect(searchNames("delete resource")).toContain("DeleteResource");
    expect(searchNames("delete resources")).toContain("DeleteResource");
    expect(searchNames("delete block")).toContain("DeleteResource");

    expect(searchNames("PageHeader")).toContain("PageHeader");
    expect(searchNames("page header")).toContain("PageHeader");

    expect(searchNames("ResourceListPage")).toContain("ResourceListPage");
    expect(searchNames("resource list")).toContain("ResourceListPage");

    const blockResults = searchNames("blocks");
    expect(blockResults).toContain("DeleteResource");
    expect(blockResults).toContain("PageHeader");
    expect(blockResults).toContain("ResourceListPage");
  });

  it("highlights exact and multi-word matches", () => {
    expect(findHighlightRanges("DeleteResource", "delete")).toEqual([[0, 5]]);
    expect(findHighlightRanges("DeleteResource", "delete resource")).toEqual([
      [0, 5],
      [6, 13],
    ]);
  });

  it("maps every generated registry block to an existing docs page", () => {
    const registryPath = join(
      import.meta.dirname,
      "../../../kumo/ai/component-registry.json",
    );
    if (!existsSync(registryPath)) {
      return;
    }

    const pagesDir = join(import.meta.dirname, "../pages");
    const registry = JSON.parse(
      readFileSync(registryPath, "utf-8"),
    ) as ComponentRegistry;
    const items = buildSearchItems(registry);
    const blockItems = items.filter((item) => item.type === "block");

    expect(blockItems.length).toBeGreaterThan(0);

    for (const block of blockItems) {
      const route = block.url.split("#")[0];
      const hasPage =
        existsSync(join(pagesDir, `${route}.mdx`)) ||
        existsSync(join(pagesDir, `${route}.astro`));
      expect(hasPage, `Missing docs page for ${block.name}: ${block.url}`).toBe(
        true,
      );
    }
  });
});
