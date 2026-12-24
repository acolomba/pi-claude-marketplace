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
} from "../shared/frontmatter-repair.ts";

import { toolListEntries } from "./tool-list.ts";

/** The frontmatter and body Pi's own `parseFrontmatter` yields for a source. */
export type ParsedSkillFrontmatter = ReturnType<typeof parseFrontmatter>;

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

/** The keys of `value` and of every mapping inside it, each mapping once. */
function keysOf(value: unknown, seen: Set<unknown> = new Set<unknown>()): readonly string[] {
  if (typeof value !== "object" || value === null || seen.has(value)) {
    return [];
  }

  seen.add(value);
  return [
    ...(Array.isArray(value) ? [] : Object.keys(value)),
    ...Object.values(value).flatMap((item) => keysOf(item, seen)),
  ];
}

/** Whether `filled` has the keys of `source`, each filled as the text was. */
function keepsKeys(source: unknown, filled: unknown, fill: (text: string) => string): boolean {
  const expected = keysOf(source).map((key) => fill(key));
  return JSON.stringify(keysOf(filled)) === JSON.stringify(expected);
}

/**
 * Whether `filled` limits each tool that `source` names with no variable. A
 * filled value such as `Read #` turns the names after it into a comment.
 */
function keepsLimits(
  source: ParsedSkillFrontmatter,
  filled: ParsedSkillFrontmatter,
  fill: (text: string) => string,
): boolean {
  const limits = new Set(toolListEntries(filled.frontmatter["disallowed-tools"]));
  return toolListEntries(source.frontmatter["disallowed-tools"]).every(
    (entry) => limits.has(entry) || fill(entry) !== entry,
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
 * A filled value never adds, removes, repeats, or ends a key. When the filled
 * frontmatter does not parse, this throws Pi's parse error. When it parses to
 * other keys, closes earlier, or loses a tool limit of the source, this throws
 * a `BridgeStagingError`. Either one refuses the install.
 */
export function fillSkillSource(
  label: string,
  source: Pick<ReadableSkillSource, "content" | "quotedLines">,
  fill: (text: string) => string,
): string {
  const lines = source.content.split("\n");
  const blockEnd = lines[0]?.startsWith("---") === true ? frontmatterBlockEnd(lines) : 0;
  const filledLines = lines.map((line, index) =>
    index < blockEnd && source.quotedLines.includes(line) ? fillQuotedLine(line, fill) : fill(line),
  );
  const content = filledLines.join("\n");
  const before = parseFrontmatter(source.content);
  const after = parseFrontmatter(content);
  if (
    fenceCount(filledLines.slice(0, blockEnd)) !== fenceCount(lines.slice(0, blockEnd)) ||
    !keepsKeys(before.frontmatter, after.frontmatter, fill) ||
    !keepsLimits(before, after, fill)
  ) {
    throw new BridgeStagingError(
      `${label} cannot be staged, because a plugin option or a path that fills its frontmatter would change the frontmatter's keys or remove a tool limit`,
    );
  }

  return content;
}
