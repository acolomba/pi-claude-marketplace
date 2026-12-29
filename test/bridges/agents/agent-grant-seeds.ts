import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import type {
  AgentGrantForm,
  AgentsIndexRow,
  StoredGrantForms,
} from "../../../extensions/pi-claude-marketplace/persistence/agents-index-io.ts";
import type { AgentsIndexEntry } from "../../../extensions/pi-claude-marketplace/persistence/agents-index-schema.ts";
import type { ScopedLocations } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";

/**
 * Hand-written agent grant forms and agents-index rows for the MGRT-01 grant
 * rewrite: literal frontmatter blocks, never production staging output.
 */

export const NAME = "pi-claude-marketplace-demo-helper";
export const OTHER_NAME = "pi-claude-marketplace-demo-reviewer";
const ADAPTER_ASYNC =
  "tools include MCP tools, which pi-subagents serves only to background children -- " +
  "the agent runs in the background (`async: true`), where Claude Code runs it in the " +
  "foreground; a launch before pi-mcp-adapter has cached the server's tools still fails";
const BUILTIN_ASYNC =
  "tools include MCP tools, which pi-subagents serves only to background children -- " +
  "the agent runs in the background (`async: true`), where Claude Code runs it in the " +
  "foreground; a launch before Pi's built-in MCP has listed the server's tools still fails";
export const BODY = "\nYou help with the demo.\n---\nA body line after a rule.\n";

/** The text of an agent that names the option `note`, as its row stores it (D-PO2-05). */
export const OPTION_TEMPLATE = "\nFollow ${user_config.note}.\n---\nA body line after a rule.\n";

/** The same text as the file holds it, with `note` in place of the reference. */
export function optionText(note: string): string {
  return `\nFollow ${note}.\n---\nA body line after a rule.\n`;
}

/**
 * `row` of an agent whose text was last written with `note`. With `nextNote`,
 * the row also announces the text with that value (NFR-3).
 */
export function withOptionBody(
  row: AgentsIndexEntry,
  note: string,
  nextNote?: string,
): AgentsIndexEntry {
  return {
    ...row,
    optionBody: {
      template: OPTION_TEMPLATE,
      writtenHash: optionTextHash(note),
      ...(nextNote !== undefined && { nextHash: optionTextHash(nextNote) }),
    },
  };
}

function optionTextHash(note: string): string {
  return createHash("sha256").update(optionText(note), "utf8").digest("hex");
}

/**
 * A hand-written generated agent block with one grant line (`tools: ...` or
 * `excludeTools: ...`) and its provenance warnings.
 */
export function agentBlock(grantLine: string, warnings: readonly string[], name = NAME): string {
  return [
    "---",
    `name: ${name}`,
    "description: Helps with the demo",
    grantLine,
    "systemPromptMode: replace",
    "inheritProjectContext: true",
    "inheritSkills: false",
    "advertise: true",
    "async: true",
    "provenance:",
    "  generatedBy: pi-claude-marketplace",
    "  sourcePlugin: demo",
    "  sourceAgent: helper",
    "  sourcePath: agents/helper.md",
    "  droppedFields: []",
    "  droppedTools: []",
    "  warnings:",
    ...warnings.map((warning) => `    - ${warning}`),
    "---",
    "",
  ].join("\n");
}

/** A generated block with no MCP grant, for a row whose test never reads its stored forms. */
export const PLAIN_BLOCK = agentBlock("tools: read", []);

export function adapterBlock(name = NAME): string {
  return agentBlock("tools: read,mcp:plugin_demo_stub_/echo", [ADAPTER_ASYNC], name);
}

export function builtinBlock(name = NAME): string {
  return agentBlock("tools: read,mcp:plugin_demo_stub/echo", [BUILTIN_ASYNC], name);
}

/** The stored adapter form of the agent `name`. */
function adapterForm(name: string): AgentGrantForm {
  return { frontmatter: adapterBlock(name), warnings: [ADAPTER_ASYNC], droppedTools: [] };
}

/** The stored built-in form of the agent `name`; it drops the tool of an `sse` server. */
function builtinForm(name = NAME): AgentGrantForm {
  return {
    frontmatter: builtinBlock(name),
    warnings: [BUILTIN_ASYNC, "sse server dropped"],
    droppedTools: ["mcp__plugin_demo_events__tail"],
  };
}

/** An agents-index row without its grant pair, as a release before RMV-05 could write it. */
type RawAgentsIndexRow = Omit<AgentsIndexEntry, "mcpImplementation" | "mcpForms">;

/**
 * RMV-05: the pair a stage stores for an agent whose two grant forms are the
 * same, such as an agent with no MCP grant: the adapter form held, and the
 * built-in form beside it.
 */
export function sameGrantForms(
  frontmatter: string,
  warnings: readonly string[] = [],
  droppedTools: readonly string[] = [],
): StoredGrantForms {
  const form = (): AgentGrantForm => ({
    frontmatter,
    warnings: [...warnings],
    droppedTools: [...droppedTools],
  });
  return { mcpImplementation: "adapter", mcpForms: { adapter: form(), builtin: form() } };
}

/** A row of the agent `name` with no stored forms, and the warnings and dropped tools of `form`. */
function helperRow(targetPath: string, form: AgentGrantForm, name: string): RawAgentsIndexRow {
  return {
    plugin: "demo",
    marketplace: "mp",
    sourceAgent: "helper",
    generatedName: name,
    sourcePath: "/plugins/demo/agents/helper.md",
    targetPath,
    sourceHash: "sha256:helper",
    droppedFields: [],
    droppedTools: [...form.droppedTools],
    warnings: [...form.warnings],
  };
}

/** A row that stores both forms and records `recorded` as the form its file holds. */
export function storedRow(
  targetPath: string,
  recorded: "adapter" | "builtin",
  name = NAME,
): AgentsIndexEntry {
  const adapter = adapterForm(name);
  const builtin = builtinForm(name);
  const current = recorded === "adapter" ? adapter : builtin;
  return {
    ...helperRow(targetPath, current, name),
    mcpImplementation: recorded,
    mcpForms: { adapter, builtin },
  };
}

/**
 * A row that stores only the form its file holds. A staging writes such a row
 * when the other implementation maps the agent's explicit `tools:` list to
 * nothing (AG-11).
 */
export function heldOnlyRow(
  targetPath: string,
  held: "adapter" | "builtin",
  name = NAME,
): AgentsIndexRow {
  if (held === "adapter") {
    const adapter = adapterForm(name);
    return {
      ...helperRow(targetPath, adapter, name),
      mcpImplementation: "adapter",
      mcpForms: { adapter },
    };
  }

  const builtin = builtinForm(name);
  return {
    ...helperRow(targetPath, builtin, name),
    mcpImplementation: "builtin",
    mcpForms: { builtin },
  };
}

/** `row` once it records `active` and that form's warnings and dropped tools. */
export function swappedRow(row: AgentsIndexEntry, active: "adapter" | "builtin"): AgentsIndexEntry {
  const form = row.mcpForms[active];
  assert.ok(form !== undefined);
  return {
    ...row,
    mcpImplementation: active,
    warnings: [...form.warnings],
    droppedTools: [...form.droppedTools],
  };
}

/** The block of an agent that grants the whole server `stub` through pi-mcp-adapter. */
export function wholeGrantBlock(): string {
  return agentBlock("tools: read,mcp:plugin_demo_stub_", [ADAPTER_ASYNC]);
}

/** The block of the same agent while the server runs without an entry (D-PO5-04). */
export function memoryBlock(): string {
  return agentBlock("tools: read,mcp__plugin_demo_stub_", [ADAPTER_ASYNC]);
}

/**
 * A row of an agent that grants the whole server `stub`. Its file holds the
 * memory form, because the server runs without an entry (D-PO5-04).
 */
export function memoryRow(targetPath: string): AgentsIndexRow {
  const adapter = { ...adapterForm(NAME), frontmatter: wholeGrantBlock() };
  return {
    ...helperRow(targetPath, adapter, NAME),
    mcpImplementation: "adapter",
    mcpForms: { adapter, builtin: builtinForm() },
    memoryForm: {
      ...adapter,
      frontmatter: memoryBlock(),
      agent: NAME,
      leftOut: [],
      starts: true,
    },
  };
}

/** A row written before MGRT-01: no stored forms; its file holds the adapter form. */
export function legacyRow(
  targetPath: string,
  warnings: readonly string[],
  droppedTools: readonly string[] = [],
): RawAgentsIndexRow {
  return {
    plugin: "demo",
    marketplace: "mp",
    sourceAgent: "helper",
    generatedName: NAME,
    sourcePath: "/plugins/demo/agents/helper.md",
    targetPath,
    sourceHash: "sha256:helper",
    droppedFields: [],
    droppedTools: [...droppedTools],
    warnings: [...warnings],
  };
}

/** A row whose two stored forms are the same, which no load rewrites (RMV-05). */
export function plainRow(targetPath: string): AgentsIndexRow {
  return {
    plugin: "demo",
    marketplace: "mp",
    sourceAgent: "plain",
    generatedName: "pi-claude-marketplace-demo-plain",
    sourcePath: "/plugins/demo/agents/plain.md",
    targetPath,
    sourceHash: "sha256:plain",
    droppedFields: [],
    droppedTools: [],
    warnings: [],
    ...sameGrantForms(agentBlock("tools: read", [], "pi-claude-marketplace-demo-plain")),
  };
}

export function indexPath(locations: ScopedLocations): string {
  return path.join(locations.extensionRoot, "agents-index.json");
}

export async function writeIndex(
  locations: ScopedLocations,
  agents: readonly unknown[],
): Promise<void> {
  await mkdir(locations.extensionRoot, { recursive: true });
  await writeFile(indexPath(locations), JSON.stringify({ schemaVersion: 1, agents }), "utf8");
}

export async function readIndexRows(locations: ScopedLocations): Promise<unknown> {
  const text = await readFile(indexPath(locations), "utf8");
  return (JSON.parse(text) as { agents: unknown }).agents;
}

export async function writeAgent(target: string, content: string): Promise<void> {
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, content, "utf8");
}

export function agentPath(locations: ScopedLocations, name = NAME): string {
  return path.join(locations.agentsDir, `${name}.md`);
}
