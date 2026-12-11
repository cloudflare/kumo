import { forwardRef, useId, type ReactNode } from "react";
import { cn } from "../../utils/cn";
import { flowColorClasses, type KumoFlowColor } from "./flow-colors";
import type {
  Edges,
  FlowOrientation,
  FlowState,
  NodePositions,
} from "./flow-layout";

export interface Connector {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  isBottom?: boolean;
  disabled?: boolean;
  color?: KumoFlowColor;
  single?: boolean;
  /** Id of the source node this connector originates from. */
  fromId?: string;
  /** Id of the target node this connector points to. */
  toId?: string;
}

type ConnectorsProps = {
  connectors: Connector[];
  children?: ReactNode;
} & Omit<PathProps, "isBottom" | "single">;

type PathProps = Partial<{
  cornerRadius: number;
  midOffset: number;
  arrowheadOffset: number;
  isBottom: boolean;
  single: boolean;
  orientation: "vertical" | "horizontal";
}>;

/**
 * Maximum vertical/horizontal distance between anchor points where the line
 * would render as straight. Below this number, the line will be drawn as a
 * straight line.
 */
const FLAT_THRESHOLD = 2;

export function createRoundedPath(
  { x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number },
  {
    cornerRadius: maxCornerRadius = 8,
    midOffset = 32,
    arrowheadOffset = 8,
    isBottom = false,
    single = false,
    orientation = "vertical",
  }: PathProps = {},
) {
  /**
   * Cap the corner radius to half the vertical/horizontal distance between the
   * anchor points so the line still looks smooth even in small gaps.
   */
  const cornerRadius = Math.min(
    maxCornerRadius,
    Math.abs(orientation === "horizontal" ? (y2 - y1) / 2 : (x2 - x1) / 2),
  );
  if (orientation === "horizontal") {
    if (Math.abs(y2 - y1) <= FLAT_THRESHOLD)
      return `M ${x1} ${y1} L ${x2 - arrowheadOffset} ${y2}`;

    // Horizontal orientation: horizontal → vertical → horizontal
    // When single=true: vertical segment near endpoint for smooth S-curve
    // When single=false (junction exists):
    //   - isBottom=false (incoming): junction at start, turn near x1
    //   - isBottom=true (outgoing): junction at end, turn near x2
    const verticalX = single || isBottom ? x2 - midOffset : x1 + midOffset;
    const isGoingRight = x2 > x1;
    const horizontalSign = isGoingRight ? 1 : -1;
    const isGoingDown = y2 > y1;
    const verticalSign = isGoingDown ? 1 : -1;

    // First horizontal segment stops before the first corner
    const firstHorizontalEnd = verticalX - horizontalSign * cornerRadius;
    // Vertical segment starts after the first corner
    const verticalStart = y1 + verticalSign * cornerRadius;
    // Vertical segment stops before the second corner
    const verticalEnd = y2 - verticalSign * cornerRadius;
    // Second horizontal segment starts after the second corner
    const secondHorizontalStart = verticalX + horizontalSign * cornerRadius;
    // Path ends before the arrowhead (on x-axis)
    const pathEndX = x2 - horizontalSign * arrowheadOffset;

    const bottomCurveCommands = [
      `L ${firstHorizontalEnd} ${y1}`,
      `Q ${verticalX} ${y1} ${verticalX} ${verticalStart}`,
      single
        ? `L ${verticalX} ${verticalEnd} Q ${verticalX} ${y2} ${secondHorizontalStart} ${y2}`
        : `L ${verticalX} ${y2}`,
    ];

    const topCurveCommands = [
      single
        ? `L ${firstHorizontalEnd} ${y1} Q ${verticalX} ${y1} ${verticalX} ${verticalStart}`
        : `L ${verticalX} ${y1}`,
      `L ${verticalX} ${verticalEnd}`,
      `Q ${verticalX} ${y2} ${secondHorizontalStart} ${y2}`,
    ];

    const commands = [
      `M ${x1} ${y1}`,
      ...(isBottom ? bottomCurveCommands : topCurveCommands),
      `L ${pathEndX} ${y2}`,
    ];

    return commands.join(" ");
  }

  if (Math.abs(x2 - x1) <= FLAT_THRESHOLD)
    return `M ${x1} ${y1} L ${x2} ${y2 - arrowheadOffset}`;

  // Vertical orientation: vertical → horizontal → vertical
  // When single=true: horizontal segment near endpoint for smooth S-curve
  // When single=false (junction exists):
  //   - isBottom=false (incoming): junction at start, turn near y1
  //   - isBottom=true (outgoing): junction at end, turn near y2
  const horizontalY = single || isBottom ? y2 - midOffset : y1 + midOffset;
  const isGoingRight = x2 > x1;
  const horizontalSign = isGoingRight ? 1 : -1;
  const isGoingDown = y2 > y1;
  const verticalSign = isGoingDown ? 1 : -1;

  // First vertical segment stops before the first corner (going down)
  const firstVerticalEnd = horizontalY - cornerRadius;
  // Horizontal segment starts after the first corner
  const horizontalStart = x1 + horizontalSign * cornerRadius;
  // Horizontal segment stops before the second corner
  const horizontalEnd = x2 - horizontalSign * cornerRadius;
  // Second vertical segment starts after the second corner (going down)
  const secondVerticalStart = horizontalY + cornerRadius;
  // Path ends before the arrowhead
  const pathEndY = y2 - verticalSign * arrowheadOffset;

  const bottomCurveCommands = [
    `L ${x1} ${firstVerticalEnd}`,
    `Q ${x1} ${horizontalY} ${horizontalStart} ${horizontalY}`,
    single
      ? `L ${horizontalEnd} ${horizontalY} Q ${x2} ${horizontalY} ${x2} ${secondVerticalStart}`
      : `L ${x2} ${horizontalY}`,
  ];

  const topCurveCommands = [
    single
      ? `L ${x1} ${firstVerticalEnd} Q ${x1} ${horizontalY} ${horizontalStart} ${horizontalY}`
      : `L ${x1} ${horizontalY}`,
    `L ${horizontalEnd} ${horizontalY}`,
    `Q ${x2} ${horizontalY} ${x2} ${secondVerticalStart}`,
  ];

  const commands = [
    `M ${x1} ${y1}`, // Move the cursor to the starting point
    ...(isBottom ? bottomCurveCommands : topCurveCommands),
    `L ${x2} ${pathEndY}`, // Draw the final line to the end point
  ];

  return commands.join(" ");
}

// =============================================================================
// FlowConnectors
// =============================================================================

type FlowConnectorsProps = {
  color?: KumoFlowColor;
  edges: Edges;
  nodePositions: NodePositions;
  nodes: FlowState["nodes"];
  orientation: FlowOrientation;
};

/**
 * Draws every edge in the flow using only computed positions and measured
 * node sizes — no DOM rect lookups needed.
 *
 * Horizontal edges connect source right-center to target left-center.
 * Vertical edges connect source bottom-center to target top-center.
 *
 * Intended to be rendered once at the top-level Flow component, absolutely
 * positioned to overlay the entire diagram.
 */
export function FlowConnectors({
  color,
  edges,
  nodePositions,
  nodes,
  orientation,
}: FlowConnectorsProps) {
  const connectors: Connector[] = [];

  for (const [fromId, toId] of edges) {
    const fromPos = nodePositions[fromId];
    const toPos = nodePositions[toId];
    const fromNode = nodes[fromId];
    const toNode = nodes[toId];

    if (!fromPos || !toPos || !fromNode || !toNode) continue;

    const connector =
      orientation === "vertical"
        ? {
            // bottom edge of the source node to top edge of target node.
            x1: fromPos.x + fromNode.width / 2,
            y1: fromPos.y + fromNode.height,
            x2: toPos.x + toNode.width / 2,
            y2: toPos.y,
          }
        : {
            // right edge of the source node; Y uses anchor midpoint when available.
            x1: fromPos.x + fromNode.width,
            y1: fromPos.y + (fromNode.startAnchorOffset ?? fromNode.height / 2),
            // left edge of the target node; Y uses anchor midpoint when available.
            x2: toPos.x,
            y2: toPos.y + (toNode.endAnchorOffset ?? toNode.height / 2),
          };

    connectors.push({
      ...connector,
      disabled: fromNode.disabled || toNode.disabled,
      color: toNode.color ?? color,
      fromId,
      toId,
      single: true,
    });
  }

  return <Connectors connectors={connectors} orientation={orientation} />;
}

export const Connectors = forwardRef<SVGSVGElement, ConnectorsProps>(
  function Connectors({ connectors, children, ...pathProps }, svgRef) {
    const id = useId();
    const colors = [...new Set([undefined, ...connectors.map((c) => c.color)])];
    const markerId = (color?: KumoFlowColor) =>
      color === undefined ? id : `${id}-${colors.indexOf(color)}`;
    return (
      <svg
        width="100%"
        height="100%"
        overflow="visible"
        aria-hidden="true"
        className="overflow-visible text-kumo-placeholder"
        ref={svgRef}
      >
        <defs>
          {colors.map((color) => (
            <marker
              key={markerId(color)}
              id={markerId(color)}
              className={flowColorClasses(color)}
              markerWidth="8"
              markerHeight="8"
              refX="0"
              refY="4"
              orient="auto"
              markerUnits="userSpaceOnUse"
            >
              <path
                d="M 0,1.5 Q 0,0 1.5,0 Q 3.5,1 5.8,3.2 Q 6.5,4 5.8,4.8 Q 3.5,7 1.5,8 Q 0,8 0,6.5 Z"
                fill="currentColor"
                stroke="none"
              />
            </marker>
          ))}
        </defs>
        {[...connectors]
          .sort((a, b) => {
            // Disabled connectors render first (below active ones)
            if (a.disabled && !b.disabled) return -1;
            if (!a.disabled && b.disabled) return 1;
            return 0;
          })
          .map((connector, index) => {
            const path = createRoundedPath(connector, {
              isBottom: connector.isBottom,
              single: connector.single,
              ...pathProps,
            });
            const pathId =
              connector.fromId && connector.toId
                ? `${connector.fromId}-${connector.toId}`
                : `path-${index}`;
            return (
              <g
                key={pathId}
                className={cn(
                  connector.disabled && "opacity-40",
                  flowColorClasses(connector.color),
                )}
              >
                <path
                  d={path}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  markerEnd={`url(#${markerId(connector.color)})`}
                  data-index={index}
                  data-testid={pathId}
                />
              </g>
            );
          })}
        {children}
      </svg>
    );
  },
);
