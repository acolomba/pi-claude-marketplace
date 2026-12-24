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
// filled value that would change it is refused (D-RG17-09).

import { parseFrontmatter } from "../platform/pi-api.ts";
import { BridgeStagingError } from "../shared/errors-bridges.ts";
import {
  fillQuotedLine,
  frontmatterBlockEnd,
  repairFrontmatter,
  topLevelNodeSpan,
} from "../shared/frontmatter-repair.ts";

import { mapToolListText, toolListEntries } from "./tool-list.ts";

/** The frontmatter and body Pi's own `parseFrontmatter` yields for a source. */
export type ParsedSkillFrontmatter = ReturnType<typeof parseFrontmatter>;

type Frontmatter = ParsedSkillFrontmatter["frontmatter"];

const LIMIT_KEY = "disallowed-tools";

/** A source whose frontmatter parses: the bytes that parse, and what they parse to. */
export interface ReadableSkillSource {
  /** The source, or its repair when only the repair parses. */
  readonly content: string;
  /** The lines of `content` whose value the repair put in quote marks. */
  readonly quotedLines: readonly string[];
  readonly parsed: ParsedSkillFrontmatter;
}

/**
 * Parses the frontmatter of the skill or command source `content`, which holds
 * no byte order mark. A source with no frontmatter parses to an empty one.
 *
 * SKFM-01 / D-RG17-09: a source that fails to parse is repaired and parsed
 * once more, so one refused value does not drop a tool limit beside it. When
 * the repair changes nothing, or its result still fails, this throws the parse
 * error of the source itself.
 */
export function parseSkillSourceFrontmatter(content: string): ReadableSkillSource {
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
 * D-RG17-09 / T-03-01: the text of the readable `source` with `fill` applied
 * once to each line of its frontmatter and its body. The value of each of its
 * `quotedLines` is filled and then quoted, and every other line is filled as
 * text. `label` names the skill or command in the refusal.
 *
 * `limit` is the `disallowed-tools` value that the author wrote, as Pi parses
 * it. A caller that rewrote names in `source` passes it, and otherwise the
 * value of `source` counts. When a filled value or that rewrite changes one of
 * its entries, the node is written again from `limit` as one line of JSON,
 * which YAML reads back as the same value. Any other node keeps its lines.
 *
 * A filled value never adds, removes, repeats, or ends a key. When the filled
 * frontmatter does not parse, this throws Pi's parse error. When it parses to
 * other keys, closes earlier, or limits other tools than the entries of `limit`,
 * each filled, this throws a `BridgeStagingError`. Either one refuses the
 * install.
 */
export function fillSkillSource(
  label: string,
  source: Pick<ReadableSkillSource, "content" | "quotedLines">,
  fill: (text: string) => string,
  limit?: unknown,
): string {
  const lines = source.content.split("\n");
  const blockEnd = lines[0]?.startsWith("---") === true ? frontmatterBlockEnd(lines) : 0;
  const before = parseFrontmatter(source.content).frontmatter;
  const authored = limit ?? before[LIMIT_KEY];
  const limits = toolListEntries(authored)
    .map((entry) => fill(entry).trim())
    .filter((entry) => entry !== "");
  const node = sameTexts(toolListEntries(before[LIMIT_KEY]), limits)
    ? undefined
    : topLevelNodeSpan(lines, LIMIT_KEY);
  const filledLines = lines.map((line, index) => {
    if (index === node?.start) {
      return `${LIMIT_KEY}: ${JSON.stringify(mapToolListText(authored, fill))}`;
    }

    if (node !== undefined && index > node.start && index <= node.end) {
      return "";
    }

    return index < blockEnd && source.quotedLines.includes(line)
      ? fillQuotedLine(line, fill)
      : fill(line);
  });
  const content = filledLines.join("\n");
  const after = parseFrontmatter(content).frontmatter;
  if (
    fenceCount(filledLines.slice(0, blockEnd)) !== fenceCount(lines.slice(0, blockEnd)) ||
    !keepsKeys(before, after, fill) ||
    !sameTexts(toolListEntries(after[LIMIT_KEY]), limits)
  ) {
    throw new BridgeStagingError(
      `${label} cannot be staged, because writing plugin options, paths and names into its frontmatter would change its keys or its tool limits`,
    );
  }

  return content;
}
