// domain/fork-agent.ts
//
// FMRUN-04 / D-RG6-03: the runtime agent a fork registers with pi-subagents.
// A fork that names no agent runs Claude Code's general-purpose agent, whose
// nearest form in pi-subagents is its built-in `delegate`. A runtime agent not
// named `delegate` gets pi-subagents' defaults for a custom agent (a prompt
// that replaces Pi's, and no project context), so each definition states its
// fields itself. `Explore` and `Plan` are read-only agents with prompts of
// this extension's own, and a plugin agent's fork runs a copy of the agent's
// generated file.

import path from "node:path";

import type { ClaudeEffort } from "./argument-substitution.ts";

/** The fields of a runtime agent definition that this extension sends. */
export interface ForkAgentDefinition {
  readonly description: string;
  readonly systemPrompt: string;
  readonly tools?: readonly string[];
  readonly mcpDirectTools?: readonly string[];
  readonly excludeTools?: readonly string[];
  readonly model?: string;
  readonly allowNestedSubagents?: boolean;
  readonly skills?: readonly string[];
  readonly skillPath?: readonly string[];
  readonly systemPromptMode: "append" | "replace";
  readonly inheritProjectContext: boolean;
  readonly inheritGlobalContext: boolean;
  readonly inheritSkills: boolean;
  readonly thinking?: string;
  readonly subagentOnlyExtensions?: readonly string[];
}

/** Claude Code's name of the agent a fork runs when it names none. */
export const CLAUDE_GENERAL_PURPOSE = "general-purpose";

/** Claude Code's names of its two read-only agents. */
export const CLAUDE_EXPLORE = "Explore";

export const CLAUDE_PLAN = "Plan";

// pi-subagents' `MAX_AGENT_NAME_LENGTH`, in UTF-16 code units.
const MAX_AGENT_NAME_LENGTH = 128;

const REQUEST_ID_PART_LENGTH = 8;

const READ_ONLY_TOOLS = ["read", "grep", "find", "ls", "bash"] as const;

// pi-subagents reads a `tools` entry with this prefix as a direct MCP tool.
const MCP_TOOL_PREFIX = "mcp:";

/** The longest start of `text` with at most `limit` UTF-16 code units that splits no code point. */
export function cutAtCodePoint(text: string, limit: number): string {
  let head = "";
  for (const codePoint of text) {
    if (head.length + codePoint.length > limit) {
      break;
    }

    head += codePoint;
  }

  return head;
}

/**
 * The runtime agent name of one fork of `claudeAgent`: the Claude name, then
 * `-fork-` and the first 8 characters of the request id. A Claude name too
 * long for pi-subagents' limit is cut at a code point boundary.
 */
export function forkAgentName(claudeAgent: string, requestId: string): string {
  const suffix = `-fork-${requestId.slice(0, REQUEST_ID_PART_LENGTH)}`;
  return `${cutAtCodePoint(claudeAgent, MAX_AGENT_NAME_LENGTH - suffix.length)}${suffix}`;
}

/** D-RG6-03: the general-purpose agent, as pi-subagents' `delegate` defines its fields. */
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
    inheritGlobalContext: true,
    inheritSkills: false,
  };
}

function readOnlyAgent(claudeName: string, systemPrompt: string): ForkAgentDefinition {
  return {
    description: `Runs a forked skill or command as Claude Code's ${claudeName} agent.`,
    systemPrompt,
    tools: [...READ_ONLY_TOOLS],
    systemPromptMode: "append",
    inheritProjectContext: false,
    inheritGlobalContext: false,
    inheritSkills: false,
  };
}

/** D-RG6-03: the read-only agent that searches the project and reports. */
export function exploreAgent(): ForkAgentDefinition {
  return readOnlyAgent(
    CLAUDE_EXPLORE,
    "You search the project for what a task from a skill or command asks about. " +
      "Do not create, change, or delete any file. " +
      "When you finish, reply with what you found.",
  );
}

/** D-RG6-03: the read-only agent that reads the project and returns a plan. */
export function planAgent(): ForkAgentDefinition {
  return readOnlyAgent(
    CLAUDE_PLAN,
    "You read the project and plan the work that a task from a skill or command asks for. " +
      "Do not create, change, or delete any file. " +
      "When you finish, reply with the plan, one step at a time.",
  );
}

/**
 * D-RG6-04 / D-RG5-02: the thinking level of a fork's agent for the skill's
 * effort. Each effort is a Pi thinking level of the same name, so no effort
 * gives `off` or `minimal`.
 */
export function forkThinking(effort: ClaudeEffort | undefined): string | undefined {
  return effort;
}

type Frontmatter = Readonly<Record<string, unknown>>;

// A comma list, as pi-subagents reads one from an agent file.
function listField(value: unknown): string[] | undefined {
  return typeof value === "string"
    ? value
        .split(",")
        .map((entry) => entry.trim())
        .filter((entry) => entry !== "")
    : undefined;
}

function textField(value: unknown): string | undefined {
  return typeof value === "string" && value !== "" ? value : undefined;
}

function booleanField(value: unknown): boolean | undefined {
  return typeof value === "boolean" ? value : undefined;
}

function isMcpTool(tool: string): boolean {
  return tool.startsWith(MCP_TOOL_PREFIX);
}

// pi-subagents splits an agent file's `tools` into its tools and its direct
// MCP tools; a runtime definition takes the two as separate fields.
function toolFields(
  frontmatter: Frontmatter,
): Pick<ForkAgentDefinition, "tools" | "mcpDirectTools" | "excludeTools"> {
  const listed = listField(frontmatter.tools);
  const excluded = listField(frontmatter.excludeTools);
  const direct = (listed ?? []).filter(isMcpTool).map((tool) => tool.slice(MCP_TOOL_PREFIX.length));
  return {
    ...(listed === undefined ? {} : { tools: listed.filter((tool) => !isMcpTool(tool)) }),
    ...(direct.length === 0 ? {} : { mcpDirectTools: direct }),
    ...(excluded === undefined ? {} : { excludeTools: excluded }),
  };
}

function settingFields(
  frontmatter: Frontmatter,
): Pick<ForkAgentDefinition, "model" | "thinking" | "allowNestedSubagents"> {
  const model = textField(frontmatter.model);
  const thinking = textField(frontmatter.thinking);
  const allowNestedSubagents = booleanField(frontmatter.allowNestedSubagents);
  return {
    ...(model === undefined ? {} : { model }),
    ...(thinking === undefined ? {} : { thinking }),
    ...(allowNestedSubagents === undefined ? {} : { allowNestedSubagents }),
  };
}

// A runtime agent has no file, so pi-subagents would resolve a relative
// `skillPath` entry against the child's working directory. The copy resolves
// it against the directory of the original's file, as pi-subagents resolves
// the original's.
function skillFields(
  frontmatter: Frontmatter,
  agentFileDir: string,
): Pick<ForkAgentDefinition, "skills" | "skillPath"> {
  const skills = listField(frontmatter.skills);
  const skillPath = listField(frontmatter.skillPath);
  return {
    ...(skills === undefined ? {} : { skills }),
    ...(skillPath === undefined
      ? {}
      : { skillPath: skillPath.map((entry) => path.resolve(agentFileDir, entry)) }),
  };
}

/**
 * D-RG6-03: a runtime copy of a generated plugin agent, from its file's
 * frontmatter and body. The copy leaves out `name` and `aliases`, so it never
 * collides with the original's identity keys, and `async`, `memory`, and
 * `provenance`, which a runtime definition does not take. The child
 * reads its own notes at startup (D-CPL14-01). A field the file
 * leaves out takes pi-subagents' default for a custom agent's file.
 */
export function pluginAgentCopy(
  frontmatter: Readonly<Record<string, unknown>>,
  body: string,
  agentFileDir: string,
): ForkAgentDefinition {
  return {
    description: textField(frontmatter.description) ?? "",
    systemPrompt: body,
    ...toolFields(frontmatter),
    ...settingFields(frontmatter),
    ...skillFields(frontmatter, agentFileDir),
    systemPromptMode: frontmatter.systemPromptMode === "append" ? "append" : "replace",
    inheritProjectContext: booleanField(frontmatter.inheritProjectContext) ?? false,
    inheritGlobalContext: booleanField(frontmatter.inheritGlobalContext) ?? false,
    inheritSkills: booleanField(frontmatter.inheritSkills) ?? false,
  };
}
