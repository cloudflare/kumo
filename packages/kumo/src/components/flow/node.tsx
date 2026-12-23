import {
  cloneElement,
  createContext,
  forwardRef,
  isValidElement,
  useCallback,
  useContext,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  type ReactElement,
  type ReactNode,
} from "react";
import {
  useFlowStateContext,
  useNode,
  useOptionalFlowStateContext,
  type NodeData,
} from "./diagram";
import { cn } from "../../utils/cn";
import { useOptionalDescendantsContext } from "./use-children";

type AnchorType = "start" | "end" | "both";

// Utility to merge refs
function mergeRefs<T>(
  ...refs: (React.Ref<T> | undefined)[]
): React.RefCallback<T> {
  return (value) => {
    refs.forEach((ref) => {
      if (typeof ref === "function") {
        ref(value);
      } else if (ref != null) {
        (ref as React.MutableRefObject<T | null>).current = value;
      }
    });
  };
}

/**
 * FlowNode component props.
 *
 * @example Default styling
 * ```tsx
 * <Flow.Node>Step 1</Flow.Node>
 * ```
 *
 * @example Custom render - completely replaces the default element
 * ```tsx
 * <Flow.Node render={<div className="custom-node">Custom content</div>} />
 * ```
 *
 * @example Standalone - outside `<Flow>` the node renders in normal document
 * flow with its default styling, without connectors or layout registration
 * ```tsx
 * <Flow.Node>Tier 1</Flow.Node>
 * ```
 */
export type FlowNodeProps = {
  /**
   * Optional identifier for the node. When provided, used as the
   * `data-node-id` attribute instead of the auto-generated React id.
   */
  id?: string;
  /**
   * Custom element to render instead of the default styled node.
   * When provided, completely replaces the default element.
   */
  render?: ReactElement;
  children?: ReactNode;
  /**
   * When true, any connector linking to this node will be greyed out.
   */
  disabled?: boolean;
};

const FLOW_NODE_BASE_CLASSES =
  "cursor-default rounded-md bg-kumo-base px-3 py-2 shadow ring ring-kumo-line";

export const FlowNode = forwardRef<HTMLElement, FlowNodeProps>(
  function FlowNode(props, ref) {
    const flowState = useOptionalFlowStateContext();
    const descendants = useOptionalDescendantsContext();

    // Without a <Flow> ancestor there is nothing to register with or draw
    // connectors for, so render just the node presentation.
    if (!flowState || !descendants) {
      return <StandaloneFlowNode {...props} ref={ref} />;
    }

    return <ConnectedFlowNode {...props} ref={ref} />;
  },
);

FlowNode.displayName = "Flow.Node";

// Anchors inside a standalone node have no connectors to position, so
// registration is a no-op. This keeps Flow.Anchor usable in node content
// that is shared between standalone and in-Flow nodes.
const standaloneAnchorContext: FlowNodeAnchorContextType = {
  registerAnchor: () => undefined,
};

const StandaloneFlowNode = forwardRef<HTMLElement, FlowNodeProps>(
  function StandaloneFlowNode({ id: idProp, render, children }, ref) {
    const generatedId = useId();
    const id = idProp ?? generatedId;

    let element: ReactElement;
    if (render && isValidElement(render)) {
      const renderProps = render.props as {
        children?: ReactNode;
        style?: React.CSSProperties;
        "data-testid"?: string;
      };
      element = cloneElement(render, {
        ref,
        "data-node-id": id,
        "data-testid": renderProps["data-testid"] ?? id,
        style: { cursor: "default", ...renderProps.style },
        children: renderProps.children ?? children,
      } as React.HTMLAttributes<HTMLElement> & { ref: React.Ref<HTMLElement> });
    } else {
      element = (
        <div
          ref={ref as React.Ref<HTMLDivElement>}
          className={FLOW_NODE_BASE_CLASSES}
          data-node-id={id}
          data-testid={id}
        >
          {children}
        </div>
      );
    }

    return (
      <FlowNodeAnchorContext.Provider value={standaloneAnchorContext}>
        {element}
      </FlowNodeAnchorContext.Provider>
    );
  },
);

const ConnectedFlowNode = forwardRef<HTMLElement, FlowNodeProps>(
  function ConnectedFlowNode(
    { id: idProp, render, children, disabled = false },
    ref,
  ) {
    const nodeRef = useRef<HTMLElement>(null);

    const nodeProps = useMemo((): NodeData => ({ kind: "node" }), []);
    const { index, id } = useNode(nodeProps, idProp);
    const { reportNode, removeNode, nodePositions } = useFlowStateContext();

    // Refs that FlowAnchor children write into. Read by reportSize so that
    // anchor offsets are always included in the same reportNode call —
    // avoiding the state-batching race where reportAnchor fires before the
    // node entry exists in the nodes map.
    const startAnchorOffsetRef = useRef<number | undefined>(undefined);
    const endAnchorOffsetRef = useRef<number | undefined>(undefined);

    const reportSize = useCallback(() => {
      if (!nodeRef.current) return;
      const { width, height } = nodeRef.current.getBoundingClientRect();
      reportNode(id, {
        width,
        height,
        disabled,
        startAnchorOffset: startAnchorOffsetRef.current,
        endAnchorOffset: endAnchorOffsetRef.current,
      });
    }, [reportNode, id, disabled]);

    useLayoutEffect(() => {
      if (!nodeRef.current) return;
      const observer = new ResizeObserver(reportSize);
      observer.observe(nodeRef.current);
      reportSize();
      return () => {
        observer.disconnect();
        removeNode(id);
      };
    }, [reportSize, removeNode, id]);

    const registerAnchor = useCallback(
      (type: AnchorType, el: HTMLElement | null) => {
        const writeOffsets = (offset: number | undefined) => {
          if (type === "start" || type === "both")
            startAnchorOffsetRef.current = offset;
          if (type === "end" || type === "both")
            endAnchorOffsetRef.current = offset;
        };

        if (!el) {
          writeOffsets(undefined);
          reportSize();
          return;
        }

        const measure = () => {
          if (!nodeRef.current) return;
          const anchorRect = el.getBoundingClientRect();
          const nodeRect = nodeRef.current.getBoundingClientRect();
          // Account for the node's margin when measuring its anchor.
          const marginTop =
            parseFloat(getComputedStyle(nodeRef.current).marginTop) || 0;
          writeOffsets(
            anchorRect.top - nodeRect.top + marginTop + anchorRect.height / 2,
          );
          reportSize();
        };

        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(el);
        return () => observer.disconnect();
      },
      // reportSize is stable within a render cycle; it changes only when
      // id/disabled/reportNode change, which also triggers FlowNode's own
      // ResizeObserver to re-report. Safe to omit here.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [id],
    );

    const anchorContext = useMemo(() => ({ registerAnchor }), [registerAnchor]);

    const position = nodePositions[id];
    const mergedRef = mergeRefs(ref, nodeRef);

    // Unpositioned nodes stay absolute so they are measured at their
    // shrink-to-fit size. Custom `render` elements would otherwise sit in
    // normal flow, stretch to the container width, and lay out from that
    // width for a frame before the ResizeObserver corrects it.
    const positionStyle: React.CSSProperties = position
      ? { position: "absolute", top: position.y, left: position.x }
      : { position: "absolute", opacity: 0 };

    let element: ReactElement;
    if (render && isValidElement(render)) {
      const renderProps = render.props as {
        children?: ReactNode;
        style?: React.CSSProperties;
        "data-testid"?: string;
      };
      element = cloneElement(render, {
        ref: mergedRef,
        "data-node-index": index,
        "data-node-id": id,
        "data-testid": renderProps["data-testid"] ?? id,
        "aria-hidden": position ? undefined : true,
        style: {
          ...positionStyle,
          cursor: "default",
          ...renderProps.style,
        },
        children: renderProps.children ?? children,
      } as React.HTMLAttributes<HTMLElement> & { ref: React.Ref<HTMLElement> });
    } else {
      element = (
        <li
          ref={mergedRef}
          className={cn("absolute", FLOW_NODE_BASE_CLASSES)}
          style={positionStyle}
          data-node-index={index}
          data-node-id={id}
          data-testid={id}
          aria-hidden={position ? undefined : "true"}
        >
          {children}
        </li>
      );
    }

    return (
      <FlowNodeAnchorContext.Provider value={anchorContext}>
        {element}
      </FlowNodeAnchorContext.Provider>
    );
  },
);

// =============================================================================
// FlowAnchor
// =============================================================================

type FlowNodeAnchorContextType = {
  registerAnchor: (
    type: AnchorType,
    el: HTMLElement | null,
  ) => (() => void) | undefined;
};

const FlowNodeAnchorContext = createContext<FlowNodeAnchorContextType | null>(
  null,
);

/**
 * FlowAnchor component props.
 *
 * @example Default (unstyled div)
 * ```tsx
 * <Flow.Anchor type="start">Anchor content</Flow.Anchor>
 * ```
 *
 * @example Custom render - completely replaces the default element
 * ```tsx
 * <Flow.Anchor type="end" render={<span className="custom-anchor">Custom anchor</span>} />
 * ```
 */
export type FlowAnchorProps = {
  /**
   * Determines if the anchor should serve as a "start" point for the
   * _next_ connector or the "end" point for the _previous_ connector.
   * When omitted, it serves as both the start and end points.
   */
  type?: "start" | "end";
  /**
   * Custom element to render instead of the default div.
   * When provided, completely replaces the default element.
   */
  render?: ReactElement;
  children?: ReactNode;
};

export const FlowAnchor = forwardRef<HTMLElement, FlowAnchorProps>(
  function FlowAnchor({ type, render, children }, ref) {
    const context = useContext(FlowNodeAnchorContext);

    if (!context) {
      throw new Error("Flow.Anchor must be used within Flow.Node");
    }

    const anchorRef = useRef<HTMLElement>(null);
    const mergedRef = mergeRefs(ref, anchorRef);

    const { registerAnchor } = context;
    const anchorType = type ?? "both";

    useLayoutEffect(() => {
      const el = anchorRef.current;
      if (!el) return;
      const cleanup = registerAnchor(anchorType, el);
      return () => {
        cleanup?.();
        registerAnchor(anchorType, null);
      };
      // registerAnchor is stable (memoized in FlowNode); anchorType is
      // unlikely to change at runtime but including it is correct.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [anchorType, registerAnchor]);

    if (render && isValidElement(render)) {
      const renderProps = render.props as { children?: ReactNode };
      return cloneElement(render, {
        ref: mergedRef,
        children: renderProps.children ?? children,
      } as React.HTMLAttributes<HTMLElement> & { ref: React.Ref<HTMLElement> });
    }

    return <div ref={mergedRef as React.Ref<HTMLDivElement>}>{children}</div>;
  },
);

FlowAnchor.displayName = "Flow.Anchor";
