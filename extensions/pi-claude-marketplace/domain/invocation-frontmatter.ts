import { showHiddenCharacters } from "../shared/hidden-characters.ts";

import { parseSkillEffort } from "./run-settings.ts";

/**
 * D-CF1-05: frontmatter fields that have no effect on a bridged skill or
 * command. Pi reads only `name`, `description`, `argument-hint`, and
 * `disable-model-invocation`, so each field below asks for something Pi does
 * not do. `effort` and `disallowed-tools` apply while the skill or command
 * runs (D-RG5-06), so they are not listed.
 */
const UNHONORED_FIELDS: readonly string[] = Object.freeze([
  // Runs the invocation on another model; Pi keeps the session's model.
  "model",
  // Names the subagent a forked invocation runs in; Pi runs it in the session.
  "agent",
  // `fork` runs the invocation in a subagent; Pi runs it in the session.
  "context",
  // Runs the invocation in the background; Pi runs it in the foreground.
  "background",
  // Hooks scoped to one component; Pi installs hooks per plugin only.
  "hooks",
  // File globs that decide when a skill is offered; Pi offers every skill.
  "paths",
]);

// The longest part of an effort string that an install line shows.
const SHOWN_EFFORT_CHARS = 64;

// An effort value as an install line shows it: a string JSON-quoted, with
// every other control or format character and each line or paragraph
// separator shown as its code point (T-03-25), and cut to
// `SHOWN_EFFORT_CHARS` characters with `...` inside the quotes; a list or a
// mapping by its kind only.
function shownEffort(value: unknown): string {
  if (typeof value === "string") {
    const chars = Array.from(value);
    return showHiddenCharacters(
      JSON.stringify(
        chars.length > SHOWN_EFFORT_CHARS
          ? `${chars.slice(0, SHOWN_EFFORT_CHARS).join("")}...`
          : value,
      ),
    );
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }

  return Array.isArray(value) ? "a list" : "a mapping";
}

// D-RG5-02: a value that is set and is not an effort word keeps the
// session's level. An empty value or a blank string sets nothing.
function isIgnoredEffort(value: unknown): boolean {
  return (
    value !== undefined &&
    value !== null &&
    !(typeof value === "string" && value.trim() === "") &&
    parseSkillEffort(value) === undefined
  );
}

/**
 * The install lines of a skill or command, in the agents bridge's line
 * format: the D-CF1-05 line that names the unhonored fields that the
 * frontmatter sets, in frontmatter key order, then the D-RG5-06 line for an
 * own `effort` value that does not apply. The list is empty when there is
 * neither.
 *
 * Some fields Pi ignores are not listed. `allowed-tools` only grants tools,
 * and Pi runs every tool without asking. D-CF1-01 and D-CF1-02 honor
 * `arguments` and `shell`. `user-invocable` is its own divergence, D-CF1-09.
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

  const effort = Object.hasOwn(frontmatter, "effort") ? frontmatter.effort : undefined;
  if (isIgnoredEffort(effort)) {
    warnings.push(
      `[${sourceName}] unknown effort value ${shownEffort(effort)} -- the session's thinking level applies`,
    );
  }

  return warnings;
}
