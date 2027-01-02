import { matcherFiresOnCommandName } from "../../domain/components/hooks/matcher.ts";
import { redactShownText } from "../../shared/redact-absolute-paths.ts";

import { collectBucketOutcomes, showHookNotices, watchOwnerActive } from "./dispatch.ts";
import { routeHookHandler } from "./handler-router.ts";
import {
  hookDisplayName,
  hookFailureText,
  hookSaysText,
  promptStoppedText,
} from "./hook-labels.ts";

import type { InjectionDecision } from "../../domain/context-injection.ts";
import type { ExtensionAPI, ExtensionContext } from "../../platform/pi-api.ts";
import type { BucketOutcome, HookExecutor } from "./dispatch.ts";
import type { HookFailure } from "./exec-result.ts";
import type { SkillShellEvent } from "./payloads/pre-skill-shell-command.ts";
import type { RoutingEntry } from "./routing-state.ts";
import type { HooksRuntime } from "./runtime.ts";

/** One enabled command. Only the hook receives the expanded command text. */
export interface SkillShellRequest {
  readonly command: string;
  readonly displayCommand: string;
  readonly toolName: "Bash" | "PowerShell";
  readonly toolCallId: string;
  readonly commandName: string;
  readonly invokedBy: SkillShellEvent["invokedBy"];
}

/** A block affects one command. A stop ends the entire invocation. */
export type SkillShellDecision = InjectionDecision;

function blockedBy({ entry, result }: BucketOutcome): string | undefined {
  if (result.kind === "block") {
    if (result.fromStderr && entry.origin.kind === "plugin") {
      const plugin = redactShownText(`${entry.pluginId}@${entry.marketplace}`);
      return `${result.reason ?? "No stderr output"} This hook comes from the ${plugin} plugin.`;
    }

    return result.reason ?? "Blocked by hook";
  }

  return undefined;
}

function failureNotice(entry: RoutingEntry, failure: HookFailure): string {
  if (failure.kind === "timeout") {
    return "hook timed out";
  }

  if (failure.kind === "exit") {
    return `hook failed: ${failure.stderr.trim() || "No stderr output"}`;
  }

  return hookFailureText("PreSkillShellCommand", failure, {
    command: hookDisplayName(entry.handlerDecl),
    plugin: entry.pluginId,
    marketplace: entry.marketplace,
    scope: entry.scope,
    url: entry.handlerDecl.url,
  });
}

function noticesFor(
  outcomes: readonly BucketOutcome[],
  request: SkillShellRequest,
  decision: SkillShellDecision,
): string[] {
  const notices: string[] = [];
  const target = `/${request.commandName}: ${request.displayCommand}`;
  for (const { entry, result } of outcomes) {
    if (result.systemMessage) {
      notices.push(hookSaysText(`PreSkillShellCommand:${request.toolName}`, result.systemMessage));
    }

    if (decision.kind === "allow" && result.kind === "noop" && result.failure) {
      notices.push(`Ran anyway in ${target} (${failureNotice(entry, result.failure)})`);
    }
  }

  if (decision.kind === "block") {
    notices.push(`Not run in ${target} (blocked by hook: ${decision.reason})`);
  }

  return notices;
}

function decisionOf(outcomes: readonly BucketOutcome[]): SkillShellDecision {
  let reason: string | undefined;
  for (const outcome of outcomes) {
    if (outcome.result.kind === "stop") {
      return { kind: "stop", reason: outcome.result.stopReason ?? "" };
    }

    reason ??= blockedBy(outcome);
  }

  return reason === undefined ? { kind: "allow" } : { kind: "block", reason };
}

/** Runs installed hooks before the extension launches an embedded shell command. */
export async function preSkillShellCommand(
  runtime: HooksRuntime,
  pi: ExtensionAPI,
  ctx: ExtensionContext,
  request: SkillShellRequest,
  executor: HookExecutor = routeHookHandler,
): Promise<SkillShellDecision> {
  const generation = runtime.currentGeneration();
  const current = () => generation === runtime.currentGeneration() && runtime.isOpen();
  const event: SkillShellEvent = {
    toolName: request.toolName.toLowerCase(),
    input: { command: request.command },
    toolCallId: request.toolCallId,
    commandName: request.commandName,
    invokedBy: request.invokedBy,
  };
  const outcomes = await collectBucketOutcomes(
    runtime,
    runtime.getRoutingBucket("PreSkillShellCommand"),
    event,
    ctx,
    pi,
    (entry) =>
      matcherFiresOnCommandName(entry.matcher, request.toolName) &&
      (entry.scope === "user" || ctx.isProjectTrusted()),
    (entry, input, context, api, owner) =>
      executor(
        {
          ...entry,
          isCurrentFileEvent: () => current() && watchOwnerActive(owner, context, entry),
        },
        input,
        context,
        api,
        owner,
      ),
  );
  if (!current()) {
    return { kind: "stop", reason: "The plugin session ended." };
  }

  const decision = decisionOf(outcomes);
  const notices = noticesFor(outcomes, request, decision);
  if (decision.kind === "stop" && request.invokedBy === "claude" && !runtime.hookStopped) {
    runtime.hookStopped = true;
    notices.push(promptStoppedText(decision.reason));
    showHookNotices(runtime, ctx, pi, notices);
    ctx.abort();
  } else {
    showHookNotices(runtime, ctx, pi, notices);
  }

  return decision;
}
