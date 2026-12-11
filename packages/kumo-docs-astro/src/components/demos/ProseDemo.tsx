import { Badge, Button } from "@cloudflare/kumo";

export function ProseDefaultDemo() {
  return (
    <div className="kumo-prose w-full max-w-2xl">
      <h1>Incident Summary</h1>
      <p>
        We reviewed the request for <strong>example-service</strong> and
        verified traffic across two edge locations. See the{" "}
        <a
          href="https://developers.cloudflare.com"
          target="_blank"
          rel="noreferrer"
        >
          Cloudflare developer docs
        </a>{" "}
        for configuration details.
      </p>

      <h2>Findings</h2>
      <ol>
        <li>
          Primary DNS logs matched <code>example.test</code> across two POPs.
        </li>
        <li>TLS handshake metadata is included in the summary table below.</li>
      </ol>

      <h3>Notes</h3>
      <ul>
        <li>
          Inline code renders with <code>bg-kumo-tint</code> and a hairline
          border.
        </li>
        <li>Lists keep clear indentation even without Tailwind Preflight.</li>
      </ul>

      <blockquote>
        <p>All timestamps are UTC and synthetic for demonstration.</p>
      </blockquote>

      <table>
        <thead>
          <tr>
            <th>Field</th>
            <th>Value</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Status</td>
            <td>Resolved</td>
          </tr>
          <tr>
            <td>Region</td>
            <td>SJC, LHR</td>
          </tr>
        </tbody>
      </table>

      <pre>
        <code>{`{ "status": "ok", "records": 2 }`}</code>
      </pre>
    </div>
  );
}

export function ProseCompactDemo() {
  return (
    <div className="w-full max-w-md rounded-lg border border-kumo-line bg-kumo-base p-4">
      <div className="kumo-prose kumo-prose-sm">
        <h3>Cache purge complete</h3>
        <p>
          Cleared <strong>3 cached paths</strong> for <code>example.test</code>:
        </p>
        <ul>
          <li>
            <code>/docs/*</code>
          </li>
          <li>
            <code>/assets/app.css</code>
          </li>
        </ul>
        <p>
          Next requests will revalidate against your origin.{" "}
          <a
            href="https://developers.cloudflare.com"
            target="_blank"
            rel="noreferrer"
          >
            Learn more
          </a>
        </p>
      </div>
    </div>
  );
}

export function ProseEscapeHatchDemo() {
  return (
    <div className="kumo-prose w-full max-w-xl">
      <h2>Mixed prose and Kumo components</h2>
      <p>
        Embedded Kumo components with <code>data-kumo-component</code> keep
        their own styles automatically, without wrapping them in{" "}
        <code>.not-prose</code>:
      </p>

      <div className="my-3 flex flex-wrap items-center gap-2">
        <Button variant="primary">Deploy Worker</Button>
        <Button variant="secondary">View logs</Button>
        <Badge variant="outline">Active</Badge>
      </div>

      <p>
        Use <code>.not-prose</code> to opt any custom HTML block out of prose
        typography:
      </p>

      <div className="not-prose my-3 rounded-lg border border-kumo-hairline bg-kumo-elevated p-4">
        <h3 className="text-sm font-medium text-kumo-default">
          Custom card inside .not-prose
        </h3>
        <p className="mt-1 text-xs text-kumo-subtle">
          Headings, paragraphs, and links inside <code>.not-prose</code> are
          untouched by prose spacing or link underlines.
        </p>
      </div>
    </div>
  );
}
