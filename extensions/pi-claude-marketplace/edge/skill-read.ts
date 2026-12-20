import { homedir } from "node:os";
import path from "node:path";

import { projectScopeLoads } from "../orchestrators/scope-roots.ts";
import { fillSkillRead } from "../orchestrators/skill-invocation.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import { errorMessage } from "../shared/errors.ts";

import type { SkillReadRequest } from "../orchestrators/skill-invocation.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
  ToolResultEvent,
  ToolResultEventResult,
} from "../platform/pi-api.ts";

/**
 * The file a read tool call names, resolved as Pi's read tool resolves it: a
 * leading `@` dropped, a leading `~` read as the home directory, and a
 * relative path read against the session's directory.
 */
function readPath(requested: string, cwd: string, home: string): string {
  const stripped = requested.startsWith("@") ? requested.slice(1) : requested;
  const expanded =
    stripped === "~" || stripped.startsWith("~/") ? home + stripped.slice(1) : stripped;
  return path.resolve(cwd, expanded);
}

/** A read tool call's `offset` or `limit`, when it is a number. */
function numberInput(input: unknown): number | undefined {
  return typeof input === "number" ? input : undefined;
}

/** The one text a successful read of a text file returned, or `undefined`. */
function readText(event: ToolResultEvent): string | undefined {
  const [first, ...rest] = event.content;
  return event.toolName === "read" && !event.isError && rest.length === 0 && first?.type === "text"
    ? first.text
    : undefined;
}

/**
 * D-CF1-03: when the model's read tool returns a staged
 * plugin `SKILL.md`, the text it gets has the skill's `${CLAUDE_*}` values
 * filled and its arguments empty, as a typed invocation with no arguments
 * has them. No `!` command runs. Any other result keeps its content, and a
 * failed fill keeps it too. So does a read whose text a PostToolUse hook
 * replaced: the fill runs only on the text Pi's read tool returns for the
 * staged file (D-CF1-03).
 */
export function registerSkillReadFill(
  pi: ExtensionAPI,
  fill: (request: SkillReadRequest) => Promise<string | undefined> = fillSkillRead,
  home: () => string = homedir,
): void {
  const filled = async (
    event: ToolResultEvent,
    ctx: ExtensionContext,
    text: string,
    requested: string,
  ): Promise<ToolResultEventResult | undefined> => {
    try {
      const piTrusts = ctx.isProjectTrusted();
      const request: Omit<SkillReadRequest, "projectTrusted"> = {
        commands: pi.getCommands(),
        file: readPath(requested, ctx.cwd, home()),
        text,
        offset: numberInput(event.input.offset),
        limit: numberInput(event.input.limit),
        cwd: ctx.cwd,
        sessionId: ctx.sessionManager.getSessionId(),
        thinkingLevel: pi.getThinkingLevel(),
      };
      // ISO-04: a project of a shared store is not loaded, so its skills
      // read as the user scope's.
      const projectTrusted = await projectScopeLoads(request.cwd, piTrusts);
      const replaced = await fill({ ...request, projectTrusted });
      return replaced === undefined || replaced === text
        ? undefined
        : { content: [{ type: "text", text: replaced }] };
    } catch (err) {
      hookDebugLog(`a skill read fill failed: ${errorMessage(err)}`, "skills");
      return undefined;
    }
  };

  pi.on("tool_result", (event, ctx) => {
    const text = readText(event);
    const requested = event.input.path;
    return text === undefined || typeof requested !== "string"
      ? undefined
      : filled(event, ctx, text, requested);
  });
}
