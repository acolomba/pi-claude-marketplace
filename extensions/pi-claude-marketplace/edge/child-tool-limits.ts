import { isForkChild } from "../orchestrators/fork/fork-launch.ts";
import { createToolLimitJudge } from "../orchestrators/run-settings/tool-limits.ts";
import { createPluginNamesCache, loadPluginNames } from "../orchestrators/skill-alias-state.ts";

import { judgedToolCall } from "./run-settings.ts";

import type { ToolLimitJudge } from "../orchestrators/run-settings/tool-limits.ts";
import type { ExtensionAPI, ExtensionContext } from "../platform/pi-api.ts";

/** An in-memory or replaced parent supplies no session file to match. */
function sessionFile(parent: ExtensionContext): string | undefined {
  try {
    return parent.sessionManager.getSessionFile();
  } catch {
    return undefined;
  }
}

/**
 * Registers the first judge on a foreground child's `pi` and returns the
 * registration of the second, after the hooks that may rewrite a call.
 * Keep the launching run's `rules` even after it ends. The shared offer
 * alone proves no link to `parent`. Only Pi's child header can do that.
 * A waiting fork that claims the session in `slot` has its own judge.
 */
export function registerChildToolLimits(
  pi: ExtensionAPI,
  parent: ExtensionContext,
  rules: readonly string[],
  slot: object = globalThis,
): (() => void) | undefined {
  const file = rules.length === 0 ? undefined : sessionFile(parent);
  if (!file) {
    return undefined;
  }

  const judge = createToolLimitJudge(
    pi,
    createPluginNamesCache(pi, loadPluginNames),
    { kind: "rules", rules: [...rules] },
    { inheritedCwd: parent.cwd },
  );

  function applies(ctx: ExtensionContext): boolean {
    try {
      const session = ctx.sessionManager;
      // A waiting fork loads both entries and claims the session before its first call.
      return !isForkChild(session, slot) && session.getHeader()?.parentSession === file;
    } catch {
      return false;
    }
  }

  function register(decide: ToolLimitJudge["early"]): void {
    const call = judgedToolCall(() => [], judge, decide);
    pi.on("tool_call", (event, ctx) => (applies(ctx) ? call(event, ctx) : undefined));
  }

  register(judge.early);
  return () => {
    register((event, ctx, own) => judge.late(event, ctx, own, /* agentLimitLost= */ false));
  };
}
