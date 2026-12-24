// domain/skill-source-frontmatter.ts
//
// PARSE-01 / SKFM-01: the one reading of the source frontmatter of a skill or
// a command, which Claude Code reads as a skill.
//
// Discovery reads a skill's `name` to name the skill in Pi (D-SKN-01), and
// staging reads the same frontmatter to write the staged `SKILL.md`. Every
// reader of a source goes through this module, so all of them read the same
// fields (D-RG17-09).

import { parseFrontmatter } from "../platform/pi-api.ts";
import { repairFrontmatter } from "../shared/frontmatter-repair.ts";

/** The frontmatter and body Pi's own `parseFrontmatter` yields for a source. */
export type ParsedSkillFrontmatter = ReturnType<typeof parseFrontmatter>;

/** A source whose frontmatter parses: the bytes that parse, and what they parse to. */
export interface ReadableSkillSource {
  /** The source, or its repair when only the repair parses. */
  readonly content: string;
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
    return { content, parsed: parseFrontmatter(content) };
  } catch (sourceError: unknown) {
    const repaired = repairFrontmatter(content, parseFrontmatter);
    if (repaired === content) {
      throw sourceError;
    }

    try {
      return { content: repaired, parsed: parseFrontmatter(repaired) };
    } catch {
      // The repair left a defect, so the source's own error stands.
      throw sourceError;
    }
  }
}
