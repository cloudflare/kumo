import { Code, CodeBlock } from "@cloudflare/kumo";

/** Shows plain code with and without a bordered container. */
export function CodeDisplayDemo() {
  return (
    <div className="grid gap-3">
      <Code code="pnpm install @cloudflare/kumo" lang="bash" />
      <CodeBlock code="pnpm install @cloudflare/kumo" lang="bash" />
    </div>
  );
}
