// domain/fork-agent.ts
//
// FMRUN-04 / D-RG6-05: the runtime agent a fork registers with pi-subagents.
// A fork that names no agent runs Claude Code's general-purpose agent, whose
// nearest form in pi-subagents is its built-in `delegate`. A runtime agent not
// named `delegate` gets pi-subagents' defaults for a custom agent (a prompt
// that replaces Pi's, and no project context), so the definition states
// delegate's fields itself.

/** The fields of a runtime agent definition that this extension sends. */
export interface ForkAgentDefinition {
  readonly description: string;
  readonly systemPrompt: string;
  readonly tools: readonly string[];
  readonly systemPromptMode: "append" | "replace";
  readonly inheritProjectContext: boolean;
  readonly inheritSkills: boolean;
  readonly thinking?: string;
  readonly subagentOnlyExtensions?: readonly string[];
}

/** Claude Code's name of the agent a fork runs when it names none. */
export const CLAUDE_GENERAL_PURPOSE = "general-purpose";

// pi-subagents' `MAX_AGENT_NAME_LENGTH`, in UTF-16 code units.
const MAX_AGENT_NAME_LENGTH = 128;

const REQUEST_ID_PART_LENGTH = 8;

/**
 * The runtime agent name of one fork of `claudeAgent`: the Claude name, then
 * `-fork-` and the first 8 characters of the request id. A Claude name too
 * long for pi-subagents' limit is cut at a code point boundary.
 */
export function forkAgentName(claudeAgent: string, requestId: string): string {
  const suffix = `-fork-${requestId.slice(0, REQUEST_ID_PART_LENGTH)}`;
  let head = "";
  for (const codePoint of claudeAgent) {
    if (head.length + codePoint.length + suffix.length > MAX_AGENT_NAME_LENGTH) {
      break;
    }

    head += codePoint;
  }

  return `${head}${suffix}`;
}

/** D-RG6-05: the general-purpose agent, as pi-subagents' `delegate` defines its fields. */
export function generalPurposeAgent(): ForkAgentDefinition {
  return {
    description: "Runs a forked skill or command as Claude Code's general-purpose agent.",
    systemPrompt:
      "You run a task that a skill or command gave you, in a session of your own. " +
      "Use the tools you have to complete it. " +
      "When you finish, reply with the result the task asks for.",
    tools: ["read", "grep", "find", "ls", "bash", "edit", "write", "contact_supervisor"],
    systemPromptMode: "append",
    inheritProjectContext: true,
    inheritSkills: false,
  };
}
