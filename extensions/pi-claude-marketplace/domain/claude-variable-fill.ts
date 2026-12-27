// domain/claude-variable-fill.ts
//
// The parts of Claude Code's variable rule that one text needs (AVAR-02,
// AVAR-05, D-PO1-05): the grammar of `${NAME}` and `${NAME:-default}`, the
// lookup of a name, the deny-list of a field, and the fill of an option's
// value. `domain/claude-mcp-variables.ts` applies the rule to a whole server.
//
// The program that prints a secret loads this module at each connect of a
// server, so it imports the deny-list and nothing else (D-PO5-02).

import {
  CREDENTIAL_BASE_URL_NAMES,
  matchesPlainNamePattern,
  matchesRemoteSinkNamePattern,
  PLAIN_DENIED_NAMES,
  REMOTE_SINK_DENIED_NAMES,
  valueCarriesCredential,
} from "./claude-credential-denylist.ts";

/** The environment Claude's rule reads. */
export type ClaudeEnv = Readonly<Record<string, string | undefined>>;

/**
 * Which deny-list a field uses (AVAR-05): `remote` for `url` and `headers`,
 * `plain` for `command`, `args` and `env`.
 */
export type FieldClass = "plain" | "remote";

/** Claude Code's grammar, verbatim, so it can be compared with Claude Code's. */
// eslint-disable-next-line sonarjs/concise-regex -- kept verbatim from Claude Code
export const CLAUDE_VARIABLE = /\$\{([A-Za-z_][A-Za-z0-9_]*(?::-[^}]*)?)\}/g;

/** What stands between a name and its default. */
export const DEFAULT_SEPARATOR = ":-";

/** The value of `name`, read as an own string property, so `constructor` is unset. */
export function ownEnvValue(env: ClaudeEnv, name: string): string | undefined {
  const value = Object.hasOwn(env, name) ? env[name] : undefined;
  return typeof value === "string" ? value : undefined;
}

/**
 * AVAR-05: Claude's `oq` deny test for a variable with the name `upper`, in
 * upper case, and the value `value`, or `undefined` when it is unset.
 */
export function isDeniedVariable(
  fieldClass: FieldClass,
  upper: string,
  value: string | undefined,
): boolean {
  if (fieldClass === "plain") {
    return PLAIN_DENIED_NAMES.has(upper) || matchesPlainNamePattern(upper);
  }

  return (
    REMOTE_SINK_DENIED_NAMES.has(upper) ||
    matchesRemoteSinkNamePattern(upper) ||
    (value !== undefined && CREDENTIAL_BASE_URL_NAMES.has(upper) && valueCarriesCredential(value))
  );
}

// D-PO1-05: the names that an option's value never fills, in upper case. They
// are Claude Code's own variables and this extension's, among which is the
// process variable of each option of every plugin.
const NEVER_FILLED_PREFIXES = ["CLAUDE_", "PI_CLAUDE_MARKETPLACE_"] as const;

/**
 * D-PO1-05 / AVAR-05: fills each `${NAME}` and `${NAME:-default}` in the value
 * of one plugin option, in one scan by Claude Code's grammar. A set variable
 * gives its value, and an unset one its default, or else the text stays as
 * written. A set variable that the deny-list of one of `fieldClasses`
 * withholds gives the empty string. A variable of Claude Code or of this
 * extension stays as written. Nothing that is filled in is read again, and
 * nothing is reported: a name inside a value belongs to the value (D-PO1-09).
 */
export function fillOptionValue(
  text: string,
  env: ClaudeEnv,
  fieldClasses: readonly FieldClass[],
): string {
  return text.replace(CLAUDE_VARIABLE, (matched, inner: string) => {
    const [name = "", ...rest] = inner.split(DEFAULT_SEPARATOR);
    const upper = name.toUpperCase();
    if (NEVER_FILLED_PREFIXES.some((prefix) => upper.startsWith(prefix))) {
      return matched;
    }

    const value = ownEnvValue(env, name);
    if (value === undefined) {
      return rest.length === 0 ? matched : rest.join(DEFAULT_SEPARATOR);
    }

    return fieldClasses.some((fieldClass) => isDeniedVariable(fieldClass, upper, value))
      ? ""
      : value;
  });
}
