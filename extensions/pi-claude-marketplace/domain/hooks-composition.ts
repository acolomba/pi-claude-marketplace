// HSRC-01 / D-RG2-01: composes a plugin's hooks from every source that Claude
// Code reads, in its order. For each event, the groups of `hooks/hooks.json`
// come first, then the groups of each inline element of the `plugin.json`
// `hooks` field, in the order the manifest declares them (D-CF5-09). Nothing
// removes a duplicate here: the run-time dedupe stays the only one (D-CF5-10).
// One partition runs on the composed map, so the supported, dropped, and
// mismatched lists describe the whole plugin.
//
// A source that fails to parse refuses the plugin: no hook of it is staged
// (D-RG2-02). The reads are injected, so the module stays pure.

import path from "node:path";

import { errorMessage } from "../shared/errors.ts";

import { partitionHooks } from "./components/hooks/partition.ts";
import {
  parseHooksValue,
  type DroppedHook,
  type HooksConfig,
  type MismatchedHook,
} from "./components/hooks.ts";

import type { StatKindReader } from "./resolver-types.ts";

/** The composed hooks of a plugin, or the note that refuses it. */
export type ComposedHooks =
  | {
      readonly ok: true;
      /** The supported subset of the composed event map. */
      readonly value: HooksConfig;
      readonly dropped: readonly DroppedHook[];
      readonly mismatched: readonly MismatchedHook[];
      /**
       * HSRC-05: the events of the composed map, before the partition, whose
       * key is not blank and whose group list is not empty, in composed order.
       */
      readonly declaredEvents: readonly string[];
      /** `hooks/hooks.json` declares a hooks module. */
      readonly declaresModule: boolean;
      /** `hooks/hooks.json` exists and parsed. */
      readonly standardFileRead: boolean;
    }
  | { readonly ok: false; readonly note: string };

type Refusal = Extract<ComposedHooks, { ok: false }>;

interface StandardFileHooks {
  readonly events: HooksConfig;
  readonly declaresModule: boolean;
}

const STANDARD_FILE = path.join("hooks", "hooks.json");

// Every refusal keeps the `malformed hooks.json:` prefix, which the reason
// classifiers read. The debug line holds the text without it, as
// `parseHooksConfig` writes it.
function refused(reason: string, debug: (line: string) => void): Refusal {
  debug(reason);
  return { ok: false, note: `malformed hooks.json: ${reason}` };
}

async function readStandardFile(
  pluginRoot: string,
  dependencies: {
    readonly statKind: StatKindReader;
    readonly readFileText: (path: string) => Promise<string>;
    readonly debug: (line: string) => void;
  },
): Promise<{ readonly ok: true; readonly hooks?: StandardFileHooks } | Refusal> {
  const file = path.join(pluginRoot, STANDARD_FILE);
  if ((await dependencies.statKind(file)) !== "file") {
    return { ok: true };
  }

  // Read failures keep their identity for the outer probe classifier.
  const raw = await dependencies.readFileText(file);
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err: unknown) {
    return refused(`hooks.json is not valid JSON: ${errorMessage(err)}`, dependencies.debug);
  }

  const checked = parseHooksValue(parsed, "standard-file");
  if (!checked.ok) {
    return refused(checked.reason, dependencies.debug);
  }

  return { ok: true, hooks: { events: checked.events, declaresModule: checked.declaresModule } };
}

// The inline elements of a manifest `hooks` field, in declared order: the
// array's elements, or the one value. `undefined`, `null`, and a string declare
// no inline hooks. A string is a path, which D-CF5-20 still covers.
function inlineElements(field: unknown): readonly unknown[] {
  const elements: readonly unknown[] = Array.isArray(field) ? field : [field];
  return elements.filter(
    (element) => element !== undefined && element !== null && typeof element !== "string",
  );
}

function parseInlineElements(
  field: unknown,
  debug: (line: string) => void,
): { readonly ok: true; readonly events: readonly HooksConfig[] } | Refusal {
  const events: HooksConfig[] = [];
  for (const element of inlineElements(field)) {
    const checked = parseHooksValue(element, "inline");
    if (!checked.ok) {
      return refused(checked.reason, debug);
    }

    events.push(checked.events);
  }

  return { ok: true, events };
}

// Appends the groups of each source per event. A `Map` and
// `Object.fromEntries` keep an author key such as `__proto__` an own data
// property, so no source can set a prototype.
function mergeEvents(sources: readonly HooksConfig[]): HooksConfig {
  const merged = new Map<string, HooksConfig[string]>();
  for (const source of sources) {
    for (const [event, groups] of Object.entries(source)) {
      merged.set(event, [...(merged.get(event) ?? []), ...groups]);
    }
  }

  return Object.fromEntries(merged);
}

function declaredEventsOf(events: HooksConfig): string[] {
  return Object.entries(events)
    .filter(([event, groups]) => event.trim().length > 0 && groups.length > 0)
    .map(([event]) => event);
}

/**
 * Composes the hooks of `hooks/hooks.json` and of the inline elements of the
 * manifest `hooks` field, then partitions the composed map once (HSRC-01,
 * D-RG2-01). The standard file is read only when it is a file, and a read
 * error propagates. A source that is not valid JSON or fails the hook schema
 * returns its note (D-RG2-02).
 */
export async function composeHooks(
  input: {
    readonly pluginRoot: string;
    readonly entry: { readonly hooks?: unknown };
    readonly manifest: { readonly hooks?: unknown } | null;
  },
  dependencies: {
    readonly statKind: StatKindReader;
    readonly readFileText: (path: string) => Promise<string>;
    readonly debug: (line: string) => void;
  },
): Promise<ComposedHooks> {
  const standard = await readStandardFile(input.pluginRoot, dependencies);
  if (!standard.ok) {
    return standard;
  }

  const inline = parseInlineElements(input.manifest?.hooks, dependencies.debug);
  if (!inline.ok) {
    return inline;
  }

  const sources =
    standard.hooks === undefined ? inline.events : [standard.hooks.events, ...inline.events];
  const composed = mergeEvents(sources);
  const partition = partitionHooks(composed);
  return {
    ok: true,
    value: partition.supported,
    dropped: partition.dropped,
    mismatched: partition.mismatched,
    declaredEvents: declaredEventsOf(composed),
    declaresModule: standard.hooks?.declaresModule === true,
    standardFileRead: standard.hooks !== undefined,
  };
}
