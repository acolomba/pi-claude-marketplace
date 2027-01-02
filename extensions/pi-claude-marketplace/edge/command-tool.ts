// edge/command-tool.ts
//
// D-CF3-01: Claude Code's model runs a
// plugin command through its Skill tool, and Pi gives the model no way to run
// a prompt template. This module registers `run_plugin_command`, the Pi tool
// that stands for that path.
//
// Its description lists the staged commands Pi loaded that Claude Code lists
// for the model (`listModelCommands`), under the names Pi shows. Pi loads the
// staged prompts after `session_start`, so the list is built at the first
// `before_agent_start` of a session, once, and registered only when it holds a
// command: a session with none offers the model no extra tool. Install,
// uninstall, enable, and disable change the staged prompts, which Pi loads
// again at `/reload`, and `/reload` starts a new session, so the next prompt
// lists them.
//
// Each call fills options and runs enabled shell commands before comparing
// the result with the command's last inline body on this branch. An unchanged
// body gets a reminder. A refusal returns an error. Pi shows the call and
// its result to the user (IL-2).
//
// FMRUN-01 / D-RG5-01: a call that returns a command's body starts the
// command's run settings before the tool returns, so the next model call of
// the run uses them.
//
// FMRUN-04 / D-RG6-01: a call for a command whose frontmatter forks runs the
// fork and waits for its child; the call's abort signal stops the wait
// (T-06-21). It returns Claude Code's forked-execution text with the child's
// result and starts none of the command's settings (D-RG6-04). A fork that
// runs in the session instead returns the filled body as before, with the
// notice of D-RG6-05 or D-RG6-06.
//
// D-RG7-06: the fork's child runs on the command's model, resolved once, and a
// value that cannot run warns once (D-RG7-03). A call never changes the
// session's model, so a fork that runs in the session runs on the session's
// model.

import { isDeepStrictEqual } from "node:util";

import Type from "typebox";

import { FORK_INTERRUPTED, forkToolText } from "../domain/fork-plan.ts";
import {
  expandStagedCommand,
  listModelCommands,
  RUN_PLUGIN_COMMAND_TOOL,
} from "../orchestrators/command-invocation.ts";
import { projectScopeLoads } from "../orchestrators/scope-roots.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import { errorMessage } from "../shared/errors.ts";
import { reloadCommandFor } from "../shared/session-host.ts";

import { notifyForkInline } from "./fork-output.ts";
import { resolveRunModel } from "./run-model.ts";

import type { ForkInvocation } from "../domain/fork-plan.ts";
import type { RunSettings } from "../domain/run-settings.ts";
import type {
  CommandInvocationOutcome,
  CommandInvocationRequest,
  ModelCommand,
  ModelCommandListRequest,
} from "../orchestrators/command-invocation.ts";
import type { ContentStartDependencies } from "../orchestrators/content-fill.ts";
import type { ForkRunner } from "../orchestrators/fork/run-fork.ts";
import type { RunRecord } from "../orchestrators/run-settings/run-record.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
  PiModel,
  PiTextContentBlock,
} from "../platform/pi-api.ts";
import type { ForkSubject } from "./fork-output.ts";

const PARAMETERS = Type.Object({
  command: Type.String({
    description: "The command to run, as listed, such as demo:deploy. A leading / is ignored.",
  }),
  args: Type.Optional(
    Type.String({ description: "The arguments, as the user would type them after the command." }),
  ),
});

/** The result of one call. */
interface CommandToolResult {
  content: PiTextContentBlock[];
  details: { command: string; commandBody?: true };
  isError?: boolean;
}

/** The ports the tool reads its list and its expansions through. */
export interface CommandToolPorts {
  readonly list: (request: ModelCommandListRequest) => Promise<readonly ModelCommand[]>;
  readonly expand: (
    request: CommandInvocationRequest,
    toolName: string,
    ctx: ExtensionContext,
    toolCallId: string,
    signal: AbortSignal | undefined,
  ) => Promise<CommandInvocationOutcome>;
}

/** The production ports for discovery and expansion, including shell execution. */
export function commandToolPorts(
  dependencies: (
    ctx: ExtensionContext,
    toolCallId: string,
    signal: AbortSignal | undefined,
  ) => ContentStartDependencies,
): CommandToolPorts {
  return {
    list: (request) => listModelCommands(request),
    expand: (request, toolName, ctx, toolCallId, signal) =>
      expandStagedCommand(request, toolName, dependencies(ctx, toolCallId, signal)),
  };
}

/** The tool description: what the tool does, then one line per listed command. */
function toolDescription(listed: readonly ModelCommand[]): string {
  return [
    "Run a slash command of an installed Claude Code plugin when the user's request matches it. " +
      "The result is the command's instructions with the arguments filled in. Follow them as if " +
      "the user had typed the command. Its !`command` lines run unless disabled.",
    "",
    "The following commands are available:",
    ...listed.map(({ name, text }) => `- ${name}: ${text}`),
  ].join("\n");
}

/** Compaction can drop the body. A fork result or a reminder never supplies one. */
function alreadyLoaded(
  session: ExtensionContext["sessionManager"],
  command: string,
  text: string,
): boolean {
  for (const entry of session.getBranch().slice().reverse()) {
    if (entry.type === "compaction") {
      return false;
    }

    if (entry.type !== "message") {
      continue;
    }

    const { message } = entry;
    if (
      message.role === "toolResult" &&
      message.toolName === RUN_PLUGIN_COMMAND_TOOL &&
      !message.isError &&
      isDeepStrictEqual(message.details, { command, commandBody: true })
    ) {
      return isDeepStrictEqual(message.content, [{ type: "text", text }]);
    }
  }

  return false;
}

/** Returns the text, reminder or error that the model reads. */
function callResult(
  command: string,
  outcome: CommandInvocationOutcome,
  session: ExtensionContext["sessionManager"],
): CommandToolResult {
  switch (outcome.kind) {
    case "send":
      if (alreadyLoaded(session, command, outcome.text)) {
        return {
          content: [{ type: "text", text: `Command "${command}" is already loaded.` }],
          details: { command },
        };
      }

      return {
        content: [{ type: "text", text: outcome.text }],
        details: { command, commandBody: true },
      };
    case "refuse":
      return {
        content: [{ type: "text", text: outcome.message }],
        details: { command },
        isError: true,
      };
    case "not-staged":
      return {
        content: [{ type: "text", text: `Unknown plugin command: ${command}` }],
        details: { command },
        isError: true,
      };
  }
}

/** Starts `settings` in `record`; a start that throws leaves one debug line (NFR-2). */
function startRunSettings(
  record: Pick<RunRecord, "start">,
  settings: RunSettings,
  model: PiModel | undefined,
): void {
  try {
    record.start(settings, model);
  } catch (error) {
    const kind = error instanceof Error ? error.name : typeof error;
    hookDebugLog(`${RUN_PLUGIN_COMMAND_TOOL} start failed: ${kind}`, "run-settings");
  }
}

/**
 * Registers the model's command tool (see the module header). `record`
 * starts the run settings of a command a call returns, `forks` runs the
 * command that forks, and `ports` lists and expands the staged commands.
 */
export function registerCommandTool(
  pi: ExtensionAPI,
  record: Pick<RunRecord, "start">,
  forks: ForkRunner,
  ports: CommandToolPorts,
): void {
  // The result of a call whose command forks; an inline end runs `inline`.
  const forked = async (
    request: CommandInvocationRequest,
    fork: ForkInvocation,
    settings: RunSettings | undefined,
    ctx: ExtensionContext,
    signal: AbortSignal | undefined,
    inline: () => CommandToolResult,
  ): Promise<CommandToolResult> => {
    const command = request.name;
    const subject: ForkSubject = { kind: "command", shown: request.typed, commandId: command };
    const model = resolveRunModel(pi, ctx, settings?.model, subject);
    const end = await forks.run(
      {
        name: command,
        task: fork.task,
        fork: fork.frontmatter,
        settings,
        sessionId: request.sessionId,
        cwd: request.cwd,
        projectTrusted: request.projectTrusted,
        mode: ctx.mode,
        stop: signal,
        model,
      },
      ctx,
    );
    if (end.kind === "inline") {
      const result = inline();
      notifyForkInline(pi, ctx, subject, end.reason);

      return result;
    }

    const shown =
      end.kind === "shutdown"
        ? { text: FORK_INTERRUPTED, isError: true }
        : forkToolText(command, end);
    return {
      content: [{ type: "text", text: shown.text }],
      details: { command },
      isError: shown.isError,
    };
  };

  const run = async (
    toolCallId: string,
    params: { command: string; args?: string },
    ctx: ExtensionContext,
    signal: AbortSignal | undefined,
  ): Promise<CommandToolResult> => {
    const command = params.command.trim().replace(/^\//, "");
    const { cwd, sessionManager } = ctx;
    const piTrusts = ctx.isProjectTrusted();
    const request: CommandInvocationRequest = {
      commands: pi.getCommands(),
      name: command,
      typed: `/${command}`,
      args: (params.args ?? "").trim(),
      cwd,
      sessionId: sessionManager.getSessionId(),
      thinkingLevel: pi.getThinkingLevel(),
      reloadCommand: reloadCommandFor(ctx.mode, ctx),
      // ISO-04: a project of a shared store is not loaded, so its commands
      // read as the user scope's.
      projectTrusted: await projectScopeLoads(cwd, piTrusts),
    };
    let outcome: CommandInvocationOutcome;
    try {
      outcome = await ports.expand(request, RUN_PLUGIN_COMMAND_TOOL, ctx, toolCallId, signal);
    } catch (error) {
      outcome = { kind: "refuse", message: errorMessage(error) };
    }

    const inline = (): CommandToolResult => {
      if (outcome.kind === "send" && outcome.settings !== undefined) {
        startRunSettings(record, outcome.settings, ctx.model);
      }

      return callResult(command, outcome, sessionManager);
    };

    return outcome.kind === "send" && outcome.fork !== undefined
      ? forked(request, outcome.fork, outcome.settings, ctx, signal, inline)
      : inline();
  };

  let listed: Promise<void> | undefined;
  const register = async (ctx: ExtensionContext): Promise<void> => {
    const cwd = ctx.cwd;
    const commands = await ports.list({
      commands: pi.getCommands(),
      cwd,
      projectTrusted: await projectScopeLoads(cwd, ctx.isProjectTrusted()),
    });
    if (commands.length === 0) {
      return;
    }

    pi.registerTool({
      name: RUN_PLUGIN_COMMAND_TOOL,
      label: "Run Plugin Command",
      // A successful inline command can restrict later calls in this message.
      executionMode: "sequential",
      description: toolDescription(commands),
      parameters: PARAMETERS,
      execute: async (id, params, signal, _onUpdate, toolCtx) => run(id, params, toolCtx, signal),
    });
  };

  pi.on("session_start", () => {
    listed = undefined;
  });

  // A list that cannot be built registers no tool for the session.
  pi.on("before_agent_start", async (_event, ctx) => {
    listed ??= register(ctx).catch((err: unknown) => {
      hookDebugLog(`run_plugin_command is not registered: ${errorMessage(err)}`, "commands");
    });
    await listed;
  });
}
