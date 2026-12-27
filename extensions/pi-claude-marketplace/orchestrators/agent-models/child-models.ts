// orchestrators/agent-models/child-models.ts
//
// D-CPL4-09: a pi-subagents background child runs in a process of its own,
// which cannot reach the state that the sessions of one process share. Its
// runner copies the environment of the process that starts it. So that process
// puts two things in one variable: the model of the session that starts the
// child, and the ids of the models that the installed agents name.
//
// T-04-15: any program can set the variable. The model is only a name to look
// up in Pi's registry, and each id must have the form that this extension
// writes. A value that cannot be read gives neither, and the child still
// starts, because the six words are registered without the variable.

import Type from "typebox";
import { Compile } from "typebox/compile";

import { AGENT_MODEL_WORDS, agentModelValue } from "../../domain/agent-model.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";

/** The variable that carries the models of agents to a background child. */
const CHILD_MODELS_VARIABLE = "PI_CLAUDE_MARKETPLACE_AGENT_MODELS";

/** The most ids, beside the six words, that either side accepts. */
const MAX_CHILD_MODEL_IDS = 200;

/** The largest value, in UTF-8 bytes, that either side accepts. */
const MAX_CHILD_MODELS_BYTES = 16_384;

const CHILD_MODELS_VALIDATOR = Compile(
  Type.Object({
    parent: Type.Optional(Type.String()),
    ids: Type.Array(Type.String(), { maxItems: MAX_CHILD_MODEL_IDS }),
  }),
);

/** What a background child inherits. */
export interface ChildModels {
  /** The model of the session that starts the child, as `provider/id`. */
  readonly parent?: string;
  /** The ids that the installed agents name. */
  readonly ids: readonly string[];
}

function tooLarge(text: string): boolean {
  return Buffer.byteLength(text, "utf8") > MAX_CHILD_MODELS_BYTES;
}

// The text for `ids` and `parent`, without the last ids when it is over the size limit.
function fittingText(parent: string | undefined, ids: readonly string[]): [string, number] {
  const text = JSON.stringify({ ...(parent === undefined ? {} : { parent }), ids });
  return tooLarge(text) && ids.length > 0
    ? fittingText(parent, ids.slice(0, -1))
    : [text, ids.length];
}

/**
 * Sets the variable. The six words stay out, because each child registers
 * them. The ids stand in the order of their names, and those over the two
 * limits stay out, with one debug line.
 */
export function writeChildModels(
  env: NodeJS.ProcessEnv,
  { parent, ids }: { readonly parent: string | undefined; readonly ids: readonly string[] },
): void {
  const listed = ids
    .filter((id) => !AGENT_MODEL_WORDS.includes(id))
    .sort((a, b) => (a < b ? -1 : 1));
  const [text, count] = fittingText(parent, listed.slice(0, MAX_CHILD_MODEL_IDS));
  if (count < listed.length) {
    hookDebugLog(
      `background children know ${String(count)} of the ${String(listed.length)} models that agents name`,
      "models",
    );
  }

  env[CHILD_MODELS_VARIABLE] = text;
}

/** Removes the variable. */
export function clearChildModels(env: NodeJS.ProcessEnv): void {
  Reflect.deleteProperty(env, CHILD_MODELS_VARIABLE);
}

function unreadable(failure: string): ChildModels {
  hookDebugLog(`inherited models of agents cannot be read: ${failure}`, "models");
  return { ids: [] };
}

function parsed(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

/**
 * What `env` carries. The size is checked before the parse, and a debug line
 * names the failure class of an unreadable value, never the value.
 */
export function readChildModels(env: NodeJS.ProcessEnv): ChildModels {
  const text = env[CHILD_MODELS_VARIABLE];
  if (text === undefined) {
    return { ids: [] };
  }

  if (tooLarge(text)) {
    return unreadable("too large");
  }

  const value = parsed(text);
  if (value === undefined) {
    return unreadable("not JSON");
  }

  if (!CHILD_MODELS_VALIDATOR.Check(value)) {
    return unreadable("another shape");
  }

  return { ...value, ids: value.ids.filter((id) => agentModelValue(id) !== undefined) };
}
