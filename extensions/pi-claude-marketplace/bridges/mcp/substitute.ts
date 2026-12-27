// bridges/mcp/substitute.ts
//
// Expands Claude Code's variables in one translated MCP entry and injects the
// stdio env (MENV-01..03, AVAR-01..03, AVAR-05). The entry comes from the
// closed table in `domain/mcp-server-features.ts`, so it holds only fields
// Claude reads. Claude expands five of them: stdio `command`, `args` elements
// and `env` values, which use the plain deny-list, and remote `url` and
// `headers` values, which use the remote-sink deny-list. Each goes through
// Claude's rule in `domain/claude-mcp-variables.ts`, and the `McpFieldEncoder`
// of the implementation that runs the server writes the result in that
// implementation's encoding: `adapterFieldEncoder` below, over
// `adapter-escape.ts`, for an entry of pi-mcp-adapter's file,
// `RUNTIME_FIELD_ENCODER` below for a server in the adapter's memory (D-PO5-03), and
// `builtin-escape.ts` for Pi's built-in MCP. The `env` values under `CLAUDE_PLUGIN_ROOT` and
// `CLAUDE_PLUGIN_DATA` and every `oauth` value go through the encoder as
// literal text. Every other field, every key and every non-string value is
// copied unchanged. Bridge-local by design: shared/vars.ts owns content
// substitution, a different variable set.

import {
  expandClaudeValue,
  isPlainSegment,
  serverSecretsOf,
} from "../../domain/claude-mcp-variables.ts";

import { serializeLiteral, serializeSegments } from "./adapter-escape.ts";
import { isPlainObject } from "./marker.ts";
import { safeSet } from "./safe-set.ts";

import type {
  ClaudeBuiltins,
  ClaudeEnv,
  FieldClass,
  McpOptionPass,
  SecretSegment,
  Segment,
} from "../../domain/claude-mcp-variables.ts";
import type { ResolvedOptions } from "../../domain/user-config.ts";

/**
 * D-PO5-02: writes a whole field value that names a secret, with the segments
 * around it, for a field of the deny-list `fieldClass`.
 */
export type SecretFieldWriter = (
  segments: readonly (Segment | SecretSegment)[],
  fieldClass: FieldClass,
) => string;

/**
 * D-PG10-11: how an encoding fills `${user_config.KEY}`. `reference` writes a
 * reference to the option's process variable, which `names` gives by key for
 * one plugin, so no option value is written, and `secretField` writes a value
 * of `env` or `headers` that names a secret (D-PO5-02). `text` writes the
 * option's value, a secret too, its variable names filled by the rule of the
 * field (D-PO1-05). It serves the configs that stay in memory: those of Pi's
 * built-in MCP (D-PG10-12) and the definitions for pi-mcp-adapter (D-PO5-03).
 */
export type McpOptionForm =
  | {
      readonly kind: "reference";
      readonly names: ReadonlyMap<string, string>;
      readonly secretField: SecretFieldWriter;
    }
  | { readonly kind: "text" };

/**
 * How one MCP implementation writes the values of the expanded fields.
 * `secret` marks a field the implementation itself resolves at connect time
 * (`env` and `headers` values), so its value may need guards that the other
 * fields do not.
 */
export interface McpFieldEncoder {
  /** Writes the segments Claude's rule left for one field value, reading `env` for references. */
  readonly expanded: (segments: readonly Segment[], secret: boolean, env: ClaudeEnv) => string;
  /** Writes a value Claude leaves unexpanded. */
  readonly literal: (text: string, secret: boolean) => string;
  /** How the encoding fills a plugin option (D-PG10-11). */
  readonly optionForm: McpOptionForm;
}

/**
 * pi-mcp-adapter's encoder for one plugin (AVAR-03, D-PG10-11). The adapter
 * expands a kept `${NAME}` reference itself at connect time, so the encoder
 * writes each reference as text and never reads the environment. An option
 * becomes a reference to the process variable `names` gives for its key, and
 * `secretField` writes a value that names a secret (D-PO5-02).
 */
export function adapterFieldEncoder(
  names: ReadonlyMap<string, string>,
  secretField: SecretFieldWriter,
): McpFieldEncoder {
  return {
    expanded: (segments, secret) => serializeSegments(segments, secret),
    literal: (text, secret) => serializeLiteral(text, secret),
    optionForm: { kind: "reference", names, secretField },
  };
}

/**
 * D-PO5-03: pi-mcp-adapter's encoder for a definition that stays in its memory.
 * A reference that the plugin wrote stays one, for the adapter to expand. An
 * option is text, and the escapes keep the adapter from expanding a marker or
 * running a command in it.
 */
export const RUNTIME_FIELD_ENCODER: McpFieldEncoder = {
  expanded: serializeSegments,
  literal: serializeLiteral,
  optionForm: { kind: "text" },
};

/**
 * Resolution context for one staged entry. `pluginRoot` / `pluginData` are the
 * real install paths substituted for `${CLAUDE_PLUGIN_ROOT}` /
 * `${CLAUDE_PLUGIN_DATA}`. `projectDir` feeds only the install-time expansion
 * of `${CLAUDE_PROJECT_DIR}` (AVAR-01): the construction site computes it ONCE
 * as "project scope -> cwd, user scope -> undefined", so a user-scope entry
 * keeps the reference for pi-mcp-adapter to expand from Pi's process. The
 * field is required (not optional) so every construction site states the
 * decision explicitly. `env` is the environment Claude's rule reads to decide
 * whether a variable is set (AVAR-02); a value from it is written only by an
 * encoder that resolves references itself or takes options as text.
 * `options` are the plugin's resolved options, or `undefined` for a plugin
 * that declares no `userConfig`, whose option references stay as written
 * (D-PG10-21).
 */
export interface McpSubstitutionContext extends ClaudeBuiltins {
  readonly env: ClaudeEnv;
  readonly options: ResolvedOptions | undefined;
}

/** One server's variable facts for the user-facing warnings (AVAR-02, AVAR-04). */
export interface VariableReport {
  /** Unset variables with no default, deduplicated in first-seen field order. */
  readonly missing: readonly string[];
  /**
   * AVAR-05: set deny-listed variables written as the empty string in `url`
   * or `headers`, deduplicated in first-seen order: `url`, then the `headers`
   * values in key order. A plain-field blank is not listed, because Claude
   * warns only about a remote server.
   */
  readonly blanked: readonly string[];
}

/** The names one entry's walk collects, in field order. */
interface ReportNames {
  readonly missing: string[];
  readonly blanked: string[];
}

/** What one entry's walk reads: the resolution context, the encoder, and the report it fills. */
interface WalkState {
  readonly ctx: McpSubstitutionContext;
  readonly encoder: McpFieldEncoder;
  readonly names: ReportNames;
}

/** The written entry and its variable report. */
export interface SubstitutedEntry {
  readonly entry: Record<string, unknown>;
  readonly report: VariableReport;
}

// AVAR-01: Claude writes the values under these env keys without expansion,
// whether injected or declared.
const LITERAL_ENV_KEYS: ReadonlySet<string> = new Set(["CLAUDE_PLUGIN_ROOT", "CLAUDE_PLUGIN_DATA"]);

/** How the values of one expanded field are read and written. */
interface FieldRule {
  readonly fieldClass: FieldClass;
  /** The `secret` flag of `McpFieldEncoder`. */
  readonly secret: boolean;
  /** Whether the field of an entry in a file can hold a plugin's secret (D-PO5-01). */
  readonly takesSecrets: boolean;
}

const COMMAND_RULE: FieldRule = { fieldClass: "plain", secret: false, takesSecrets: false };
const ENV_RULE: FieldRule = { fieldClass: "plain", secret: true, takesSecrets: true };
const URL_RULE: FieldRule = { fieldClass: "remote", secret: false, takesSecrets: false };
const HEADERS_RULE: FieldRule = { fieldClass: "remote", secret: true, takesSecrets: true };

// D-PG10-21: a plugin that declares no `userConfig` gets no option pass.
// D-PO5-01: this one pass has the secrets beside the MCP values. No other place
// joins the two maps, because the process variables come from `mcpValues`.
// D-PO5-03: the text form gives a secret to every field, because its configs
// stay in memory. `builtinServerConfig` asks `mcpOptionBlock` first, which still
// blocks a server of Pi's built-in MCP with a secret in `command`, `args`, or
// `url`.
function optionPass(
  form: McpOptionForm,
  options: ResolvedOptions | undefined,
  { takesSecrets }: FieldRule,
): McpOptionPass | undefined {
  if (options === undefined) {
    return undefined;
  }

  const secrets = serverSecretsOf(options);
  return form.kind === "reference"
    ? {
        form: "reference",
        names: form.names,
        secrets: new Set(takesSecrets ? secrets.keys() : []),
      }
    : { form: "text", mcpValues: new Map([...options.mcpValues, ...secrets]) };
}

function expandedValue(raw: string, rule: FieldRule, { ctx, encoder, names }: WalkState): string {
  const { fieldClass, secret } = rule;
  const form = encoder.optionForm;
  const expanded = expandClaudeValue(
    raw,
    fieldClass,
    ctx.env,
    ctx,
    optionPass(form, ctx.options, rule),
  );
  names.missing.push(...expanded.missing);
  if (fieldClass === "remote") {
    names.blanked.push(...expanded.withheld.filter(({ set }) => set).map(({ name }) => name));
  }

  // The writer of a secret gives a command, whose leading `!` no escape may see.
  const { segments } = expanded;
  return form.kind === "reference" && segments.some(({ kind }) => kind === "secret")
    ? form.secretField(segments, fieldClass)
    : encoder.expanded(segments.filter(isPlainSegment), secret, ctx.env);
}

/** Copies each key with `safeSet`, so a `__proto__` key stays an own key (WR-01). */
function mappedStrings(
  record: Readonly<Record<string, unknown>>,
  write: (key: string, raw: string) => string,
): Record<string, unknown> {
  const written: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    safeSet(written, key, typeof value === "string" ? write(key, value) : value);
  }

  return written;
}

function writtenEnvValue(key: string, raw: string, walk: WalkState): string {
  return LITERAL_ENV_KEYS.has(key)
    ? walk.encoder.literal(raw, true)
    : expandedValue(raw, ENV_RULE, walk);
}

function writtenField(field: string, value: unknown, walk: WalkState): unknown {
  switch (field) {
    case "command":
      return typeof value === "string" ? expandedValue(value, COMMAND_RULE, walk) : value;
    case "url":
      return typeof value === "string" ? expandedValue(value, URL_RULE, walk) : value;
    case "args":
      return Array.isArray(value)
        ? value.map((arg: unknown) =>
            typeof arg === "string" ? expandedValue(arg, COMMAND_RULE, walk) : arg,
          )
        : value;
    case "env":
      return isPlainObject(value)
        ? mappedStrings(value, (key, raw) => writtenEnvValue(key, raw, walk))
        : value;
    case "headers":
      return isPlainObject(value)
        ? mappedStrings(value, (_key, raw) => expandedValue(raw, HEADERS_RULE, walk))
        : value;
    case "oauth":
      return isPlainObject(value)
        ? mappedStrings(value, (_key, raw) => walk.encoder.literal(raw, false))
        : value;
    default:
      return value;
  }
}

/**
 * MENV-01/02: a stdio entry (a string `command`) gets the injected env first
 * and its declared env spread over it, so declared keys win (Claude Code
 * spread order). `env` sits after `command` and `args`, where the closed table
 * writes it. A remote entry never gains an env.
 *
 * AVAR-01: Claude Code injects only `CLAUDE_PLUGIN_ROOT` and
 * `CLAUDE_PLUGIN_DATA`. MENV-03 is satisfied by inheritance:
 * `CLAUDE_PROJECT_DIR` reaches every MCP child through Pi's process, where
 * `applyMcpAdapterEnv` sets it.
 */
function withInjectedEnv(
  translated: Readonly<Record<string, unknown>>,
  ctx: McpSubstitutionContext,
): Readonly<Record<string, unknown>> {
  if (typeof translated.command !== "string") {
    return translated;
  }

  const { command, args, env, ...rest } = translated;
  const injected: Record<string, string> = {
    CLAUDE_PLUGIN_ROOT: ctx.pluginRoot,
    CLAUDE_PLUGIN_DATA: ctx.pluginData,
  };
  return {
    command,
    ...(Object.hasOwn(translated, "args") ? { args } : {}),
    env: { ...injected, ...(isPlainObject(env) ? env : {}) },
    ...rest,
  };
}

/**
 * Injects the stdio env, then writes Claude's five expansion fields of one
 * translated entry, in entry order: `command`, `args`, `env`, then `url`,
 * `headers`, each through `encoder`. The report lists the unset variables
 * with no default, and the set deny-listed variables blanked in `url` and
 * `headers`, once each in that order. Returns a fresh entry; the input is
 * never mutated. Every caller names its encoder, pi-mcp-adapter's or Pi's
 * built-in one, so no path writes one implementation's encoding by omission
 * (P2-DC-53).
 */
export function substituteAndInject(
  translated: Readonly<Record<string, unknown>>,
  ctx: McpSubstitutionContext,
  encoder: McpFieldEncoder,
): SubstitutedEntry {
  const walk: WalkState = { ctx, encoder, names: { missing: [], blanked: [] } };
  const entry: Record<string, unknown> = {};
  for (const [field, value] of Object.entries(withInjectedEnv(translated, ctx))) {
    safeSet(entry, field, writtenField(field, value, walk));
  }

  const { missing, blanked } = walk.names;
  return { entry, report: { missing: [...new Set(missing)], blanked: [...new Set(blanked)] } };
}
