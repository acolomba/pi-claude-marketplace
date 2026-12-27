// fork-child.ts
//
// FMRUN-04 / D-RG6-04: the second entry of this extension, which only the
// child of a fork or of an agent hook loads. Each waiting fork's runtime
// agent, each limited background fork's, and each agent hook's (D-RG13-01)
// names this file in `subagentOnlyExtensions`, and `package.json`
// `pi.extensions` never names it, so no main session loads it.
// In a waiting fork's child it judges each tool call with the judge of
// FMRUN-02, against the launch that the main session left under the child's
// agent name. The fork's limits are the child's own run's rules, so a refusal
// has the main session's text.
//
// T-06-12: a limit must not fail open. The entry refuses every call
// until its `before_agent_start` handler has read a launch, and for good when
// the agent name or the launch cannot be read. A judge that throws refuses
// the call (NFR-2). Once it has read a launch, it marks it, so the main
// session knows that the child judges its calls (D-RG6-04). It keeps that
// launch for its later runs too. The main session deletes the launch as soon as
// its wait ends, and a fork that the user detached goes on under the limits it
// started with.
//
// D-FCH-03: a waiting child also runs the hooks that the main session offers.
// A hook can rewrite a call, so the entry judges each call twice, before the
// hooks and after them, as the main session does (D-RG5-03). One file must
// register all of this, because Pi runs the handlers in the order of their
// registration, and pi-subagents loads its required extensions after this
// entry. Neither judge depends on the hooks, so a factory that fails leaves
// both limits in place. The hooks of the entry of ordinary children would run
// after the last judge. So this entry claims the session before it reads the
// launch, and the claim keeps those hooks away for the child's whole life,
// also when the launch is gone.
//
// D-RG6-04: under `PI_SUBAGENT_CHILD=1` the entry is in a background fork's
// child, a separate Pi whose agent names this file when the fork has a rule.
// The whole extension judges there when it loads, and marks the child once
// its tool limit handlers are registered. A user who loads the extension only
// with Pi's `--extension` flag gets a child without it, so the entry refuses
// every tool call of a child whose binding holds a rule or cannot be read,
// until the mark is set. Once it is, the entry blocks nothing: it loads before
// the whole extension, so a block of its own would come before the plugin's
// `PreToolUse` hooks. A child with no binding, or one with no rule, gets no
// handler, and the whole extension runs the hooks of a background child.
//
// D-CPL4-04: the handlers of the calls that start agents stand around the
// hooks here, too, so the hooks see such a call as the model wrote it.
//
// The entry imports nothing of the hooks runtime. The hooks come from the main
// session's factory.

import { judgedToolCall } from "./edge/run-settings.ts";
import {
  claimForkChild,
  forkBindingJudged,
  markForkLaunchLoaded,
  readForkBinding,
  readForkLaunch,
} from "./orchestrators/fork/fork-launch.ts";
import { createToolLimitJudge } from "./orchestrators/run-settings/tool-limits.ts";
import { createPluginNamesCache, loadPluginNames } from "./orchestrators/skill-alias-state.ts";
import { activeAgentName, isSubagentChild } from "./platform/subagent-child.ts";
import { registerOfferedStarts } from "./shared/agent-model-slot.ts";
import { attachChildHooks } from "./shared/child-hooks-slot.ts";

import type { ForkLaunch } from "./orchestrators/fork/fork-launch.ts";
import type { ToolLimitJudge } from "./orchestrators/run-settings/tool-limits.ts";
import type { ExtensionAPI, ToolCallEventResult } from "./platform/pi-api.ts";

const REFUSE_ALL: ToolCallEventResult = {
  block: true,
  reason: "The tool limits of this fork cannot be read, so every tool call is refused.",
};

const NOT_JUDGED: ToolCallEventResult = {
  block: true,
  reason: "This extension did not load in the child of this fork, so every tool call is refused.",
};

// D-RG6-04: the one handler of a background child whose binding needs a judge.
function guardBackgroundChild(pi: ExtensionAPI, slot: object, env: NodeJS.ProcessEnv): void {
  const binding = readForkBinding(env);
  if (binding === undefined || (binding !== "unreadable" && binding.rules.length === 0)) {
    return;
  }

  pi.on("tool_call", () => Promise.resolve(forkBindingJudged(slot) ? undefined : NOT_JUDGED));
}

/**
 * Registers the child's handlers on `pi`. In a waiting fork's child these are
 * the first judge of the tool calls, the reader of the launch, the hooks that
 * the main session offers, and the last judge. In a background child it is the
 * one guard of a limited binding. `slot` holds the launches, the marks and the
 * offer, and `env` is the child's environment; Pi's loader passes only `pi`,
 * so production reads `globalThis` and `process.env`. Pi waits for the entry,
 * so no call runs before the last judge is there.
 */
export default async function forkChild(
  pi: ExtensionAPI,
  slot: object = globalThis,
  env: NodeJS.ProcessEnv = process.env,
): Promise<void> {
  if (isSubagentChild(env)) {
    guardBackgroundChild(pi, slot, env);
    return;
  }

  const judge = createToolLimitJudge(pi, createPluginNamesCache(pi, loadPluginNames), {
    kind: "none",
  });
  let held: { readonly agent: string; readonly launch: ForkLaunch } | undefined;
  function registerJudge(decide: ToolLimitJudge["early"]): void {
    pi.on("tool_call", (event, ctx) => {
      const launch = held?.launch;
      return launch === undefined
        ? Promise.resolve(REFUSE_ALL)
        : judgedToolCall(() => launch.rules, judge, decide)(event, ctx);
    });
  }

  registerJudge(judge.early);
  pi.on("before_agent_start", (event, ctx) => {
    const agent = activeAgentName(event.systemPromptOptions);
    if (typeof agent === "string" && agent === held?.agent) {
      return;
    }

    held = undefined;
    claimForkChild(ctx.sessionManager, slot);
    const read = typeof agent === "string" ? readForkLaunch(agent, slot) : undefined;
    if (typeof agent === "string" && read?.kind === "launch") {
      held = { agent, launch: read.launch };
      markForkLaunchLoaded(agent, slot);
    }
  });
  const registerLastOfStarts = registerOfferedStarts(pi, slot);
  await attachChildHooks(pi, "fork", slot);
  registerJudge((event, ctx, rules) => judge.late(event, ctx, rules, /* agentLimitLost= */ false));
  registerLastOfStarts();
}
