// HSRC-01 / D-RG2-01: composes a plugin's hooks from every source that Claude
// Code reads, in its order. For each event, the groups of `hooks/hooks.json`
// come first, then the groups of each element of the `plugin.json` `hooks`
// field, in the order the manifest declares them (D-CF5-09): a path element
// gives the groups of the file it names (HSRC-02), and an inline element its
// own groups. Nothing removes a duplicate here: the run-time dedupe stays the
// only one (D-CF5-10). One partition runs on the composed map, so the
// supported, dropped, and mismatched lists describe the whole plugin.
//
// A source that fails to parse, or a path that Claude Code refuses, refuses
// the plugin: no hook of it is staged (D-RG2-02). The reads are injected, so
// the module stays pure.

import path from "node:path";

import { errorMessage } from "../shared/errors.ts";

import { resolveContainedComponentPath } from "./component-paths.ts";
import { partitionHooks } from "./components/hooks/partition.ts";
import {
  parseHooksValue,
  type DroppedHook,
  type HooksConfig,
  type MismatchedHook,
} from "./components/hooks.ts";

import type { StatKindReader } from "./resolver-types.ts";

/**
 * The composed hooks of a plugin, or the note that refuses it. A refusal of a
 * manifest element also carries `refusal`, Claude Code's reason without the
 * note's prefix, which info shows (HSRC-02, D-RG2-02).
 */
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
      /** `hooks/hooks.json` or a file that the manifest names declares a hooks module. */
      readonly declaresModule: boolean;
      /**
       * HSRC-02: each file that a manifest path names and that loaded, relative
       * to the plugin root, in load order.
       */
      readonly namedFiles: readonly string[];
    }
  | { readonly ok: false; readonly note: string; readonly refusal?: string };

type Refusal = Required<Extract<ComposedHooks, { ok: false }>>;

interface FileHooks {
  readonly events: HooksConfig;
  readonly declaresModule: boolean;
}

interface ComposeDependencies {
  readonly statKind: StatKindReader;
  readonly readFileText: (path: string) => Promise<string>;
  readonly debug: (line: string) => void;
}

/** What the elements of one compose share: the plugin and the files loaded. */
interface ComposeContext extends ComposeDependencies {
  readonly pluginRoot: string;
  readonly pluginName: string;
  readonly standardPath: string;
  readonly loaded: Set<string>;
}

/** One manifest element: its hooks, if any, and the file it loaded. */
type ElementOutcome =
  { readonly ok: true; readonly hooks?: FileHooks; readonly namedFile?: string } | Refusal;

const STANDARD_FILE = path.join("hooks", "hooks.json");

// Every refusal keeps the `malformed hooks.json:` prefix, which the reason
// classifiers read. The debug line holds the text without it, as
// `parseHooksConfig` writes it.
function refused(reason: string, debug: (line: string) => void): Refusal {
  debug(reason);
  return { ok: false, note: `malformed hooks.json: ${reason}`, refusal: reason };
}

// Parses the text of a hooks file in `form`. `notJson` words a JSON failure.
function parseFileText(
  raw: string,
  form: "standard-file" | "named-file",
  notJson: (message: string) => string,
  debug: (line: string) => void,
): { readonly ok: true; readonly hooks: FileHooks } | Refusal {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err: unknown) {
    return refused(notJson(errorMessage(err)), debug);
  }

  const checked = parseHooksValue(parsed, form);
  if (!checked.ok) {
    return refused(checked.reason, debug);
  }

  return { ok: true, hooks: { events: checked.events, declaresModule: checked.declaresModule } };
}

async function readStandardFile(
  context: ComposeContext,
): Promise<{ readonly ok: true; readonly hooks?: FileHooks } | Refusal> {
  if ((await context.statKind(context.standardPath)) !== "file") {
    return { ok: true };
  }

  // Read failures keep their identity for the outer probe classifier.
  const raw = await context.readFileText(context.standardPath);
  return parseFileText(
    raw,
    "standard-file",
    (message) => `hooks.json is not valid JSON: ${message}`,
    context.debug,
  );
}

/**
 * HSRC-02 / NFR-10 / D-14: the containment check of a manifest path, before
 * any stat or read. An absolute path, a path that leaves the plugin root, and
 * a path with a symbolic link in any segment are refused in Claude Code's
 * words.
 */
async function containedNamedPath(
  context: ComposeContext,
  raw: string,
): Promise<{ readonly ok: true; readonly absolutePath: string } | Refusal> {
  const contained = await resolveContainedComponentPath(context.pluginRoot, raw, "hooks");
  return contained.ok
    ? contained
    : refused(`Path escapes plugin directory: ${raw} (hooks)`, context.debug);
}

// D-CF5-27: the standard file loads on its own, so a manifest path to it adds
// nothing.
function namesStandardFile(context: ComposeContext, raw: string, absolutePath: string): boolean {
  if (absolutePath !== context.standardPath) {
    return false;
  }

  context.debug(
    `Hooks file ${raw} in the manifest of plugin ${context.pluginName} names the standard hooks/hooks.json, which loads on its own; loaded once`,
  );
  return true;
}

// Two spellings name one file when their `path.resolve` strings are equal,
// byte for byte: no case folding, no Unicode normalization, no realpath.
function namesLoadedFile(context: ComposeContext, raw: string, absolutePath: string): boolean {
  if (!context.loaded.has(absolutePath)) {
    return false;
  }

  context.debug(
    `Duplicate hooks file detected: ${raw} resolves to already-loaded file ${absolutePath}; manifest.hooks lists it more than once.`,
  );
  return true;
}

async function loadNamedFile(
  context: ComposeContext,
  raw: string,
  absolutePath: string,
): Promise<ElementOutcome> {
  if ((await context.statKind(absolutePath)) !== "file") {
    return refused(`Path not found: ${raw} (hooks)`, context.debug);
  }

  // Read failures keep their identity for the outer probe classifier.
  const text = await context.readFileText(absolutePath);
  const parsed = parseFileText(text, "named-file", (message) => message, context.debug);
  if (!parsed.ok) {
    return parsed;
  }

  context.loaded.add(absolutePath);
  return {
    ok: true,
    hooks: parsed.hooks,
    namedFile: path.relative(context.pluginRoot, absolutePath),
  };
}

async function namedFileElement(context: ComposeContext, raw: string): Promise<ElementOutcome> {
  const contained = await containedNamedPath(context, raw);
  if (!contained.ok) {
    return contained;
  }

  const { absolutePath } = contained;
  if (
    namesStandardFile(context, raw, absolutePath) ||
    namesLoadedFile(context, raw, absolutePath)
  ) {
    return { ok: true };
  }

  return loadNamedFile(context, raw, absolutePath);
}

// `undefined`, `null`, and `""` declare nothing. A string is a path, and any
// other value is an inline event map.
async function manifestElement(context: ComposeContext, element: unknown): Promise<ElementOutcome> {
  if (element === undefined || element === null || element === "") {
    return { ok: true };
  }

  if (typeof element === "string") {
    return namedFileElement(context, element);
  }

  const checked = parseHooksValue(element, "inline");
  if (!checked.ok) {
    return refused(checked.reason, context.debug);
  }

  return { ok: true, hooks: { events: checked.events, declaresModule: false } };
}

async function manifestSources(
  context: ComposeContext,
  field: unknown,
): Promise<
  | {
      readonly ok: true;
      readonly sources: readonly FileHooks[];
      readonly namedFiles: readonly string[];
    }
  | Refusal
> {
  const elements: readonly unknown[] = Array.isArray(field) ? field : [field];
  const sources: FileHooks[] = [];
  const namedFiles: string[] = [];
  for (const element of elements) {
    // eslint-disable-next-line no-await-in-loop -- elements load in manifest order, and the duplicate check reads the earlier loads
    const outcome = await manifestElement(context, element);
    if (!outcome.ok) {
      return outcome;
    }

    if (outcome.hooks !== undefined) {
      sources.push(outcome.hooks);
    }

    if (outcome.namedFile !== undefined) {
      namedFiles.push(outcome.namedFile);
    }
  }

  return { ok: true, sources, namedFiles };
}

// Appends the groups of each source per event. A `Map` and
// `Object.fromEntries` keep an author key such as `__proto__` an own data
// property, so no source can set a prototype.
function mergeEvents(sources: readonly FileHooks[]): HooksConfig {
  const merged = new Map<string, HooksConfig[string]>();
  for (const source of sources) {
    for (const [event, groups] of Object.entries(source.events)) {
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
 * Composes the hooks of `hooks/hooks.json` and of each element of the
 * manifest `hooks` field, then partitions the composed map once (HSRC-01,
 * HSRC-02, D-RG2-01). The standard file is read only when it is a file, and a
 * read error propagates. A source that is not valid JSON or fails the hook
 * schema, and a path that Claude Code refuses, return the note (D-RG2-02).
 */
export async function composeHooks(
  input: {
    readonly pluginRoot: string;
    readonly pluginName: string;
    readonly entry: { readonly hooks?: unknown };
    readonly manifest: { readonly hooks?: unknown } | null;
  },
  dependencies: {
    readonly statKind: StatKindReader;
    readonly readFileText: (path: string) => Promise<string>;
    readonly debug: (line: string) => void;
  },
): Promise<ComposedHooks> {
  const context: ComposeContext = {
    ...dependencies,
    pluginRoot: input.pluginRoot,
    pluginName: input.pluginName,
    standardPath: path.resolve(input.pluginRoot, STANDARD_FILE),
    loaded: new Set<string>(),
  };
  const standard = await readStandardFile(context);
  if (!standard.ok) {
    return { ok: false, note: standard.note };
  }

  const manifest = await manifestSources(context, input.manifest?.hooks);
  if (!manifest.ok) {
    return manifest;
  }

  const sources =
    standard.hooks === undefined ? manifest.sources : [standard.hooks, ...manifest.sources];
  const composed = mergeEvents(sources);
  const partition = partitionHooks(composed);
  return {
    ok: true,
    value: partition.supported,
    dropped: partition.dropped,
    mismatched: partition.mismatched,
    declaredEvents: declaredEventsOf(composed),
    declaresModule: sources.some((source) => source.declaresModule),
    namedFiles: manifest.namedFiles,
  };
}
