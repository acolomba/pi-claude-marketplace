import Type from "typebox";
import { Compile } from "typebox/compile";

import { hookDebugLog } from "../../shared/debug-log.ts";

import type { ExtensionAPI, PiModel } from "../../platform/pi-api.ts";
import type { HookInvocation } from "./http-exec.ts";

// The shared slot tracks an unknown result. Only a child attempt with a
// complete token and cost report can contribute to this session's totals.
const COUNT = Type.Integer({ minimum: 0, maximum: Number.MAX_SAFE_INTEGER });
const REPORT = Compile(
  Type.Object({
    status: Type.Union(
      [
        "completed",
        "failed",
        "cancelled",
        "interrupted",
        "timed_out",
        "structured_output_failed",
        "tool_budget_exhausted",
        "acceptance_failed",
      ].map((status) => Type.Literal(status)),
    ),
    model: Type.Optional(Type.String()),
    usage: Type.Object({
      input: COUNT,
      output: COUNT,
      cacheRead: COUNT,
      cacheWrite: COUNT,
      cost: Type.Number({ minimum: 0, maximum: Number.MAX_VALUE }),
    }),
  }),
);

function identity(effective: string | undefined, selected: PiModel) {
  const match = /^([\w.-]+)\/([\w.:-]+)$/.exec(effective ?? "");
  return { provider: match?.[1] ?? selected.provider, model: match?.[2] ?? selected.id };
}

/** Appends one terminal child aggregate to its owning session. */
export function recordAgentUsage(
  pi: ExtensionAPI,
  entry: Pick<HookInvocation, "pluginId" | "claudeEvent">,
  selected: PiModel,
  terminal: unknown,
): void {
  try {
    if (!REPORT.Check(terminal)) {
      return;
    }

    const { input, output, cacheRead, cacheWrite, cost } = terminal.usage;
    const totalTokens = input + output + cacheRead + cacheWrite;
    if (!Number.isSafeInteger(totalTokens)) {
      return;
    }

    const plugin = /^[\w.-]{1,128}$/.test(entry.pluginId) ? entry.pluginId : "plugin";
    pi.appendUsage({
      kind: "claude_hook",
      ...identity(terminal.model, selected),
      note: `agent hook ${plugin}/${entry.claudeEvent}`,
      usage: {
        input,
        output,
        cacheRead,
        cacheWrite,
        totalTokens,
        // The peer reports one combined cost. Pi also requires category fields.
        cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: cost },
      },
    });
  } catch {
    hookDebugLog("agent: could not record usage");
  }
}
