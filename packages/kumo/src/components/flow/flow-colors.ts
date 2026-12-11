import { resolveVariant } from "../../utils/resolve-variant";

/** Semantic colors for Flow connector lines and arrowheads. */
export const KUMO_FLOW_VARIANTS = {
  color: {
    default: {
      classes: "text-kumo-placeholder",
      description: "Default neutral connectors",
    },
    brand: {
      classes: "text-kumo-brand",
      description: "Brand-colored connectors",
    },
    info: {
      classes: "text-kumo-info",
      description: "Informational connectors",
    },
    success: {
      classes: "text-kumo-success",
      description: "Successful paths",
    },
    warning: {
      classes: "text-kumo-warning",
      description: "Warning paths",
    },
    danger: {
      classes: "text-kumo-danger",
      description: "Error or destructive paths",
    },
  },
} as const;

export const KUMO_FLOW_DEFAULT_VARIANTS = {
  color: "default",
} as const;

export type KumoFlowColor = keyof typeof KUMO_FLOW_VARIANTS.color;

/** An omitted color inherits the connector SVG's color. */
export function flowColorClasses(color?: KumoFlowColor) {
  if (color === undefined) return undefined;

  return resolveVariant(
    KUMO_FLOW_VARIANTS.color,
    color,
    KUMO_FLOW_DEFAULT_VARIANTS.color,
  ).classes;
}
