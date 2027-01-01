import { mock, when } from "strong-mock";

import { createLimitCompiler } from "../../../extensions/pi-claude-marketplace/orchestrators/run-settings/limit-rules.ts";
import { toolInfo } from "../../platform/pi-inventory-seed.ts";

import type { AgentToolProof } from "../../../extensions/pi-claude-marketplace/bridges/hooks/agent-tool-source.ts";
import type { HookToolView } from "../../../extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-view.ts";
import type { McpToolIdentity } from "../../../extensions/pi-claude-marketplace/domain/components/hooks/builtin-mcp-tool-names.ts";
import type { ToolLimit } from "../../../extensions/pi-claude-marketplace/orchestrators/run-settings/limit-rules.ts";
import type {
  ClaudeFormName,
  PluginNamesCache,
} from "../../../extensions/pi-claude-marketplace/orchestrators/skill-alias-state.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
  ToolCallEvent,
} from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

/** A plugin name table that the judge may not read. */
export function idleNames(): Pick<PluginNamesCache, "get"> {
  return mock<Pick<PluginNamesCache, "get">>({ exactParams: true, name: "plugin names" });
}

/** A Pi that the judge may not call. */
export function quietPi(): ExtensionAPI {
  return mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
}

/** A Pi whose tool list the judge reads once, listing `names`. */
export function listingPi(...names: string[]): ExtensionAPI {
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  when(() => pi.getAllTools())
    .thenReturn(names.map((name) => toolInfo(name)))
    .times(1);
  return pi;
}

/** A Pi whose one read of its tool list throws `error`. */
export function failingPi(error: Error): ExtensionAPI {
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  when(() => pi.getAllTools())
    .thenThrow(error)
    .times(1);
  return pi;
}

/** A context that the judge may not read. */
export function quietContext(): ExtensionContext {
  return mock<ExtensionContext>({ exactParams: true, name: "context" });
}

/**
 * A context whose directory the judge reads `reads` times: once to anchor the
 * specifiers, and once more for each relative path it resolves.
 */
export function projectContext(reads = 1): ExtensionContext {
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  when(() => ctx.cwd)
    .thenReturn("/project")
    .times(reads);
  return ctx;
}

/** A `tool_call` event of `toolName` with `input`. */
export function toolCall(toolName: string, input: Record<string, unknown>): ToolCallEvent {
  return { type: "tool_call", toolCallId: "call-1", toolName, input };
}

/** The limits of `rules`, none of which reads the session's directory. */
export function limitsOf(rules: readonly string[]): readonly ToolLimit[] {
  return createLimitCompiler([])(rules, quietContext()).limits;
}

/** A tool view that may be asked only for the keys that the session registered in memory. */
function viewDouble(memoryServers: ReadonlySet<string> = new Set()): HookToolView {
  const view = mock<HookToolView>({ exactParams: true, name: "hook tool view" });
  when(() => view.memoryServers)
    .thenReturn(memoryServers)
    .anyTimes();
  return view;
}

/** A tool view that answers the source proof of `toolName` once with `proof`. */
export function provingView(toolName: string, proof: Promise<AgentToolProof>): HookToolView {
  const view = viewDouble();
  when(() => view.agentToolProof(toolName))
    .thenReturn(proof)
    .times(1);
  return view;
}

/** A tool view that answers once what the source of the workflow tool `toolName` proves. */
export function workflowView(toolName: string, proof: Promise<AgentToolProof>): HookToolView {
  const view = viewDouble();
  when(() => view.workflowToolProof(toolName))
    .thenReturn(proof)
    .times(1);
  return view;
}

/** A tool view that the judge may ask for no tool and no proxy rule. */
export function quietView(): HookToolView {
  return viewDouble();
}

/** A `subagent` call that starts one child. */
export const RUNNER_CALL = toolCall("subagent", { agent: "demo:runner", task: "Run the tests." });

/** The refusal of a call under a whole `Agent` rule. */
export const AGENT_REFUSAL = { block: true, reason: "Permission to use Agent has been denied." };

/** The Pi name of a plugin MCP tool that pi-mcp-adapter serves. */
export const ADAPTER_PONG = "mcp__plugin_demo_srv__pong";

/** The identity of a tool that no built-in MCP server serves. */
export function adapterTool(piName: string): McpToolIdentity {
  return { piName, builtinServer: undefined };
}

/** The key of the server that `memoryView` holds as registered in memory. */
export const MEMORY_KEY = "plugin_demo_srv_";

/**
 * A tool view of a session that registered `key` in memory, under
 * pi-mcp-adapter: it places the tool `piName` on that server.
 */
export function memoryView(piName: string, key = MEMORY_KEY): HookToolView {
  const view = viewDouble(new Set([key]));
  when(() => view.proxyRuleApplies())
    .thenReturn(true)
    .anyTimes();
  when(() => view.identify(piName))
    .thenReturn({ piName, builtinServer: undefined, memoryServer: key })
    .anyTimes();
  return view;
}

/** A tool view that places `piName` once as `tool`. */
export function placingView(piName: string, tool: McpToolIdentity): HookToolView {
  const view = viewDouble();
  when(() => view.identify(piName))
    .thenReturn(tool)
    .times(1);
  return view;
}

/** A tool view that answers once whether pi-mcp-adapter's proxy rule applies. */
export function proxyView(applies: boolean): HookToolView {
  const view = viewDouble();
  when(() => view.proxyRuleApplies())
    .thenReturn(applies)
    .times(1);
  return view;
}

type PiCommand = ReturnType<ExtensionAPI["getCommands"]>[number];

/** The staged `SKILL.md` of the project skill `demo-review`. */
export const STAGED_REVIEW =
  "/project/.pi/pi-claude-marketplace/resources/skills/demo-review/SKILL.md";

/** The command that Pi lists for the skill file `file`. */
export function skillCommand(name: string, file: string): PiCommand {
  return {
    name,
    source: "skill",
    sourceInfo: { path: file, source: "extension", scope: "temporary", origin: "top-level" },
  };
}

/** The command of the staged `demo-review` skill. */
export const REVIEW_COMMAND = skillCommand("skill:demo-review", STAGED_REVIEW);

/** A Pi whose command list the judge reads once. */
export function commandsPi(...commands: PiCommand[]): ExtensionAPI {
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  when(() => pi.getCommands())
    .thenReturn(commands)
    .times(1);
  return pi;
}

function nameTable(entries: Record<string, string | ClaudeFormName>): Map<string, ClaudeFormName> {
  return new Map(
    Object.entries(entries).map(([key, value]) => [
      key,
      typeof value === "string" ? { name: value, prefix: value.split(":")[0] ?? "" } : value,
    ]),
  );
}

/**
 * A plugin name table that the judge reads once, with the project loaded
 * unless `projectLoads` is false, mapping `skills`, and the Pi names of
 * commands to their Claude-form names, with `incomplete` for a table that
 * could not read a scope or a staged file.
 */
export function namesOf(
  skills: Record<string, string | ClaudeFormName>,
  commands: Record<string, string | ClaudeFormName> = {},
  projectLoads = true,
  incomplete = false,
): Pick<PluginNamesCache, "get"> {
  const names = mock<Pick<PluginNamesCache, "get">>({ exactParams: true, name: "plugin names" });
  when(() => names.get("/project", projectLoads))
    .thenResolve({
      aliases: new Map(),
      skills: nameTable(skills),
      commands: new Set(Object.keys(commands)),
      commandClaudeNames: nameTable(commands),
      notUserInvocable: new Set(),
      incomplete,
    })
    .times(1);
  return names;
}

/** A context whose directory the judge reads once, and its trust `trust` times. */
export function readContext(trust: number): ExtensionContext {
  const ctx = projectContext();
  if (trust > 0) {
    when(() => ctx.isProjectTrusted())
      .thenReturn(true)
      .times(trust);
  }

  return ctx;
}

/** The refusal of a call that a `Skill` rule limits. */
export const SKILL_BLOCKED = { block: true, reason: "Skill execution blocked by permission rules" };
