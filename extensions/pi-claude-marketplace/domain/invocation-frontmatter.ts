import { showHiddenCharacters } from "../shared/hidden-characters.ts";

import { parseSkillEffort } from "./run-settings.ts";

/**
 * D-CF1-05: frontmatter fields that have no effect on a bridged skill or
 * command. Pi reads only `name`, `description`, `argument-hint`, and
 * `disable-model-invocation`, so each field below asks for something Pi does
 * not do. `effort` and `disallowed-tools` apply while the skill or command
 * runs (D-RG5-06), `model` applies when the user types the skill or command
 * (D-RG7-01, D-RG7-07), and `context`, `agent`, and `background` apply where
 * pi-subagents runs the fork (D-RG6-01 to D-RG6-03, D-RG6-07), so they are
 * not listed.
 */
const UNHONORED_FIELDS: readonly string[] = Object.freeze([
  // Hooks scoped to one component; Pi installs hooks per plugin only.
  "hooks",
  // File globs that decide when a skill is offered; Pi offers every skill.
  "paths",
]);

// The longest part of a string value that an install line shows.
const SHOWN_VALUE_CHARS = 64;

/**
 * A frontmatter value as an install line or a run warning shows it: a string
 * JSON-quoted, with every other control or format character and each line or
 * paragraph separator shown as its code point (T-03-25), and cut to
 * `SHOWN_VALUE_CHARS` characters with `...` inside the quotes; a list or a
 * mapping by its kind only.
 */
export function shownValue(value: unknown): string {
  if (typeof value === "string") {
    const chars = Array.from(value);
    return showHiddenCharacters(
      JSON.stringify(
        chars.length > SHOWN_VALUE_CHARS
          ? `${chars.slice(0, SHOWN_VALUE_CHARS).join("")}...`
          : value,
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

/**
 * The install lines of a skill or command, in the agents bridge's line
 * format: the D-CF1-05 line that names the unhonored fields that the
 * frontmatter sets, in frontmatter key order, then the D-RG5-06 line for an
 * own `effort` value that does not apply, then the D-RG6-07 line for an own
 * `context` value other than `fork`, under which the body runs in the main
 * session. The list is empty when there is none of them.
 *
 * Some fields Pi ignores are not listed. `allowed-tools` only grants tools,
 * and Pi runs every tool without asking. D-CF1-01 and D-CF1-02 honor
 * `arguments` and `shell`. `user-invocable` is honored: a typed call is
 * refused (D-RG8-01).
 */
export function invocationFieldWarnings(
  sourceName: string,
  frontmatter: Readonly<Record<string, unknown>>,
): readonly string[] {
  const warnings: string[] = [];
  const dropped = Object.keys(frontmatter).filter((field) => UNHONORED_FIELDS.includes(field));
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

  return warnings;
}
