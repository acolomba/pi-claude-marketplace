// bridges/mcp/adapter-escape.ts
//
// Writes Claude's expansion of one MCP field in pi-mcp-adapter's encoding
// (AVAR-03). At connect time the adapter expands `${NAME}` and, since
// pi-mcp-adapter, `${NAME:-default}` in its first pass, then `$env:NAME`,
// then `{env:NAME}`, in three global passes. Each pass reads the previous
// pass's output but never its own. The adapter also runs a leading `!` in an
// `env` or `headers` value as a shell command. Literal text that Claude keeps,
// including literal `${NAME:-default}` text (VER-04), must therefore reach the
// server unchanged through all of that. The split token
// `{env:PI_CLAUDE_MARKETPLACE_EMPTY}` breaks each trigger: the third pass
// expands it to the empty string after the first two passes have read past
// the broken trigger, and its own output is never read again.
//
// D-CF1-13: a reference with a default is written as `${NAME:-default}` for
// the adapter's first pass. The split token holds `}`, so it cannot go inside
// a default; `domain/claude-mcp-variables.ts` keeps every default that holds
// `$env:` or `{env:` text out of a reference. Either the runtime value or the
// default ends up beside the text around the reference, so both get the
// guards a plain reference gets.

import { fillOptionValue } from "../../domain/claude-mcp-variables.ts";
import {
  OWNED_VARIABLE_PREFIX,
  ownedOptionVariableName,
  withoutLongMcpValues,
} from "../../domain/user-config.ts";
import { ADAPTER_EMPTY_ENV } from "../../shared/session-env.ts";

import type { ClaudeEnv, FieldClass, Segment } from "../../domain/claude-mcp-variables.ts";
import type { OwnedOptionAddress, ResolvedOptions } from "../../domain/user-config.ts";

const SPLIT_TOKEN = `{env:${ADAPTER_EMPTY_ENV}}`;

// The adapter's three triggers in literal text; the first also covers a `:-`
// default (VER-04). One pass, so an inserted split token is never escaped again.
const TRIGGER = /\$env:|\{env:|\$(?=\{\w+(?:\}|:-))/g;

// A literal tail that a kept reference expanding to the empty string at runtime
// could complete into `$env:NAME` or `{env:NAME}`.
const PARTIAL_TRIGGER_TAIL = /[${](?:e(?:nv?)?)?$/;

// The start of literal text after a kept reference that could complete a
// `$env:NAME` or `{env:NAME}` begun at the end of the reference's runtime
// value: a name character (which covers `env:`, `nv:` and `v:`), a `:` before
// a name character, or the closing `}`.
const MARKER_COMPLETION = /^(?:[\w}]|:\w)/;

// Text between two references that lets the second one name the variable of a
// marker begun by the first one.
const NAME_SEPARATOR = ":";

type Reference = Extract<Segment, { kind: "ref" }>;

function escapeTrigger(trigger: string): string {
  switch (trigger) {
    case "$env:":
      return `$env${SPLIT_TOKEN}:`;
    case "{env:":
      return `{env:${SPLIT_TOKEN}`;
    default:
      return `$${SPLIT_TOKEN}`;
  }
}

// A default resolved at install and the text beside it reach the adapter as
// one literal, so adjacent text segments are escaped as one run. A withheld
// variable leaves an empty text (AVAR-05). It keeps nothing apart, so it is no
// run: the references around it stand side by side.
function mergedRuns(segments: readonly Segment[]): Segment[] {
  const runs: Segment[] = [];
  for (const segment of segments) {
    if (segment.kind === "text" && segment.text === "") {
      continue;
    }

    const previous = runs.at(-1);
    if (segment.kind === "text" && previous?.kind === "text") {
      runs[runs.length - 1] = { kind: "text", text: previous.text + segment.text };
    } else {
      runs.push(segment);
    }
  }

  return runs;
}

/**
 * AVAR-05: whether the value of a reference can begin a marker that the value
 * after it completes. The variable of a plugin option cannot, because
 * `ownedValue` ends such a value with the split token itself. So two options
 * side by side get no token, which would cost a header its OAuth (D-08-04).
 * An option whose value in `env` needs that ending gets a token in the entry
 * too: the entry then holds for a process whose variable lacks the ending.
 */
function mayBeginMarker({ name }: Reference, env: ClaudeEnv): boolean {
  return (
    !name.startsWith(OWNED_VARIABLE_PREFIX) ||
    (Object.hasOwn(env, name) && env[name]?.endsWith(SPLIT_TOKEN) === true)
  );
}

function needsTokenBefore(
  segment: Segment,
  previous: Segment | undefined,
  beforeReference: boolean,
  env: ClaudeEnv,
): boolean {
  if (previous?.kind !== "ref") {
    return (
      segment.kind === "ref" && previous !== undefined && PARTIAL_TRIGGER_TAIL.test(previous.text)
    );
  }

  if (segment.kind === "text" && segment.text !== NAME_SEPARATOR) {
    return MARKER_COMPLETION.test(segment.text);
  }

  return (segment.kind === "ref" || beforeReference) && mayBeginMarker(previous, env);
}

function writtenReference({ name, fallback }: Reference): string {
  return fallback === undefined ? `\${${name}}` : `\${${name}:-${fallback}}`;
}

/**
 * Writes the segments of one field. Literal runs get the split token in each
 * adapter trigger, and each reference is written as `${NAME}`, or as
 * `${NAME:-default}` when it carries a default (D-CF1-13). The split token
 * also goes in front of a kept reference after a partial trigger, in front of
 * literal text after a kept reference when that text could continue a marker
 * begun by the reference's value or default (AVAR-05), and in front of a
 * reference after a reference, because their two values can hold the two halves
 * of a marker. After the reference to a plugin option, `env` decides about that
 * last token (`mayBeginMarker`): it holds the current variables of the options.
 * An empty text segment writes nothing and separates nothing.
 * A `secret` field (`env` and `headers` values) that starts with `!` gains one
 * more `!`, which the adapter removes instead of running a shell command.
 */
export function serializeSegments(
  segments: readonly Segment[],
  secret: boolean,
  env: ClaudeEnv,
): string {
  const runs = mergedRuns(segments);
  let written = "";
  let previous: Segment | undefined;
  for (const [index, segment] of runs.entries()) {
    const beforeReference = index < runs.length - 1;
    written += needsTokenBefore(segment, previous, beforeReference, env) ? SPLIT_TOKEN : "";
    written +=
      segment.kind === "text"
        ? segment.text.replace(TRIGGER, (trigger) => escapeTrigger(trigger))
        : writtenReference(segment);
    previous = segment;
  }

  return secret && written.startsWith("!") ? `!${written}` : written;
}

/** Writes a value Claude leaves unexpanded as one literal run. */
export function serializeLiteral(text: string, secret: boolean): string {
  return serializeSegments([{ kind: "text", text }], secret, {});
}

/** One option's owned process variable: its name and its escaped value. */
export interface OwnedOptionVariable {
  readonly name: string;
  readonly value: string;
}

// One process variable serves every field of a plugin, so a name that either
// deny-list withholds is withheld.
const EVERY_FIELD_CLASS: readonly FieldClass[] = ["plain", "remote"];

function ownedValue(value: string): string {
  return serializeLiteral(value, false) + (PARTIAL_TRIGGER_TAIL.test(value) ? SPLIT_TOKEN : "");
}

/**
 * D-PO1-05 / AVAR-05: `options` with the variable names inside each MCP value
 * filled from `env`, as pi-mcp-adapter's servers get them. An option whose
 * variable cannot hold the text is refused instead. The stage, the sync of the
 * held-back entries, and the process variables all read this result, so they
 * decide on the text that the adapter will use.
 */
export function withAdapterOptionValues(options: ResolvedOptions, env: ClaudeEnv): ResolvedOptions {
  const filled = [...options.mcpValues].map(
    ([key, value]) => [key, fillOptionValue(value, env, EVERY_FIELD_CLASS)] as const,
  );
  return withoutLongMcpValues({ ...options, mcpValues: new Map(filled) }, ownedValue);
}

/**
 * D-PG10-23 / AVAR-05: the owned process variable of each option of one
 * plugin, by option key, in the map's order. `values` come from
 * `withAdapterOptionValues`, so their variable names are filled once and what is
 * left is text. Each value is written as a literal run, so the adapter's later
 * `$env:` and `{env:` passes cannot expand a marker in it. A value that ends in
 * a partial trigger gets the split token after it, because an entry holds none
 * between two options side by side (`mayBeginMarker`). An option with no
 * value has no variable, and an entry can still name it (D-PO1-05): both take
 * the name from `ownedOptionVariableName`.
 */
export function ownedOptionVariables(
  plugin: Omit<OwnedOptionAddress, "key">,
  values: ReadonlyMap<string, string>,
): ReadonlyMap<string, OwnedOptionVariable> {
  return new Map(
    [...values].map(([key, value]) => [
      key,
      { name: ownedOptionVariableName({ ...plugin, key }), value: ownedValue(value) },
    ]),
  );
}

/**
 * D-PG10-23 / D-PO1-06: `env` with the option variables of one plugin's
 * current values, which come from `withAdapterOptionValues`, and with no other
 * option variable. Pi's process can still hold the value that an option had
 * before, so a variable of `env` does not say whether the option has one now.
 */
export function withCurrentOptionVariables(
  env: ClaudeEnv,
  plugin: Omit<OwnedOptionAddress, "key">,
  values: ReadonlyMap<string, string>,
): ClaudeEnv {
  const others = Object.entries(env).filter(([name]) => !name.startsWith(OWNED_VARIABLE_PREFIX));
  const current = [...ownedOptionVariables(plugin, values).values()];
  return Object.fromEntries([
    ...others,
    ...current.map(({ name, value }) => [name, value] as const),
  ]);
}
