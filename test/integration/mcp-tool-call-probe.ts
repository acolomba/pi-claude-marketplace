// test/integration/mcp-tool-call-probe.ts
//
// The Pi extension of `mcp-tool-call-conformance.test.ts`. It calls MCP tools
// through `callMcpTool` at the session start, at the load that follows, and
// from its command, which takes a JSON list of calls as its argument and
// appends one custom entry with a row for every call so far.

import { mcpAnswerText } from "../../extensions/pi-claude-marketplace/domain/components/hooks/mcp-tool-answer.ts";
import { callMcpTool } from "../../extensions/pi-claude-marketplace/platform/mcp-tool-call.ts";

import type { McpToolAnswer } from "../../extensions/pi-claude-marketplace/platform/mcp-tool-call.ts";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

/** The probe's command, which is also the type of the custom entry it appends. */
export const MCP_TOOL_CALL_PROBE = "mcp-tool-call-probe";

/** One call that the probe makes, with the name of its row. */
export interface ProbeCall {
  readonly name: string;
  readonly server: string;
  readonly tool: string;
  readonly text: string;
}

/** One text part of a content list, as its length and first characters. */
export interface ProbeText {
  readonly length: number;
  readonly start: string;
}

/** What the adapter's list tells about one part of a large result. */
export interface ProbeSummary {
  readonly type: string;
  readonly bytes?: number;
}

/** What `callMcpTool` answered to one call. */
export type ProbeRow =
  | { readonly name: string; readonly kind: "unanswered" }
  | {
      readonly name: string;
      readonly kind: "failed";
      readonly cause: string;
      readonly code: string;
    }
  | {
      readonly name: string;
      readonly kind: "result";
      /** The server's own content list, or null when the adapter left it out. */
      readonly raw: {
        readonly types: readonly string[];
        readonly texts: readonly ProbeText[];
      } | null;
      /** The adapter's list of the server's parts, or null when it gave none. */
      readonly summary: readonly ProbeSummary[] | null;
      /** The text that a hook reads from the answer, or null for a cut one. */
      readonly read: ProbeText | null;
      /** The text parts of the content that the adapter made for the model. */
      readonly content: readonly ProbeText[];
      readonly outputGuard: boolean;
    };

type Content = Extract<McpToolAnswer, { kind: "result" }>["content"];

function described(text: string): ProbeText {
  return { length: text.length, start: text.slice(0, 80) };
}

function textsOf(content: Content): readonly ProbeText[] {
  return content.filter(({ type }) => type === "text").map(({ text = "" }) => described(text));
}

function rowOf(name: string, answer: McpToolAnswer): ProbeRow {
  if (answer.kind !== "result") {
    return { name, ...answer };
  }

  // The adapter's own shape, which the test compares.
  const details = answer.details as
    | {
        readonly mcpResult?: {
          readonly content?: Content;
          readonly contentSummary?: readonly ProbeSummary[];
        };
        readonly outputGuard?: unknown;
      }
    | undefined;
  const raw = details?.mcpResult?.content;
  const summary = details?.mcpResult?.contentSummary;
  const text = mcpAnswerText(answer);
  return {
    name,
    kind: "result",
    raw: raw === undefined ? null : { types: raw.map(({ type }) => type), texts: textsOf(raw) },
    summary:
      summary?.map(({ type, bytes }) => ({ type, ...(bytes === undefined ? {} : { bytes }) })) ??
      null,
    read: text === undefined ? null : described(text),
    content: textsOf(answer.content),
    outputGuard: details?.outputGuard !== undefined,
  };
}

// fallow-ignore-next-line unused-export -- Pi's --extension loader reads this default.
export default function mcpToolCallProbe(pi: ExtensionAPI): void {
  const rows: ProbeRow[] = [];
  const call = async ({ name, server, tool, text }: ProbeCall): Promise<void> => {
    rows.push(rowOf(name, await callMcpTool(pi.events, { server, tool, args: { text } })));
  };

  pi.on("session_start", () =>
    call({ name: "session_start", server: "plain", tool: "echo", text: "start" }),
  );
  pi.on("resources_discover", () =>
    call({ name: "resources_discover", server: "plain", tool: "echo", text: "load" }),
  );
  pi.registerCommand(MCP_TOOL_CALL_PROBE, {
    description: "Call MCP tools through pi-mcp-adapter for the conformance test.",
    handler: async (args) => {
      for (const request of JSON.parse(args) as readonly ProbeCall[]) {
        await call(request);
      }

      pi.appendEntry(MCP_TOOL_CALL_PROBE, rows);
    },
  });
}
