// edge/skill-read.ts
//
// D-CF1-03 / D-PO2-01: the model reads a plugin skill with Pi's read tool. The
// main session's handler (`registerSkillReadFill`) fills the text and starts
// the skill's settings, hooks, or fork. A child that runs in Pi's own process
// loads no handler of its own, so its reads get the same fill through the
// offer that carries the plugin hooks (`attachWithReadFill`, D-FCH-01). Nothing
// else of a skill starts there.

import { homedir } from "node:os";

import { FORK_INTERRUPTED, forkToolText } from "../domain/fork-plan.ts";
import { projectScopeLoads } from "../orchestrators/scope-roots.ts";
import {
  fillSkillRead,
  skillReadPath,
  stagedSkillFork,
  stagedSkillStart,
} from "../orchestrators/skill-invocation.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import { errorMessage } from "../shared/errors.ts";

import { notifyForkInline } from "./fork-output.ts";
import { resolveRunModel } from "./run-model.ts";

import type { ModelContentDependencies } from "../orchestrators/content-fill.ts";
import type { ForkRunner } from "../orchestrators/fork/run-fork.ts";
import type { RunRecord } from "../orchestrators/run-settings/run-record.ts";
import type { PluginNamesCache } from "../orchestrators/skill-alias-state.ts";
import type { SkillHookStarter } from "../orchestrators/skill-hooks.ts";
import type {
  SkillReadFill,
  SkillReadFork,
  SkillReadRequest,
  SkillReadStart,
} from "../orchestrators/skill-invocation.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
  ToolResultEvent,
  ToolResultEventResult,
} from "../platform/pi-api.ts";
import type { AttachChildHooks } from "../shared/child-hooks-slot.ts";
import type { ForkSubject } from "./fork-output.ts";

/**
 * The reads of a staged skill that the handler makes, the home directory a
 * `~` path names, and the starter of a skill's hooks.
 */
export interface SkillReadPorts {
  readonly fill: (request: SkillReadRequest) => Promise<SkillReadFill | undefined>;
  readonly home: () => string;
  readonly startOf: (request: SkillReadRequest) => Promise<SkillReadStart | undefined>;
  readonly forkOf: (request: SkillReadRequest) => Promise<SkillReadFork | undefined>;
  readonly startHooks: SkillHookStarter;
}

/** What the fill of a read needs alone, in the main session and in a child. */
export type SkillReadFillPorts = Pick<SkillReadPorts, "fill" | "home">;

/** The production fill of a read, with `dependencies` as its reads of files and options. */
export function skillReadFillPorts(dependencies: ModelContentDependencies): SkillReadFillPorts {
  return { fill: (request) => fillSkillRead(request, dependencies), home: homedir };
}

/** The production reads of a staged skill, with `startHooks` as the starter of its hooks. */
export function defaultSkillReadPorts(
  dependencies: ModelContentDependencies,
  startHooks: SkillHookStarter,
): SkillReadPorts {
  return {
    ...skillReadFillPorts(dependencies),
    startOf: stagedSkillStart,
    forkOf: (request) => stagedSkillFork(request, dependencies),
    startHooks,
  };
}

/** A read tool call's `offset` or `limit`, when it is a number. */
function numberInput(input: unknown): number | undefined {
  return typeof input === "number" ? input : undefined;
}

/** The parts of a tool result. */
type ResultContent = ToolResultEvent["content"];

/** What the model gets in place of the text of a read. */
type ReadReplacement = ToolResultEventResult & { readonly content: ResultContent };

/**
 * A successful read of a text file: its path as the model wrote it, its text
 * and part, and the text parts that a PostToolUse hook's feedback added after
 * the text (D-CF5-11).
 */
interface ReadResult extends Pick<SkillReadRequest, "text" | "offset" | "limit"> {
  readonly requested: string;
  readonly feedback: ResultContent;
}

/**
 * The read of `event`, or `undefined` for any other result. Pi's read tool
 * gives an image part only for an image file.
 */
function readResultOf(event: ToolResultEvent): ReadResult | undefined {
  const [first, ...feedback] = event.content;
  const requested = event.input.path;
  if (
    event.toolName !== "read" ||
    event.isError ||
    feedback.some((part) => part.type !== "text") ||
    first?.type !== "text" ||
    typeof requested !== "string"
  ) {
    return undefined;
  }

  return {
    requested,
    text: first.text,
    offset: numberInput(event.input.offset),
    limit: numberInput(event.input.limit),
    feedback,
  };
}

/** `replacement` for the first part of `read`, with the feedback parts after it as they are. */
function withFeedback(
  replacement: ReadReplacement | undefined,
  { feedback }: ReadResult,
): ToolResultEventResult | undefined {
  return replacement === undefined
    ? undefined
    : { ...replacement, content: [...replacement.content, ...feedback] };
}

/** The session whose skills and trust a read is judged by. */
export interface MainSession {
  readonly pi: ExtensionAPI;
  readonly ctx: ExtensionContext;
}

/**
 * The request of `read` in the main session. `reader` is the session whose
 * model reads: its Pi gives the thinking level, and `from` is the folder that a
 * relative path starts at when it can differ from the main session's.
 */
async function requestOf(
  { requested, text, offset, limit }: ReadResult,
  { pi, ctx }: MainSession,
  home: string,
  { pi: readerPi, ...from }: { readonly pi: ExtensionAPI; readonly from?: string },
): Promise<SkillReadRequest> {
  const commands = pi.getCommands();
  const { cwd } = ctx;
  const piTrusts = ctx.isProjectTrusted();
  return {
    text,
    offset,
    limit,
    commands,
    file: skillReadPath({ commands, requested, cwd, home, ...from }),
    cwd,
    sessionId: ctx.sessionManager.getSessionId(),
    thinkingLevel: readerPi.getThinkingLevel(),
    // ISO-04: a project of a shared store is not loaded, so its skills
    // read as the user scope's.
    projectTrusted: await projectScopeLoads(cwd, piTrusts),
  };
}

/** The debug line of a read that keeps its text because its fill failed (NFR-2). */
function logFillFailed(err: unknown): void {
  hookDebugLog(`a skill read fill failed: ${errorMessage(err)}`, "skills");
}

/** What the model gets for `read`, or `undefined` when the result keeps its text. */
function filledResult(read: SkillReadFill | undefined, text: string): ReadReplacement | undefined {
  if (read?.kind === "refused") {
    return { content: [{ type: "text", text: read.message }], isError: true };
  }

  return read === undefined || read.text === text
    ? undefined
    : { content: [{ type: "text", text: read.text }] };
}

/**
 * D-CF1-03: when the model's read tool returns a staged
 * plugin `SKILL.md`, the text it gets has the skill's `${CLAUDE_*}` values
 * filled and its arguments empty, as a typed invocation with no arguments
 * has them. No `!` command runs. Any other result keeps its content, and a
 * failed fill keeps it too. So does a read whose text a PostToolUse hook
 * replaced: the fill runs only on the text Pi's read tool returns for the
 * staged file (D-CF1-03). A hook's feedback stands in parts after that text
 * (D-CF5-11). What replaces the text stands before them, and they stay as they
 * are, so such a read fills, refuses, starts, and forks as any other read.
 *
 * D-PO2-01: the option values are filled with the other variables. D-PO2-07: a
 * skill that names an option with no usable value gives the model the reason
 * as a failed result, for every read that would start the skill, and none of
 * its settings, hooks, or forks starts.
 *
 * D-RG5-05: the same read starts the skill's run settings in `record`, apart
 * from the fill and whether or not the fill changed the text. D-RG10-01: it
 * then starts the skill's frontmatter hooks through `startHooks`, after the
 * settings, so both apply from the model's next message. A call in the same
 * message as the read can go without them, because Pi by default judges all
 * the calls of a message before any of them runs. The `tool_call` of the read
 * comes before the result, and nothing starts there. A start that fails leaves
 * one debug line and the read's result as it was (NFR-2).
 *
 * D-RG6-01: a whole read of a skill that forks runs the fork through `forks`
 * and waits for it; the stop of the model's run (`ctx.signal`) stops the wait
 * (T-06-21). The model gets Claude Code's forked-execution text in place of the
 * file, and the main session starts none of the skill's settings (D-RG6-04).
 * A fork that runs in the session instead gets the fill and the start, with
 * the notice of D-RG6-05 or D-RG6-06. D-RG7-06: the fork's child runs on the
 * skill's model, resolved once, and a value that cannot run warns once
 * (D-RG7-03); the session's model never changes for a read, so a fork that
 * runs in the session runs on the session's model. A check of whether the
 * read forks that throws leaves one debug line, and the read gets the fill
 * and the start. A fork that throws once it is known gives the model the
 * error as a failed result, with no skill body and one debug line, so the
 * body never reaches the model without its `disallowed-tools` (NFR-2,
 * D-RG6-04).
 */
export function registerSkillReadFill(
  pi: ExtensionAPI,
  record: Pick<RunRecord, "start">,
  forks: ForkRunner,
  names: PluginNamesCache,
  { fill, home, startOf, forkOf, startHooks }: SkillReadPorts,
): void {
  const started = async (request: SkillReadRequest, ctx: ExtensionContext): Promise<void> => {
    try {
      const start = await startOf(request);
      if (start?.settings !== undefined) {
        record.start(start.settings, ctx.model);
      }

      await startHooks.start(start?.hooks, ctx);
    } catch (err) {
      const kind = err instanceof Error ? err.name : typeof err;
      hookDebugLog(`a skill read start failed: ${kind}`, "run-settings");
    }
  };

  // The read fill and the start of the skill's settings and hooks. A refused
  // skill starts neither (D-PO2-07).
  const inlineRead = async (
    request: SkillReadRequest,
    ctx: ExtensionContext,
  ): Promise<ReadReplacement | undefined> => {
    let result: ReadReplacement | undefined;
    try {
      result = filledResult(await fill(request), request.text);
    } catch (err) {
      logFillFailed(err);
    }

    if (result?.isError !== true) {
      await started(request, ctx);
    }

    return result;
  };

  // The name the fork's texts show. A failed read of the name table shows
  // the generated name with one debug line, so it never fails the fork (NFR-2).
  const claudeNameOf = async (request: SkillReadRequest, name: string): Promise<string> => {
    try {
      const table = await names.get(request.cwd, request.projectTrusted);
      return table.skills.get(name)?.name ?? name;
    } catch (err) {
      hookDebugLog(`a skill read name lookup failed: ${errorMessage(err)}`, "fork");
      return name;
    }
  };

  const forkedRead = async (
    request: SkillReadRequest,
    read: SkillReadFork,
    ctx: ExtensionContext,
  ): Promise<ReadReplacement | undefined> => {
    const claudeName = await claudeNameOf(request, read.name);
    const subject: ForkSubject = { kind: "skill", shown: claudeName, commandId: "skill" };
    const model = resolveRunModel(pi, ctx, read.settings?.model, subject);
    const end = await forks.run(
      {
        name: read.name,
        task: read.fork.task,
        fork: read.fork.frontmatter,
        settings: read.settings,
        sessionId: request.sessionId,
        cwd: request.cwd,
        projectTrusted: request.projectTrusted,
        mode: ctx.mode,
        stop: ctx.signal,
        model,
      },
      ctx,
    );
    if (end.kind === "inline") {
      const result = await inlineRead(request, ctx);
      notifyForkInline(pi, ctx, subject, end.reason);

      return result;
    }

    const shown =
      end.kind === "shutdown"
        ? { text: FORK_INTERRUPTED, isError: true }
        : forkToolText(claudeName, end);
    return { content: [{ type: "text", text: shown.text }], isError: shown.isError };
  };

  const handled = async (
    result: ReadResult,
    ctx: ExtensionContext,
  ): Promise<ReadReplacement | undefined> => {
    let request: SkillReadRequest;
    try {
      request = await requestOf(result, { pi, ctx }, home(), { pi });
    } catch (err) {
      logFillFailed(err);
      return undefined;
    }

    let read: SkillReadFork | undefined;
    try {
      read = await forkOf(request);
    } catch (err) {
      hookDebugLog(`a skill read fork check failed: ${errorMessage(err)}`, "fork");
    }

    if (read === undefined) {
      return inlineRead(request, ctx);
    }

    try {
      return await forkedRead(request, read, ctx);
    } catch (err) {
      hookDebugLog(`a skill read fork failed: ${errorMessage(err)}`, "fork");
      const shown = forkToolText(read.name, {
        kind: "result",
        status: "failed",
        text: errorMessage(err),
      });
      return { content: [{ type: "text", text: shown.text }], isError: shown.isError };
    }
  };

  pi.on("tool_result", (event, ctx) => {
    const result = readResultOf(event);
    return result === undefined
      ? undefined
      : handled(result, ctx).then((replacement) => withFeedback(replacement, result));
  });
}

/**
 * D-PO2-01: `attach`, then the read fill of the main session on the child's Pi.
 * The plugin hooks see the staged text first, as in the main session, and hooks
 * that could not attach do not take the fill away. `host` gives the main
 * session, or `undefined` once it ended. Then a new child gets no fill, and a
 * child that goes on reads the file as it is.
 *
 * Pi gives such a child no command list, so the main session's commands, folder
 * and trust say which file is a skill of a plugin, and an untrusted project's
 * skill stays as it is. The text names the main session's id, as the hooks of
 * the child do (D-PG6-01), and the child's own thinking level.
 *
 * D-PO2-07: a refused skill gives the reason here too. A child has no run
 * record and no lane for a skill's hooks or fork, so a read starts none
 * (D-RG5-05, D-RG6-01). The handler never throws: a failure leaves one debug
 * line and the result as it was (NFR-2).
 */
export function attachWithReadFill(
  attach: AttachChildHooks,
  host: () => MainSession | undefined,
  { fill, home }: SkillReadFillPorts,
): AttachChildHooks {
  const filledRead = async (
    read: ReadResult,
    pi: ExtensionAPI,
    ctx: ExtensionContext,
  ): Promise<ToolResultEventResult | undefined> => {
    try {
      const session = host();
      if (session === undefined) {
        return undefined;
      }

      const request = await requestOf(read, session, home(), { pi, from: ctx.cwd });
      return withFeedback(filledResult(await fill(request), read.text), read);
    } catch (err) {
      logFillFailed(err);
      return undefined;
    }
  };

  return async (child, asker) => {
    try {
      await attach(child, asker);
    } finally {
      if (host() !== undefined) {
        child.on("tool_result", async (event, ctx) => {
          const read = readResultOf(event);
          return read === undefined ? undefined : filledRead(read, child, ctx);
        });
      }
    }
  };
}
