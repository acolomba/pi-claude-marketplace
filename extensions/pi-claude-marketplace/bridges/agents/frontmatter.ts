// bridges/agents/frontmatter.ts
//
// Owns the input + output sides of pi-subagents' frontmatter format.
// The ownership marker comes from ./marker.ts so the writer and detector
// share the same current-format signature.
//
// On the OUTPUT side, this module is the only place in the extension that
// decides how generated agent files are assembled: which values become a
// block or get quoted, which provenance values get newline-normalized, and
// what the deterministic field order looks like. convertAgent does the field
// mapping but delegates the final byte assembly here.
//
// On the INPUT side, readAgentFrontmatter reads a source agent as YAML through
// Pi's parseFrontmatter, as Claude Code reads it (D-PG7-01). A quoted value
// loses its quote marks, a comment after a value is not part of it, and a YAML
// list arrives as its items joined with a comma. When the first parse fails,
// the shared repair quotes the one-line values YAML refuses and the block is
// parsed once more, with only the last copy of a repeated key (D-PG7-19);
// when that fails too, the agent has no fields (D-PG7-02, D-PG7-04). Every
// value reaches the converter as a string (D-PG7-05).
//
// AG-6 contract: a colon in an unquoted description makes YAML refuse the
// block, and the repair quotes that value, so the author's text survives.
// AG-8 contract: no line of a free-text value may start a key or close the
// frontmatter under pi-subagents' line-based reader. A multi-line description
// is written as a `|-` literal block whose lines carry a fixed two-space
// indent, so none of them sits at column 0, where that reader looks for a
// key and for the closing `---` (D-PG7-06). The workflow engine reads the
// same file as YAML, so a one-line description that is not plain YAML text
// is written as the same block, which both readers take literally (D-PG7-18).
// provenanceScalar collapses the line breaks of a provenance value and quotes
// a value that YAML would not read as its own text.

import { withoutLoneCr } from "../../domain/skill-source-frontmatter.ts";
import { parseFrontmatter } from "../../platform/pi-api.ts";
import { stripBom } from "../../shared/bom.ts";
import { errorMessage } from "../../shared/errors.ts";
import {
  emitSafeDoubleQuotedScalar,
  extractBodyAfterFrontmatter,
  repairFrontmatter,
} from "../../shared/frontmatter-repair.ts";
import { showHiddenCharacters } from "../../shared/hidden-characters.ts";
import { setOwn } from "../../shared/own-key.ts";
import { redactCredentials } from "../../shared/redact-credentials.ts";

import { GENERATED_AGENT_MARKER } from "./marker.ts";

import type { RawAgentFrontmatter } from "./types.ts";

/**
 * D-PG7-18: the plain values YAML does not read as their text: one that starts
 * with an indicator (a quote, a flow collection, a block header, a tag, an
 * anchor, an alias, a directive, or a reserved one), one with a colon before a
 * space or at its end, and one with a comment after a space. Such a value is
 * never parsed, so no tag or anchor reaches the YAML reader and its warnings.
 */
const YAML_UNSAFE_PLAIN = /(?:^[-?:,[\]{}#&*!|>'"%@`])|(?::(?:\s|$))|(?:\s#)/u;

/**
 * D-PG7-18: whether YAML reads `description: <value>`, or any other one-line
 * plain value, as exactly `value`. A plain value keeps no blank at either end,
 * so a value with one fails first: YAML skips the blanks after the colon and
 * would meet an indicator, such as the `-` of ` - x`. Besides the unsafe
 * forms, a value that YAML reads as a number, a boolean, or null fails. The
 * value holds no line break, and with no blank at its start the unsafe forms
 * are the ones that make YAML throw, so the parse does not throw.
 */
function readsAsPlainYamlText(value: string): boolean {
  return (
    value === value.trim() &&
    !YAML_UNSAFE_PLAIN.test(value) &&
    parseFrontmatter(`---\ndescription: ${value}\n---\n`).frontmatter.description === value
  );
}

/**
 * The line breaks pi-subagents' key pattern does not match inside a one-line
 * value: a value that holds one of them must not stay on the key line, or the
 * key line fails to match and the key is lost.
 */
const DESCRIPTION_LINE_BREAK = /\r\n|[\r\n\u2028\u2029]/u;

/**
 * D-PG7-06 / AG-8: the description line or lines. A one-line value that YAML
 * reads as its own text sits on the key line. Any other value is a `|-`
 * literal block, the one header form pi-subagents reads besides `|`: each
 * empty line stays empty and every other line gets two spaces in front, so no
 * line starts at column 0, where pi-subagents looks for a key and for the
 * closing `---`. No escape is written, because pi-subagents would show the
 * backslashes to the model, and both readers take the block literally, quote
 * marks and colons included (D-PG7-18).
 */
function descriptionLines(value: string): string[] {
  const parts = value.split(DESCRIPTION_LINE_BREAK);
  if (parts.length === 1 && readsAsPlainYamlText(value)) {
    return [`description: ${value}`];
  }

  return ["description: |-", ...parts.map((part) => (part === "" ? "" : `  ${part}`))];
}

/**
 * Control characters and line terminators, which no stored key and no
 * provenance value may hold (T-07-05). Pi's YAML reader turns a lone CR into a
 * line feed, so a CR left in a provenance value would start a new key there.
 */
const UNSAFE_KEY_CHARACTER = /[\p{Cc}\u2028\u2029]/gu;

/**
 * T-07-05: a free-text provenance value as one YAML scalar. A CRLF pair and
 * every other unsafe character become one space each, so no line of the value
 * can start a key. A value that YAML would not read as its own text, such as
 * `'Bash`, `@Grep`, or `a: b: c`, is double-quoted, because the workflow
 * engine parses the whole block with Pi's YAML reader and drops every field
 * of an agent whose block fails. pi-subagents skips the indented provenance
 * lines, so the quotes never reach it. Provenance values are informational
 * only.
 */
function provenanceScalar(value: string): string {
  const oneLine = value.replaceAll("\r\n", " ").replaceAll(UNSAFE_KEY_CHARACTER, " ");
  return readsAsPlainYamlText(oneLine) ? oneLine : emitSafeDoubleQuotedScalar(oneLine);
}

/**
 * T-07-05: a top-level `name:` or `aliases:` value. A name holds no control
 * character (`assertSafeName`), and one that YAML would not read as its own
 * text, such as `demo:Reviewer: code`, is double-quoted, so the workflow
 * engine still reads the block. pi-subagents strips one pair of quote marks
 * and unescapes nothing, so both readers get the same text. A name that also
 * holds `"` or `\` stays bare, because no quoted form reads the same in both.
 */
function nameScalar(value: string): string {
  return readsAsPlainYamlText(value) || /["\\]/.test(value) ? value : `"${value}"`;
}

export interface ParsedFrontmatter {
  readonly raw: RawAgentFrontmatter;
  readonly body: string;
  /**
   * D-PG7-04: why `raw` holds no field. Pi's message for the block, or for
   * the repaired block when the repair changed it, when neither parsed, or
   * `NOT_A_MAPPING` when the block parsed to text or to a list.
   */
  readonly parseError?: string;
}

type PiParsedFrontmatter = ReturnType<typeof parseFrontmatter>;

/**
 * D-PG7-01: parse first, as Claude Code does, so a comment after a value is
 * stripped; repair and parse again only when that parse throws. Pi strips one
 * byte-order mark itself, so the first parse gets the text as read: a second
 * strip would turn a doubled mark into a fence (T-FMBOM-02). The repair's
 * fence match is anchored, so it gets the text with one mark stripped. When
 * the repaired text fails too, its message names a defect the repair left,
 * at the same line as in the source.
 */
function parseSource(
  text: string,
): { readonly parsed: PiParsedFrontmatter } | { readonly parseError: string } {
  try {
    return { parsed: parseFrontmatter(text) };
  } catch (error: unknown) {
    const unmarked = stripBom(text);
    const repaired = repairFrontmatter(unmarked, parseFrontmatter);
    if (repaired === unmarked) {
      return { parseError: errorMessage(error) };
    }

    try {
      return { parsed: parseFrontmatter(repaired) };
    } catch (repairedError: unknown) {
      return { parseError: errorMessage(repairedError) };
    }
  }
}

/**
 * D-PG7-05 as extended: one YAML value as the converter's string. A scalar is
 * its text, null is the empty string, a
 * sequence is its items joined with a comma, and a mapping is the empty
 * string.
 */
function fieldValue(value: unknown): string {
  if (typeof value === "string") {
    return value;
  }

  if (typeof value === "boolean" || typeof value === "number") {
    return String(value);
  }

  return Array.isArray(value) ? value.map((item: unknown) => fieldValue(item)).join(",") : "";
}

/**
 * D-PG7-04: the reason the note gives for a block that parses to text or to a
 * list, which holds no keys, so the agent loads with no fields.
 */
const NOT_A_MAPPING = "the frontmatter is not a mapping of keys";

function isMapping(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function experimentalCacheTtl(value: unknown): string {
  return isMapping(value) && typeof value.cacheTtl === "string" ? value.cacheTtl : "";
}

/**
 * D-PG7-05: the fields of a parsed mapping. Each key is copied with `setOwn`,
 * so a `__proto__` key stays data and reparents nothing (T-07-03).
 */
function rawFields(frontmatter: Readonly<Record<string, unknown>>): RawAgentFrontmatter {
  const raw: Record<string, string> = {};
  for (const [key, value] of Object.entries(frontmatter)) {
    // Flattening [worktree] to a string would request isolation for a malformed field.
    if (key === "isolation" && typeof value !== "string") {
      setOwn(raw, key, "");
      continue;
    }

    setOwn(
      raw,
      key.replaceAll(UNSAFE_KEY_CHARACTER, " "),
      key === "experimental" ? experimentalCacheTtl(value) : fieldValue(value),
    );
  }

  return raw;
}

/**
 * PG-AGENT-05 / D-PG7-01: read a source agent's frontmatter as YAML. The body
 * is the text after the closing fence. A block that does not parse after the
 * repair gives no fields, the text after its closing fence as body, and the
 * parser's message as `parseError` (D-PG7-04). So does a block that
 * parses to text or to a list, with its own reason, so losing every field is
 * never silent.
 */
export function readAgentFrontmatter(rawText: string): ParsedFrontmatter {
  const text = withoutLoneCr(rawText);
  const source = parseSource(text);
  if ("parseError" in source) {
    return {
      raw: {},
      body: extractBodyAfterFrontmatter(stripBom(text)),
      parseError: source.parseError,
    };
  }

  const { frontmatter } = source.parsed;
  const body = normalizeBody(source.parsed.body);
  return isMapping(frontmatter)
    ? { raw: rawFields(frontmatter), body }
    : { raw: {}, body, parseError: NOT_A_MAPPING };
}

/**
 * Normalize the body to begin with at most a single leading newline so the
 * generated file's blank-line-before-body is deterministic.
 */
function normalizeBody(body: string): string {
  return body.replace(/^\r?\n+/, "\n");
}

/**
 * #179: the tool grant of a generated agent -- an allowlist, an exclude
 * list, or both.
 *
 * An explicit empty list gives the agent no tools. An absent list leaves
 * pi-subagents free to choose its defaults.
 * `excludeTools` (the Pi mapping of source `disallowedTools:`, non-empty
 * when present) narrows either one: pi-subagents applies it after it
 * resolves an explicit list, so beside `tools` it removes one tool of a
 * granted MCP server (D-PG7-12, PG-AGENT-09).
 *
 * D-PG7-09: `allowNestedSubagents: true` lets the child of an agent with no
 * allowlist start subagents, as an agent with every tool has `Agent` in
 * Claude Code. Only the omitted arm takes it: beside an explicit list it
 * would grant nesting to a list that has no `Agent`.
 */
export type GeneratedToolsFields =
  | {
      readonly tools: readonly string[];
      readonly unknownTools?: string;
      readonly excludeTools?: readonly [string, ...string[]];
      readonly allowNestedSubagents?: never;
    }
  | {
      readonly tools?: never;
      readonly deniedMcpServers?: readonly string[];
      readonly excludeTools?: readonly [string, ...string[]];
      readonly allowNestedSubagents?: true;
    };

/**
 * D-RG15-01: pi-subagents' memory field. `path` is relative to the memory
 * folder of the scope: `.pi/agent-memory/` of the project, or `agent-memory/`
 * of Pi's agent folder. It comes from `agentMemoryPath`, so it needs no quotes.
 */
export interface GeneratedMemoryField {
  readonly scope: "project" | "user";
  readonly path: string;
}

/** A foreign skill alias or the staged header that follows a group of aliases. */
export type QualifiedSkillEntry = string | { readonly before: string };

/**
 * Structured frontmatter fields for a generated agent. Identifiers
 * (name, model, tools, thinking, skills) are drawn from validated enums or
 * assertSafeName-checked tokens; only `description` is free text and goes
 * through descriptionLines. The tools/excludeTools pair comes from
 * GeneratedToolsFields: `tools` only when the source lists tools, and
 * `excludeTools` with or without it (D-PG7-12).
 */
export type GeneratedFrontmatterFields = {
  readonly name: string;
  readonly description: string;
  readonly aliases?: readonly string[];
  readonly model?: string;
  readonly thinking?: string;
  readonly skills: readonly string[];
  readonly inheritSkills: boolean;
  readonly omitClaudeMd?: boolean;
  /**
   * D-CF4-05: pi-subagents' launch default, `true` for a background run and
   * `false` for a foreground one. Absent leaves pi-subagents' own default.
   */
  readonly async?: boolean;
  readonly claudeWorktree?: true;
  readonly memory?: GeneratedMemoryField;
  readonly qualifiedSkills?: readonly QualifiedSkillEntry[];
  readonly numericEffort?: true;
  readonly maxTurns?: number;
  readonly autoCompactWindow?: number;
  readonly cacheTtl?: "5m" | "1h";
} & GeneratedToolsFields;

/**
 * Provenance fields rendered under a single `provenance` frontmatter
 * mapping; free-text values are newline-normalized so a multi-line value
 * cannot inject a bogus frontmatter key into pi-subagents' line-based
 * parser, and quoted when YAML would not read them as their text.
 */
export interface GeneratedProvenanceFields {
  readonly pluginName: string;
  readonly sourceName: string;
  readonly sourcePath: string;
  readonly originalModel?: string;
  readonly droppedFields: readonly string[];
  readonly droppedTools: readonly string[];
  readonly warnings: readonly string[];
}

/**
 * Assemble the generated agent file.
 *
 * The frontmatter MUST be the first thing in the file: pi-subagents'
 * parser only honors frontmatter when the file starts with `---`.
 * Provenance is folded under a single `provenance` mapping (T-d8i-01):
 * `provenance:` parses as an unknown key with an empty value, and its
 * indented member keys and list items are skipped by pi-subagents'
 * `^([\w-]+):` key regex, so none of it reaches the child subagent's
 * system prompt (which is the file body, verbatim). The
 * GENERATED_AGENT_MARKER substring still appears in the file -- as the
 * `generatedBy` line's content -- for isOwnedAgentFile safety checks
 * before overwrite/delete.
 *
 *   <generated frontmatter, including provenance>\n  (ends "---\n")
 *   <body>
 *
 * AG-8 / D-84-04 / T-d8i-01 deterministic field order: name, description,
 * aliases (only when non-empty), model, tools (only when an explicit
 * allowlist exists), excludeTools
 * (only when disallowed names mapped: without tools #179, or beside tools
 * for a per-tool MCP deny, D-PG7-12, PG-AGENT-09),
 * allowNestedSubagents (only when tools is absent and no deny of Agent or
 * Task, D-PG7-09), thinking,
 * skills, skillPath (only when skills is
 * non-empty), systemPromptMode, inheritProjectContext, inheritGlobalContext, inheritSkills,
 * async (only when set; the converter sets only `true`, D-PG3-01,
 * D-CF6-10), memory (only when set, with its scope and path, D-RG15-01), then
 * the `provenance` mapping (generatedBy, sourcePlugin, sourceAgent,
 * sourcePath, originalModel [only when defined], droppedFields,
 * droppedTools, warnings -- each list field inline `[]` when empty or a
 * `    - item` block when non-empty).
 */
export function emitGeneratedAgentFile(input: {
  frontmatter: GeneratedFrontmatterFields;
  provenance: GeneratedProvenanceFields;
  body: string;
}): string {
  const { body } = input;

  // Body: ensure exactly one leading blank line and a trailing newline so
  // the generated file has deterministic separators around the frontmatter
  // and the body.
  const bodyWithLeadingBlank = body.startsWith("\n") ? body : "\n" + body;
  const bodyFinal = bodyWithLeadingBlank.endsWith("\n")
    ? bodyWithLeadingBlank
    : bodyWithLeadingBlank + "\n";

  return emitGeneratedAgentFrontmatter(input) + bodyFinal;
}

function pushChildSettings(lines: string[], frontmatter: GeneratedFrontmatterFields): void {
  for (const field of [
    "maxTurns",
    "autoCompactWindow",
    "cacheTtl",
    "numericEffort",
    "claudeWorktree",
  ] as const) {
    const value = frontmatter[field];
    if (value !== undefined) {
      lines.push(`${field}: ${String(value)}`);
    }
  }

  if (frontmatter.qualifiedSkills !== undefined) {
    lines.push(`qualifiedSkills: ${JSON.stringify(frontmatter.qualifiedSkills)}`);
  }
}

// The empty string is an empty list for both YAML and pi-subagents.
function toolLines(frontmatter: GeneratedToolsFields): string[] {
  const lines: string[] = [];
  if (frontmatter.tools !== undefined) {
    lines.push(`tools: ${frontmatter.tools.length === 0 ? '""' : frontmatter.tools.join(",")}`);
    if (frontmatter.unknownTools !== undefined) {
      lines.push(`unknownTools: ${provenanceScalar(frontmatter.unknownTools)}`);
    }
  } else if (frontmatter.deniedMcpServers !== undefined) {
    lines.push(`deniedMcpServers: ${provenanceScalar(frontmatter.deniedMcpServers.join(","))}`);
  }

  if (frontmatter.excludeTools !== undefined) {
    lines.push(`excludeTools: ${frontmatter.excludeTools.join(",")}`);
  }

  if (frontmatter.allowNestedSubagents !== undefined) {
    lines.push("allowNestedSubagents: true");
  }

  return lines;
}

/**
 * MGRT-01 / D-MB-03: the frontmatter block of the file `emitGeneratedAgentFile`
 * writes, from the opening `---` line through the closing `---` line and its
 * newline. The provenance, with its warnings and dropped tools, sits inside
 * the block, so two grant forms of one agent differ only here and the stage
 * can record each form's block without searching the file text, whose body
 * may hold a `---` line of its own.
 */
export function emitGeneratedAgentFrontmatter(input: {
  frontmatter: GeneratedFrontmatterFields;
  provenance: GeneratedProvenanceFields;
}): string {
  const { frontmatter, provenance } = input;

  // D-CPL14-02: omitClaudeMd controls both sets of instructions.
  // inheritSkills is derived from the source agent's Skill tool declaration
  // (AGSK-05, D-83-01).
  const lines: string[] = [
    `name: ${nameScalar(frontmatter.name)}`,
    ...descriptionLines(frontmatter.description),
  ];
  if (frontmatter.aliases !== undefined && frontmatter.aliases.length > 0) {
    // AG-1a: the file's own basename, which is the name this bridge declared
    // before the agentType split. pi-subagents resolves an alias to the same
    // agent, so a session that already addresses the flat name keeps working.
    lines.push(`aliases: ${nameScalar(frontmatter.aliases.join(","))}`);
  }

  if (frontmatter.model !== undefined) {
    lines.push(`model: ${frontmatter.model}`);
  }

  lines.push(...toolLines(frontmatter));

  if (frontmatter.thinking !== undefined) {
    lines.push(`thinking: ${frontmatter.thinking}`);
  }

  if (frontmatter.skills.length > 0) {
    // D-84-04: skillPath is a fixed, agent-local search root so pi-subagents
    // resolves the emitted skill names against the bridged skills directory
    // instead of only its own scan roots (pi-subagents PR #470).
    lines.push(
      `skills: ${frontmatter.skills.join(",")}`,
      "skillPath: ../pi-claude-marketplace/resources/skills",
    );
  }

  lines.push(
    "systemPromptMode: replace",
    `inheritProjectContext: ${frontmatter.omitClaudeMd ? "false" : "true"}`,
    `inheritGlobalContext: ${frontmatter.omitClaudeMd ? "false" : "true"}`,
    `inheritSkills: ${frontmatter.inheritSkills ? "true" : "false"}`,
  );
  if (frontmatter.async !== undefined) {
    lines.push(`async: ${frontmatter.async ? "true" : "false"}`);
  }

  if (frontmatter.memory !== undefined) {
    lines.push(
      "memory:",
      `  scope: ${frontmatter.memory.scope}`,
      `  path: ${frontmatter.memory.path}`,
    );
  }

  pushChildSettings(lines, frontmatter);

  // T-d8i-01: provenance folded under a single `provenance` mapping,
  // appended after async and memory, inside the frontmatter -- so pi-subagents'
  // parser stores-and-ignores it and the child subagent's system prompt (the
  // body, verbatim) never sees it. The nested keys and list items carry
  // leading whitespace, so pi-subagents' `^([\w-]+):` key regex skips them
  // entirely. GENERATED_AGENT_MARKER is exactly the emitted `generatedBy`
  // line's content, so isOwnedAgentFile's whole-file substring check still
  // matches. Free-text values are newline-normalized (T-d8i-02) so a
  // multi-line value can't inject a bogus key into the line-based parser,
  // and quoted when YAML would not read them as their text (T-07-05).
  const provenanceLines: string[] = [
    "provenance:",
    `  ${GENERATED_AGENT_MARKER}`,
    `  sourcePlugin: ${provenanceScalar(provenance.pluginName)}`,
    `  sourceAgent: ${provenanceScalar(provenance.sourceName)}`,
    `  sourcePath: ${provenanceScalar(provenance.sourcePath)}`,
  ];
  if (provenance.originalModel !== undefined) {
    provenanceLines.push(`  originalModel: ${provenanceScalar(provenance.originalModel)}`);
  }

  pushProvenanceList(provenanceLines, "droppedFields", provenance.droppedFields);
  pushProvenanceList(provenanceLines, "droppedTools", provenance.droppedTools);
  pushProvenanceList(provenanceLines, "warnings", provenance.warnings);
  lines.push(...provenanceLines);
  return "---\n" + lines.join("\n") + "\n---\n";
}

/** Names the tools that prevent an installed agent from starting. */
export function agentToolRefusal(
  agent: string,
  { unknownTools }: Readonly<Record<string, unknown>>,
): string | undefined {
  if (typeof unknownTools !== "string") {
    return undefined;
  }

  return showHiddenCharacters(
    redactCredentials(`Agent "${agent}" cannot start. Unknown tools: ${unknownTools}.`),
  );
}

/** The parts of a generated block that say which tools the agent gets. */
export interface GeneratedAgentGrants {
  /** The declared name, such as `demo:runner`. */
  readonly name: string;
  /** The entries of the tools list; absent for an agent without one. */
  readonly tools: readonly string[] | undefined;
  readonly excludeTools: readonly string[];
}

// The top-level lines of a generated block, up to its provenance. A text that
// is no generated block gives none.
function topLevelLines(lines: readonly string[]): readonly string[] {
  return lines.slice(0, Math.max(lines.indexOf("provenance:"), 0));
}

/**
 * D-PO5-04: the grants of a block that `emitGeneratedAgentFrontmatter` wrote,
 * read as pi-subagents reads them: from the lines that start with their key,
 * with one pair of quote marks taken off a name. Each other text of the block
 * is indented, so no line of it reads as a key. Pi's YAML reader is not used,
 * because a name that holds a quote mark can make it refuse the whole block
 * (`nameScalar`).
 */
export function readGeneratedAgentGrants(block: string): GeneratedAgentGrants {
  const lines = topLevelLines(block.split("\n"));
  const valueOf = (key: string): string | undefined =>
    lines.find((line) => line.startsWith(`${key}: `))?.slice(key.length + 2);
  return {
    name: (valueOf("name") ?? "").replace(/^"(.*)"$/u, "$1"),
    tools: valueOf("tools") === '""' ? [] : valueOf("tools")?.split(","),
    excludeTools: valueOf("excludeTools")?.split(",") ?? [],
  };
}

/**
 * D-PO5-04: the generated block `block` with `tools` as its tools list and
 * `warnings` added to the end of its warnings. Every other byte stays, because a
 * stored block can come from another release, which `emitGeneratedAgentFrontmatter`
 * would write in another way. The block must hold a tools list.
 */
export function withGeneratedAgentGrants(
  block: string,
  tools: readonly string[],
  warnings: readonly string[],
): string {
  const lines = block.split("\n");
  const toolsLine = topLevelLines(lines).findIndex((line) => line.startsWith("tools: "));
  const end = lines.lastIndexOf("---");
  const changed = [
    ...lines.slice(0, toolsLine),
    `tools: ${tools.join(",")}`,
    ...lines.slice(toolsLine + 1, end),
  ];
  // The warnings are the last list of a block, and an empty one is one line.
  if (warnings.length > 0 && changed.at(-1) === "  warnings: []") {
    changed.splice(-1, 1, "  warnings:");
  }

  pushProvenanceItems(changed, warnings);
  return [...changed, ...lines.slice(end)].join("\n");
}

/**
 * Append a provenance list field to the `provenance` mapping. An empty list
 * renders inline as `  <key>: []`; a non-empty list renders as a YAML block
 * list -- `  <key>:` then one `    - <item>` line per item, through
 * provenanceScalar. The nested indentation keeps every line out of pi-subagents'
 * top-level `^([\w-]+):` key match, so none of it reaches the child prompt.
 */
function pushProvenanceList(lines: string[], key: string, values: readonly string[]): void {
  if (values.length === 0) {
    lines.push(`  ${key}: []`);
    return;
  }

  lines.push(`  ${key}:`);
  pushProvenanceItems(lines, values);
}

function pushProvenanceItems(lines: string[], values: readonly string[]): void {
  for (const value of values) {
    lines.push(`    - ${provenanceScalar(value)}`);
  }
}
