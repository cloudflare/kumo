import {
  forwardRef,
  Fragment,
  useEffect,
  useLayoutEffect,
  type ClipboardEvent,
  type ComponentPropsWithoutRef,
  type MouseEvent,
  type ReactNode,
} from "react";
import { cn } from "../../utils/cn";
import { resolveVariant } from "../../utils/resolve-variant";

/**
 * Base styles applied to all Kbd variants. Sized in `em` so the keycap follows
 * the surrounding text, with a 13px floor.
 *
 * The line is trimmed to the capitals (`text-box`) before it is centred. A
 * plain line box centres the font's ascent and descent, which browsers round
 * differently at each size, so the text drifts high or low.
 */
export const KUMO_KBD_BASE_STYLES =
  "inline-block content-center [text-box:trim-both_cap_alphabetic] h-[1.5385em] min-w-[1.5385em] cursor-text rounded-[0.3077em] px-[0.3077em] text-center font-sans text-[length:max(0.8125rem,0.8667em)] leading-[calc(1.5385em-2px)] font-medium tracking-[-0.001em] whitespace-nowrap [print-color-adjust:exact] [&_[data-symbol]~[data-symbol]]:ms-[0.3077em] [&>span+span]:ms-[0.2308em] [&>span>svg]:size-auto [&>span>svg]:overflow-visible [&>span>svg]:text-current";

/** Kbd variant definitions mapping names to their Tailwind classes. */
export const KUMO_KBD_VARIANTS = {
  variant: {
    default: {
      classes: "border border-kumo-hairline bg-kumo-base text-kumo-default",
      description: "Bordered keycap on a base surface",
    },
    subtle: {
      classes: "border border-kumo-hairline bg-kumo-control text-kumo-subtle",
      description: "Subtle recessed keycap for prose and secondary hints",
    },
    ghost: {
      classes: "border border-transparent bg-transparent text-kumo-subtle px-0",
      description: "Unbordered inline shortcut hint for menus and input addons",
    },
  },
} as const;

export const KUMO_KBD_DEFAULT_VARIANTS = {
  variant: "default",
} as const;

export type KumoKbdVariant = keyof typeof KUMO_KBD_VARIANTS.variant;

export interface KumoKbdVariantsProps {
  /** Visual style of the keycap. */
  variant?: KumoKbdVariant;
}

export function kbdVariants({
  variant = KUMO_KBD_DEFAULT_VARIANTS.variant,
}: KumoKbdVariantsProps = {}) {
  return cn(
    KUMO_KBD_BASE_STYLES,
    resolveVariant(
      KUMO_KBD_VARIANTS.variant,
      variant,
      KUMO_KBD_DEFAULT_VARIANTS.variant,
    ).classes,
  );
}

interface KbdSymbolShape {
  /** Spoken name. */
  label: string;
  viewBox: string;
  width: string;
  height: string;
  /** Width of the hidden character's slot; must equal `width`. */
  slotClassName: string;
  /** Pulls the drawing back over the slot; must equal `width`. */
  pullClassName: string;
  paths: ReactNode;
}

/** Characters drawn as icons, matching Mentha's Kbd shapes and sizes. */
const KBD_SYMBOLS: Record<string, KbdSymbolShape> = {
  "⌘": {
    label: "Command",
    viewBox: "3 3 18 18",
    width: "0.6923em",
    height: "0.6923em",
    slotClassName: "w-[0.6923em]",
    pullClassName: "-ms-[0.6923em]",
    paths: (
      <path
        d="M9 9V6.5C9 5.11929 7.88071 4 6.5 4C5.11929 4 4 5.11929 4 6.5C4 7.88071 5.11929 9 6.5 9H9ZM9 9H15M9 9V15M15 9V6.5C15 5.11929 16.1193 4 17.5 4C18.8807 4 20 5.11929 20 6.5C20 7.88071 18.8807 9 17.5 9H15ZM15 9V15M15 15H9M15 15V17.5C15 18.8807 16.1193 20 17.5 20C18.8807 20 20 18.8807 20 17.5C20 16.1193 18.8807 15 17.5 15H15ZM9 15V17.5C9 18.8807 7.88071 20 6.5 20C5.11929 20 4 18.8807 4 17.5C4 16.1193 5.11929 15 6.5 15H9Z"
        strokeLinecap="square"
      />
    ),
  },
  "⌃": {
    label: "Control",
    viewBox: "3 6.828 18 9.172",
    width: "0.6923em",
    height: "0.3528em",
    slotClassName: "w-[0.6923em]",
    pullClassName: "-ms-[0.6923em]",
    paths: (
      <path
        d="M4 14.9999L10.5858 8.41416C11.3668 7.63311 12.6331 7.63311 13.4142 8.41415L20 14.9999"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    ),
  },
  "⌥": {
    label: "Option",
    viewBox: "3 4 18 16",
    width: "0.6923em",
    height: "0.6154em",
    slotClassName: "w-[0.6923em]",
    pullClassName: "-ms-[0.6923em]",
    paths: (
      <path
        d="M4 5H6.83935C7.55707 5 8.21976 5.38457 8.57584 6.00772L15.4242 17.9923C15.7802 18.6154 16.4429 19 17.1606 19H20M20 5H16"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    ),
  },
  "⇧": {
    label: "Shift",
    viewBox: "1.076 1.854 21.847 19.146",
    width: "0.8403em",
    height: "0.7364em",
    slotClassName: "w-[0.8403em]",
    pullClassName: "-ms-[0.8403em]",
    paths: (
      <path
        d="M2.40406 11.2615L11.3257 3.11564C11.7076 2.76695 12.2924 2.76695 12.6743 3.11564L21.5959 11.2615C22.2702 11.8771 21.8347 13 20.9217 13H17V18C17 19.1046 16.1046 20 15 20H9C7.89543 20 7 19.1046 7 18V13H3.07832C2.16535 13 1.72984 11.8771 2.40406 11.2615Z"
        strokeLinecap="square"
        strokeLinejoin="round"
      />
    ),
  },
  "←": {
    label: "Left Arrow",
    viewBox: "3 5 18 14",
    width: "0.6923em",
    height: "0.5385em",
    slotClassName: "w-[0.6923em]",
    pullClassName: "-ms-[0.6923em]",
    paths: (
      <>
        <path
          d="M10 6L4 12L10 18"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M5 12H20" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
  },
  "↑": {
    label: "Up Arrow",
    viewBox: "5 3 14 18",
    width: "0.5385em",
    height: "0.6923em",
    slotClassName: "w-[0.5385em]",
    pullClassName: "-ms-[0.5385em]",
    paths: (
      <>
        <path d="M12 5V20" strokeLinecap="round" strokeLinejoin="round" />
        <path
          d="M6 10L12 4L18 10"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </>
    ),
  },
  "→": {
    label: "Right Arrow",
    viewBox: "3 5 18 14",
    width: "0.6923em",
    height: "0.5385em",
    slotClassName: "w-[0.6923em]",
    pullClassName: "-ms-[0.6923em]",
    paths: (
      <>
        <path
          d="M14 6L20 12L14 18"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M19 12H4" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
  },
  "↓": {
    label: "Down Arrow",
    viewBox: "5 3 14 18",
    width: "0.5385em",
    height: "0.6923em",
    slotClassName: "w-[0.5385em]",
    pullClassName: "-ms-[0.5385em]",
    paths: (
      <>
        <path
          d="M18 14L12 20L6 14"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M12 19V4" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
  },
  "⇥": {
    label: "Tab",
    viewBox: "2 4 20 16",
    width: "0.7692em",
    height: "0.6154em",
    slotClassName: "w-[0.7692em]",
    pullClassName: "-ms-[0.7692em]",
    paths: (
      <>
        <path
          d="M13 7.75L16.5429 11.2929C16.9334 11.6834 16.9334 12.3166 16.5429 12.7071L13 16.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M3 12H16.25" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M21 5V19" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
  },
  "⌫": {
    label: "Delete",
    viewBox: "2.043 4 19.957 16",
    width: "0.7676em",
    height: "0.6154em",
    slotClassName: "w-[0.7676em]",
    pullClassName: "-ms-[0.7676em]",
    paths: (
      <path
        d="M11.2483 10L15.25 14.0017M15.2517 10L11.25 14.0017M3.47085 10.7644L7.39942 5.76436C7.77859 5.28178 8.35834 5 8.97206 5H19C20.1046 5 21 5.89543 21 7V17C21 18.1046 20.1046 19 19 19H8.97206C8.35834 19 7.77859 18.7182 7.39942 18.2356L3.47085 13.2356C2.90103 12.5104 2.90103 11.4896 3.47085 10.7644Z"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    ),
  },
  "⏎": {
    label: "Return",
    viewBox: "3 4 18 16",
    width: "0.6923em",
    height: "0.6154em",
    slotClassName: "w-[0.6923em]",
    pullClassName: "-ms-[0.6923em]",
    paths: (
      <>
        <path
          d="M20 5V13C20 14.1046 19.1046 15 18 15H5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M8 11L4 15L8 19"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </>
    ),
  },
  "␣": {
    label: "Space",
    viewBox: "2 13 20 7",
    width: "0.7692em",
    height: "0.2692em",
    slotClassName: "w-[0.7692em]",
    pullClassName: "-ms-[0.7692em]",
    paths: (
      <path
        d="M3 14V17C3 18.1046 3.89543 19 5 19H19C20.1046 19 21 18.1046 21 17V14"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    ),
  },
};

/** Boolean key props, in the order that wins when several are set. */
const KBD_NAMED_KEYS = [
  ["backspace", "⌫"],
  ["down", "↓"],
  ["enter", "⏎"],
  ["esc", "Esc"],
  ["left", "←"],
  ["right", "→"],
  ["space", "␣"],
  ["tab", "⇥"],
  ["up", "↑"],
] as const;

/**
 * A drawn symbol over its real character. The character stays in the DOM,
 * invisible and pushed out of its fixed-width slot, so copy and find see it.
 */
function renderKbdSymbol(glyph: string, className?: string) {
  const shape = KBD_SYMBOLS[glyph];
  return (
    <span
      key={glyph}
      role="img"
      aria-label={shape.label}
      data-symbol={glyph}
      className={className}
    >
      <span
        className={cn(
          "inline-block overflow-x-clip indent-[-1.5em] align-baseline leading-[0] tracking-[3em] whitespace-pre text-transparent forced-color-adjust-none",
          shape.slotClassName,
        )}
      >
        {glyph}
      </span>
      <svg
        aria-hidden="true"
        className={cn("inline-block", shape.pullClassName)}
        // Centres the drawing on the capitals, whatever the font.
        style={{ verticalAlign: `calc((1cap - ${shape.height}) / 2)` }}
        width={shape.width}
        height={shape.height}
        viewBox={shape.viewBox}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        {shape.paths}
      </svg>
    </span>
  );
}

function renderKbdKey(key: ReactNode, symbolClassName?: string) {
  const text = typeof key === "string" ? key.trim() : undefined;
  if (text === "I") return <span className="font-mono">{text}</span>;
  if (text === "⎋") {
    return (
      <span role="img" aria-label="Escape">
        {key}
      </span>
    );
  }
  if (text !== undefined && Object.hasOwn(KBD_SYMBOLS, text)) {
    return renderKbdSymbol(text, symbolClassName);
  }
  return <span>{text ?? key}</span>;
}

/** Splits inline modifier characters out of a string such as `"⌘K"`. */
function parseKbdString(value: string) {
  const found = { ctrl: false, meta: false, alt: false, shift: false };
  let rest = "";
  for (const char of value) {
    if (char === "⌃") found.ctrl = true;
    else if (char === "⌘") found.meta = true;
    else if (char === "⌥") found.alt = true;
    else if (char === "⇧") found.shift = true;
    else rest += char;
  }
  if (!(found.ctrl || found.meta || found.alt || found.shift)) {
    return { ...found, key: value };
  }
  const words = rest.split(/[\s+]+/u).filter(Boolean);
  const key =
    words.length > 0 ? words.join(" ") : rest.includes("+") ? "+" : "";
  return { ...found, key };
}

function isHiddenWithin(element: Element, root: Element) {
  for (
    let node: Element | null = element;
    node && node !== root;
    node = node.parentElement
  ) {
    if (
      node.classList.contains("sr-only") ||
      getComputedStyle(node).display === "none"
    ) {
      return true;
    }
  }
  return false;
}

/** Copies only what the current platform shows: `⌘K` or `Ctrl+K`. */
function copyVisibleKbdText(event: ClipboardEvent<HTMLElement>) {
  const root = event.currentTarget;
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed) return;
  if (!root.contains(selection.getRangeAt(0).commonAncestorContainer)) return;

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let text = "";
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    if (parent && !isHiddenWithin(parent, root)) text += node.textContent;
  }
  event.clipboardData.setData("text/plain", text);
  event.preventDefault();
}

function selectWholeKbd(event: MouseEvent<HTMLElement>) {
  const selection = window.getSelection();
  if (!selection) return;
  const range = document.createRange();
  range.selectNodeContents(event.currentTarget);
  selection.removeAllRanges();
  selection.addRange(range);
}

/** Also run by `KbdPlatformScript`, so it must stay a self-contained expression. */
const KBD_PLATFORM_DETECT =
  '/Mac|iPhone|iPad|iPod/.test(navigator.userAgent)||document.documentElement.classList.add("win")';

function markKbdPlatform() {
  if (!/Mac|iPhone|iPad|iPod/.test(navigator.userAgent)) {
    document.documentElement.classList.add("win");
  }
}

// useLayoutEffect warns when rendered with react-dom/server (React 18).
const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

export interface KbdProps
  extends
    Omit<ComponentPropsWithoutRef<"kbd">, "children">,
    KumoKbdVariantsProps {
  /**
   * The key. `⌃ ⌥ ⇧ ⌘` in a string are read as modifiers, and `⏎ ⇥ ⌫ ␣ ← ↑ → ↓`
   * are drawn as icons.
   */
  children?: ReactNode;
  /** `⌘` on Mac, `Ctrl` on Windows and Linux. */
  meta?: boolean;
  /** `⌃` on Mac, `Ctrl` on Windows and Linux. */
  ctrl?: boolean;
  /** `⌥` on Mac, `Alt` on Windows and Linux. */
  alt?: boolean;
  /** `⇧` on Mac, `Shift` on Windows and Linux. */
  shift?: boolean;
  /** Backspace key (`⌫`). Named keys replace `children`. */
  backspace?: boolean;
  /** Down arrow key (`↓`). */
  down?: boolean;
  /** Return key (`⏎`). */
  enter?: boolean;
  /** Escape key, shown as `Esc`. */
  esc?: boolean;
  /** Left arrow key (`←`). */
  left?: boolean;
  /** Right arrow key (`→`). */
  right?: boolean;
  /** Space key (`␣`). */
  space?: boolean;
  /** Tab key (`⇥`). */
  tab?: boolean;
  /** Up arrow key (`↑`). */
  up?: boolean;
}

/**
 * Displays a keyboard shortcut key or chord, scaled to the surrounding text.
 *
 * Both the Mac symbols and the Windows/Linux words are rendered; CSS hides one
 * when `<html>` has the `win` class. `Kbd` sets the class when it mounts.
 * Server-rendered apps can add `KbdPlatformScript` to set it before first paint.
 *
 * @example
 * ```tsx
 * <Kbd meta>K</Kbd>
 * <Kbd meta shift>P</Kbd>
 * <Kbd meta enter />
 * ```
 */
export const Kbd = forwardRef<HTMLElement, KbdProps>((props, ref) => {
  const {
    variant = KUMO_KBD_DEFAULT_VARIANTS.variant,
    meta = false,
    ctrl = false,
    alt = false,
    shift = false,
    backspace,
    down,
    enter,
    esc,
    left,
    right,
    space,
    tab,
    up,
    className,
    children,
    ...rest
  } = props;

  const flags = { backspace, down, enter, esc, left, right, space, tab, up };
  const named = KBD_NAMED_KEYS.find(([name]) => flags[name])?.[1];
  const value = named ?? children;
  const parsed =
    typeof value === "string"
      ? parseKbdString(value)
      : { ctrl: false, meta: false, alt: false, shift: false, key: value };

  const hasCtrl = ctrl || parsed.ctrl;
  const hasMeta = meta || parsed.meta;
  const hasAlt = alt || parsed.alt;
  const hasShift = shift || parsed.shift;
  const hasKey =
    parsed.key !== undefined &&
    parsed.key !== null &&
    parsed.key !== false &&
    parsed.key !== "";

  const symbols = [
    // Apple's order for modifiers.
    hasCtrl && "⌃",
    hasAlt && "⌥",
    hasShift && "⇧",
    hasMeta && "⌘",
  ].filter((glyph): glyph is string => Boolean(glyph));
  const words = [
    (hasCtrl || hasMeta) && "Ctrl",
    hasAlt && "Alt",
    hasShift && "Shift",
  ].filter((word): word is string => Boolean(word));

  useIsomorphicLayoutEffect(markKbdPlatform, []);

  return (
    <kbd
      ref={ref}
      dir="ltr"
      data-kumo-component="Kbd"
      className={cn(kbdVariants({ variant }), className)}
      onCopy={copyVisibleKbdText}
      onDoubleClick={selectWholeKbd}
      {...rest}
    >
      {symbols.map((glyph) =>
        renderKbdSymbol(glyph, "[:where(.win)_&]:hidden"),
      )}
      {words.map((word, index) => (
        <Fragment key={word}>
          <span
            className={cn(
              "hidden [:where(.win)_&]:inline",
              // The hidden Mac symbols are still siblings, so drop their gap.
              index === 0 && "ms-0!",
            )}
          >
            {word}
          </span>
          {index < words.length - 1 || hasKey ? (
            <span aria-hidden="true" className="hidden [:where(.win)_&]:inline">
              +
            </span>
          ) : null}
        </Fragment>
      ))}
      {hasKey
        ? renderKbdKey(
            parsed.key,
            // On Windows it follows "+", not a symbol, so space it like a word.
            words.length > 0 ? "[:where(.win)_&]:ms-[0.2308em]!" : undefined,
          )
        : null}
    </kbd>
  );
});

Kbd.displayName = "Kbd";

export interface KbdPlatformScriptProps {
  /** CSP nonce for the inline script. */
  nonce?: string;
}

/**
 * Optional, for server-rendered apps: marks `<html>` with the `win` class on
 * non-Apple devices before first paint, so Windows users never see Mac symbols.
 * Render once at the top of `<body>`. React does not run a script it renders in
 * the browser, so this has no effect in client-only apps, which don't need it.
 */
export function KbdPlatformScript({ nonce }: KbdPlatformScriptProps) {
  return (
    <script
      nonce={nonce}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: KBD_PLATFORM_DETECT }}
    />
  );
}
