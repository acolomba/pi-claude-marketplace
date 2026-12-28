import { showHiddenCharacters } from "../shared/hidden-characters.ts";
import { redactCredentials } from "../shared/redact-credentials.ts";

import { parseHooksValue } from "./components/hooks.ts";
import { parseSkillEffort } from "./run-settings.ts";
import { runnableSkillHooks, skillHookEventClass } from "./skill-hooks.ts";

export type InvocationKind = "skill" | "command";

// D-RG17-02: Claude Code ignores hooks and paths in a command file, and paths
// in a plugin's skill. So the install line tells an author about a field that
// has no effect in either program. metadata, license, and compatibility do
// nothing in Claude Code by their nature, so they get no line.
const UNHONORED_FIELDS: Readonly<Record<InvocationKind, readonly string[]>> = Object.freeze({
  skill: Object.freeze(["paths"]),
  command: Object.freeze(["hooks", "paths"]),
});

const MAX_SHOWN_EVENTS = 10;

// The longest part of a string value that an install line shows.
const SHOWN_VALUE_CHARS = 64;

/**
 * A frontmatter value as an install line or a run warning shows it: a string
 * JSON-quoted, with every other control or format character and each line or
 * paragraph separator shown as its code point (T-03-25), and cut to
 * `SHOWN_VALUE_CHARS` characters with `...` inside the quotes; a list or a
 * mapping by its kind only. A credential is replaced before the cut, because a
 * part of one no longer has the form that a later redaction knows (D-SG-35).
 */
export function shownValue(value: unknown): string {
  if (typeof value === "string") {
    const shown = redactCredentials(value);
    const chars = Array.from(shown);
    return showHiddenCharacters(
      JSON.stringify(
        chars.length > SHOWN_VALUE_CHARS
          ? `${chars.slice(0, SHOWN_VALUE_CHARS).join("")}...`
          : shown,
      ),
    );
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }

  return Array.isArray(value) ? "a list" : "a mapping";
}

// An own value of `field` that is set: an absent field, an empty value, or a
// blank string sets nothing (D-RG5-02, D-RG6-07).
function setValue(frontmatter: Readonly<Record<string, unknown>>, field: string): unknown {
  const value = Object.hasOwn(frontmatter, field) ? frontmatter[field] : undefined;
  return value === null || (typeof value === "string" && value.trim() === "") ? undefined : value;
}

function skillHookWarnings(
  sourceName: string,
  frontmatter: Readonly<Record<string, unknown>>,
): readonly string[] {
  if (!Object.hasOwn(frontmatter, "hooks")) {
    return [];
  }

  const { hooks } = frontmatter;
  const parsed = parseHooksValue(runnableSkillHooks(hooks), "inline");
  if (!parsed.ok) {
    return [`[${sourceName}] hooks${showHiddenCharacters(parsed.reason)}`];
  }

  // The inline parser accepts only mappings. The filter passes other values through.
  const names: string[] = [];
  let more = 0;
  for (const name of Object.keys(hooks as object)) {
    if (Object.hasOwn(parsed.events, name)) {
      continue;
    }

    if (names.length < MAX_SHOWN_EVENTS) {
      names.push(skillHookEventClass(name) === "unknown" ? shownValue(name) : name);
    } else {
      more++;
    }
  }

  if (more > 0) {
    names.push(`and ${more} more`);
  }

  return names.length === 0
    ? []
    : [`[${sourceName}] hooks: ${names.join(", ")} hooks do not run from a skill`];
}

/**
 * The install lines of a skill or command, in the agents bridge's line
 * format: the D-CF1-05 line that names the unhonored fields that the
 * frontmatter sets, in frontmatter key order, then the D-RG5-06 line for an
 * own `effort` value that does not apply, then the D-RG6-07 line for an own
 * `context` value other than `fork`, under which the body runs in the main
 * session, then the line for the first `disallowed-tools` entry that is not
 * text. The last line explains why skill hooks failed to parse or names
 * events that do not run from a skill (D-RG10-04).
 *
 * Some fields Pi ignores are not listed. `allowed-tools` only grants tools,
 * and Pi runs every tool without asking. D-CF1-01 and D-CF1-02 honor
 * `arguments` and `shell`. `user-invocable` is honored: a typed call is
 * refused (D-RG8-01).
 */
export function invocationFieldWarnings(
  sourceName: string,
  frontmatter: Readonly<Record<string, unknown>>,
  kind: InvocationKind,
): readonly string[] {
  const warnings: string[] = [];
  const dropped = Object.keys(frontmatter).filter((field) =>
    UNHONORED_FIELDS[kind].includes(field),
  );
  if (dropped.length > 0) {
    warnings.push(`[${sourceName}] dropped fields: ${dropped.join(", ")}`);
  }

  // D-RG5-02: a set value that is not an effort word keeps the session's level.
  const effort = setValue(frontmatter, "effort");
  if (effort !== undefined && parseSkillEffort(effort) === undefined) {
    warnings.push(
      `[${sourceName}] unknown effort value ${shownValue(effort)} -- the session's thinking level applies`,
    );
  }

  const context = setValue(frontmatter, "context");
  if (context !== undefined && context !== "fork") {
    warnings.push(
      `[${sourceName}] unknown context value ${shownValue(context)} -- the body runs in the main session`,
    );
  }

  // D-RG5-04: a `disallowed-tools` entry that is not text, such as the mapping
  // that YAML reads from `Bash(rm: x)`, names no tool.
  const unread = [setValue(frontmatter, "disallowed-tools")]
    .flat()
    .find((entry) => entry !== undefined && entry !== null && typeof entry !== "string");
  if (unread !== undefined) {
    warnings.push(
      `[${sourceName}] unknown disallowed-tools value ${shownValue(unread)} -- it limits no tool`,
    );
  }

  if (kind === "skill") {
    warnings.push(...skillHookWarnings(sourceName, frontmatter));
  }

  return warnings;
}
