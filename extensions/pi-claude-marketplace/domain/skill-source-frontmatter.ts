// domain/skill-source-frontmatter.ts
//
// PARSE-01 / SKFM-01: the one reading of the source frontmatter of a skill or
// a command, which Claude Code reads as a skill.
//
// Discovery reads a skill's `name` to name the skill in Pi (D-SKN-01), and
// staging reads the same frontmatter to write the staged `SKILL.md`. Every
// reader of a source goes through this module, so all of them read the same
// fields (D-RG17-09).
//
// Staging then fills the variables of the source through `fillSkillSource`.
// The structure of the frontmatter comes from the author's source alone, so a
// filled value that would change it is refused (D-RG17-09). The tool limits
// and the agent of the staged file are compared with the author's by value,
// as Pi reads both, so no line of the source needs a rule of its own for them.

import { parseFrontmatter } from "../platform/pi-api.ts";
import { stripBom } from "../shared/bom.ts";
import { BridgeStagingError, StagedFrontmatterChangedError } from "../shared/errors-bridges.ts";
import {
  fillQuotedLine,
  frontmatterBlockEnd,
  repairFrontmatter,
  topLevelNodeSpan,
} from "../shared/frontmatter-repair.ts";
import { frontmatterSizeWarning } from "../shared/frontmatter-size.ts";

import { mapToolListText, toolListEntries } from "./tool-list.ts";
import { spellsTrue } from "./user-invocable.ts";

/** The frontmatter and body Pi's own `parseFrontmatter` yields for a source. */
export type ParsedSkillFrontmatter = ReturnType<typeof parseFrontmatter>;

type Frontmatter = ParsedSkillFrontmatter["frontmatter"];

const LIMIT_KEY = "disallowed-tools";
const AGENT_KEY = "agent";

/** A source whose frontmatter parses: the bytes that parse, and what they parse to. */
export interface ReadableSkillSource {
  /** The source, or its repair when only the repair parses. */
  readonly content: string;
  /** The lines of `content` whose value the repair put in quote marks. */
  readonly quotedLines: readonly string[];
  readonly parsed: ParsedSkillFrontmatter;
}

/** `text` with each lone CR as an LF. Pi and YAML read both as a line end. */
export function withoutLoneCr(text: string): string {
  return text.replaceAll(/\r(?!\n)/g, "\n");
}

/**
 * Parses the frontmatter of the skill or command source `source`, which holds
 * no byte order mark. A source with no frontmatter parses to an empty one. The
 * returned content holds no lone CR, which no line reader here splits on.
 *
 * SKFM-01 / D-RG17-09: a source that fails to parse is repaired and parsed
 * once more, so one refused value does not drop a tool limit beside it. When
 * the repair changes nothing, or its result still fails, this throws the parse
 * error of the source itself.
 */
export function parseSkillSourceFrontmatter(source: string): ReadableSkillSource {
  const content = withoutLoneCr(source);
  try {
    return { content, quotedLines: [], parsed: parseFrontmatter(content) };
  } catch (sourceError: unknown) {
    const repaired = repairFrontmatter(content, parseFrontmatter);
    if (repaired === content) {
      throw sourceError;
    }

    try {
      const parsed = parseFrontmatter(repaired);
      const sourceLines = content.split("\n");
      // The repair keeps the line count: a changed line is quoted or blanked.
      const quotedLines = repaired
        .split("\n")
        .filter((line, index) => line !== "" && line !== sourceLines[index]);
      return { content: repaired, quotedLines, parsed };
    } catch {
      // The repair left a defect, so the source's own error stands.
      throw sourceError;
    }
  }
}

/** The keys of `value`, or none when it is no mapping. */
function ownKeys(value: unknown): readonly string[] {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? Object.keys(value)
    : [];
}

/** The keys of `value` and of every mapping inside it, each mapping once. */
function keysOf(value: unknown, seen: Set<unknown> = new Set<unknown>()): readonly string[] {
  if (typeof value !== "object" || value === null || seen.has(value)) {
    return [];
  }

  seen.add(value);
  return [...ownKeys(value), ...Object.values(value).flatMap((item) => keysOf(item, seen))];
}

/** Whether two lists hold the same texts in the same order. */
function sameTexts(left: readonly string[], right: readonly string[]): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

/**
 * Whether `filled` has the top-level keys of `source`, and the keys at every
 * depth of its `hooks`, each filled as the text was. A value may change the
 * keys inside any other field, because that field stays one field.
 */
function keepsKeys(
  source: Frontmatter,
  filled: Frontmatter,
  fill: (text: string) => string,
): boolean {
  return (
    sameTexts(
      ownKeys(filled),
      ownKeys(source).map((key) => fill(key)),
    ) &&
    sameTexts(
      keysOf(filled.hooks),
      keysOf(source.hooks).map((key) => fill(key)),
    )
  );
}

/** The number of lines after the first that Pi reads as a closing fence. */
function fenceCount(lines: readonly string[]): number {
  return lines.join("\n").split(/[\r\n]---/).length - 1;
}

/**
 * D-RG5-04 / D-RG6-03: the `disallowed-tools` and the `agent` of `fields`,
 * which say what a run may do, with `change` applied to each text. Either one
 * is `undefined` when it names no tool or no agent.
 */
export function mapLimitsAndAgent(
  fields: Readonly<Record<string, unknown>>,
  change: (text: string) => string,
): Readonly<Record<string, unknown>> {
  const limits = fields[LIMIT_KEY];
  const agent = fields[AGENT_KEY];
  return {
    [LIMIT_KEY]: toolListEntries(limits).length === 0 ? undefined : mapToolListText(limits, change),
    [AGENT_KEY]: typeof agent === "string" ? change(agent) : undefined,
  };
}

/** The text of the `agent` of `fields`, with no space around it, or an empty text. */
function agentText(fields: Frontmatter): string {
  const agent = fields[AGENT_KEY];
  return typeof agent === "string" ? agent.trim() : "";
}

/**
 * Whether `staged` limits the entries of `authored`, each filled, and names
 * its agent, filled. An empty agent is no agent.
 */
function keepsLimitsAndAgent(
  staged: Frontmatter,
  authored: Frontmatter,
  fill: (text: string) => string,
): boolean {
  const limits = toolListEntries(authored[LIMIT_KEY])
    .map((entry) => fill(entry).trim())
    .filter((entry) => entry !== "");
  return (
    sameTexts(toolListEntries(staged[LIMIT_KEY]), limits) &&
    agentText(staged) === fill(agentText(authored)).trim()
  );
}

/**
 * D-RG17-09: throws a `StagedFrontmatterChangedError` unless the `staged`
 * frontmatter holds the tool limits and the agent of `authored`, each filled once. `label`
 * names the skill or command in the refusal.
 */
export function assertLimitsAndAgent(
  label: string,
  staged: Readonly<Record<string, unknown>>,
  authored: Readonly<Record<string, unknown>>,
  fill: (text: string) => string,
): void {
  if (!keepsLimitsAndAgent(staged, authored, fill)) {
    throw new StagedFrontmatterChangedError(label);
  }
}

/** Pi's frontmatter of `content`, or `undefined` when YAML refuses it. */
function readFrontmatter(content: string): Frontmatter | undefined {
  try {
    return parseFrontmatter(content).frontmatter;
  } catch {
    // The caller tries another text, or parses this one again for its error.
    return undefined;
  }
}

/** A line that takes the place of the lines `start` to `end` of a source. */
interface WrittenNode {
  readonly start: number;
  readonly end: number;
  readonly line: string;
}

/** For each value of `values` whose key `lines` show, its node as one line of JSON. */
function writtenNodes(lines: readonly string[], values: Frontmatter): readonly WrittenNode[] {
  return Object.entries(values).flatMap(([key, value]) => {
    const span = value === undefined ? undefined : topLevelNodeSpan(lines, key);
    return span === undefined ? [] : [{ ...span, line: `${key}: ${JSON.stringify(value)}` }];
  });
}

/** `lines` with each of `nodes` written on its first line and its other lines empty. */
function withNodes(lines: readonly string[], nodes: readonly WrittenNode[]): readonly string[] {
  const written = [...lines];
  for (const { start, end, line } of nodes) {
    written.fill("", start, end + 1);
    written[start] = line;
  }

  return written;
}

const DISABLE_MODEL = "disable-model-invocation";
/** Pi hides a skill from the model only for a boolean true. */
function skillFieldValue(key: string, raw: unknown): unknown {
  return key === DISABLE_MODEL && spellsTrue(raw) ? true : raw;
}

function writtenField(key: string, raw: unknown): string {
  try {
    return JSON.stringify(skillFieldValue(key, raw));
  } catch (cause: unknown) {
    throw new BridgeStagingError(`Cannot write the YAML alias in the skill field "${key}".`, {
      cause,
    });
  }
}

/** When a replacement would lose an anchor, write each parsed field independently. */
function resolvedSkillBlock(fields: Frontmatter, lines: readonly string[]): string {
  const written = Object.entries(fields).map(
    ([key, raw]) => `${JSON.stringify(key)}: ${writtenField(key, raw)}`,
  );
  return ["---", ...written, ...lines.slice(frontmatterBlockEnd(lines))].join("\n");
}

/** A field the skill writer replaces may provide an anchor to any other field. */
function rewritesAnchor(lines: readonly string[], fields: Frontmatter): boolean {
  const header = lines.slice(1, frontmatterBlockEnd(lines)).join("\n");
  if (!header.includes("*") || !header.includes("&")) {
    return false;
  }

  return ["name", "description", "pi-claude-marketplace", DISABLE_MODEL].some((key) => {
    if (!Object.hasOwn(fields, key)) {
      return false;
    }

    const span = topLevelNodeSpan(lines, key);
    return (
      span === undefined ||
      lines
        .slice(span.start, span.end + 1)
        .join("\n")
        .includes("&")
    );
  });
}

/** Resolve aliases before a skill loses an anchor. Keep every unaffected line as written. */
export function resolveSkillRunFields(source: ReadableSkillSource): string {
  const { content, parsed } = source;
  const fields = parsed.frontmatter;
  const lines = content.split("\n");
  if (rewritesAnchor(lines, fields)) {
    return resolvedSkillBlock(fields, lines);
  }

  const raw = fields[DISABLE_MODEL];
  if (!spellsTrue(raw) || raw === true) {
    return content;
  }

  const span = topLevelNodeSpan(lines, DISABLE_MODEL);
  return span === undefined
    ? resolvedSkillBlock(fields, lines)
    : withNodes(lines, [{ ...span, line: `${DISABLE_MODEL}: true` }]).join("\n");
}

/**
 * A malformed leading block can expose a second header to CMD-01. Check each
 * block before parsing it and stop at the first accepted one, so a large body
 * that merely looks like frontmatter never disqualifies a valid command.
 */
export function commandSizeWarning(source: string, file: string): string | undefined {
  let text = stripBom(source);
  let parse: (content: string) => unknown = parseSkillSourceFrontmatter;
  for (;;) {
    const warning = frontmatterSizeWarning(text, file);
    if (warning !== undefined || !text.startsWith("---")) {
      return warning;
    }

    const normalized = text.replaceAll("\r\n", "\n").replaceAll("\r", "\n");
    const close = normalized.indexOf("\n---", 3);
    const after = normalized.indexOf("\n", close + 1);
    if (close === -1 || after === -1 || !normalized.startsWith("---", after + 1)) {
      return undefined;
    }

    try {
      parse(text);
      return undefined;
    } catch {
      text = normalized.slice(after + 1);
      parse = parseFrontmatter;
    }
  }
}

/**
 * `lines` as they are, with one of `nodes` written, and with all of them
 * written. The first reading that holds keeps the most of the author's lines.
 */
function variants(
  lines: readonly string[],
  nodes: readonly WrittenNode[],
): readonly (readonly string[])[] {
  return [[], ...nodes.map((node) => [node]), nodes].map((written) => withNodes(lines, written));
}

/**
 * D-RG17-09 / T-03-01: the text of the readable `source` with `fill` applied
 * once to each line of its frontmatter and its body. The value of each of its
 * `quotedLines` is filled and then quoted, and every other line is filled as
 * text. `label` names the skill or command in the refusal.
 *
 * The result limits the tools and names the agent of `authored`, each filled.
 * When Pi would read others in the filled text, the value of `authored` is
 * filled and written in place of the field's own lines as one line of JSON,
 * which YAML reads back as the same value. A field keeps its lines when it
 * can, because another field can use an anchor in them.
 *
 * A filled value never adds, removes, repeats, or ends a key. When no variant
 * holds, this throws a `StagedFrontmatterChangedError`, which refuses the
 * install. Its cause is Pi's parse error of the filled text, if any. A source
 * that does not parse on its own throws Pi's parse error as it is.
 */
export function fillSkillSource(
  label: string,
  source: Pick<ReadableSkillSource, "content" | "quotedLines">,
  authored: Readonly<Record<string, unknown>>,
  fill: (text: string) => string,
): string {
  const lines = source.content.split("\n");
  const blockEnd = lines[0]?.startsWith("---") === true ? frontmatterBlockEnd(lines) : 0;
  // A line that install wrote can hold the anchor that a limit or the agent
  // used, so the keys are read with those two fields written out if need be.
  const before =
    variants(
      lines,
      writtenNodes(
        lines,
        mapLimitsAndAgent(authored, (text) => text),
      ),
    )
      .map((variant) => readFrontmatter(variant.join("\n")))
      .find((fields) => fields !== undefined) ?? parseFrontmatter(source.content).frontmatter;
  const filledLines = lines.map((line, index) =>
    index < blockEnd && source.quotedLines.includes(line) ? fillQuotedLine(line, fill) : fill(line),
  );
  const nodes = writtenNodes(lines, mapLimitsAndAgent(authored, fill));
  const holds = (candidate: readonly string[]): boolean => {
    const after = readFrontmatter(candidate.join("\n"));
    return (
      after !== undefined &&
      fenceCount(candidate.slice(0, blockEnd)) === fenceCount(lines.slice(0, blockEnd)) &&
      keepsKeys(before, after, fill) &&
      keepsLimitsAndAgent(after, authored, fill)
    );
  };

  const staged = variants(filledLines, nodes).find((candidate) => holds(candidate));
  if (staged === undefined) {
    try {
      parseFrontmatter(filledLines.join("\n"));
    } catch (cause) {
      throw new StagedFrontmatterChangedError(label, { cause });
    }

    throw new StagedFrontmatterChangedError(label);
  }

  return staged.join("\n");
}
