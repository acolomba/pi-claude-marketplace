// bridges/hooks/spawn-helpers.ts
//
// Cross-site spawn primitives shared by `dispatch-exec.ts` (the
// synchronous bucket-A dispatch path) and `async-rewake/registry.ts`
// (the EXEC-05 async-rewake replay path). Both sites translate the same
// `RoutingEntry` shape into a `child_process.spawn` invocation and both
// serialize the same stdin payload under the EXEC-02 256 KB cap.
//
// Living here so the two call sites cannot drift on the exec-form vs
// shell-form discriminator (EXEC-04: `args` field presence, NOT
// emptiness), on the exec-form path-variable substitution (D-CF5-15,
// FG-19), on the exec-form plugin option fill that follows it and the
// shell-form refusal of an option reference (D-PG10-10), on the refusal of a
// hook that needs an option with no usable value (D-PO1-04, D-PO3-04), and on
// the truncation marker placement (WR-02: assign `_truncated: true` LAST so a
// payload-supplied key cannot win).

import {
  HOOK_VARIABLE_PREFIX,
  hookOptionVariableName,
  hookVariableRefusals,
  refusalsOf,
  replaceUserConfigReferences,
  unsetHookVariables,
  unsetOptionError,
} from "../../domain/user-config.ts";
import {
  RefusedPluginOptionError,
  ShellFormOptionReferenceError,
  SkillHookDataReferenceError,
  UnreadablePluginOptionsError,
} from "../../shared/errors-bridges.ts";
import { substituteClaudeVars, type ClaudePluginVars } from "../../shared/vars.ts";

import { hookShell } from "./hook-shell.ts";

import type { PromptShellHost } from "../../platform/prompt-shell.ts";
import type { RoutingEntry } from "./routing-state.ts";

/** EXEC-02 stdin cap. */
const STDIN_TRUNCATION_BYTES = 256 * 1024;

const TRUNCATION_MARKER_JSON = '"_truncated":true';

/** The name of a hook option variable, never a part of a longer name. */
const OPTION_VARIABLE_NAME = new RegExp(String.raw`(?<!\w)${HOOK_VARIABLE_PREFIX}\w+`, "g");

/** The `child_process.spawn` invocation a routing entry resolves to. */
export interface SpawnPlan {
  readonly command: string;
  readonly args: readonly string[];
  readonly shell: boolean | string;
  /** True when the bridge runs PowerShell, including the Windows fallback. */
  readonly powerShell?: true;
  /** A Windows guard with no Git Bash blocks the call if it fails. */
  readonly blockWithoutBash?: boolean;
}

/**
 * EXEC-04: `entry.handlerDecl.args !== undefined` -> exec-form
 * `spawn(command, args, { shell: false })`. Otherwise -> shell-form
 * uses the interpreter and arguments from `hookShell`.
 * `args: []` is the exec-form arm -- the discriminator is "args defined",
 * not "args non-empty".
 *
 * D-CF5-15 / FG-19: on the exec-form arm, `command` and every string `args`
 * element get `${CLAUDE_PLUGIN_ROOT}`, `${CLAUDE_PLUGIN_DATA}`, and
 * `${CLAUDE_PROJECT_DIR}` replaced from `vars`, the values the hook's
 * environment exports, as Claude Code does. No shell reads an exec-form
 * argument, so nothing else would expand them. One pass: a spliced path
 * value is never rescanned for path variables.
 *
 * D-PG10-10 / D-PG10-21: then each `${user_config.KEY}` of those same fields
 * gets the option's value from `entry.options`, as Claude Code does for every
 * hook that a plugin's hooks files declare, also one whose plugin declares no
 * `userConfig`. This second pass reads the first pass's output, so an option
 * reference that a path value holds is filled too, as upstream runs its option
 * pass after the path variables; an option value is never rescanned. A key
 * with no value fails the run with `UnsetPluginOptionError` (D-PO3-04). Any
 * other `${...}` stays literal. A non-string element is passed as its JSON
 * text.
 *
 * The shell expands the variables in a shell-form command
 * from the environment, and its quoting decides where. A shell-form command
 * that names any `${user_config.KEY}`, set or not, throws
 * `ShellFormOptionReferenceError` instead, as Claude Code refuses it
 * (D-PG10-10).
 *
 * D-PO1-04: before any fill, a hook in either form whose command or a string
 * argument names an option with no usable value fails the run with the reason,
 * so it never runs with an empty text in the option's place. It names the
 * option by `${user_config.KEY}` or by the variable `CLAUDE_PLUGIN_OPTION_<KEY>`,
 * and the first such option in the resolver's order gives the
 * `RefusedPluginOptionError`. A record whose stored options do not parse gives
 * no option a value, so there any option name fails the run with
 * `UnreadablePluginOptionsError` (D-PG10-25). The refusal of a shell-form
 * reference comes first, because that hook can never run.
 *
 * D-PO3-04: after those errors, a hook in either form that names a required
 * option with no value, by its reference or by its variable, fails the run with
 * `UnsetPluginOptionError`. A hook that names only the variable of an option
 * that is not required runs without the variable, as in Claude Code.
 *
 * D-PO1-04: a hook that a skill declares takes no plugin option, as in Claude
 * Code. Its `${user_config.KEY}` stays as written in either form, so a shell
 * judges the text of a shell-form command, and no option check applies to it.
 *
 * D-RG10-03: a skill hook gets no `CLAUDE_PLUGIN_DATA`, so one whose command
 * or a string argument names `${CLAUDE_PLUGIN_DATA}` throws
 * `SkillHookDataReferenceError` before any fill, in either form, as Claude
 * Code refuses it.
 */
export function planSpawn(
  entry: RoutingEntry,
  vars: ClaudePluginVars,
  host?: PromptShellHost,
): SpawnPlan {
  const command = entry.handlerDecl.command ?? "";
  const argsField = entry.handlerDecl.args;
  const argsList: readonly unknown[] = Array.isArray(argsField) ? argsField : [];
  refuseSkillDataReference(entry, [command, ...argsList]);
  const takesOptions = entry.origin.kind !== "skill";

  if (Array.isArray(argsField)) {
    if (takesOptions) {
      refuseUnusableOptions(entry, [
        command,
        ...argsList.filter((argument) => typeof argument === "string"),
      ]);
    }

    const fill = (text: string): string => {
      const filled = substituteClaudeVars(text, vars);
      return takesOptions ? fillPluginOptions(filled, entry) : filled;
    };

    const args: string[] = (argsField as readonly unknown[]).map((a): string =>
      typeof a === "string" ? fill(a) : JSON.stringify(a),
    );
    return { command: fill(command), args, shell: false };
  }

  if (takesOptions) {
    refuseShellFormReference(entry, command);
    refuseUnusableOptions(entry, [command]);
  }

  return hookShell(command, entry.handlerDecl, entry.claudeEvent, host);
}

function refuseSkillDataReference(entry: RoutingEntry, fields: readonly unknown[]): void {
  if (
    entry.origin.kind === "skill" &&
    fields.some((field) => typeof field === "string" && field.includes("${CLAUDE_PLUGIN_DATA}"))
  ) {
    throw new SkillHookDataReferenceError(`${entry.pluginId}@${entry.marketplace}`);
  }
}

/** The option keys that `text` references, and the option variables that it names. */
function hookOptionReferences(text: string): {
  readonly keys: readonly string[];
  readonly variables: readonly string[];
} {
  const keys: string[] = [];
  replaceUserConfigReferences(text, (key, matched) => {
    keys.push(key);
    return matched;
  });
  return { keys, variables: Array.from(text.matchAll(OPTION_VARIABLE_NAME), ([name]) => name) };
}

function refuseShellFormReference(entry: RoutingEntry, command: string): void {
  if (hookOptionReferences(command).keys.length > 0) {
    throw new ShellFormOptionReferenceError(`${entry.pluginId}@${entry.marketplace}`, command);
  }
}

/**
 * The option keys that `keys` or `variables` name and that have no usable
 * value, in the order in which they are reported: a refused option comes
 * before one that is not set (D-PO1-04, D-PO3-04).
 */
function unusableOptions(
  options: RoutingEntry["options"],
  keys: ReadonlySet<string>,
  variables: ReadonlySet<string>,
): readonly string[] {
  if (options.unreadable === true) {
    return [...keys, ...Array.from(variables, (name) => name.slice(HOOK_VARIABLE_PREFIX.length))];
  }

  const withoutVariable = new Set([
    ...hookVariableRefusals(options),
    ...unsetHookVariables(options),
  ]);
  return [...refusalsOf(options).keys(), ...options.unsetRequired].filter(
    (key) =>
      keys.has(key) || (withoutVariable.has(key) && variables.has(hookOptionVariableName(key))),
  );
}

function refuseUnusableOptions(entry: RoutingEntry, texts: readonly string[]): void {
  const references = texts.map(hookOptionReferences);
  const [key] = unusableOptions(
    entry.options,
    new Set(references.flatMap((reference) => reference.keys)),
    new Set(references.flatMap((reference) => reference.variables)),
  );
  if (key !== undefined) {
    throw missingOptionError(entry, key);
  }
}

function missingOptionError(entry: RoutingEntry, key: string): Error {
  const plugin = `${entry.pluginId}@${entry.marketplace}`;
  if (entry.options.unreadable === true) {
    return new UnreadablePluginOptionsError(plugin, key);
  }

  const refusal = refusalsOf(entry.options).get(key);
  return refusal === undefined
    ? unsetOptionError(plugin, key, entry.options)
    : new RefusedPluginOptionError(key, refusal.reason);
}

function fillPluginOptions(text: string, entry: RoutingEntry): string {
  return replaceUserConfigReferences(text, (key) => {
    const value = entry.options.values.get(key);
    if (value === undefined) {
      throw missingOptionError(entry, key);
    }

    return value;
  });
}

/**
 * EXEC-02: cap the serialized stdin payload at `STDIN_TRUNCATION_BYTES`.
 * When the raw JSON exceeds the cap, retain as much top-level data as fits
 * beside an authoritative `_truncated: true` marker. The final serialized
 * value, including that marker, never exceeds the cap.
 *
 * CR-02: cap comparison measures UTF-8 bytes (`Buffer.byteLength`), not
 * UTF-16 code units (`String.prototype.length`). For ASCII payloads they
 * are equal; for multi-byte payloads the byte count is 2-4x the
 * code-unit count, so measuring code units would silently relax the
 * documented 256 KB stdin cap.
 *
 * WR-02: the `_truncated: true` marker is serialized LAST so a payload key
 * named `_truncated` cannot override it (defense in depth; no
 * translator emits this key today).
 */
export function serializeWithTruncation(payload: unknown): string {
  const raw = JSON.stringify(payload);
  if (Buffer.byteLength(raw, "utf8") <= STDIN_TRUNCATION_BYTES) {
    return raw;
  }

  const parsed = JSON.parse(raw) as unknown;
  if (Array.isArray(parsed)) {
    return serializeBoundedArray(parsed);
  }

  if (parsed !== null && typeof parsed === "object") {
    return serializeBoundedObject(parsed as Record<string, unknown>);
  }

  // An oversized JSON primitive can only be a string. Wrap it in a defensive
  // envelope and bound its string value.
  return serializeBoundedPrimitive(parsed as string);
}

function serializeBoundedArray(payload: readonly unknown[]): string {
  const prefix = '{"payload":[';
  const suffix = `],${TRUNCATION_MARKER_JSON}}`;
  const parts: string[] = [];
  let partsBytes = 0;

  for (const value of payload) {
    const serialized = JSON.stringify(value);
    const nextCount = parts.length + 1;
    const nextBytes =
      Buffer.byteLength(prefix, "utf8") +
      partsBytes +
      Buffer.byteLength(serialized, "utf8") +
      (nextCount - 1) +
      Buffer.byteLength(suffix, "utf8");

    if (nextBytes <= STDIN_TRUNCATION_BYTES) {
      parts.push(serialized);
      partsBytes += Buffer.byteLength(serialized, "utf8");
      continue;
    }

    if (typeof value === "string") {
      const bounded = largestFittingString(value, (candidate): string => {
        const candidateParts = [...parts, JSON.stringify(candidate)];
        return `${prefix}${candidateParts.join(",")}${suffix}`;
      });
      if (bounded !== undefined) {
        return bounded;
      }
    }

    break;
  }

  return `${prefix}${parts.join(",")}${suffix}`;
}

function serializeBoundedObject(payload: Readonly<Record<string, unknown>>): string {
  const entries = Object.entries(payload)
    .filter(([key]) => key !== "_truncated")
    .map(([key, value], index) => {
      const serialized = `${JSON.stringify(key)}:${JSON.stringify(value)}`;
      return { index, key, serialized, value };
    });
  const selected = new Map<number, string>();
  let selectedBytes = 0;

  const fits = (serialized: string): boolean =>
    2 +
      Buffer.byteLength(TRUNCATION_MARKER_JSON, "utf8") +
      selectedBytes +
      Buffer.byteLength(serialized, "utf8") +
      selected.size +
      1 <=
    STDIN_TRUNCATION_BYTES;

  // Keep every complete top-level field that fits before using the remaining
  // budget for a prefix of the first oversized string field.
  for (const entry of entries) {
    if (fits(entry.serialized)) {
      selected.set(entry.index, entry.serialized);
      selectedBytes += Buffer.byteLength(entry.serialized, "utf8");
    }
  }

  for (const entry of entries) {
    if (selected.has(entry.index) || typeof entry.value !== "string") {
      continue;
    }

    const keyJson = JSON.stringify(entry.key);
    const bounded = largestFittingString(entry.value, (candidate): string => {
      const candidateEntry = `${keyJson}:${JSON.stringify(candidate)}`;
      const next = new Map(selected);
      next.set(entry.index, candidateEntry);
      return serializeMarkedObject(entries, next);
    });
    if (bounded !== undefined) {
      return bounded;
    }
  }

  return serializeMarkedObject(entries, selected);
}

function serializeBoundedPrimitive(payload: string): string {
  const emptyEnvelope = JSON.stringify({ payload: "", _truncated: true });
  return largestFittingString(
    payload,
    (candidate): string => JSON.stringify({ payload: candidate, _truncated: true }),
    emptyEnvelope,
  );
}

function serializeMarkedObject(
  entries: readonly { readonly index: number }[],
  selected: ReadonlyMap<number, string>,
): string {
  const parts = entries.flatMap((entry) => {
    const serialized = selected.get(entry.index);
    return serialized === undefined ? [] : [serialized];
  });
  const serializedParts = parts.length === 0 ? "" : `${parts.join(",")},`;
  return `{${serializedParts}${TRUNCATION_MARKER_JSON}}`;
}

function largestFittingString(
  value: string,
  serialize: (candidate: string) => string,
  initialBest: string,
): string;
function largestFittingString(
  value: string,
  serialize: (candidate: string) => string,
): string | undefined;
function largestFittingString(
  value: string,
  serialize: (candidate: string) => string,
  initialBest?: string,
): string | undefined {
  let best = initialBest;
  let low = 0;
  let high = value.length;

  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    const serialized = serialize(value.slice(0, middle));
    if (Buffer.byteLength(serialized, "utf8") <= STDIN_TRUNCATION_BYTES) {
      best = serialized;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }

  return best;
}
