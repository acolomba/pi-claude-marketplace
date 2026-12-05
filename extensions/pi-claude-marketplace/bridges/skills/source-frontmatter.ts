// bridges/skills/source-frontmatter.ts
//
// PARSE-01 / SKFM-01: the one reading of a skill's source frontmatter.
//
// Discovery reads a skill's `name` to name the skill in Pi (D-SKN-01), and
// staging reads the same frontmatter to write the staged `SKILL.md`. Both go
// through this module, so the name discovery chose is the name staging reads.

import { parseFrontmatter } from "../../platform/pi-api.ts";
import { colonRepairTrigger, repairSingleLineScalars } from "../../shared/frontmatter-repair.ts";

/** The frontmatter and body Pi's own `parseFrontmatter` yields for a skill source. */
export type ParsedSkillFrontmatter = ReturnType<typeof parseFrontmatter>;

/** A skill source whose frontmatter parses: the bytes that parse, and what they parse to. */
export interface ReadableSkillSource {
  /** The source, or its SKFM-01 repair when only the repair parses. */
  readonly content: string;
  readonly parsed: ParsedSkillFrontmatter;
}

/**
 * Parses the frontmatter of the skill source `content`, which holds no byte
 * order mark. A source with no frontmatter parses to an empty one.
 *
 * SKFM-01: an unquoted colon in a single-line scalar is the one defect that
 * is safe to rewrite, so a source that fails to parse is repaired and parsed
 * once more. When the repair changes nothing, or its result still fails, this
 * throws the parse error of the source itself.
 */
export function parseSkillSourceFrontmatter(content: string): ReadableSkillSource {
  try {
    return { content, parsed: parseFrontmatter(content) };
  } catch (sourceError: unknown) {
    const repaired = repairSingleLineScalars(content, colonRepairTrigger);
    if (repaired === content) {
      throw sourceError;
    }

    try {
      return { content: repaired, parsed: parseFrontmatter(repaired) };
    } catch {
      // The colon was not the only defect, so the source's own error stands.
      throw sourceError;
    }
  }
}
