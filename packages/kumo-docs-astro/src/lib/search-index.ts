import { matchSorter } from "match-sorter";

/**
 * Components in the registry that don't have Astro doc pages yet.
 * These are filtered out of search results until docs are written.
 *
 * To add a new component to search:
 * 1. Create the Astro doc page (e.g., /pages/components/my-component.astro)
 * 2. Remove it from this exclusion list
 * 3. Add its description to COMPONENT_DESCRIPTIONS below
 */
export const COMPONENTS_WITHOUT_DOCS = new Set([
  "Code", // Deprecated: use CodeHighlighted from @cloudflare/kumo/code
  "CodeBlock", // Deprecated: use CodeHighlighted from @cloudflare/kumo/code
  "DateRangePicker", // Deprecated: use DatePicker with mode="range"
  "Field",
  "Icon",
  "MenuBar", // Deprecated; use Tabs with variant="segmented" instead
  "Surface", // Deprecated compatibility export; no dedicated docs page
]);

/**
 * Chart components are auto-discovered from the @cloudflare/kumo registry, but
 * they are documented under /charts/* rather than /components/*. Map the ones
 * with a dedicated page to their real docs URL so search results link correctly
 * — e.g. searching "bubble" finds BubbleMap and links to /charts/maps#bubble-map
 * instead of a non-existent /components/bubble-map. Components that share a page
 * (BubbleMap + ChoroplethMap live on /charts/maps) deep-link to their section
 * anchor so the result lands on the right content.
 */
export const CHART_COMPONENT_URLS: Record<string, string> = {
  SankeyChart: "/charts/sankey",
  TimeseriesChart: "/charts/timeseries",
  BubbleMap: "/charts/maps#bubble-map",
  ChoroplethMap: "/charts/maps#choropleth-map",
  GlobeMap: "/charts/maps#cloudflare-availability-locations",
};

/**
 * Chart components with no dedicated page of their own — they're already
 * represented by curated STATIC_PAGES entries (the "Charts" overview and
 * "Custom Chart"), so we exclude the registry duplicates from search.
 * ChartLegend additionally has no Props type, so it isn't in the registry —
 * listed here for clarity/forward-proofing.
 */
export const CHART_COMPONENTS_WITHOUT_OWN_PAGE = new Set([
  "Chart",
  "ChartLegend",
]);

/**
 * Map registry component names to their doc page slugs.
 * Only needed when the name doesn't match the standard kebab-case conversion.
 */
export const SLUG_OVERRIDES: Record<string, string> = {
  CodeHighlighted: "code-highlighted",
  DropdownMenu: "dropdown",
  ResourceListPage: "resource-list",
  Toasty: "toast",
};

/**
 * Static pages that should be included in search.
 * These are top-level documentation pages that aren't in the component registry.
 */
export const STATIC_PAGES: Array<{
  name: string;
  description: string;
  url: string;
  category: string;
  type?: "component" | "block" | "layout" | "page";
}> = [
  {
    name: "Installation",
    description: "How to install and set up Kumo in your project.",
    url: "/installation",
    category: "Getting Started",
  },
  {
    name: "Contributing",
    description: "Guidelines for contributing to the Kumo component library.",
    url: "/contributing",
    category: "Getting Started",
  },
  {
    name: "Accessibility",
    description:
      "Accessibility standards and best practices in Kumo components.",
    url: "/accessibility",
    category: "Getting Started",
  },
  {
    name: "Components vs Blocks",
    description: "Understanding the difference between components and blocks.",
    url: "/components-vs-blocks",
    category: "Getting Started",
  },
  {
    name: "Colors",
    description: "Explore Kumo's semantic color tokens and theming system.",
    url: "/colors",
    category: "Guides",
  },
  {
    name: "Forms Guide",
    description:
      "Shared anatomy, field selection, validation, and layout rules for building forms with Kumo.",
    url: "/guides/forms",
    category: "Guides",
  },
  {
    name: "Overlays Guide",
    description:
      "Which Kumo overlay to pick and rules for mounting, portal stacking, triggers, and actions.",
    url: "/guides/overlays",
    category: "Guides",
  },
  {
    name: "Review Guide",
    description:
      "How to review a UI against Kumo's lint rules, component conventions, and design skill.",
    url: "/guides/review",
    category: "Guides",
  },
  {
    name: "Charts",
    description: "Charts built on ECharts.",
    url: "/charts",
    category: "Charts",
  },
  {
    name: "Chart Colors",
    description:
      "Semantic, categorical, and sequential color guidance for charts.",
    url: "/charts/colors",
    category: "Charts",
  },
  {
    name: "Maps",
    description:
      "Map chart components for visualizing geographic data with GeoJSON.",
    url: "/charts/maps",
    category: "Charts",
  },
  {
    name: "Custom Chart",
    description: "Example charts using the Chart component.",
    url: "/charts/custom",
    category: "Charts",
  },
  {
    name: "CLI",
    description:
      "Use the Kumo CLI to add components and blocks to your project.",
    url: "/cli",
    category: "Guides",
  },
  {
    name: "Streaming",
    description: "Server-side rendering and streaming support in Kumo.",
    url: "/streaming",
    category: "Guides",
  },
  {
    name: "Figma",
    description: "Using Kumo components in Figma with the Kumo Figma plugin.",
    url: "/figma",
    category: "Guides",
  },
  {
    name: "Component Registry",
    description: "Browse and explore the full Kumo component registry.",
    url: "/registry",
    category: "Guides",
  },
  {
    name: "CodeHighlighted",
    description: "Syntax-highlighted code blocks powered by Shiki.",
    url: "/components/code-highlighted",
    category: "Components",
    type: "component",
  },
  {
    name: "Flow",
    description:
      "A diagram component for visualizing sequential and parallel workflows.",
    url: "/components/flow",
    category: "Components",
    type: "component",
  },
];

/** Better descriptions from the Astro doc pages */
export const COMPONENT_DESCRIPTIONS: Record<string, string> = {
  badge: "Displays a small label for status, categorization, or metadata.",
  "command-palette":
    "A keyboard-driven command menu for searching and navigating.",
  meter: "A visual indicator showing a value within a known range.",
  pagination: "Navigation controls for paginated content.",
  banner:
    "Displays contextual inline messages for informational, alert, or error states.",
  button: "Displays a button or a component that looks like a button.",
  checkbox:
    "A control that allows the user to toggle between checked and not checked.",
  "clipboard-text": "A text component with a copy-to-clipboard button.",
  "inline-copy-text":
    "A compact, borderless copy control for short inline values.",
  collapsible:
    "A vertically stacked set of interactive headings that each reveal content.",
  combobox:
    "A searchable select component for filtering and selecting from options.",
  "delete-resource":
    "A confirmation dialog for safely deleting resources, requiring users to type the resource name to confirm.",
  dialog: "A modal window overlaid on the primary window or another dialog.",
  dropdown: "Displays a menu of actions or functions triggered by a button.",
  input:
    "A text input field with built-in label, description, and error support.",
  "input-area":
    "A multi-line text input for longer content with built-in label, description, and error support.",
  label: "A label component for form fields with required/optional indicators.",
  "layer-card":
    "A card with a layered visual effect for navigation or highlights.",
  loader: "A loading spinner to indicate loading state.",
  popover: "An accessible popup anchored to a trigger element.",
  radio: "A control that allows selecting one option from a set.",
  select: "Displays a list of options for the user to pick from.",
  "sensitive-input":
    "A masked input for sensitive values like API keys and passwords.",
  "skeleton-line": "A skeleton loading placeholder for text content.",
  switch: "A two-state toggle button that can be either on or off.",
  table:
    "A table component for displaying tabular data with selection support.",
  tabs: "Layered sections of content displayed one at a time.",
  text: "A typography component for various heading and copy styles.",
  tooltip: "A popup that displays information on hover or focus.",
  breadcrumbs:
    "Shows the current page's location within a navigational hierarchy.",
  empty:
    "A placeholder component for empty states with illustration and actions.",
  "page-header": "Combines breadcrumbs and tabs for page navigation.",
  "resource-list":
    "A layout for displaying resource lists with title and sidebar.",
  toast: "Displays brief, non-intrusive notifications that appear temporarily.",
};

export interface ComponentRegistryEntry {
  name: string;
  type: "component" | "block" | "layout";
  description: string;
  category: string;
  files?: string[];
  props?: Record<string, unknown>;
}

export interface ComponentRegistry {
  version: string;
  components?: Record<string, ComponentRegistryEntry>;
  blocks?: Record<string, ComponentRegistryEntry>;
}

export interface SearchItem {
  name: string;
  type: "component" | "block" | "layout" | "page";
  description: string;
  category: string;
  url: string;
  searchTerms?: string;
}

export interface SearchGroup {
  label: string;
  items: SearchItem[];
}

/** Resolve docs page slug from a registry entry's name (and block files when present) */
export function getComponentSlug(name: string, files?: string[]): string {
  if (SLUG_OVERRIDES[name]) {
    return SLUG_OVERRIDES[name];
  }

  // Blocks live in src/blocks/<slug>/<slug>.tsx, so the directory name matches
  // the docs route even when the exported symbol name differs.
  const firstFile = files?.[0];
  if (firstFile?.includes("/")) {
    const dirName = firstFile.split("/")[0];
    if (dirName) return dirName;
  }

  return name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
}

/** Build URL path from component type and name */
export function getComponentUrl(
  type: string,
  name: string,
  files?: string[],
): string {
  // Chart components are documented under /charts/*, not /components/*.
  if (CHART_COMPONENT_URLS[name]) {
    return CHART_COMPONENT_URLS[name];
  }

  const slug = getComponentSlug(name, files);

  switch (type) {
    case "block":
      return `/blocks/${slug}`;
    case "layout":
      return `/layouts/${slug}`;
    default:
      return `/components/${slug}`;
  }
}

/** Get better description from mapping, falling back to registry */
export function getDescription(
  name: string,
  registryDescription: string,
  files?: string[],
): string {
  const slug = getComponentSlug(name, files);
  return COMPONENT_DESCRIPTIONS[slug] || registryDescription;
}

function buildSearchTerms(name: string, slug: string): string {
  const spacedName = name.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
  const spacedSlug = slug.replace(/-/g, " ");
  return spacedName.toLowerCase() === spacedSlug
    ? spacedName
    : `${spacedName} ${spacedSlug}`;
}

/** Convert registry (components + blocks) to searchable items and include static pages */
export function buildSearchItems(
  registry: ComponentRegistry | null,
): SearchItem[] {
  // Always include static pages
  const staticItems: SearchItem[] = STATIC_PAGES.map((page) => ({
    name: page.name,
    type: page.type ?? "page",
    description: page.description,
    category: page.category,
    url: page.url,
    searchTerms: page.name.replace(/([a-z0-9])([A-Z])/g, "$1 $2"),
  }));

  if (!registry) return staticItems;

  const componentItems: SearchItem[] = Object.values(registry.components ?? {})
    .filter(
      (component) =>
        !COMPONENTS_WITHOUT_DOCS.has(component.name) &&
        !CHART_COMPONENTS_WITHOUT_OWN_PAGE.has(component.name),
    )
    .map((component) => {
      const slug = getComponentSlug(component.name, component.files);
      return {
        name: component.name,
        type: component.type,
        description: getDescription(
          component.name,
          component.description,
          component.files,
        ),
        category: component.type === "block" ? "Blocks" : component.category,
        url: getComponentUrl(component.type, component.name, component.files),
        searchTerms: buildSearchTerms(component.name, slug),
      };
    });

  const blockItems: SearchItem[] = Object.values(registry.blocks ?? {})
    .filter((block) => !COMPONENTS_WITHOUT_DOCS.has(block.name))
    .map((block) => {
      const slug = getComponentSlug(block.name, block.files);
      return {
        name: block.name,
        type: "block",
        description: getDescription(block.name, block.description, block.files),
        category: "Blocks",
        url: getComponentUrl("block", block.name, block.files),
        searchTerms: buildSearchTerms(block.name, slug),
      };
    });

  return [...staticItems, ...componentItems, ...blockItems];
}

/** Find all matching ranges in text for a query (for highlighting) */
export function findHighlightRanges(
  text: string,
  query: string,
): Array<[number, number]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const textLower = text.toLowerCase();
  const findTermRanges = (term: string): Array<[number, number]> => {
    const ranges: Array<[number, number]> = [];
    const termLower = term.toLowerCase();
    let startIndex = 0;
    while (true) {
      const index = textLower.indexOf(termLower, startIndex);
      if (index === -1) break;
      // HighlightRange is [start, end] tuple (end is inclusive)
      ranges.push([index, index + termLower.length - 1]);
      startIndex = index + 1;
    }
    return ranges;
  };

  const exactRanges = findTermRanges(trimmed);
  if (exactRanges.length > 0) {
    return exactRanges;
  }

  const tokens = trimmed.split(/\s+/).filter(Boolean);
  if (tokens.length > 1) {
    return tokens.flatMap((token) => findTermRanges(token));
  }

  return [];
}

/** Group items by category (used when browsing without a query) */
export function groupByCategory(items: SearchItem[]): SearchGroup[] {
  const groups: Record<string, SearchItem[]> = {};

  for (const item of items) {
    const category = item.category || "Other";
    if (!groups[category]) {
      groups[category] = [];
    }
    groups[category].push(item);
  }

  // Define category order: Getting Started and Guides first, Layout and Blocks last
  const categoryOrder = (cat: string): number => {
    if (cat === "Getting Started") return 0;
    if (cat === "Guides") return 1;
    if (cat === "Layout") return 100;
    if (cat === "Block" || cat === "Blocks") return 101;
    return 50; // Component categories in the middle
  };

  const sortedCategories = Object.keys(groups).sort((a, b) => {
    const orderDiff = categoryOrder(a) - categoryOrder(b);
    if (orderDiff !== 0) return orderDiff;
    return a.localeCompare(b);
  });

  return sortedCategories.map((category) => ({
    label: category,
    items: groups[category],
  }));
}

/** Return items as a single "Results" group (used when searching) */
function asSearchResults(items: SearchItem[]): SearchGroup[] {
  if (items.length === 0) return [];
  return [{ label: "Results", items }];
}

const SEARCH_KEYS = [
  { key: "name", threshold: matchSorter.rankings.CONTAINS },
  { key: "searchTerms", threshold: matchSorter.rankings.CONTAINS },
  { key: "description", threshold: matchSorter.rankings.CONTAINS },
  { key: "category", threshold: matchSorter.rankings.CONTAINS },
];

/** Filter and group items based on query using match-sorter */
export function filterSearchGroups(
  allItems: SearchItem[],
  query: string,
): SearchGroup[] {
  const trimmed = query.trim();
  if (!trimmed) {
    return groupByCategory(allItems);
  }

  const filtered = matchSorter(allItems, trimmed, { keys: SEARCH_KEYS });
  if (filtered.length > 0) {
    return asSearchResults(filtered);
  }

  // Fall back to matching every whitespace-separated word so multi-word queries
  // like "delete resources" or "delete block" still find relevant items.
  const tokens = trimmed.split(/\s+/).filter(Boolean);
  if (tokens.length > 1) {
    const tokenMatches = tokens.reduce(
      (results, token) => matchSorter(results, token, { keys: SEARCH_KEYS }),
      allItems,
    );
    return asSearchResults(tokenMatches);
  }

  return [];
}
