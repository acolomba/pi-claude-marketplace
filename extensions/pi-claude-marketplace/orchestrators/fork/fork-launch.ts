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
// Each function takes the slot as a defaulted last parameter, so a test
// passes an object of its own. Production passes nothing.

import Type from "typebox";
import { Compile } from "typebox/compile";

const FORK_LAUNCH_KEY = Symbol.for("pi-claude-marketplace.fork-launch.v1");

const FORK_LAUNCH_LOADED_KEY = Symbol.for("pi-claude-marketplace.fork-launch-loaded.v1");

/** What a waiting fork's child needs: the tool limits that it judges as its own. */
export interface ForkLaunch {
  readonly rules: readonly string[];
}

const LAUNCH_VALIDATOR = Compile(Type.Object({ rules: Type.Array(Type.String()) }));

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

  launches.set(name, Object.freeze({ rules: Object.freeze([...launch.rules]) }));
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

/** What a child reads under its name: its launch, none, or a value it cannot read. */
export type ForkLaunchRead =
  | { readonly kind: "launch"; readonly launch: ForkLaunch }
  | { readonly kind: "missing" }
  | { readonly kind: "unreadable" };

const MISSING: ForkLaunchRead = { kind: "missing" };

const UNREADABLE: ForkLaunchRead = { kind: "unreadable" };

/**
 * D-RG6-04: the launch of `name`, `missing` when the launches hold none for
 * it, and `unreadable` when the slot holds no launches or the entry does not
 * pass its schema, so the child fails closed.
 */
export function readForkLaunch(name: string, slot: object = globalThis): ForkLaunchRead {
  try {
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
