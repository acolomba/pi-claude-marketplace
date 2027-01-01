// bridges/skills/skill-names.ts
//
// D-CF2-02 / D-CF2-03: the names Claude Code gives a plugin skill, and
// the record that carries them into the staged `SKILL.md`.
//
// Upstream (`Qqn` and `SAt`) names a plugin skill after
// its directory: `<plugin>:<dir>`, with each character outside
// `[a-zA-Z0-9_-]` replaced by `-`. A frontmatter `name` adds a user-facing
// alias (`<plugin>:<name>`, or the name itself when it already starts with
// `<plugin>:`) and, when the name has no `:`, the bare name. A name over 256
// characters is ignored. Install computes these names because only install
// knows the directory name, the frontmatter `name`, the discovery order, and
// the plugin's command names; the session-time alias loader reads them back
// from the record and never reads the plugin source.
//
// The record is one frontmatter line, `pi-claude-marketplace: <JSON>`. JSON is
// YAML flow syntax, so an author value with quotes, colons, or newlines stays
// inside one JSON string and cannot form a new key (T-02-01).

import Type from "typebox";
import { Compile } from "typebox/compile";

import { parseFrontmatter } from "../../platform/pi-api.ts";
import { frontmatterBlockEnd, keyValueEnd } from "../../shared/frontmatter-repair.ts";

import { topLevelNodeIndex } from "./frontmatter-scan.ts";

/** The longest frontmatter `name` Claude Code reads (`RI` in `SAt`). */
const NAME_LIMIT = 256;

/** The frontmatter key that holds the stored record. */
const RECORD_KEY = "pi-claude-marketplace";

const RECORD_SCHEMA = Type.Object({
  names: Type.Array(Type.String()),
  pluginRoot: Type.String(),
  pluginData: Type.String(),
  preload: Type.Optional(Type.Literal(false)),
  hooks: Type.Optional(Type.Unknown()),
});

const RECORD_VALIDATOR = Compile(RECORD_SCHEMA);

/**
 * D-CF2-02 / D-CF2-06: what install stores in a staged `SKILL.md`. `names`
 * are the aliases the skill claimed, its identity first. `pluginRoot` and
 * `pluginData` are the values `${CLAUDE_PLUGIN_ROOT}` and
 * `${CLAUDE_PLUGIN_DATA}` received at install.
 */
export interface StoredSkillRecord {
  readonly names: readonly string[];
  readonly pluginRoot: string;
  readonly pluginData: string;
  /** False when only the fallback gives the staged skill a description. */
  readonly preload?: false;
  /**
   * D-RG10-02: the raw `hooks` value of the source frontmatter, before the
   * SK-4 substitution. A record that an earlier release wrote has none.
   */
  readonly hooks?: unknown;
}

/** Hands out a plugin's skill aliases, each to the first skill that claims it. */
export interface SkillNameClaims {
  /**
   * Returns `identity`, then each of `frontmatterAliases` that no skill has
   * claimed and that no command of the plugin is named, and claims those.
   */
  readonly claim: (identity: string, frontmatterAliases: readonly string[]) => readonly string[];
}

/**
 * D-CF2-02 items 2 and 3: the aliases a frontmatter `name` adds, as Claude
 * Code reads it. A number or boolean is read with `String()`, as upstream
 * does; an absent, empty, or over-long name adds none. A name with whitespace
 * adds none either: Pi's slash input cannot type it as one token (a recorded
 * residual of D-CF2-02). That rule already drops a mapping, which upstream
 * reads as `[object Object]`; a list, which upstream joins with commas, adds
 * none here.
 */
export function frontmatterNameAliases(
  pluginName: string,
  frontmatterName: unknown,
): readonly string[] {
  if (
    typeof frontmatterName !== "string" &&
    typeof frontmatterName !== "number" &&
    typeof frontmatterName !== "boolean"
  ) {
    return [];
  }

  const name = String(frontmatterName);
  if (name === "" || name.length > NAME_LIMIT || /\s/.test(name)) {
    return [];
  }

  const prefix = `${pluginName}:`;
  const qualified = name.startsWith(prefix) ? name : `${prefix}${name}`;
  return name.includes(":") ? [qualified] : [qualified, name];
}

/**
 * D-PG11-01: whether Claude Code reads `frontmatterName` as a set
 * `name`, which replaces a command's path name (`dBt`). It reads any present
 * value with `String()` and ignores an empty or over-long result, so a name
 * that adds no alias here, such as one with whitespace, still counts.
 */
export function declaresFrontmatterName(frontmatterName: unknown): boolean {
  if (frontmatterName === undefined || frontmatterName === null) {
    return false;
  }

  // eslint-disable-next-line @typescript-eslint/no-base-to-string -- Claude Code reads a mapping as `[object Object]` too, so it is a set name there
  const name = String(frontmatterName);
  return name !== "" && name.length <= NAME_LIMIT;
}

/**
 * D-CF2-02: every identity in `identities` is claimed before
 * any frontmatter alias, so a frontmatter alias never takes another skill's
 * directory name. D-CF2-03: an alias equal to one of `commandNames` is never
 * claimed, because the command keeps that name.
 */
export function createSkillNameClaims(
  identities: readonly string[],
  commandNames: ReadonlySet<string>,
): SkillNameClaims {
  const claimed = new Set(identities);
  return {
    claim: (identity, frontmatterAliases) => {
      const unclaimed = frontmatterAliases.filter(
        (alias) => !claimed.has(alias) && !commandNames.has(alias),
      );
      for (const alias of unclaimed) {
        claimed.add(alias);
      }

      return [identity, ...unclaimed];
    },
  };
}

/** `lines` without the node of the record key inside the block that ends at `blockEnd`. */
function withoutRecordNode(lines: readonly string[], blockEnd: number): readonly string[] {
  const first = topLevelNodeIndex(lines, blockEnd, RECORD_KEY);
  return first === -1
    ? lines
    : [...lines.slice(0, first), ...lines.slice(keyValueEnd(lines, first, blockEnd) + 1)];
}

/** `content` without the node of the record key in its frontmatter. */
export function withoutSkillRecord(content: string): string {
  const lines = content.split("\n");
  return withoutRecordNode(lines, frontmatterBlockEnd(lines)).join("\n");
}

/**
 * The JSON text of `record`. JSON leaves out an undefined `hooks`, so a record
 * without hooks keeps the line it had before D-RG10-02. A `hooks` value that
 * JSON cannot write (one that refers to itself, or a BigInt) is left out too,
 * so the install goes on and the skill starts no hooks (D-RG10-02).
 */
function recordJson(record: StoredSkillRecord): string {
  const base = {
    names: record.names,
    pluginRoot: record.pluginRoot,
    pluginData: record.pluginData,
    preload: record.preload,
  };
  try {
    return JSON.stringify({ ...base, hooks: record.hooks });
  } catch {
    return JSON.stringify(base);
  }
}

/**
 * D-CF2-02 / D-CF2-06: writes `record` into the frontmatter of `content` as
 * its last line, replacing any node of the record key, and leaves every other
 * line as it is. It re-parses the result and throws when the record it reads
 * back differs from the one it wrote (T-02-01).
 */
export function writeSkillRecord(content: string, record: StoredSkillRecord): string {
  const json = recordJson(record);
  const source = content.split("\n");
  const lines = withoutRecordNode(source, frontmatterBlockEnd(source));
  const closing = frontmatterBlockEnd(lines);
  const written = [
    ...lines.slice(0, closing),
    `${RECORD_KEY}: ${json}`,
    ...lines.slice(closing),
  ].join("\n");
  const stored = readSkillRecord(parseFrontmatter(written).frontmatter);
  const readBack = stored === undefined ? "no record" : JSON.stringify(stored);
  if (readBack !== json) {
    throw new Error(`the skill record ${json} reads back as ${readBack}`);
  }

  return written;
}

/**
 * Reads the stored record from a parsed frontmatter, or returns `undefined`
 * when the key is absent or its value does not have the record's shape. The
 * writer's read-back and the skill invocation (D-CF2-06) read it.
 */
export function readSkillRecord(
  frontmatter: Readonly<Record<string, unknown>>,
): StoredSkillRecord | undefined {
  const value = frontmatter[RECORD_KEY];
  if (!RECORD_VALIDATOR.Check(value)) {
    return undefined;
  }

  const record = {
    names: value.names,
    pluginRoot: value.pluginRoot,
    pluginData: value.pluginData,
    ...(value.preload === false && { preload: value.preload }),
  };
  return Object.hasOwn(value, "hooks") ? { ...record, hooks: value.hooks } : record;
}
