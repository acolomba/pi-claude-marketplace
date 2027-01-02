import { randomUUID } from "node:crypto";
import { access, constants, stat } from "node:fs/promises";
import path from "node:path";

import {
  isAgentSubagentCall,
  SUBAGENT_TOOL_NAME,
} from "../../domain/components/hooks/agent-call.ts";
import { terminalSafeHookNotice } from "../../shared/notification-resolve.ts";
import { isPathInside } from "../../shared/path-containment.ts";
import { assertPathInside } from "../../shared/path-safety.ts";

import { collectBucketOutcomes, waitsForAnswer } from "./dispatch.ts";

import type {
  ExtensionAPI,
  ExtensionContext,
  ToolCallEvent,
  ToolCallEventResult,
} from "../../platform/pi-api.ts";
import type { BucketOutcome, HookExecutor } from "./dispatch.ts";
import type { HookExecResult } from "./exec-result.ts";
import type { HooksRuntime } from "./runtime.ts";

const CREATION_FAILED = "WorktreeCreate failed to create a working directory.";
const INVALID_PATH = "WorktreeCreate must return a safe, accessible directory.";

interface Refusal {
  readonly block: true;
  readonly reason: string;
}

const SESSION_CHANGED: Refusal = {
  block: true,
  reason: "The session changed while WorktreeCreate ran.",
};

/** Only a direct local launch can use the hook's directory. */
export function requestsLocalWorktree(
  event: ToolCallEvent,
  allowDefault = false,
): event is ToolCallEvent & { toolName: typeof SUBAGENT_TOOL_NAME } {
  if (
    event.toolName !== SUBAGENT_TOOL_NAME ||
    (event.input.worktree !== true && !(allowDefault && event.input.worktree === undefined))
  ) {
    return false;
  }

  const { machine, options } = event.input;
  return (
    isAgentSubagentCall(event.input) &&
    machine === undefined &&
    !(
      typeof options === "object" &&
      options !== null &&
      "agentScope" in options &&
      options.agentScope !== "both"
    ) &&
    !(
      typeof options === "object" &&
      options !== null &&
      ("machine" in options || "baseRef" in options)
    )
  );
}

async function directoryFor(answer: HookExecResult, cwd: string): Promise<string | Refusal> {
  if (answer.kind === "noop" && answer.failure?.kind === "exit") {
    const stderr = terminalSafeHookNotice(answer.failure.stderr.trim());
    return {
      block: true,
      reason: stderr ? `WorktreeCreate hook error: ${stderr}` : CREATION_FAILED,
    };
  }

  if (answer.kind !== "mutate" || !answer.worktreePath?.trim()) {
    return { block: true, reason: CREATION_FAILED };
  }

  const name = answer.worktreePath;
  if (path.isAbsolute(name) && name.split(path.sep).some((part) => part === "." || part === "..")) {
    return { block: true, reason: INVALID_PATH };
  }

  const directory = path.resolve(cwd, name);
  try {
    if (isPathInside(cwd, directory)) {
      await assertPathInside(cwd, directory, "WorktreeCreate");
    }

    await access(directory, constants.R_OK | constants.X_OK);
    if ((await stat(directory)).isDirectory()) {
      return directory;
    }
  } catch {
    // A missing folder, a refused link and a denied read all stop the launch.
  }

  return { block: true, reason: INVALID_PATH };
}

// D-CPL13-06: a failed sibling must not repeat a successful creator's side effects.
function spendValidCreators(outcomes: BucketOutcome[], directories: (string | Refusal)[]): void {
  for (const [index, outcome] of outcomes.entries()) {
    if (typeof directories[index] === "string") {
      outcome.spendOnAcceptance?.();
    }
  }
}

/** Lets a WorktreeCreate hook choose the folder of a direct subagent call after PreToolUse. */
export async function createWorktreeForCall(
  pi: ExtensionAPI,
  runtime: HooksRuntime,
  event: ToolCallEvent,
  ctx: ExtensionContext,
  executor?: HookExecutor,
  {
    makeId = randomUUID,
    sameAgent,
  }: {
    readonly makeId?: () => string;
    readonly sameAgent?: (directory: string) => Promise<boolean>;
  } = {},
): Promise<ToolCallEventResult | undefined> {
  const bucket = runtime.getRoutingBucket("WorktreeCreate");
  if (bucket.length === 0 || !requestsLocalWorktree(event)) {
    return undefined;
  }

  const generation = runtime.currentGeneration();
  let outcomes: BucketOutcome[];
  try {
    outcomes = await collectBucketOutcomes(
      runtime,
      bucket,
      { name: `agent-${makeId()}` },
      ctx,
      pi,
      () => true,
      executor,
    );
  } catch {
    return { block: true, reason: CREATION_FAILED };
  }

  const foreground = outcomes.filter(waitsForAnswer);
  const directories = await Promise.all(
    foreground.map(({ result }) => directoryFor(result, ctx.cwd)),
  );
  if (generation !== runtime.currentGeneration()) {
    return SESSION_CHANGED;
  }

  const refusal = directories.find((directory) => typeof directory !== "string");
  if (refusal !== undefined) {
    spendValidCreators(foreground, directories);
    return refusal;
  }

  const first = directories[0];
  if (typeof first === "string") {
    if (sameAgent && !(await sameAgent(first))) {
      return {
        block: true,
        reason: "WorktreeCreate could not verify the local agent in the selected directory.",
      };
    }

    if (generation !== runtime.currentGeneration()) {
      return SESSION_CHANGED;
    }

    Object.assign(event.input, { cwd: first, worktree: false });
    spendValidCreators(foreground, directories);
  }

  return undefined;
}
