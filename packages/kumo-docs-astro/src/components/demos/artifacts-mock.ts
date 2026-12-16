/**
 * Made-up Artifacts data for the Artifacts block demos: two namespaces,
 * repositories with branches, tags, nested folders, Markdown and code,
 * a long history by people and agents, tokens, an empty repository and one
 * that fails to open. Everything stays in the browser.
 */
import type {
  ArtifactsAuthor,
  ArtifactsChangedFile,
  ArtifactsCommit,
  ArtifactsCommitDetail,
  ArtifactsCommitDiff,
  ArtifactsCompareArgs,
  ArtifactsCompareDiff,
  ArtifactsDiffFile,
  ArtifactsCreateRepoInput,
  ArtifactsFile,
  ArtifactsNewToken,
  ArtifactsPage,
  ArtifactsPerson,
  ArtifactsRefs,
  ArtifactsRepo,
  ArtifactsToken,
  ArtifactsTreeEntry,
} from "../kumo/artifacts/artifacts";
import {
  computeFileDiff,
  formatUnifiedPatch,
} from "../kumo/artifacts/artifacts-diff";

// =============================================================================
// People and agents
// =============================================================================

const PEOPLE = {
  maya: { name: "Maya Chen", email: "maya@example.com" },
  devon: { name: "Devon Park", email: "devon@example.com" },
  priya: { name: "Priya Raman", email: "priya@example.com" },
  agent: { name: "workers-ai-agent", email: "agent@example.com" },
  ci: { name: "artifacts-ci", email: "artifacts-ci@example.com" },
  // `[bot]` in the name: the block marks it as an agent with no props.
  deps: { name: "deps[bot]", email: "deps-bot@example.com" },
} satisfies Record<string, ArtifactsPerson>;

// A local example logo so the demo shows both agent photos and initials.
const agentLogo = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" fill="#f97716"/><path d="m9 16 7 17 8-17 8 17 7-17" stroke="white" stroke-linejoin="round" stroke-linecap="round" stroke-width="5" fill="none"/></svg>`;

const AUTHORS: Record<string, ArtifactsAuthor> = {
  "agent@example.com": {
    name: "Workers AI",
    agent: true,
    avatarUrl: `data:image/svg+xml;utf8,${encodeURIComponent(agentLogo)}`,
  },
  "artifacts-ci@example.com": { name: "Artifacts CI", agent: true },
  "deps-bot@example.com": { name: "Dependency sync", agent: true },
};

/** Mark known agents locally and leave people for the optional lookup. */
export const demoGetAuthor = (person: ArtifactsPerson) => AUTHORS[person.email];

/** A made-up photo as an inline SVG, so the demo never fetches an image. */
function fakePhoto(from: string, to: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="64" height="64" fill="url(#g)"/><circle cx="32" cy="25" r="12" fill="#fff" fill-opacity=".85"/><path d="M10 64c2-14 11-21 22-21s20 7 22 21z" fill="#fff" fill-opacity=".85"/></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/** What a user database would know about the demo's people. Priya has no photo. */
const DIRECTORY: Record<string, ArtifactsAuthor> = {
  "maya@example.com": {
    avatarUrl: fakePhoto("#f97316", "#db2777"),
  },
  "devon@example.com": {
    avatarUrl: fakePhoto("#0ea5e9", "#6366f1"),
  },
  "priya@example.com": {},
};

/** Static map recipe: agents and people from one record you already have. */
export const demoGetAuthorWithPhotos = (person: ArtifactsPerson) =>
  AUTHORS[person.email] ?? DIRECTORY[person.email];

/**
 * Async recipe: a slow lookup (1.5 s) of the people `getAuthor` left open.
 * `onCall` reports each batch, so the demo can show how few calls it makes.
 */
export function createDemoLoadAuthors(
  onCall: (people: readonly ArtifactsPerson[]) => void,
) {
  return async (
    { people }: { people: readonly ArtifactsPerson[] },
    { signal }: { signal: AbortSignal },
  ) => {
    onCall(people);
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(resolve, 1500);
      signal.addEventListener("abort", () => {
        clearTimeout(timer);
        reject(signal.reason);
      });
    });
    return Object.fromEntries(
      people.map((person) => [person.email, DIRECTORY[person.email]]),
    );
  };
}

// =============================================================================
// Files
// =============================================================================

const README = `# agent-checkout-app

A checkout flow for a Workers storefront, built and kept up to date by an
agent. Every run pushes its work to this repository.

## Layout

| Folder | What is in it |
| --- | --- |
| [src/routes](src/routes/) | HTTP routes, one file each |
| [src/lib](src/lib/) | Payments and pricing helpers |
| [docs](docs/) | How it works, for people and agents |

Start with [the architecture notes](docs/architecture.md), then read
[\`src/index.ts\`](src/index.ts).

## Run it

\`\`\`sh
npm install
npx wrangler dev
\`\`\`

> The agent opens a branch per run (\`agent/run-*\`) and a person merges it.

- [x] Cart and checkout routes
- [x] Stripe webhooks
- [ ] Refunds

Raw HTML stays text: <script>alert("hi")</script>
`;

const ARCHITECTURE = `# Architecture

Requests reach [the router](../src/index.ts), which hands each path to a
route in [routes](../src/routes/).

## Payments

Payments go through **Stripe**. The webhook route checks the signature
before it trusts the event, and *never* logs the card.

1. The cart route prices the cart.
2. The checkout route creates a payment intent.
3. The webhook route marks the order paid.

---

Questions go to the #checkout room.
`;

const INDEX_TS = `import { Hono } from "hono";
import { cart } from "./routes/cart";
import { checkout } from "./routes/checkout";
import { webhooks } from "./routes/webhooks";

export interface Env {
  STRIPE_KEY: string;
  ORDERS: KVNamespace;
}

const app = new Hono<{ Bindings: Env }>();

app.route("/cart", cart);
app.route("/checkout", checkout);
app.route("/webhooks", webhooks);

app.get("/", (c) => c.text("checkout is up"));

export default app;
`;

const CART_TS = `import { Hono } from "hono";
import { priceCart, type CartItem } from "../lib/pricing";

export const cart = new Hono();

cart.post("/price", async (c) => {
  const items = await c.req.json<CartItem[]>();
  return c.json(priceCart(items));
});
`;

const CHECKOUT_TS = `import { Hono } from "hono";
import { createPaymentIntent } from "../lib/stripe";

export const checkout = new Hono<{ Bindings: { STRIPE_KEY: string } }>();

checkout.post("/", async (c) => {
  const { amount, currency } = await c.req.json();
  const intent = await createPaymentIntent(c.env.STRIPE_KEY, amount, currency);
  return c.json({ clientSecret: intent.client_secret });
});
`;

const WEBHOOKS_TS = `import { Hono } from "hono";
import { verifySignature } from "../lib/stripe";

export const webhooks = new Hono<{ Bindings: { STRIPE_KEY: string } }>();

webhooks.post("/stripe", async (c) => {
  const body = await c.req.text();
  const ok = await verifySignature(body, c.req.header("stripe-signature"));
  if (!ok) return c.text("bad signature", 400);
  return c.text("ok");
});
`;

const PRICING_TS = `export interface CartItem {
  sku: string;
  quantity: number;
  unitPrice: number;
}

/** Totals in cents. Tax is a flat 8% until the tax service lands. */
export function priceCart(items: CartItem[]) {
  const subtotal = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  const tax = Math.round(subtotal * 0.08);
  return { subtotal, tax, total: subtotal + tax };
}
`;

/** The feature branch's pricing: tax by region, as in the sample patch. */
const PRICING_REGION_TS = `export interface CartItem {
  sku: string;
  quantity: number;
  unitPrice: number;
}

const TAX_RATES: Record<string, number> = { US: 0.08, EU: 0.2, JP: 0.1 };

/** Totals in cents, taxed at the region's rate. */
export function priceCart(items: CartItem[], region = "US") {
  const subtotal = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  const rate = TAX_RATES[region];
  if (rate === undefined) throw new Error(\`No tax rate for \${region}\`);
  const tax = Math.round(subtotal * rate);
  return { subtotal, tax, total: subtotal + tax };
}
`;

/** A \`git format-patch\` file, for the built-in diff preview. */
const TAX_PATCH = `From 3f2a9c1d0b7e4a5f6c8d9e0f1a2b3c4d5e6f7a8b Mon Sep 17 00:00:00 2001
From: workers-ai-agent <agent@example.com>
Subject: [PATCH] Tax carts by region

---
 src/lib/pricing.ts | 11 ++++++++---
 1 file changed, 8 insertions(+), 3 deletions(-)

diff --git a/src/lib/pricing.ts b/src/lib/pricing.ts
index 1a2b3c4..5d6e7f8 100644
--- a/src/lib/pricing.ts
+++ b/src/lib/pricing.ts
@@ -4,9 +4,13 @@ export interface CartItem {
   unitPrice: number;
 }
 
-/** Totals in cents. Tax is a flat 8% until the tax service lands. */
-export function priceCart(items: CartItem[]) {
+const TAX_RATES: Record<string, number> = { US: 0.08, EU: 0.2, JP: 0.1 };
+
+/** Totals in cents, taxed at the region's rate. */
+export function priceCart(items: CartItem[], region = "US") {
   const subtotal = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
-  const tax = Math.round(subtotal * 0.08);
+  const rate = TAX_RATES[region];
+  if (rate === undefined) throw new Error(\`No tax rate for \${region}\`);
+  const tax = Math.round(subtotal * rate);
   return { subtotal, tax, total: subtotal + tax };
 }
`;

const STRIPE_TS = `export async function createPaymentIntent(key: string, amount: number, currency: string) {
  const response = await fetch("https://api.stripe.com/v1/payment_intents", {
    method: "POST",
    headers: { Authorization: \`Bearer \${key}\` },
    body: new URLSearchParams({ amount: String(amount), currency }),
  });
  return response.json() as Promise<{ client_secret: string }>;
}

export async function verifySignature(body: string, signature: string | undefined) {
  return Boolean(signature && body);
}
`;

const TEST_TS = `import { describe, expect, it } from "vitest";
import { priceCart } from "../src/lib/pricing";

describe("priceCart", () => {
  it("adds tax", () => {
    expect(priceCart([{ sku: "a", quantity: 2, unitPrice: 500 }])).toEqual({
      subtotal: 1000,
      tax: 80,
      total: 1080,
    });
  });
});
`;

const WRANGLER = `{
  "name": "agent-checkout-app",
  "main": "src/index.ts",
  "compatibility_date": "2026-01-01",
  "kv_namespaces": [{ "binding": "ORDERS", "id": "orders" }]
}
`;

const PACKAGE_JSON = `{
  "name": "agent-checkout-app",
  "private": true,
  "scripts": { "dev": "wrangler dev", "test": "vitest" },
  "dependencies": { "hono": "^4.6.0" },
  "devDependencies": { "vitest": "^3.0.0", "wrangler": "^4.0.0" }
}
`;

const WORKFLOW = `name: test
on: [push]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm ci && npm test
`;

const ORDERS_CSV = `order,customer,items,total_cents,status
1001,Maya Chen,2,1080,paid
1002,"Ortiz, Sam",1,540,refunded
1003,Lee Park,5,2700,paid
1004,"The ""Big"" Shop",12,6480,pending
`;

const REGIONS_TSV =
  "region\tcurrency\ttax_rate\nUS\tUSD\t0.08\nEU\tEUR\t0.20\nJP\tJPY\t0.10\n";

const PRICES_JSON = `{
  "currency": "USD",
  "updated": "2026-01-01",
  "skus": [
    { "sku": "mug", "unitPrice": 500, "tags": ["kitchen", "gift"] },
    { "sku": "tee", "unitPrice": 2400, "sizes": { "s": true, "m": true, "l": false } }
  ],
  "discounts": null
}
`;

const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="96" viewBox="0 0 160 96">
  <rect width="160" height="96" rx="16" fill="#f6821f"/>
  <text x="80" y="58" font-family="sans-serif" font-size="28" font-weight="700" fill="#fff" text-anchor="middle">checkout</text>
</svg>
`;

/** A 48 px orange dot, as a data URL standing in for a raw-file URL. */
const DOT_PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADAAAAAwCAYAAABXAvmHAAAAl0lEQVR42u3ayw2AMAwE0XRCrxTNFSpACeRj72YscZ93A5tSGKO5zuNueSSj02F6w8Mgo8OXQmbHT0OsCp8CiYofgoiO70ZIA7LE/0Jki/+MkAZkjW9GSAOyx1cRACIBKvGvCAAAAAAAAEAawLsQgE2+Cfw/KdlKsBsy3M7tu9yVX69bHDgsTkw2Rz6LM6vNodvmVwOmcx5oqXAyP2ogxgAAAABJRU5ErkJggg==";

/** A 1.5 s test pattern (VP9, 160×90), standing in for a video's raw URL. */
const CLIP_WEBM =
  "data:video/webm;base64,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";

/** Builds a short chime as an 8 kHz WAV data URL, standing in for an audio file's raw URL. */
function chimeWav(): { url: string; size: number } {
  const rate = 8000;
  const samples = rate * 0.6;
  const bytes = new Uint8Array(44 + samples);
  const view = new DataView(bytes.buffer);
  const text = (at: number, value: string) => {
    bytes.set(new TextEncoder().encode(value), at);
  };
  text(0, "RIFF");
  view.setUint32(4, 36 + samples, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, rate, true);
  view.setUint32(28, rate, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true);
  text(36, "data");
  view.setUint32(40, samples, true);
  for (let i = 0; i < samples; i++) {
    const fade = 1 - i / samples;
    const tone =
      Math.sin((2 * Math.PI * 880 * i) / rate) * 0.6 +
      Math.sin((2 * Math.PI * 1320 * i) / rate) * 0.3;
    bytes[44 + i] = 128 + Math.round(tone * fade * 100);
  }
  let binary = "";
  bytes.forEach((byte) => (binary += String.fromCharCode(byte)));
  return { url: `data:audio/wav;base64,${btoa(binary)}`, size: bytes.length };
}
const CHIME = chimeWav();

/** Builds a one-page PDF (with a correct xref table) as a data URL, standing in for a PDF's raw URL. */
function runbookPdf(): { url: string; size: number } {
  const lines = [
    "Checkout runbook",
    "1. Roll back the last deploy.",
    "2. Check Stripe webhooks.",
    "3. Page the on-call.",
  ];
  const stream = [
    "BT /F1 20 Tf 56 760 Td (" + lines[0] + ") Tj ET",
    ...lines
      .slice(1)
      .map((line, i) => `BT /F1 12 Tf 56 ${720 - i * 22} Td (${line}) Tj ET`),
  ].join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = objects.map((body, i) => {
    const at = pdf.length;
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
    return at;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets
    .map((at) => `${String(at).padStart(10, "0")} 00000 n \n`)
    .join("");
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return { url: `data:application/pdf;base64,${btoa(pdf)}`, size: pdf.length };
}
const RUNBOOK_PDF = runbookPdf();

/** A small page for the opt-in HTML preview: it renders in a sandbox, so the script never runs. */
const RECEIPT_HTML = `<!doctype html>
<html>
  <head>
    <style>
      body { font: 14px/1.5 system-ui, sans-serif; margin: 32px; color: #1f2328; }
      h1 { font-size: 20px; margin: 0 0 12px; }
      table { border-collapse: collapse; }
      td { padding: 4px 16px 4px 0; border-bottom: 1px solid #ddd; }
    </style>
  </head>
  <body>
    <h1>Receipt #4821</h1>
    <table>
      <tr><td>Sticker pack</td><td>$4.00</td></tr>
      <tr><td>Tote bag</td><td>$18.00</td></tr>
      <tr><td><strong>Total</strong></td><td><strong>$22.00</strong></td></tr>
    </table>
    <script>document.body.textContent = "If you can read this, scripts ran.";</script>
  </body>
</html>
`;

/** A file's text, or a binary file's size and, when it can be shown, its raw URL. */
type FileMap = Record<string, string | { binary: number; url?: string }>;

const CHECKOUT_MAIN: FileMap = {
  "README.md": README,
  "package.json": PACKAGE_JSON,
  "wrangler.jsonc": WRANGLER,
  ".github/workflows/test.yml": WORKFLOW,
  "docs/architecture.md": ARCHITECTURE,
  "docs/runbook.txt": "If checkout is down, roll back the last deploy.\n",
  "src/index.ts": INDEX_TS,
  "src/routes/cart.ts": CART_TS,
  "src/routes/checkout.ts": CHECKOUT_TS,
  "src/lib/pricing.ts": PRICING_TS,
  "src/lib/stripe.ts": STRIPE_TS,
  "tests/pricing.test.ts": TEST_TS,
  "assets/receipt.png": { binary: 48_213 },
  "assets/dot.png": { binary: 208, url: DOT_PNG },
  "assets/logo.svg": LOGO_SVG,
  "data/orders.csv": ORDERS_CSV,
  "data/regions.tsv": REGIONS_TSV,
  "data/prices.json": PRICES_JSON,
  "docs/runbook.pdf": { binary: RUNBOOK_PDF.size, url: RUNBOOK_PDF.url },
  "assets/chime.wav": { binary: CHIME.size, url: CHIME.url },
  "assets/clip.webm": { binary: 4389, url: CLIP_WEBM },
  "public/receipt.html": RECEIPT_HTML,
  "patches/tax-by-region.patch": TAX_PATCH,
  "docs/launch.todo":
    "[x] Cart and checkout routes\n[x] Stripe webhooks\n[ ] Refunds\n[ ] Load test at 10x traffic\n",
};

const CHECKOUT_FEATURE: FileMap = {
  ...CHECKOUT_MAIN,
  "src/routes/webhooks.ts": WEBHOOKS_TS,
  "src/lib/pricing.ts": PRICING_REGION_TS,
};

// =============================================================================
// Repositories
// =============================================================================

interface DemoRepo {
  info: ArtifactsRepo;
  /** Files per branch or tag. The first is the default branch. */
  refs: Record<string, FileMap>;
  tags?: string[];
  commits: ArtifactsCommit[];
  tokens: ArtifactsToken[];
  /** Visible in the list, but the current token cannot open it. */
  forbidden?: boolean;
}

const NOW = Date.now();
const hoursAgo = (hours: number) =>
  new Date(NOW - hours * 3_600_000).toISOString();

/** A stable 40-character hash from a seed. */
function hashOf(seed: string) {
  let h = 2166136261;
  let out = "";
  for (let round = 0; out.length < 40; round++) {
    for (const ch of `${seed}:${round}`)
      h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    out += (h >>> 0).toString(16).padStart(8, "0");
  }
  return out.slice(0, 40);
}

const MESSAGES: [keyof typeof PEOPLE, string][] = [
  [
    "agent",
    "Add Stripe webhook route\n\nThe run verified signatures against the test key and added a route\nfor checkout.session.completed.",
  ],
  ["ci", "Record test results for run 42"],
  ["maya", "Explain the payment flow in the architecture notes"],
  ["deps", "Bump hono from 4.5.11 to 4.6.0"],
  ["agent", "Price carts in cents to avoid rounding errors"],
  ["devon", "Add the checkout route"],
  ["priya", "Add a runbook"],
  ["agent", "Split routes into one file each"],
  ["ci", "Record test results for run 41"],
  ["maya", "Write the README"],
];

function history(repo: string, count: number): ArtifactsCommit[] {
  const commits: ArtifactsCommit[] = [];
  // Each repository last saw a push at a different time.
  const start = parseInt(hashOf(repo).slice(0, 4), 16) % 200;
  for (let i = 0; i < count; i++) {
    const [who, message] = MESSAGES[i % MESSAGES.length];
    const hash = hashOf(`${repo}/${i}`);
    commits.push({
      hash,
      message:
        i < MESSAGES.length ? message : `${message.split("\n")[0]} (earlier)`,
      author: PEOPLE[who],
      committer: PEOPLE[who],
      parents: i === count - 1 ? [] : [hashOf(`${repo}/${i + 1}`)],
      committedAt: hoursAgo(1 + start * 0.7 + i * 7),
    });
  }
  return commits;
}

function tokens(repo: string): ArtifactsToken[] {
  return [
    {
      id: `tok_${hashOf(`${repo}a`).slice(0, 12)}`,
      scope: "read",
      state: "active",
      created_at: hoursAgo(3),
      expires_at: hoursAgo(-0.9),
    },
    {
      id: `tok_${hashOf(`${repo}b`).slice(0, 12)}`,
      scope: "write",
      state: "active",
      created_at: hoursAgo(20),
      expires_at: hoursAgo(-4),
    },
    {
      id: `tok_${hashOf(`${repo}c`).slice(0, 12)}`,
      scope: "read",
      state: "expired",
      created_at: hoursAgo(80),
      expires_at: hoursAgo(79),
    },
    {
      id: `tok_${hashOf(`${repo}d`).slice(0, 12)}`,
      scope: "write",
      state: "revoked",
      created_at: hoursAgo(200),
      expires_at: hoursAgo(190),
    },
  ];
}

const remote = (ns: string, repo: string) =>
  `https://demo-account.artifacts.cloudflare.net/git/${ns}/${repo}.git`;

function simpleRepo(
  ns: string,
  name: string,
  description: string,
  files: FileMap,
  extra: Partial<ArtifactsRepo> = {},
  commits = 3,
): DemoRepo {
  const log = history(name, commits);
  return {
    info: {
      name,
      namespace: ns,
      description,
      default_branch: "main",
      last_push_at: log[0]?.committedAt as string,
      remote: remote(ns, name),
      source: null,
      ...extra,
    },
    refs: { main: files },
    commits: log,
    tokens: tokens(name),
  };
}

/** The API's limits, as `maxLength` in `POST /repos`. */
const NAME_MAX = 256;
const DESCRIPTION_MAX = 1024;
const pad = (start: string, filler: string, length: number) =>
  (start + filler.repeat(Math.ceil(length / filler.length))).slice(0, length);
const LONGEST_NAME = pad(
  "agent-run-0207-checkout-flow-rewrite-with-stripe-webhooks-and-tax",
  "-retry-after-review",
  NAME_MAX,
);
const LONGEST_DESCRIPTION = pad(
  "Scratch work from agent run 207: a rewrite of the checkout flow with Stripe webhooks, tax by region and a retry queue. ",
  "The agent kept a running log of what it tried, what failed and what it changed next, so this description goes on for a while. ",
  DESCRIPTION_MAX,
);

function seedRepos(): Record<string, Record<string, DemoRepo>> {
  const agents: Record<string, DemoRepo> = {
    "agent-checkout-app": {
      ...simpleRepo(
        "acme-agents",
        "agent-checkout-app",
        "Checkout flow for the storefront, built by an agent",
        CHECKOUT_MAIN,
        {},
        46,
      ),
      refs: {
        main: CHECKOUT_MAIN,
        "feature/stripe-webhooks": CHECKOUT_FEATURE,
        "agent/run-42": CHECKOUT_FEATURE,
        "v1.0.0": CHECKOUT_MAIN,
        "v1.1.0": CHECKOUT_MAIN,
      },
      tags: ["v1.0.0", "v1.1.0"],
    },
    "docs-starter": simpleRepo(
      "acme-agents",
      "docs-starter",
      "An imported starter for docs sites",
      {
        "README.md":
          "# Docs starter\n\nImported from GitHub. Edit `content/` and push.\n",
        "content/index.md": "# Welcome\n\nThis is the home page.\n",
        "content/guides/install.md": "# Install\n\nRun `npm install`.\n",
        "astro.config.mjs": "export default {};\n",
      },
      { source: "https://github.com/example/docs-starter" },
    ),
    "agent-run-0193": simpleRepo(
      "acme-agents",
      "agent-run-0193",
      "Scratch work from agent run 193",
      {
        "notes.md":
          "# Run 193\n\nThe agent tried three fixes; the second one passed.\n",
        "patch.diff":
          "--- a/src/lib/pricing.ts\n+++ b/src/lib/pricing.ts\n@@ -10,3 +10,3 @@\n   const subtotal = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);\n-  const tax = subtotal * 0.08;\n+  const tax = Math.round(subtotal * 0.08);\n   return { subtotal, tax, total: subtotal + tax };\n",
      },
    ),
    "empty-repo": {
      ...simpleRepo(
        "acme-agents",
        "empty-repo",
        "Created, not pushed to yet",
        {},
        {},
        0,
      ),
      info: {
        name: "empty-repo",
        namespace: "acme-agents",
        description: "Created, not pushed to yet",
        default_branch: "main",
        last_push_at: null,
        remote: remote("acme-agents", "empty-repo"),
      },
    },
    // The API's limits (maxLength in POST /repos): a 256-character name and a
    // 1,024-character description, and the shortest name with no description.
    [LONGEST_NAME]: simpleRepo(
      "acme-agents",
      LONGEST_NAME,
      LONGEST_DESCRIPTION,
      {
        "README.md":
          "# The longest name\n\n256 characters of name and 1,024 of description, the API's limits.\n",
      },
    ),
    x: simpleRepo("acme-agents", "x", "", {
      "README.md": "# x\n\nThe shortest name, and no description.\n",
    }),
    "locked-repo": {
      ...simpleRepo(
        "acme-agents",
        "locked-repo",
        "You can see it in the list, but not open it",
        { "README.md": "secret" },
      ),
      forbidden: true,
    },
  };
  const sites: Record<string, DemoRepo> = {
    "marketing-site": simpleRepo(
      "acme-sites",
      "marketing-site",
      "The public marketing site",
      {
        "README.md": "# Marketing site\n\nPages live in `src/pages`.\n",
        "src/pages/index.astro":
          "---\nconst title = 'Acme';\n---\n<h1>{title}</h1>\n",
        "src/pages/pricing.astro": "<h1>Pricing</h1>\n",
        "public/favicon.svg": "<svg xmlns='http://www.w3.org/2000/svg'/>\n",
      },
      {},
      12,
    ),
    blog: simpleRepo(
      "acme-sites",
      "blog",
      "Posts, one Markdown file each",
      {
        "README.md": "# Blog\n\nOne post per file in [posts](posts/).\n",
        "posts/hello.md": "# Hello\n\nThe first post.\n",
        "posts/launch.md": "# We launched\n\n**It went well.**\n",
      },
      {},
      5,
    ),
  };
  return { "acme-agents": agents, "acme-sites": sites };
}

// =============================================================================
// The demo API: async loaders the block calls
// =============================================================================

/** How the demo API behaves. */
export type DemoMode = "normal" | "slow" | "fails" | "older-fail";

export const DEMO_NAMESPACES = ["acme-agents", "acme-sites"] as const;

export interface DemoApiOptions {
  namespace: string;
  mode?: DemoMode;
}

let store = seedRepos();

/** Puts the made-up repositories back as they started. */
export function resetDemoData() {
  store = seedRepos();
}

function treeAt(files: FileMap, folder: string): ArtifactsTreeEntry[] {
  const prefix = folder ? `${folder}/` : "";
  const entries = new Map<string, ArtifactsTreeEntry>();
  for (const path of Object.keys(files)) {
    if (!path.startsWith(prefix)) continue;
    const [name, ...rest] = path.slice(prefix.length).split("/");
    if (!entries.has(name))
      entries.set(name, { name, type: rest.length ? "tree" : "blob" });
  }
  // Folders first, then files, each by name, like most file browsers.
  return [...entries.values()].toSorted((a, b) =>
    a.type === b.type
      ? a.name.localeCompare(b.name)
      : a.type === "tree"
        ? -1
        : 1,
  );
}

/** Files at a branch or tag; a commit hash shows the default branch. */
function filesAt(repo: DemoRepo, ref: string) {
  const refs = Object.keys(repo.refs);
  const byName = repo.refs[ref || refs[0]];
  if (byName) return byName;
  // A commit hash: the default branch's files, for the demo.
  if (repo.commits.some((c) => c.hash === ref)) return repo.refs[refs[0]];
  throw new Error(`There is no branch, tag or commit named ${ref}.`);
}

/** Files a commit touched: made up, but stable per commit. */
function touched(repo: DemoRepo, index: number): ArtifactsChangedFile[] {
  const paths = Object.keys(repo.refs[Object.keys(repo.refs)[0]] ?? {});
  if (paths.length === 0) return [];
  const statuses: ArtifactsChangedFile["status"][] = [
    "modified",
    "added",
    "modified",
    "deleted",
  ];
  const count = 1 + (index % 4);
  return Array.from({ length: Math.min(count, paths.length) }, (_, n) => ({
    path: paths[(index + n * 3) % paths.length],
    status:
      index === repo.commits.length - 1
        ? "added"
        : statuses[(index + n) % statuses.length],
  }));
}

/** The hash of a demo repository's commit, newest first from 0, for links into the demo. */
export const demoCommitHash = (repo: string, index: number) =>
  hashOf(`${repo}/${index}`);

type FileValue = FileMap[string] | undefined;

/** One file's change, with a real patch and both texts, as `commitDiff` and `compare` return it. */
function diffFile(
  path: string,
  before: FileValue,
  after: FileValue,
): ArtifactsDiffFile | null {
  if (before === after) return null;
  const status =
    before === undefined
      ? "added"
      : after === undefined
        ? "deleted"
        : "modified";
  if (typeof before === "object" || typeof after === "object") {
    return {
      path,
      status,
      kind: "binary",
      isBinary: true,
      additions: 0,
      deletions: 0,
      patch: `diff --git a/${path} b/${path}\nBinary files ${before === undefined ? "/dev/null" : `a/${path}`} and ${after === undefined ? "/dev/null" : `b/${path}`} differ\n`,
    };
  }
  const oldText = before ?? "";
  const newText = after ?? "";
  const diff = computeFileDiff(oldText, newText);
  return {
    path,
    status,
    kind: "text",
    additions: diff.additions,
    deletions: diff.deletions,
    patch: formatUnifiedPatch({
      ...diff,
      path,
      status,
      oldPath: before === undefined ? null : path,
      newPath: after === undefined ? null : path,
    }),
    ...(before !== undefined && { oldFile: { contents: oldText } }),
    ...(after !== undefined && { newFile: { contents: newText } }),
  };
}

/** A made-up earlier version of a text file: one line reworded, one missing. */
function earlier(text: string, seed: number) {
  const lines = text.split("\n");
  const at = seed % Math.max(1, lines.length - 1);
  lines[at] = lines[at]?.replace(/\w+/, "draft") ?? "";
  lines.splice((at + 3) % Math.max(1, lines.length - 1), 1);
  return lines.join("\n");
}

/**
 * Async loaders shaped for the Artifacts block's data props. Each reads the
 * namespace from its arguments; `namespace` is the one to use when they have none.
 */
export function createDemoApi({
  namespace: fallback,
  mode = "normal",
}: DemoApiOptions) {
  const wait = (ms = 220) =>
    new Promise<void>((resolve) =>
      setTimeout(resolve, mode === "slow" ? 2500 : ms + Math.random() * 180),
    );
  const outage = () => {
    if (mode === "fails")
      throw new Error("503 Service Unavailable: the demo API is switched off.");
  };
  const ns = (namespace?: string) => store[namespace || fallback] ?? {};
  const repoNamed = (name: string, namespace?: string) => {
    const repo = ns(namespace)[name];
    if (!repo)
      throw new Error(`404 Not Found: there is no repository named ${name}.`);
    if (repo.forbidden) {
      throw Object.assign(
        new Error(`403 Forbidden: your token can't read ${name}.`),
        { code: "FORBIDDEN" },
      );
    }
    return repo;
  };
  return {
    repos: async ({
      namespaces,
      offset,
      query = "",
    }: {
      namespaces: readonly string[];
      offset: number;
      query?: string;
    }): Promise<ArtifactsPage<ArtifactsRepo>> => {
      await wait();
      outage();
      const term = query.trim().toLowerCase();
      const matches = (namespaces.length ? namespaces : [fallback])
        .flatMap((name) => Object.values(ns(name)).map((r) => r.info))
        .filter(
          (repo) =>
            !term ||
            repo.name.toLowerCase().includes(term) ||
            repo.description?.toLowerCase().includes(term),
        );
      // Across namespaces, newest push first, as a merged list would come back.
      if (namespaces.length > 1) {
        matches.sort((a, b) =>
          (b.last_push_at ?? "").localeCompare(a.last_push_at ?? ""),
        );
      }
      const page = matches.slice(offset, offset + 4);
      return {
        items: page,
        hasMore: offset + page.length < matches.length,
        totalCount: matches.length,
      };
    },
    repo: async ({
      namespace,
      repo,
    }: {
      namespace: string;
      repo: string;
    }): Promise<ArtifactsRepo> => {
      await wait(120);
      outage();
      return repoNamed(repo, namespace).info;
    },
    refs: async ({
      namespace,
      repo,
    }: {
      namespace: string;
      repo: string;
    }): Promise<ArtifactsRefs> => {
      await wait(120);
      outage();
      const found = repoNamed(repo, namespace);
      const names = Object.keys(found.refs);
      const tags = found.tags ?? [];
      const hashFor = (name: string) => hashOf(`${repo}@${name}`);
      return {
        defaultBranch: found.commits.length ? names[0] : null,
        branches: names
          .filter((n) => !tags.includes(n))
          .map((name) => ({ name, hash: hashFor(name) })),
        tags: tags.map((name) => ({ name, hash: hashFor(name) })),
      };
    },
    tree: async ({
      namespace,
      repo,
      ref,
      path,
    }: {
      namespace: string;
      repo: string;
      ref: string;
      path: string;
    }) => {
      await wait();
      outage();
      const files = filesAt(repoNamed(repo, namespace), ref);
      const entries = treeAt(files, path);
      if (path && entries.length === 0)
        throw new Error(`404 Not Found: there is no folder ${path}.`);
      return entries;
    },
    file: async ({
      namespace,
      repo,
      ref,
      path,
    }: {
      namespace: string;
      repo: string;
      ref: string;
      path: string;
    }): Promise<ArtifactsFile> => {
      await wait();
      outage();
      const value = filesAt(repoNamed(repo, namespace), ref)[path];
      if (value === undefined)
        throw new Error(`404 Not Found: there is no file ${path}.`);
      if (typeof value !== "string")
        return {
          path,
          file: { contents: "" },
          isBinary: true,
          size: value.binary,
          url: value.url,
        };
      return { path, file: { contents: value }, size: new Blob([value]).size };
    },
    paths: async ({
      namespace,
      repo,
      ref,
    }: {
      namespace: string;
      repo: string;
      ref: string;
    }) => {
      await wait(400);
      outage();
      return Object.keys(filesAt(repoNamed(repo, namespace), ref)).toSorted();
    },
    commits: async ({
      namespace,
      repo,
      offset,
    }: {
      namespace: string;
      repo: string;
      ref: string;
      offset: number;
    }) => {
      await wait();
      outage();
      if (mode === "older-fail" && offset > 0) {
        throw new Error("504 Gateway Timeout: older commits took too long.");
      }
      const log = repoNamed(repo, namespace).commits;
      return {
        items: log.slice(offset, offset + 10),
        hasMore: offset + 10 < log.length,
      };
    },
    commit: async ({
      namespace,
      repo,
      hash,
    }: {
      namespace: string;
      repo: string;
      hash: string;
    }): Promise<ArtifactsCommitDetail> => {
      await wait();
      outage();
      const found = repoNamed(repo, namespace);
      const index = found.commits.findIndex((c) => c.hash === hash);
      if (index < 0)
        throw new Error(`404 Not Found: no commit ${hash.slice(0, 7)}.`);
      return { commit: found.commits[index], files: touched(found, index) };
    },
    commitDiff: async ({
      namespace,
      repo,
      hash,
    }: {
      namespace: string;
      repo: string;
      hash: string;
    }): Promise<ArtifactsCommitDiff> => {
      await wait(400);
      outage();
      const found = repoNamed(repo, namespace);
      const index = found.commits.findIndex((c) => c.hash === hash);
      if (index < 0)
        throw new Error(`404 Not Found: no commit ${hash.slice(0, 7)}.`);
      const commit = found.commits[index];
      const files = filesAt(found, "");
      const parent = commit.parents?.[0];
      return {
        commit,
        parent: parent ? { hash: parent } : null,
        files: touched(found, index).flatMap(({ path, status }) => {
          const now = files[path];
          const was = typeof now === "string" ? earlier(now, index) : now;
          const change =
            status === "added"
              ? diffFile(path, undefined, now)
              : status === "deleted"
                ? diffFile(path, now, undefined)
                : diffFile(path, was, now);
          return change ? [change] : [];
        }),
      };
    },
    compare: async ({
      namespace,
      repo,
      base,
      head,
      mode = "branch",
    }: ArtifactsCompareArgs): Promise<ArtifactsCompareDiff> => {
      await wait(400);
      outage();
      const found = repoNamed(repo, namespace);
      if (!found.commits.length) {
        // As the SDK does for a repository with no commits.
        throw Object.assign(new Error("Nothing to compare"), {
          code: "NOT_FOUND",
        });
      }
      const before = filesAt(found, base);
      const after = filesAt(found, head);
      const files = [
        ...new Set([...Object.keys(before), ...Object.keys(after)]),
      ]
        .toSorted()
        .flatMap((path) => diffFile(path, before[path], after[path]) ?? []);
      const log = found.commits;
      const tip = (ref: string) =>
        log.find((c) => c.hash === ref) ?? {
          ...log[0],
          hash: ref ? hashOf(`${repo}@${ref}`) : log[0].hash,
        };
      // Made up: a branch that differs is two commits ahead of the base.
      const ahead = files.length ? log.slice(0, 2).toReversed() : [];
      return {
        base: tip(base),
        head: tip(head),
        files,
        ...(mode === "branch" && {
          mergeBase: log[2] ?? log[0],
          baseTip: tip(base),
          commits: ahead,
        }),
      };
    },
    tokens: async ({
      namespace,
      repo,
    }: {
      namespace: string;
      repo: string;
    }) => {
      await wait();
      outage();
      return { items: repoNamed(repo, namespace).tokens };
    },

    // Actions
    createRepo: async (input: ArtifactsCreateRepoInput) => {
      await wait(600);
      const namespace = input.namespace || fallback;
      if (ns(namespace)[input.name])
        throw new Error(`409 Conflict: ${input.name} already exists.`);
      const files: FileMap =
        input.mode === "import"
          ? { "README.md": `# ${input.name}\n\nImported from ${input.url}.\n` }
          : {};
      ns(namespace)[input.name] = {
        ...simpleRepo(
          namespace,
          input.name,
          input.description ?? "",
          files,
          {
            source: input.url ?? null,
          },
          input.mode === "import" ? 1 : 0,
        ),
      };
      if (input.mode !== "import")
        ns(namespace)[input.name].info.last_push_at = null;
      return { name: input.name };
    },
    forkRepo: async (source: string, name: string, namespace = fallback) => {
      await wait(600);
      if (ns(namespace)[name])
        throw new Error(`409 Conflict: ${name} already exists.`);
      const from = repoNamed(source, namespace);
      ns(namespace)[name] = {
        ...from,
        info: {
          ...from.info,
          name,
          source: `${namespace}/${source}`,
          remote: remote(namespace, name),
        },
        tokens: [],
      };
      return { name };
    },
    deleteRepo: async (name: string, namespace = fallback) => {
      await wait(600);
      delete ns(namespace)[name];
    },
    /** Demo only: a fake token, never a real one. */
    createToken: async (
      repo: string,
      scope: "read" | "write",
      namespace = fallback,
    ): Promise<ArtifactsNewToken> => {
      await wait(400);
      const token: ArtifactsNewToken = {
        plaintext: `art_v2_demo_${hashOf(`${repo}${Date.now()}`).slice(0, 24)}`,
        scope,
        expires_at: new Date(Date.now() + 3_600_000).toISOString(),
      };
      repoNamed(repo, namespace).tokens.unshift({
        id: `tok_${token.plaintext.slice(12, 24)}`,
        scope,
        state: "active",
        created_at: new Date().toISOString(),
        expires_at: token.expires_at,
      });
      return token;
    },
    revokeToken: async (repo: string, id: string, namespace = fallback) => {
      await wait(300);
      const token = repoNamed(repo, namespace).tokens.find((t) => t.id === id);
      if (token) token.state = "revoked";
    },
  };
}

export type DemoApi = ReturnType<typeof createDemoApi>;
