// test/integration/mcp-approval-probe.ts
//
// The Pi extension of `mcp-approval-conformance.test.ts`. It checks each call
// through `onMcpToolReached` and refuses it. Its command calls one tool twice,
// first through `callMcpTool` and then as another extension does, and appends
// one custom entry with what it saw.

import { onMcpToolReached } from "../../extensions/pi-claude-marketplace/platform/mcp-approval.ts";
import { callMcpTool } from "../../extensions/pi-claude-marketplace/platform/mcp-tool-call.ts";

import type { McpReachedCall } from "../../extensions/pi-claude-marketplace/platform/mcp-approval.ts";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

/** The probe's command, which is also the type of the custom entry it appends. */
export const MCP_APPROVAL_PROBE = "mcp-approval-probe";

/** The user's server, and the call that the probe makes twice. */
export const PROBED_CALL = { server: "plain", tool: "echo", args: { text: "ping" } };

/** What the probe saw. */
export interface ApprovalProbeReport {
  /** The calls that the check got, without the ids of their requests. */
  readonly checked: readonly Omit<McpReachedCall, "requestId">[];
  /** Whether each of these calls had an id. */
  readonly haveIds: readonly boolean[];
  /** The kind of answer that the extension's own call got. */
  readonly own: string;
  /** Whether the call of another extension got a result. */
  readonly otherOk: unknown;
}

// fallow-ignore-next-line unused-export -- Pi's --extension loader reads this default.
export default function mcpApprovalProbe(pi: ExtensionAPI): void {
  const checked: McpReachedCall[] = [];
  onMcpToolReached(pi.events, (call) => {
    checked.push(call);
    return () => Promise.resolve({ reason: "not here" });
  });

  pi.registerCommand(MCP_APPROVAL_PROBE, {
    description: "Call an MCP tool twice for the conformance test of the call check.",
    handler: async () => {
      const own = await callMcpTool(pi.events, PROBED_CALL);
      const request: { result?: Promise<{ readonly ok: unknown }> } = {};
      pi.events.emit(
        "pi-mcp-adapter:runtime-tool-call:v1",
        Object.assign(request, { ...PROBED_CALL, version: 1 }),
      );
      const other = await request.result;
      const report: ApprovalProbeReport = {
        checked: checked.map(({ server, tool, shownName, args, origin, isToolCall }) => ({
          server,
          tool,
          ...(shownName !== undefined && { shownName }),
          args,
          origin,
          isToolCall,
        })),
        haveIds: checked.map(({ requestId }) => requestId !== ""),
        own: own.kind,
        otherOk: other?.ok,
      };
      pi.appendEntry(MCP_APPROVAL_PROBE, report);
    },
  });
}
