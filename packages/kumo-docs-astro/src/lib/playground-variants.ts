export interface PlaygroundEnumOption {
  value: string;
  label?: string;
  description?: string;
}

export interface PlaygroundEnumControl {
  name: string;
  type: "enum";
  options: PlaygroundEnumOption[];
  defaultValue: string;
  label?: string;
}

export interface PlaygroundBooleanControl {
  name: string;
  type: "boolean";
  defaultValue: boolean;
  label?: string;
  description?: string;
}

export type PlaygroundControl =
  | PlaygroundEnumControl
  | PlaygroundBooleanControl;

export type PlaygroundValues = Record<string, string | boolean>;

type VariantOptionRecord = Record<
  string,
  { readonly classes?: string; readonly description?: string }
>;

type VariantMap = Record<
  string,
  | readonly string[]
  | VariantOptionRecord
  | { readonly classes: string; readonly description?: string }
>;

function isDirectSlotEntry(value: unknown): boolean {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    "classes" in value &&
    typeof (value as { classes?: unknown }).classes === "string"
  );
}

/**
 * Convert a `KUMO_*_VARIANTS` export and its `KUMO_*_DEFAULT_VARIANTS` pair
 * into playground enum controls.
 *
 * Handles both Kumo variant shapes:
 * - Nested maps: `{ variant: { primary: { classes, description }, ... } }`
 * - Readonly arrays: `{ variant: ["segmented", "underline"] }` (e.g. Tabs)
 *
 * Skips direct slot entries (like `KUMO_TOAST_VARIANTS.root`) and internal
 * helper keys not present in `defaults` unless explicitly listed in `include`.
 */
export function extractVariantControls(
  variants: VariantMap,
  defaults: Record<string, string>,
  options?: { include?: readonly string[] },
): PlaygroundEnumControl[] {
  const keys = options?.include ?? Object.keys(defaults);
  const controls: PlaygroundEnumControl[] = [];

  for (const key of keys) {
    const entry = variants[key];
    if (!entry || isDirectSlotEntry(entry)) continue;

    if (Array.isArray(entry)) {
      const enumOptions: PlaygroundEnumOption[] = entry.map((value) => ({
        value: String(value),
      }));
      if (enumOptions.length === 0) continue;
      controls.push({
        name: key,
        type: "enum",
        options: enumOptions,
        defaultValue: defaults[key] ?? enumOptions[0].value,
      });
      continue;
    }

    if (typeof entry === "object") {
      const enumOptions: PlaygroundEnumOption[] = Object.entries(
        entry as VariantOptionRecord,
      ).map(([value, meta]) => ({
        value,
        description: meta?.description,
      }));
      if (enumOptions.length === 0) continue;
      controls.push({
        name: key,
        type: "enum",
        options: enumOptions,
        defaultValue: defaults[key] ?? enumOptions[0].value,
      });
    }
  }

  return controls;
}

/**
 * Build default value map for a list of playground controls.
 */
export function getDefaultValues(
  controls: readonly PlaygroundControl[],
): PlaygroundValues {
  const values: PlaygroundValues = {};
  for (const control of controls) {
    values[control.name] = control.defaultValue;
  }
  return values;
}

/**
 * Format JSX attributes for a live code snippet.
 * Omits props that match their default value unless listed in `alwaysInclude`.
 */
export function formatJsxProps(
  values: PlaygroundValues,
  defaults: PlaygroundValues,
  options?: {
    alwaysInclude?: readonly string[];
    exclude?: readonly string[];
  },
): string {
  const always = new Set(options?.alwaysInclude ?? []);
  const exclude = new Set(options?.exclude ?? []);
  const parts: string[] = [];

  for (const [name, value] of Object.entries(values)) {
    if (exclude.has(name)) continue;
    const isDefault = defaults[name] === value;
    if (isDefault && !always.has(name)) continue;

    if (typeof value === "boolean") {
      if (value) {
        parts.push(name);
      } else if (always.has(name)) {
        parts.push(`${name}={false}`);
      }
    } else if (typeof value === "string") {
      parts.push(`${name}="${value}"`);
    }
  }

  return parts.join(" ");
}
