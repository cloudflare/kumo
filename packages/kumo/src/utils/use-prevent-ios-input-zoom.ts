import { useInsertionEffect } from "react";

const CAP = ", maximum-scale=1";

let mountedFields = 0;
let cappedViewport: HTMLMetaElement | null = null;

/**
 * Stops iOS from zooming the page when a Kumo text field gets focus.
 *
 * iOS zooms in when a focused field's text is smaller than 16px, and Kumo
 * fields use 12–14px. While a Kumo text field is mounted on iOS, this adds
 * `maximum-scale=1` to the page's viewport tag. iOS limits focus zoom to
 * `maximum-scale` but ignores it for pinch-zoom, so users can still zoom in.
 *
 * Only iOS supports `-webkit-touch-callout`, so other platforms keep their
 * viewport tag as is. Android does block pinch-zoom with `maximum-scale=1`.
 * Pages without a viewport tag, or with their own `maximum-scale`, are also
 * left as is.
 *
 * This is an insertion effect so the tag changes before React focuses an
 * `autoFocus` field in the same commit.
 */
export function usePreventIOSInputZoom() {
  useInsertionEffect(() => {
    // jsdom, which some consumers test with, doesn't define CSS.
    if (
      typeof CSS === "undefined" ||
      !CSS.supports("-webkit-touch-callout", "none")
    ) {
      return;
    }

    mountedFields += 1;
    // Check on every mount, in case a client-side router replaced the tag.
    capViewport();
    return () => {
      mountedFields -= 1;
      if (mountedFields === 0) uncapViewport();
    };
  }, []);
}

function capViewport() {
  const viewport = document.querySelector<HTMLMetaElement>(
    'meta[name="viewport"]',
  );
  if (!viewport || viewport.content.includes("maximum-scale")) return;
  viewport.content += CAP;
  cappedViewport = viewport;
}

function uncapViewport() {
  if (!cappedViewport) return;
  cappedViewport.content = cappedViewport.content.replace(CAP, "");
  cappedViewport = null;
}
