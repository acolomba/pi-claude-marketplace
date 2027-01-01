// orchestrators/fork/fork-launch.ts
//
// FMRUN-04 / D-RG6-04: the launches of the waiting forks, which their
// children read. A waiting child runs in Pi's own process, and Pi loads each
// extension's modules again for it, so a module's own state is never the main
// session's. The one place both share is `globalThis`, so the launches live
// there, in one `Map` under a symbol of this extension, keyed by the fork's
// agent name: the one fact the child can read about its launch.
//
// T-06-13: any extension in Pi's process can reach the slot, as it can reach
// `process.env`. An entry is frozen, checked against its schema when it is
// read, and deleted when its fork ends, and a slot or an entry of another
// shape reads as unreadable, so the child refuses every tool call.
//
// The child's entry marks the launch it read in a second slot, a `Set` of
// agent names, since an entry is frozen. Only a loaded entry can leave the
// mark, so the main session reads it to learn that the child judges its
// tool calls (D-RG6-04).
//
// The entry also claims the child's session in a third slot, a `WeakSet` of
// Pi's session managers. A launch ends with the main session's wait, and the
// child can outlive it. The claim ends with the child's session, so the entry of
// ordinary children always knows a fork's child (D-FCH-03).
//
// D-FCH-03: a launch also says whether the child may run the installed hooks.
// Only a fork gets this permission. The child of an agent hook has a launch
// without it, so a hook cannot start itself (D-FCH-05).
//
// Each function that uses a slot takes it as a defaulted last parameter, so a
// test passes an object of its own. Production passes nothing.
//
// D-RG6-04 / D-RG5-07: a background fork's child is a separate Pi that loads
// the whole extension. pi-subagents writes the `extensionBindings` of each
// launch into the environment of the child it starts, and only there, so a
// child reads its fork's binding from this extension's namespace at load. A
// binding only adds rules to the ones the child inherits, and bindings that
// cannot be read refuse every tool call, as an unreadable inherited value
// does.
//
// The whole extension marks a background child in a fourth slot once its tool
// limit handlers are registered there. A limited background fork's agent
// names the child entry too, and the entry refuses every tool call of a child
// that holds no mark: one where the whole extension did not load (D-RG6-04).

import Type from "typebox";
import { Compile } from "typebox/compile";

import type { ChildLimits } from "../run-settings/child-limits.ts";

const FORK_LAUNCH_KEY = Symbol.for("pi-claude-marketplace.fork-launch.v1");

export const FORK_LAUNCH_LOADED_KEY = Symbol.for("pi-claude-marketplace.fork-launch-loaded.v1");

const FORK_CHILD_KEY = Symbol.for("pi-claude-marketplace.fork-child.v1");

/** What a waiting fork's child needs: the tool limits that it judges as its own. */
export interface ForkLaunch {
  readonly rules: readonly string[];
  /** D-FCH-03: the child may run the installed hooks, under Claude Code's name of its agent. */
  readonly hooks?: { readonly claudeAgent: string };
}

// The main session registers the child's handler. Both use this module and
// the same frozen launch. A new start can never inherit a previous limit.
const turnLimits = new WeakMap<ForkLaunch, number>();

/** Records the reason before Pi reports a generic abort. */
export function recordForkLimit(launch: ForkLaunch, turns: number): void {
  turnLimits.set(launch, turns);
}

/** The limit reached by this particular waiting fork, if any. */
export function forkLimit(name: string, slot: object): number | undefined {
  const read = readForkLaunch(name, slot);
  return read.kind === "launch" ? turnLimits.get(read.launch) : undefined;
}

const LAUNCH_VALIDATOR = Compile(
  Type.Object({
    rules: Type.Array(Type.String()),
    hooks: Type.Optional(Type.Object({ claudeAgent: Type.String({ minLength: 1 }) })),
  }),
);

// The launches in `slot`, or undefined when it holds no `Map`.
function launchesIn(slot: object): Map<string, unknown> | undefined {
  const launches: unknown = Reflect.get(slot, FORK_LAUNCH_KEY);
  return launches instanceof Map ? launches : undefined;
}

/**
 * Stores a frozen copy of `launch` under `name`. A name that has a launch
 * already, or a slot that holds something other than the launches, is
 * `taken`, and the slot keeps what it holds.
 */
export function setForkLaunch(
  name: string,
  launch: ForkLaunch,
  slot: object = globalThis,
): "set" | "taken" {
  if (Reflect.get(slot, FORK_LAUNCH_KEY) === undefined) {
    Reflect.set(slot, FORK_LAUNCH_KEY, new Map<string, unknown>());
  }

  const launches = launchesIn(slot);
  if (launches === undefined || launches.has(name)) {
    return "taken";
  }

  const { rules, hooks } = launch;
  launches.set(
    name,
    Object.freeze({
      rules: Object.freeze([...rules]),
      ...(hooks === undefined ? {} : { hooks: Object.freeze({ claudeAgent: hooks.claudeAgent }) }),
    }),
  );
  return "set";
}

// The marks in `slot`, or undefined when it holds no `Set`.
function marksIn(slot: object): Set<unknown> | undefined {
  const marks: unknown = Reflect.get(slot, FORK_LAUNCH_LOADED_KEY);
  return marks instanceof Set ? marks : undefined;
}

/** Removes the launch of `name` and its mark, and nothing else. */
export function deleteForkLaunch(name: string, slot: object = globalThis): void {
  launchesIn(slot)?.delete(name);
  marksIn(slot)?.delete(name);
}

/** Marks that the child of `name` read its launch; a slot of another shape keeps what it holds. */
export function markForkLaunchLoaded(name: string, slot: object = globalThis): void {
  if (Reflect.get(slot, FORK_LAUNCH_LOADED_KEY) === undefined) {
    Reflect.set(slot, FORK_LAUNCH_LOADED_KEY, new Set<unknown>());
  }

  marksIn(slot)?.add(name);
}

/** Whether the child of `name` marked its launch; a slot that cannot be read holds no mark. */
export function forkLaunchLoaded(name: string, slot: object = globalThis): boolean {
  try {
    return marksIn(slot)?.has(name) === true;
  } catch {
    return false;
  }
}

/**
 * D-FCH-03: claims the child whose session is `session` for the fork's own
 * entry. It throws when the slot holds something else, so a child that cannot
 * be claimed reads no launch and refuses every call.
 */
export function claimForkChild(session: object, slot: object = globalThis): void {
  if (Reflect.get(slot, FORK_CHILD_KEY) === undefined) {
    Reflect.set(slot, FORK_CHILD_KEY, new WeakSet());
  }

  const claims: unknown = Reflect.get(slot, FORK_CHILD_KEY);
  if (!(claims instanceof WeakSet)) {
    throw new TypeError("the slot of the forks' children holds something else");
  }

  claims.add(session);
}

/**
 * Whether the fork's entry claimed the child whose session is `session`. A slot
 * that holds something else answers yes, because then no child can prove that
 * it is not a fork's.
 */
export function isForkChild(session: object, slot: object = globalThis): boolean {
  const claims: unknown = Reflect.get(slot, FORK_CHILD_KEY);
  return claims instanceof WeakSet ? claims.has(session) : claims !== undefined;
}

const FORK_BINDING_JUDGED_KEY = Symbol.for("pi-claude-marketplace.fork-binding-judged.v1");

/**
 * D-RG6-04: marks that the whole extension judges the tool calls of this
 * pi-subagents background child. The child entry reads the mark, so it
 * refuses nothing once the whole extension loaded beside it.
 */
export function markForkBindingJudged(slot: object = globalThis): void {
  Reflect.set(slot, FORK_BINDING_JUDGED_KEY, true);
}

/** Whether the whole extension marked the child; a slot that holds another value or cannot be read holds no mark. */
export function forkBindingJudged(slot: object = globalThis): boolean {
  try {
    return Reflect.get(slot, FORK_BINDING_JUDGED_KEY) === true;
  } catch {
    return false;
  }
}

/** What a child reads under its name: its launch, none, or a value it cannot read. */
export type ForkLaunchRead =
  | { readonly kind: "launch"; readonly launch: ForkLaunch }
  | { readonly kind: "missing" }
  | { readonly kind: "unreadable" };

const MISSING: ForkLaunchRead = { kind: "missing" };

const UNREADABLE: ForkLaunchRead = { kind: "unreadable" };

/**
 * D-RG6-04: the launch of `name`, `missing` when the slot was never written or
 * its launches hold none for the name, and `unreadable` when the slot holds
 * something else or the entry does not pass its schema. A child with limits
 * refuses every call in both cases. An ordinary child has no launch, so
 * `missing` lets it run its hooks (D-FCH-03).
 */
export function readForkLaunch(name: string, slot: object = globalThis): ForkLaunchRead {
  try {
    if (Reflect.get(slot, FORK_LAUNCH_KEY) === undefined) {
      return MISSING;
    }

    const launches = launchesIn(slot);
    if (launches === undefined) {
      return UNREADABLE;
    }

    const launch: unknown = launches.get(name);
    if (launch === undefined) {
      return MISSING;
    }

    return LAUNCH_VALIDATOR.Check(launch) ? { kind: "launch", launch } : UNREADABLE;
  } catch {
    return UNREADABLE;
  }
}

// pi-subagents' `PI_SUBAGENT_EXTENSION_BINDINGS_ENV`.
const EXTENSION_BINDINGS_VARIABLE = "PI_SUBAGENT_EXTENSION_BINDINGS";

const BINDING_NAMESPACE = "pi-claude-marketplace/1";

// The cap of the inherited tool limits of D-RG5-07, in UTF-8 bytes.
const MAX_BINDINGS_BYTES = 65_536;

/** What a background fork's child reads from its launch: the agent and the skill by name, and the limits. */
export interface ForkBinding {
  /** Claude Code's name of the fork's agent, which the child's hooks see. */
  readonly claudeAgent: string;
  /**
   * The forked skill or command, whose start the child refuses, named as its
   * start names it: a skill's generated name or Pi's command name.
   */
  readonly skill: string;
  readonly rules: readonly string[];
}

const BINDING_VALIDATOR = Compile(
  Type.Object(
    {
      claudeAgent: Type.String({ minLength: 1 }),
      skill: Type.String({ minLength: 1 }),
      rules: Type.Array(Type.String()),
    },
    { additionalProperties: false },
  ),
);

function parsedBindings(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

const NO_ENTRY = Symbol("no entry");

// The entry of this extension's namespace in the bindings `text`, `NO_ENTRY`
// when they hold none, and undefined when they cannot be read. The size is
// checked before the parse.
function namespaceEntry(text: string): unknown {
  if (Buffer.byteLength(text, "utf8") > MAX_BINDINGS_BYTES) {
    return undefined;
  }

  const bindings = parsedBindings(text);
  if (typeof bindings !== "object" || bindings === null || Array.isArray(bindings)) {
    return undefined;
  }

  return Object.hasOwn(bindings, BINDING_NAMESPACE)
    ? (Reflect.get(bindings, BINDING_NAMESPACE) as unknown)
    : NO_ENTRY;
}

/**
 * D-RG6-04: the binding of this extension in the bindings that `env`
 * carries. No variable, or bindings without this extension's namespace, give
 * undefined. Bindings over the size cap, not JSON, or not an object, and an
 * entry of another shape, are `unreadable`.
 */
export function readForkBinding(env: NodeJS.ProcessEnv): ForkBinding | "unreadable" | undefined {
  const text = env[EXTENSION_BINDINGS_VARIABLE];
  const entry = text === undefined ? NO_ENTRY : namespaceEntry(text);
  if (entry === NO_ENTRY) {
    return undefined;
  }

  return BINDING_VALIDATOR.Check(entry) ? entry : "unreadable";
}

/**
 * D-RG5-07 / D-RG6-04: the limits of a child that inherits `inherited` and
 * reads `binding`: the inherited rules first, then the binding's, each rule
 * once. An unreadable side makes the whole value unreadable.
 */
export function withForkRules(
  inherited: ChildLimits,
  binding: ForkBinding | "unreadable" | undefined,
): ChildLimits {
  if (binding === undefined) {
    return inherited;
  }

  if (binding === "unreadable" || inherited.kind === "unreadable") {
    return { kind: "unreadable" };
  }

  const inheritedRules = inherited.kind === "rules" ? inherited.rules : [];
  const rules = [...new Set([...inheritedRules, ...binding.rules])];
  return rules.length === 0 ? { kind: "none" } : { kind: "rules", rules };
}

/** D-RG6-02: the extension bindings of a background fork's launch, with this extension's one entry. */
export function forkBindings(binding: ForkBinding): Readonly<Record<string, ForkBinding>> {
  return { [BINDING_NAMESPACE]: binding };
}

/**
 * D-RG6-02: the size of `bindings` as pi-subagents measures it before a
 * launch: the UTF-8 bytes of their JSON. pi-subagents sorts the keys first,
 * which changes no byte count.
 */
export function canonicalBindingsBytes(bindings: Readonly<Record<string, unknown>>): number {
  return Buffer.byteLength(JSON.stringify(bindings), "utf8");
}
