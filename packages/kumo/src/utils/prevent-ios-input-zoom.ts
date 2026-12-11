import { useInsertionEffect } from "react";

/**
 * Stops iOS from zooming the page when a Kumo text field gets focus.
 *
 * iOS zooms in when a focused field's text is smaller than 16px, and Kumo
 * fields use 12–14px. While a Kumo text field has focus, this adds
 * `maximum-scale=1` to the page's viewport tag and removes it again on blur.
 * iOS limits focus zoom to `maximum-scale` but ignores it for pinch-zoom, so
 * users can still zoom in.
 *
 * - Only iOS supports `-webkit-touch-callout`, so other platforms (including
 *   Android, which does block pinch-zoom with `maximum-scale=1`) are left
 *   alone.
 * - Pages without a viewport tag, or with their own `maximum-scale`, are left
 *   alone. Setting one (for example `maximum-scale=5`) is how an app opts out.
 * - Only fields marked with `data-kumo-prevent-focus-zoom` are affected. Kumo
 *   text fields get it by spreading the props `usePreventIOSInputZoom()`
 *   returns.
 */

/** Marks a field whose focus should not zoom the page on iOS. */
export const PREVENT_FOCUS_ZOOM_ATTR = "data-kumo-prevent-focus-zoom";

const CAP = ", maximum-scale=1";
const FIELD_SELECTOR = `[${PREVENT_FOCUS_ZOOM_ATTR}]`;

let registered = false;
let capped: { viewport: HTMLMetaElement; field: Element } | null = null;
let observer: MutationObserver | null = null;

function isZoomField(target: EventTarget | null): target is Element {
  return target instanceof Element && target.matches(FIELD_SELECTOR);
}

function cap(field: Element) {
  if (capped) {
    capped.field = field;
    return;
  }

  const viewport = document.querySelector<HTMLMetaElement>(
    'meta[name="viewport"]',
  );
  if (!viewport || viewport.content.includes("maximum-scale")) return;

  viewport.content += CAP;
  capped = { viewport, field };

  // A focused field can be removed from the page (e.g. a dialog closing)
  // without `focusout` firing. Watch for that only while capped.
  observer ??= new MutationObserver(() => {
    if (capped && !capped.field.isConnected) uncap();
  });
  observer.observe(document.body, { childList: true, subtree: true });
}

function uncap() {
  if (!capped) return;
  capped.viewport.content = capped.viewport.content.replace(CAP, "");
  capped = null;
  observer?.disconnect();
}

// Capture phase, so a consumer calling `stopPropagation()` in onFocus/onBlur
// can't stop these from running.
function onFocusIn(event: FocusEvent) {
  if (isZoomField(event.target)) cap(event.target);
  else uncap();
}

function onFocusOut(event: FocusEvent) {
  // Moving straight to another marked field: keep the cap to avoid a flicker.
  if (isZoomField(event.relatedTarget)) return;
  uncap();
}

/**
 * Installs the global focus listeners once. Safe to call any number of times.
 */
export function registerPreventIOSInputZoom() {
  if (registered || typeof document === "undefined") return;
  // jsdom, which some consumers test with, doesn't define CSS.
  if (
    typeof CSS === "undefined" ||
    !CSS.supports("-webkit-touch-callout", "none")
  ) {
    return;
  }

  registered = true;
  document.addEventListener("focusin", onFocusIn, true);
  document.addEventListener("focusout", onFocusOut, true);

  // A field may already have focus, e.g. a server-rendered `autofocus` input
  // focused by the browser before hydration.
  if (isZoomField(document.activeElement)) cap(document.activeElement);
}

const PREVENT_FOCUS_ZOOM_PROPS = { [PREVENT_FOCUS_ZOOM_ATTR]: "" } as const;

/**
 * Registers the iOS focus-zoom prevention and returns the props that mark a
 * field for it. Spread them on the `<input>` / `<textarea>` before any
 * consumer props:
 *
 * ```tsx
 * const preventFocusZoomProps = usePreventIOSInputZoom();
 * return <input {...preventFocusZoomProps} {...props} />;
 * ```
 *
 * The props are returned on every platform so server and client markup
 * match; the iOS check happens when registering. Registration uses an
 * insertion effect so the listeners exist before React focuses an
 * `autoFocus` field in the same commit.
 */
export function usePreventIOSInputZoom() {
  useInsertionEffect(registerPreventIOSInputZoom, []);
  return PREVENT_FOCUS_ZOOM_PROPS;
}

/** @internal Test-only: removes listeners and resets module state. */
export function resetPreventIOSInputZoomForTests() {
  uncap();
  observer = null;
  registered = false;
  if (typeof document === "undefined") return;
  document.removeEventListener("focusin", onFocusIn, true);
  document.removeEventListener("focusout", onFocusOut, true);
}
