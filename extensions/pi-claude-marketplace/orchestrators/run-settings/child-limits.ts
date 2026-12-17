// orchestrators/run-settings/child-limits.ts
//
// FMRUN-02 / D-RG5-07: a pi-subagents background runner copies Pi's
// environment, and this extension loads in each child session it runs. So
// while a run with tool limits is open, the main Pi puts the run's rules in
// one variable, and a background child reads them at load. The variable holds
// only the JSON list of the rules.
//
// D-RG5-04: a limit must not fail open. A set value that is too large, is not
// JSON, or is JSON of another shape cannot tell the child what is limited, so
// it reads as unreadable, and the child refuses every tool call.

import Type from "typebox";
import { Compile } from "typebox/compile";

import { hookDebugLog } from "../../shared/debug-log.ts";

/** The variable that carries the rules of an open run to a background child. */
const CHILD_LIMITS_VARIABLE = "PI_CLAUDE_MARKETPLACE_RUN_SETTINGS";

/** The largest value, in UTF-8 bytes, that either side accepts. */
const MAX_CHILD_LIMITS_BYTES = 65_536;

const RULES_VALIDATOR = Compile(Type.Array(Type.String()));

/** What a child inherits: no limit, the rules of the run, or a value it cannot read. */
export type ChildLimits =
  | { readonly kind: "none" }
  | { readonly kind: "rules"; readonly rules: readonly string[] }
  | { readonly kind: "unreadable" };

function tooLarge(text: string): boolean {
  return Buffer.byteLength(text, "utf8") > MAX_CHILD_LIMITS_BYTES;
}

/**
 * Sets the variable to the JSON list of `rules`, or, when that text is over
 * the size limit, removes it and reports `too-large`.
 */
export function writeChildLimits(
  env: NodeJS.ProcessEnv,
  rules: readonly string[],
): "written" | "too-large" {
  const text = JSON.stringify(rules);
  if (tooLarge(text)) {
    clearChildLimits(env);
    return "too-large";
  }

  env[CHILD_LIMITS_VARIABLE] = text;
  return "written";
}

/** Removes the variable. */
export function clearChildLimits(env: NodeJS.ProcessEnv): void {
  Reflect.deleteProperty(env, CHILD_LIMITS_VARIABLE);
}

function unreadable(failure: string): ChildLimits {
  hookDebugLog(`inherited tool limits cannot be read: ${failure}`, "run-settings");
  return { kind: "unreadable" };
}

function parsed(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

/**
 * The rules that `env` carries, where an empty list is no limit. The size is
 * checked before the parse, and a debug line names the failure class of an
 * unreadable value, never the value.
 */
export function readChildLimits(env: NodeJS.ProcessEnv): ChildLimits {
  const text = env[CHILD_LIMITS_VARIABLE];
  if (text === undefined) {
    return { kind: "none" };
  }

  if (tooLarge(text)) {
    return unreadable(`${String(Buffer.byteLength(text, "utf8"))} bytes`);
  }

  const value = parsed(text);
  if (value === undefined) {
    return unreadable("not JSON");
  }

  if (!RULES_VALIDATOR.Check(value)) {
    return unreadable("not a list");
  }

  return value.length === 0 ? { kind: "none" } : { kind: "rules", rules: value };
}
