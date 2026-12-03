import { afterEach, describe, test, expect } from "vite-plus/test";
import { cdp } from "vite-plus/test/browser";
import type { CDPSession } from "vite-plus/test/browser-playwright";
import { render } from "vitest-browser-react";
import { parseSVG, makeAbsolute } from "svg-path-parser";
import { forwardRef, useState, type ReactNode } from "react";
import { Flow, type KumoFlowColor } from ".";

describe("Flow Integration", () => {
  test("renders a sequence of nodes", async () => {
    const { getByText } = await render(
      <Flow>
        <Flow.Node>Node 1</Flow.Node>
        <Flow.Node>Node 2</Flow.Node>
      </Flow>,
    );
    await Promise.all([
      expect.element(getByText("Node 1")).toBeVisible(),
      expect.element(getByText("Node 2")).toBeVisible(),
    ]);
  });

  test.each(["horizontal", "vertical"] as const)(
    "updates %s incoming connector colors across branches and merges",
    async (orientation) => {
      const colorClasses = {
        default: "text-kumo-placeholder",
        brand: "text-kumo-brand",
        info: "text-kumo-info",
        success: "text-kumo-success",
        warning: "text-kumo-warning",
        danger: "text-kumo-danger",
      } satisfies Record<KumoFlowColor, string>;
      const diagram = (
        rootColor?: KumoFlowColor,
        branchColor?: KumoFlowColor,
        mergeColor?: KumoFlowColor,
      ) => (
        <div className="text-kumo-default">
          {Object.entries(colorClasses).map(([color, className]) => (
            <span
              key={color}
              data-testid={`${color}-color`}
              className={className}
            >
              {color}
            </span>
          ))}
          <Flow orientation={orientation} color={rootColor}>
            <Flow.Node id="start">
              <svg
                data-testid="node-icon"
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M2 2h12v12H2z" />
              </svg>
              Start
            </Flow.Node>
            <Flow.Parallel>
              <Flow.List>
                <Flow.Node id="branch-a" color={branchColor}>
                  Branch A
                </Flow.Node>
                <Flow.Node id="branch-a-end">Branch A end</Flow.Node>
              </Flow.List>
              <Flow.List>
                <Flow.Node id="branch-b" color="default" disabled>
                  Branch B
                </Flow.Node>
              </Flow.List>
            </Flow.Parallel>
            <Flow.Node id="merge" color={mergeColor}>
              Merge
            </Flow.Node>
            <Flow.Node id="end">End</Flow.Node>
          </Flow>
        </div>
      );
      const { container, getByTestId, rerender } = await render(diagram());
      await expect.element(getByTestId("end")).toBeVisible();
      await expect
        .poll(() => container.querySelectorAll("path[data-index]").length)
        .toBe(6);

      const colors = Object.fromEntries(
        Object.keys(colorClasses).map((color) => [
          color,
          getComputedStyle(getByTestId(`${color}-color`).element()).color,
        ]),
      ) as Record<KumoFlowColor, string>;
      expect(new Set(Object.values(colors)).size).toBe(6);
      const nodeAppearance = () => ({
        nodes: Array.from(container.querySelectorAll("[data-node-id]")).map(
          (node) => {
            const style = getComputedStyle(node);
            return { color: style.color, background: style.backgroundColor };
          },
        ),
        iconFill: getComputedStyle(getByTestId("node-icon").element()).fill,
      });
      const initialNodeAppearance = nodeAppearance();

      const assertConnectorColors = async (
        rootColor: KumoFlowColor = "default",
        branchColor: KumoFlowColor = rootColor,
        mergeColor: KumoFlowColor = rootColor,
      ) => {
        const edges = [
          ["start", "branch-a", branchColor],
          ["branch-a", "branch-a-end", rootColor],
          ["start", "branch-b", "default"],
          ["branch-a-end", "merge", mergeColor],
          ["branch-b", "merge", mergeColor],
          ["merge", "end", rootColor],
        ] as const;

        for (const [from, to, color] of edges) {
          const line = getByTestId(`${from}-${to}`).element();
          await expect
            .poll(() => getConnectorColors(container, `${from}-${to}`))
            .toEqual({ stroke: colors[color], fill: colors[color] });
          expect(getComputedStyle(line.parentElement!).opacity).toBe(
            from === "branch-b" || to === "branch-b" ? "0.4" : "1",
          );
        }

        expect(nodeAppearance()).toEqual(initialNodeAppearance);
      };

      await assertConnectorColors();
      for (const nextColors of [
        ["brand", "success", "danger"],
        ["info", "warning", "success"],
        ["brand", undefined, undefined],
        [undefined, undefined, undefined],
      ] as const) {
        await rerender(diagram(...nextColors));
        await assertConnectorColors(...nextColors);
      }
    },
  );

  test("preserves an existing SVG color override when color props are omitted", async () => {
    const { container, getByTestId } = await render(
      <div className="text-kumo-default">
        <span data-testid="brand-color" className="text-kumo-brand">
          Brand
        </span>
        <span data-testid="node-color">Node text</span>
        <Flow className="[&_svg]:text-kumo-brand">
          <Flow.Node id="start">Start</Flow.Node>
          <Flow.Node id="middle">Middle</Flow.Node>
          <Flow.Node id="end">End</Flow.Node>
        </Flow>
      </div>,
    );
    await expect.element(getByTestId("end")).toBeVisible();
    const brandColor = getComputedStyle(
      getByTestId("brand-color").element(),
    ).color;
    const nodeColor = getComputedStyle(
      getByTestId("node-color").element(),
    ).color;
    expect(brandColor).not.toBe(nodeColor);

    for (const edge of ["start-middle", "middle-end"]) {
      expect(getConnectorColors(container, edge)).toEqual({
        stroke: brandColor,
        fill: brandColor,
      });
    }

    for (const id of ["start", "middle", "end"]) {
      expect(getComputedStyle(getByTestId(id).element()).color).toBe(nodeColor);
    }
  });

  test("keeps the latest incoming color when an anchor resizes", async () => {
    const diagram = (color: KumoFlowColor, anchorHeight: number) => (
      <div>
        <span data-testid="success-color" className="text-kumo-success">
          Success
        </span>
        <span data-testid="danger-color" className="text-kumo-danger">
          Danger
        </span>
        <Flow color="brand">
          <Flow.Node id="start">Start</Flow.Node>
          <Flow.Node
            id="end"
            color={color}
            render={<div style={{ width: 140, height: 80 }} />}
          >
            <Flow.Anchor
              render={
                <div data-testid="anchor" style={{ height: anchorHeight }} />
              }
            >
              End
            </Flow.Anchor>
          </Flow.Node>
        </Flow>
      </div>
    );
    const { container, getByTestId, rerender } = await render(
      diagram("success", 20),
    );
    await expect.element(getByTestId("end")).toBeVisible();

    const connectorColors = () => getConnectorColors(container, "start-end");
    const successColor = getComputedStyle(
      getByTestId("success-color").element(),
    ).color;
    const dangerColor = getComputedStyle(
      getByTestId("danger-color").element(),
    ).color;
    await expect
      .poll(connectorColors)
      .toEqual({ stroke: successColor, fill: successColor });

    await rerender(diagram("danger", 20));
    await expect
      .poll(connectorColors)
      .toEqual({ stroke: dangerColor, fill: dangerColor });
    const nodeSize = getByTestId("end").element().getBoundingClientRect();

    await rerender(diagram("danger", 40));
    await expect
      .poll(
        () => getByTestId("anchor").element().getBoundingClientRect().height,
      )
      .toBe(40);
    await waitForNextFrame();
    await waitForNextFrame();

    const resizedNode = getByTestId("end").element().getBoundingClientRect();
    expect(resizedNode.width).toBe(nodeSize.width);
    expect(resizedNode.height).toBe(nodeSize.height);
    expect(connectorColors()).toEqual({
      stroke: dangerColor,
      fill: dangerColor,
    });
  });

  describe("paths", () => {
    test("renders a link from node 1 to node 2", async () => {
      const { container, getByText } = await render(
        <Flow>
          <Flow.Node id="node-1">Node 1</Flow.Node>
          <Flow.Node id="node-2">Node 2</Flow.Node>
        </Flow>,
      );

      await Promise.all([
        expect.element(getByText("Node 1")).toBeVisible(),
        expect.element(getByText("Node 2")).toBeVisible(),
      ]);

      assertPathConnects({
        container,
        fromNode: getByText("Node 1").element(),
        toNode: getByText("Node 2").element(),
        fromId: "node-1",
        toId: "node-2",
      });
    });

    test("updates connectors when an expandable node changes size", async () => {
      const { container, getByText, getByTestId } = await render(
        <Flow>
          <Flow.Node id="start">Start</Flow.Node>
          <Flow.Parallel>
            <Flow.Node
              id="expandable"
              render={
                <ExpandableNode title="Toggle Me">
                  <p>Extra content that makes the node taller.</p>
                </ExpandableNode>
              }
            />
            <Flow.Node id="sibling">Sibling</Flow.Node>
          </Flow.Parallel>
          <Flow.Node id="end">End</Flow.Node>
        </Flow>,
      );

      // Wait for initial render
      await Promise.all([
        expect.element(getByText("Toggle Me")).toBeVisible(),
        expect.element(getByText("Sibling")).toBeVisible(),
        expect.element(getByText("End")).toBeVisible(),
      ]);

      // Capture the connector endpoint for the collapsed state
      const pathBeforeExpand = getPathEndpointsForConnector(
        container,
        "start",
        "expandable",
      );

      // Expand the node by clicking the button
      await getByText("Toggle Me").click();
      await expect
        .element(getByText("Extra content that makes the node taller."))
        .toBeVisible();

      // Wait for paint to finish
      await waitForNextFrame();

      // The expandable node is now taller, so connectors should update.
      // Re-assert that all connectors still point at the correct node
      // positions after the resize.
      const expandableNode = getByTestId("expandable").element();
      const endNode = getByTestId("end").element();
      const startNode = getByTestId("start").element();

      assertPathConnects({
        container,
        fromNode: startNode,
        toNode: expandableNode,
        fromId: "start",
        toId: "expandable",
      });

      assertPathConnects({
        container,
        fromNode: expandableNode,
        toNode: endNode,
        fromId: "expandable",
        toId: "end",
      });

      // Verify the connector endpoint actually moved (the expanded node is
      // taller so its vertical center shifts)
      const pathAfterExpand = getPathEndpointsForConnector(
        container,
        "start",
        "expandable",
      );
      expect(
        pathBeforeExpand.end.y !== pathAfterExpand.end.y,
        `connector endpoint y should change after expand (before: ${pathBeforeExpand.end.y}, after: ${pathAfterExpand.end.y})`,
      ).toBe(true);
    });

    test("renders connectors for parallel branches", async () => {
      const { container, getByText, getByTestId } = await render(
        <Flow>
          <Flow.Node id="start">Start</Flow.Node>
          <Flow.Parallel>
            <Flow.Node id="branch-a">Branch A</Flow.Node>
            <Flow.Node id="branch-b">Branch B</Flow.Node>
          </Flow.Parallel>
          <Flow.Node id="end">End</Flow.Node>
        </Flow>,
      );

      await Promise.all([
        expect.element(getByText("Start")).toBeVisible(),
        expect.element(getByText("Branch A")).toBeVisible(),
        expect.element(getByText("Branch B")).toBeVisible(),
        expect.element(getByText("End")).toBeVisible(),
      ]);

      const cases = [
        { from: "start", to: "branch-a" },
        { from: "start", to: "branch-b" },
        { from: "branch-a", to: "end" },
        { from: "branch-b", to: "end" },
      ];

      for (const { from, to } of cases) {
        const [startNode, endNode] = [
          getByTestId(from).element(),
          getByTestId(to).element(),
        ];
        assertPathConnects({
          container,
          fromNode: startNode,
          toNode: endNode,
          fromId: from,
          toId: to,
        });
      }
    });

    test("custom-rendered nodes are measured at their positioned size", async () => {
      // Record every committed layout so an intermediate frame laid out from
      // stretched (pre-positioning) widths would be caught.
      const ids = ["short", "long", "medium"];
      const misaligned: string[] = [];
      const observer = new MutationObserver(() => {
        const nodes = ids.map((id) =>
          document.querySelector<HTMLElement>(`[data-node-id="${id}"]`),
        );
        if (nodes.some((node) => !node || node.style.left === "")) return;
        const rights = nodes.map((node) => {
          const rect = node!.getBoundingClientRect();
          return Math.round(rect.right);
        });
        if (new Set(rights).size !== 1) misaligned.push(rights.join(","));
      });
      observer.observe(document.body, {
        attributes: true,
        attributeFilter: ["style"],
        childList: true,
        subtree: true,
      });

      const { getByText } = await render(
        <Flow>
          <Flow.Parallel align="end">
            <Flow.Node id="short" render={<div />}>
              A
            </Flow.Node>
            <Flow.Node id="long" render={<div />}>
              A much longer branch label
            </Flow.Node>
            <Flow.Node id="medium" render={<div />}>
              Medium label
            </Flow.Node>
          </Flow.Parallel>
          <Flow.Node id="end">End</Flow.Node>
        </Flow>,
      );

      await expect.element(getByText("End")).toBeVisible();
      await waitForNextFrame();
      await waitForNextFrame();
      observer.disconnect();

      expect(misaligned).toEqual([]);
    });

    test("connectors stay aligned after a scroll event shifts the container", async () => {
      // Render the flow inside a fixed-height scrollable wrapper so that the
      // Flow container sits below the visible area when scrolled.
      const { container, getByTestId } = await render(
        <div style={{ height: "200px", overflow: "auto" }}>
          <div style={{ height: "100px" }} /> {/* spacer to push flow down */}
          <Flow>
            <Flow.Node id="a">Node A</Flow.Node>
            <Flow.Parallel>
              <Flow.Node id="b">Branch B</Flow.Node>
              <Flow.Node id="c">Branch C</Flow.Node>
            </Flow.Parallel>
            <Flow.Node id="d">Node D</Flow.Node>
          </Flow>
        </div>,
      );

      await Promise.all([
        expect.element(getByTestId("a")).toBeVisible(),
        expect.element(getByTestId("d")).toBeVisible(),
      ]);

      // Capture connector positions before scroll
      const beforeScroll = {
        ab: getPathEndpointsForConnector(container, "a", "b"),
        ac: getPathEndpointsForConnector(container, "a", "c"),
      };

      // Scroll the wrapper down, shifting the Flow container in the viewport
      const wrapper = container.querySelector(
        "[style*='overflow']",
      ) as HTMLElement;
      wrapper.scrollTop = 60;
      wrapper.dispatchEvent(new Event("scroll", { bubbles: true }));

      await waitForNextFrame();
      await waitForNextFrame();

      // Connectors must still connect the correct nodes after the scroll
      assertPathConnects({
        container,
        fromNode: getByTestId("a").element(),
        toNode: getByTestId("b").element(),
        fromId: "a",
        toId: "b",
      });
      assertPathConnects({
        container,
        fromNode: getByTestId("a").element(),
        toNode: getByTestId("c").element(),
        fromId: "a",
        toId: "c",
      });
      assertPathConnects({
        container,
        fromNode: getByTestId("b").element(),
        toNode: getByTestId("d").element(),
        fromId: "b",
        toId: "d",
      });
      assertPathConnects({
        container,
        fromNode: getByTestId("c").element(),
        toNode: getByTestId("d").element(),
        fromId: "c",
        toId: "d",
      });

      // beforeScroll captured above is still valid for a reference comparison;
      // the key assertion is that assertPathConnects above did not throw,
      // meaning the paths still connect the correct nodes after the scroll.
      void beforeScroll; // suppress unused variable warning
    });

    test("does not render incoming connectors when there is no node before a parallel group", async () => {
      const { container, getByText } = await render(
        <Flow>
          <Flow.Parallel>
            <Flow.Node id="branch-a">Branch A</Flow.Node>
            <Flow.Node id="branch-b">Branch B</Flow.Node>
          </Flow.Parallel>
          <Flow.Node id="end">End</Flow.Node>
        </Flow>,
      );

      await Promise.all([
        expect.element(getByText("Branch A")).toBeVisible(),
        expect.element(getByText("Branch B")).toBeVisible(),
        expect.element(getByText("End")).toBeVisible(),
      ]);

      // Outgoing connectors (branch → end) should still exist
      assertPathExists(container, "branch-a", "end");
      assertPathExists(container, "branch-b", "end");

      // No incoming connectors should exist since nothing precedes the
      // parallel group. Query for any path whose testid ends with the
      // branch ids as the target (i.e. "*-branch-a", "*-branch-b").
      assertNoPathEndingWith(container, "branch-a");
      assertNoPathEndingWith(container, "branch-b");
    });

    test("connector endpoints use anchor midpoint instead of node center", async () => {
      const { container, getByTestId } = await render(
        <Flow>
          <Flow.Node
            id="anchored"
            render={
              <li data-testid="anchored">
                <Flow.Anchor>
                  <div data-testid="anchor-el" style={{ height: "20px" }}>
                    Header
                  </div>
                </Flow.Anchor>
                <div style={{ height: "80px" }}>Body content</div>
              </li>
            }
          />
          <Flow.Node id="next">Next</Flow.Node>
        </Flow>,
      );

      await Promise.all([
        expect.element(getByTestId("anchored")).toBeVisible(),
        expect.element(getByTestId("next")).toBeVisible(),
      ]);

      const anchorEl = getByTestId("anchor-el").element();
      const svgContainer = container
        .querySelector(`path[data-testid="anchored-next"]`)!
        .closest("svg")!
        .closest("[class*='relative']")!;
      const containerRect = svgContainer.getBoundingClientRect();

      const anchorRect = anchorEl.getBoundingClientRect();
      const anchorMidY =
        anchorRect.top - containerRect.top + anchorRect.height / 2;

      const { start } = getPathEndpoints(
        container
          .querySelector(`path[data-testid="anchored-next"]`)!
          .getAttribute("d")!,
      );

      expect(
        Math.abs(start.y - anchorMidY) <= 10,
        `connector start Y (${start.y}) should be close to anchor midpoint Y (${anchorMidY})`,
      ).toBe(true);

      // Also verify it does NOT match the full node's vertical center
      const nodeRect = getByTestId("anchored")
        .element()
        .getBoundingClientRect();
      const nodeCenterY =
        (nodeRect.top + nodeRect.bottom) / 2 - containerRect.top;
      expect(
        Math.abs(start.y - nodeCenterY) > 10,
        `connector start Y (${start.y}) should NOT be the node's center (${nodeCenterY}) when an anchor is present`,
      ).toBe(true);
    });

    test("connectors meet an anchor on a node with a negative top margin", async () => {
      const { container, getByTestId } = await render(
        <Flow>
          <Flow.Node
            id="margined"
            render={
              <div style={{ marginTop: -4, width: 120 }}>
                <Flow.Anchor
                  render={
                    <div data-testid="margined-anchor" style={{ height: 40 }}>
                      Start
                    </div>
                  }
                />
              </div>
            }
          />
          <Flow.Node id="next">Next</Flow.Node>
        </Flow>,
      );

      await expect.element(getByTestId("margined-anchor")).toBeVisible();
      await waitForNextFrame();
      await waitForNextFrame();
      assertConnectorAtAnchor(
        container,
        "margined",
        "next",
        "margined-anchor",
        "start",
      );
    });

    test("connectors stay straight between outer- and inner-margin nodes", async () => {
      const { container, getByTestId } = await render(
        <Flow>
          <Flow.Parallel align="end">
            <Flow.Node
              id="domains"
              render={
                <div style={{ marginTop: -4, width: 120 }}>
                  <Flow.Anchor
                    render={
                      <div data-testid="domains-anchor" style={{ height: 40 }}>
                        Domains
                      </div>
                    }
                  />
                </div>
              }
            />
            <Flow.Node id="workers" render={<div>Workers</div>} />
          </Flow.Parallel>
          <Flow.Node
            id="service"
            render={
              <div style={{ width: 120 }}>
                <div style={{ marginTop: -4 }}>
                  <Flow.Anchor
                    render={
                      <div data-testid="service-anchor" style={{ height: 40 }}>
                        Service
                      </div>
                    }
                  />
                </div>
              </div>
            }
          />
          <Flow.Parallel>
            <Flow.Node
              id="bindings"
              render={
                <div style={{ marginTop: -4, width: 120 }}>
                  <Flow.Anchor
                    render={
                      <div data-testid="bindings-anchor" style={{ height: 40 }}>
                        Bindings
                      </div>
                    }
                  />
                </div>
              }
            />
          </Flow.Parallel>
        </Flow>,
      );

      await expect.element(getByTestId("service-anchor")).toBeVisible();
      await waitForNextFrame();
      await waitForNextFrame();

      for (const [from, to, fromAnchor, toAnchor] of [
        ["domains", "service", "domains-anchor", "service-anchor"],
        ["service", "bindings", "service-anchor", "bindings-anchor"],
      ]) {
        const { start, end } = getPathEndpointsForConnector(
          container,
          from,
          to,
        );
        assertConnectorAtAnchor(container, from, to, fromAnchor, "start");
        assertConnectorAtAnchor(container, from, to, toAnchor, "end");
        expect(
          Math.abs(start.y - end.y),
          `${from} → ${to}: ${start.y} → ${end.y}`,
        ).toBeLessThanOrEqual(1);
      }
    });

    test("does not render outgoing connectors when there is no node after a parallel group", async () => {
      const { container, getByText } = await render(
        <Flow>
          <Flow.Node id="start">Start</Flow.Node>
          <Flow.Parallel>
            <Flow.Node id="branch-a">Branch A</Flow.Node>
            <Flow.Node id="branch-b">Branch B</Flow.Node>
          </Flow.Parallel>
        </Flow>,
      );

      await Promise.all([
        expect.element(getByText("Start")).toBeVisible(),
        expect.element(getByText("Branch A")).toBeVisible(),
        expect.element(getByText("Branch B")).toBeVisible(),
      ]);

      // Incoming connectors (start → branch) should still exist
      assertPathExists(container, "start", "branch-a");
      assertPathExists(container, "start", "branch-b");

      // No outgoing connectors should exist since nothing follows the
      // parallel group. Query for any path whose testid starts with the
      // branch ids as the source (i.e. "branch-a-*", "branch-b-*").
      assertNoPathStartingWith(container, "branch-a");
      assertNoPathStartingWith(container, "branch-b");
    });
  });

  describe("canvas={false}", () => {
    afterEach(() => {
      window.getSelection()?.removeAllRanges();
    });

    const renderSelectableFlow = (canvas: boolean) =>
      render(
        <div style={{ width: 600 }}>
          <Flow canvas={canvas}>
            <Flow.Node>Selectable node text</Flow.Node>
            <Flow.Node>End</Flow.Node>
          </Flow>
        </div>,
      );

    /**
     * Drags from the diagram's empty padding (outside any node) across the
     * node's text, recording the body styles the pan gesture would set.
     */
    async function dragFromPaddingAcrossNode(
      getByText: Awaited<ReturnType<typeof renderSelectableFlow>>["getByText"],
    ) {
      const node = getByText("Selectable node text").element();
      await expect.element(node).toBeVisible();
      const nodeRect = node.getBoundingClientRect();
      const diagramRect = node
        .closest("[data-node-id]")!
        .parentElement!.closest(".group")!
        .getBoundingClientRect();

      const start: [number, number] = [nodeRect.left + 2, diagramRect.top + 2];
      const end: [number, number] = [
        nodeRect.right - 2,
        nodeRect.top + nodeRect.height / 2,
      ];
      expect(start[1]).toBeLessThan(nodeRect.top);

      let duringDrag = { userSelect: "", cursor: "" };
      await mouseDrag(start, end, () => {
        duringDrag = {
          userSelect: document.body.style.userSelect,
          cursor: document.body.style.cursor,
        };
      });
      return duringDrag;
    }

    test("does not block text selection when a drag starts outside a node", async () => {
      const { getByText } = await renderSelectableFlow(false);

      const duringDrag = await dragFromPaddingAcrossNode(getByText);

      expect(duringDrag).toEqual({ userSelect: "", cursor: "" });
      expect(window.getSelection()?.toString()).toContain(
        "Selectable node text",
      );
    });

    test("does not show a grab cursor", async () => {
      const { container, getByText } = await render(
        <div style={{ width: 120 }}>
          <Flow canvas={false}>
            <Flow.Node>A very wide node that overflows</Flow.Node>
            <Flow.Node>End</Flow.Node>
          </Flow>
        </div>,
      );
      await expect
        .element(getByText("A very wide node that overflows"))
        .toBeVisible();

      const wrapper = container.querySelector<HTMLElement>(".group")!;
      expect(wrapper.style.cursor).not.toBe("grab");
    });

    test("canvas={true} still starts a pan from outside a node", async () => {
      const { getByText } = await renderSelectableFlow(true);

      const duringDrag = await dragFromPaddingAcrossNode(getByText);

      expect(duringDrag).toEqual({ userSelect: "none", cursor: "grabbing" });
      expect(document.body.style.userSelect).toBe("");
      expect(document.body.style.cursor).toBe("");
    });
  });
});

// ---------------------------------------------------------------------------
// Test components
// ---------------------------------------------------------------------------

/**
 * A simple expandable node used for testing dynamic node resizing.
 * Clicking the button toggles a content panel, changing the node's height.
 */
const ExpandableNode = forwardRef<
  HTMLLIElement,
  { title: string; children: ReactNode }
>(function ExpandableNode({ title, children, ...props }, ref) {
  const [open, setOpen] = useState(false);
  return (
    <li
      ref={ref}
      {...props}
      className="overflow-hidden rounded-lg bg-kumo-base ring ring-kumo-hairline"
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-sm font-medium"
      >
        {title}
      </button>
      {open && (
        <div className="border-t border-kumo-hairline px-3 py-2 text-sm">
          {children}
        </div>
      )}
    </li>
  );
});

// ---------------------------------------------------------------------------
// Test utilities for connector assertions
// ---------------------------------------------------------------------------

const waitForNextFrame = async () =>
  new Promise((p) => requestAnimationFrame(p));

function getConnectorColors(container: Element, edge: string) {
  const line = container.querySelector(`path[data-testid="${edge}"]`);
  expect(line, `expected connector ${edge}`).not.toBeNull();
  const markerId = line!.getAttribute("marker-end")?.match(/#(.+)\)$/)?.[1];
  expect(markerId).toBeTruthy();
  const arrowhead = container.querySelector(
    `marker#${CSS.escape(markerId!)} path`,
  );
  expect(arrowhead, `expected arrowhead for ${edge}`).not.toBeNull();
  return {
    stroke: getComputedStyle(line!).stroke,
    fill: getComputedStyle(arrowhead!).fill,
  };
}

/**
 * Parse an SVG path's `d` attribute and return the absolute start and end
 * points. Uses `makeAbsolute` from svg-path-parser so the result is correct
 * regardless of whether the path uses relative or absolute commands, curves,
 * arcs, or any other SVG path syntax.
 */
function getPathEndpoints(d: string) {
  // createRoundedPath joins nested arrays which inserts commas between
  // subcommands (e.g. "L 3 4,Q 5 6 7 8"). Replace commas with spaces so
  // the parser can handle it.
  const commands = makeAbsolute(parseSVG(d.replace(/,/g, " ")));
  const first = commands[0];
  const last = commands[commands.length - 1];
  return {
    start: { x: first.x, y: first.y },
    end: { x: last.x, y: last.y },
  };
}

/**
 * Returns true when `a` is within `tolerance` pixels of `b` in both axes.
 */
function isCloseTo(
  a: { x: number; y: number },
  b: { x: number; y: number },
  tolerance = 10,
) {
  return Math.abs(a.x - b.x) <= tolerance && Math.abs(a.y - b.y) <= tolerance;
}

function rightCenter(rect: { right: number; top: number; bottom: number }) {
  return { x: rect.right, y: (rect.top + rect.bottom) / 2 };
}

function leftCenter(rect: { left: number; top: number; bottom: number }) {
  return { x: rect.left, y: (rect.top + rect.bottom) / 2 };
}

/**
 * Translate a DOMRect into the local coordinate space of a container element.
 */
function toLocalRect(rect: DOMRect, container: DOMRect) {
  return {
    left: rect.left - container.left,
    top: rect.top - container.top,
    right: rect.right - container.left,
    bottom: rect.bottom - container.top,
  };
}

/**
 * Look up the connector path between two nodes and return its parsed start/end
 * points. Useful for comparing positions before and after a DOM change.
 */
function getPathEndpointsForConnector(
  container: Element,
  fromId: string,
  toId: string,
) {
  const path = container.querySelector(`path[data-testid="${fromId}-${toId}"]`);
  expect(
    path,
    `expected path[data-testid="${fromId}-${toId}"] to exist`,
  ).toBeTruthy();
  const d = path!.getAttribute("d")!;
  expect(d).toBeTruthy();
  return getPathEndpoints(d);
}

function assertConnectorAtAnchor(
  container: Element,
  fromId: string,
  toId: string,
  anchorId: string,
  endpoint: "start" | "end",
) {
  const path = container.querySelector(
    `path[data-testid="${fromId}-${toId}"]`,
  )!;
  const svgContainer = path.closest("svg")!.closest("[class*='relative']")!;
  const anchor = container.querySelector(`[data-testid="${anchorId}"]`)!;
  const anchorRect = anchor.getBoundingClientRect();
  const containerRect = svgContainer.getBoundingClientRect();
  const expectedY = anchorRect.top - containerRect.top + anchorRect.height / 2;
  const actualY = getPathEndpointsForConnector(container, fromId, toId)[
    endpoint
  ].y;
  expect(
    Math.abs(actualY - expectedY),
    `${fromId} → ${toId} ${endpoint}: ${actualY} vs anchor ${expectedY}`,
  ).toBeLessThanOrEqual(1);
}

/**
 * Assert that a connector path with `data-testid="{fromId}-{toId}"` exists.
 */
function assertPathExists(container: Element, fromId: string, toId: string) {
  const path = container.querySelector(`path[data-testid="${fromId}-${toId}"]`);
  expect(
    path,
    `expected path[data-testid="${fromId}-${toId}"] to exist`,
  ).toBeTruthy();
}

/**
 * Assert that no connector path has `toId` as its target. This checks that
 * no `data-testid` attribute ends with `-{toId}`.
 */
function assertNoPathEndingWith(container: Element, toId: string) {
  const paths = container.querySelectorAll("path[data-testid]");
  for (const path of paths) {
    const testId = path.getAttribute("data-testid")!;
    expect(
      testId.endsWith(`-${toId}`),
      `unexpected incoming connector "${testId}" targeting "${toId}"`,
    ).toBe(false);
  }
}

/**
 * Assert that no connector path has `fromId` as its source. This checks that
 * no `data-testid` attribute starts with `{fromId}-`.
 */
function assertNoPathStartingWith(container: Element, fromId: string) {
  const paths = container.querySelectorAll("path[data-testid]");
  for (const path of paths) {
    const testId = path.getAttribute("data-testid")!;
    expect(
      testId.startsWith(`${fromId}-`),
      `unexpected outgoing connector "${testId}" originating from "${fromId}"`,
    ).toBe(false);
  }
}

/**
 * Assert that a connector path starts at the right-center of `fromNode` and
 * ends at the left-center of `toNode`.
 *
 * Looks up the `<path>` element via its `data-testid="{fromId}-{toId}"` and
 * resolves the SVG coordinate space from the closest relative container.
 */
function assertPathConnects({
  container,
  fromNode,
  toNode,
  fromId,
  toId,
}: {
  container: Element;
  fromNode: Element;
  toNode: Element;
  fromId: string;
  toId: string;
}) {
  const path = container.querySelector(`path[data-testid="${fromId}-${toId}"]`);
  expect(
    path,
    `expected path[data-testid="${fromId}-${toId}"] to exist`,
  ).toBeTruthy();

  const d = path!.getAttribute("d")!;
  expect(d).toBeTruthy();

  const svgContainer = path!.closest("svg")!.closest("[class*='relative']")!;
  const containerRect = svgContainer.getBoundingClientRect();

  const localFrom = toLocalRect(
    fromNode.getBoundingClientRect(),
    containerRect,
  );
  const localTo = toLocalRect(toNode.getBoundingClientRect(), containerRect);

  const { start, end } = getPathEndpoints(d);

  expect(
    isCloseTo(start, rightCenter(localFrom)),
    `path start ${JSON.stringify(start)} should be close to right-center of fromNode ${JSON.stringify(rightCenter(localFrom))}`,
  ).toBe(true);
  expect(
    isCloseTo(end, leftCenter(localTo)),
    `path end ${JSON.stringify(end)} should be close to left-center of toNode ${JSON.stringify(leftCenter(localTo))}`,
  ).toBe(true);
}

/**
 * Performs a real left-button mouse drag via CDP so the browser runs native
 * text selection. Coordinates are relative to the test iframe's viewport.
 */
async function mouseDrag(
  from: [number, number],
  to: [number, number],
  beforeRelease?: () => void,
) {
  // Vite+ re-exports cdp() without the Playwright provider's type augmentation.
  const session = cdp() as CDPSession;
  const frame = (
    window.frameElement as HTMLElement | null
  )?.getBoundingClientRect();
  const scale = frame ? frame.width / window.innerWidth : 1;
  const toPage = ([x, y]: [number, number]) => ({
    x: (frame?.left ?? 0) + x * scale,
    y: (frame?.top ?? 0) + y * scale,
  });

  await session.send("Input.dispatchMouseEvent", {
    type: "mousePressed",
    ...toPage(from),
    button: "left",
    clickCount: 1,
  });
  const steps = 10;
  for (let i = 1; i <= steps; i++) {
    await session.send("Input.dispatchMouseEvent", {
      type: "mouseMoved",
      ...toPage([
        from[0] + ((to[0] - from[0]) * i) / steps,
        from[1] + ((to[1] - from[1]) * i) / steps,
      ]),
      button: "left",
      buttons: 1,
    });
  }
  beforeRelease?.();
  await session.send("Input.dispatchMouseEvent", {
    type: "mouseReleased",
    ...toPage(to),
    button: "left",
    clickCount: 1,
  });
}
