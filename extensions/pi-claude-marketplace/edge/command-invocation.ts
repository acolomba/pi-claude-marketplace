import { randomUUID } from "node:crypto";

import { invokeStagedCommand } from "../orchestrators/command-invocation.ts";
import { projectScopeLoads } from "../orchestrators/scope-roots.ts";
import { errorMessage } from "../shared/errors.ts";
import { notifyUsageError } from "../shared/notification-dispatch.ts";
import { openNotificationRun } from "../shared/notification-run.ts";
import { reloadCommandFor } from "../shared/session-host.ts";

import { runTypedFork } from "./fork-output.ts";
import { finishedTransform } from "./input-transform.ts";
import { resolveRunModel } from "./run-model.ts";

import type {
  CommandInvocationOutcome,
  CommandInvocationRequest,
} from "../orchestrators/command-invocation.ts";
import type { ForkRunner } from "../orchestrators/fork/run-fork.ts";
import type { RunRecord } from "../orchestrators/run-settings/run-record.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
  InputEvent,
  InputEventResult,
  PiModel,
} from "../platform/pi-api.ts";
import type { ForkSubject } from "./fork-output.ts";

const PASS_THROUGH: InputEventResult = { action: "continue" };

/** A typed slash command: its name and the rest of the line, untrimmed. */
interface SlashLine {
  readonly name: string;
  readonly rest: string;
}

/**
 * Splits `/<name> <rest>` at the first whitespace, as Pi's own template
 * expansion does, or returns `undefined` for text that names no command.
 */
function splitSlashLine(text: string): SlashLine | undefined {
  if (!text.startsWith("/")) {
    return undefined;
  }

  const end = text.search(/\s/);
  const name = end === -1 ? text.slice(1) : text.slice(1, end);
  if (name === "") {
    return undefined;
  }

  return { name, rest: end === -1 ? "" : text.slice(end) };
}

/** A typed command's request before the project's trust is settled. */
type TypedCommandRequest = Omit<CommandInvocationRequest, "projectTrusted">;

/**
 * The request for the typed command `name`, read from Pi and the session,
 * without the project's trust, which `send` settles.
 */
function commandRequest(
  pi: ExtensionAPI,
  ctx: ExtensionContext,
  commands: ReturnType<ExtensionAPI["getCommands"]>,
  name: string,
  rest: string,
): TypedCommandRequest {
  return {
    name,
    typed: `/${name}`,
    args: rest.trim(),
    commands,
    sessionId: ctx.sessionManager.getSessionId(),
    thinkingLevel: pi.getThinkingLevel(),
    cwd: ctx.cwd,
    reloadCommand: reloadCommandFor(ctx.mode, ctx),
  };
}

/**
 * Registers the input handler for bridged slash commands (D-CF3-06). A typed
 * command that Pi lists as a prompt template staged by this extension goes
 * through the invocation, which fills its body as Claude Code does
 * (D-CF1-01). Everything else keeps Pi's own path: `extension` input, text
 * that does not start with `/` (such as the `<skill name=` block a skill
 * invocation sends on), and any other command or template (D-CF1-03).
 *
 * The extension factory registers it after the skill-alias rewrite, so the
 * handler sees the text that Pi will expand. FMRUN-01: a command whose
 * frontmatter sets run settings leaves a pending start in `record`, keyed on
 * the text it sends.
 *
 * FMRUN-04 / D-RG6-01: a command whose frontmatter forks runs through
 * `forks`, with its filled body as the child's task, and leaves no pending
 * start (D-RG6-04); the inline run is its fallback.
 */
export function registerCommandInvocation(
  pi: ExtensionAPI,
  record: Pick<RunRecord, "expect">,
  forks: ForkRunner,
  invoke: (
    request: CommandInvocationRequest,
  ) => Promise<CommandInvocationOutcome> = invokeStagedCommand,
  createInvocationId: () => string = randomUUID,
): void {
  // T-01-24: a refused command is a `usage-error` whose origin names the
  // command, so RPC and JSON clients receive it as a `claude-plugin` entry.
  const refuse = (ctx: ExtensionContext, commandId: string, message: string): InputEventResult => {
    const invocationId = createInvocationId();
    notifyUsageError(ctx, openNotificationRun(pi, { kind: "command", commandId, invocationId }), {
      message,
      usage: "",
    });
    return { action: "handled" };
  };

  // An unexpected failure is refused too: Pi would otherwise send its own
  // expansion of the command to the model.
  // ISO-04: `piTrusts` is Pi's trust answer; a project of a shared store is
  // not loaded, so its commands read as the user scope's.
  const send = async (
    event: InputEvent,
    ctx: ExtensionContext,
    request: TypedCommandRequest,
    piTrusts: boolean,
  ): Promise<InputEventResult> => {
    const projectTrusted = await projectScopeLoads(request.cwd, piTrusts);
    let outcome: CommandInvocationOutcome;
    try {
      outcome = await invoke({ ...request, projectTrusted });
    } catch (error) {
      outcome = { kind: "refuse", message: errorMessage(error) };
    }

    if (outcome.kind === "refuse") {
      return refuse(ctx, request.name, outcome.message);
    }

    if (outcome.kind === "not-staged") {
      return PASS_THROUGH;
    }

    const { text, settings, fork } = outcome;
    const inline = (target?: PiModel): InputEventResult => {
      const result = finishedTransform(text, event);
      if (settings !== undefined) {
        record.expect(result.text, settings, target);
      }

      return result;
    };

    // FMRUN-05 / D-RG7-01: a typed command runs on its model, resolved once
    // per start; D-RG7-03: one that cannot run warns once. D-RG7-06: a fork's
    // child runs on it, and a fork that ends in the session runs there on it.
    const subject: ForkSubject = { kind: "command", shown: request.typed, commandId: request.name };
    const model = resolveRunModel(pi, ctx, settings?.model, subject, createInvocationId);
    if (fork === undefined) {
      return inline(model);
    }

    try {
      return await runTypedFork(
        pi,
        ctx,
        forks,
        {
          name: request.name,
          task: fork.task,
          fork: fork.frontmatter,
          settings,
          sessionId: request.sessionId,
          cwd: request.cwd,
          projectTrusted,
          mode: ctx.mode,
          model,
        },
        subject,
        () => inline(model),
        createInvocationId,
      );
    } catch (error) {
      return refuse(ctx, request.name, errorMessage(error));
    }
  };

  pi.on("input", (event, ctx) => {
    if (event.source === "extension") {
      return PASS_THROUGH;
    }

    const line = splitSlashLine(event.text);
    if (line === undefined) {
      return PASS_THROUGH;
    }

    const commands = pi.getCommands();
    if (!commands.some((command) => command.source === "prompt" && command.name === line.name)) {
      return PASS_THROUGH;
    }

    const request = commandRequest(pi, ctx, commands, line.name, line.rest);
    return send(event, ctx, request, ctx.isProjectTrusted());
  });
}
