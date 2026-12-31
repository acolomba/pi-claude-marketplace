// HSRC-01 / D-RG2-01: composes a plugin's hooks from every source that Claude
// Code reads, in its order. For each event, the groups of `hooks/hooks.json`
// come first, then the groups of each element of the `plugin.json` `hooks`
// field, in the order the manifest declares them (D-CF5-09): a path element
// gives the groups of the file it names (HSRC-02), and an inline element its
// own groups. Nothing removes a duplicate here: the run-time dedupe stays the
// only one (D-CF5-10).
//
// The inline `hooks` object of the marketplace entry comes last. Beside a
// `plugin.json`, each event it names replaces the groups of that event, and
// `[]` clears it (HSRC-03). With no `plugin.json`, an entry that names an
// event gives the plugin's hooks alone; `hooks/hooks.json` is still read and
// checked (HSRC-04). The entry's path and array forms are never read: they
// set `entryFormRefused`, and the other sources still count (D-CF5-20). One
// partition runs on the composed map, so the supported, dropped, and both
// mismatched lists describe the whole plugin.
//
// A source that fails to parse, or a path that Claude Code refuses, refuses
// the plugin: no hook of it is staged (D-RG2-02). The reads are injected, so
// the module stays pure.

import path from "node:path";

import { errorMessage } from "../shared/errors.ts";

import { resolveContainedComponentPath } from "./component-paths.ts";
import { matcherMismatchedHooks, partitionHooks } from "./components/hooks/partition.ts";
import {
  parseHooksValue,
  type DroppedHook,
  type HooksConfig,
  type HooksValueForm,
  type MatcherMismatchedHook,
  type MismatchedHook,
} from "./components/hooks.ts";
import {
  copyManifestBoundary,
  locateManifestCandidate,
  type ManifestBoundary,
} from "./manifest-containment.ts";
import { forMessage } from "./workflow-script.ts";

import type { StatKindReader } from "./resolver-types.ts";

/**
 * The composed hooks of a plugin, or the note that refuses it. A refusal also
 * carries `refusal`, the reason without the note's prefix, which info shows
 * (HSRC-02, D-RG2-02). The reason names the source. A reason about
 * `hooks/hooks.json` starts with `hooks.json`, and a reason about a file that
 * a manifest path names starts with that path as the manifest writes it. An
 * inline source is named as Claude Code names it: `hooks.<index>` for an
 * element of the manifest array, `hooks` for a lone manifest object, and
 * `marketplace entry hooks` for the entry's object.
 */
export type ComposedHooks =
  | {
      readonly ok: true;
      /** The supported subset of the composed event map. */
      readonly value: HooksConfig;
      readonly dropped: readonly DroppedHook[];
      readonly mismatched: readonly MismatchedHook[];
      readonly matcherMismatched: readonly MatcherMismatchedHook[];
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
      /** D-CF5-20: the entry's `hooks` is a path or an array, which is not read. */
      readonly entryFormRefused?: true;
    }
  | { readonly ok: false; readonly note: string; readonly refusal: string };

type Refusal = Extract<ComposedHooks, { ok: false }>;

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
  readonly boundary: ManifestBoundary;
  readonly pluginRoot: string;
  readonly pluginName: string;
  readonly standardPath: string;
  readonly loaded: Set<string>;
}

/** The entry's inline events, if any, or whether its form is refused. */
type EntryOutcome =
  { readonly ok: true; readonly events?: HooksConfig; readonly formRefused?: true } | Refusal;

/** One manifest element: its hooks, if any, and the file it loaded. */
type ElementOutcome =
  { readonly ok: true; readonly hooks?: FileHooks; readonly namedFile?: string } | Refusal;

const STANDARD_FILE = path.join("hooks", "hooks.json");

// Every refusal keeps the `malformed hooks.json:` prefix, which the reason
// classifiers read. The debug line holds the text without it, as
// `parseHooksConfig` writes it. The note and `refusal` reach info and a
// failed row's cause, so each control and format character of the plugin's
// text (an event key, a manifest path, the JSON parser's quote of the file)
// is escaped there, as a refused skills path is (D-PG4-01).
function refused(reason: string, debug: (line: string) => void): Refusal {
  debug(reason);
  const shown = forMessage(reason);
  return { ok: false, note: `malformed hooks.json: ${shown}`, refusal: shown };
}

// Parses the text of a hooks file in `form`. `notJson` words a JSON failure,
// and `named` words every other failure.
function parseFileText(
  raw: string,
  form: Exclude<HooksValueForm, "inline">,
  wording: {
    readonly notJson: (message: string) => string;
    readonly named: (reason: string) => string;
  },
  debug: (line: string) => void,
): { readonly ok: true; readonly hooks: FileHooks } | Refusal {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err: unknown) {
    return refused(wording.notJson(errorMessage(err)), debug);
  }

  const checked = parseHooksValue(parsed, form);
  if (!checked.ok) {
    return refused(wording.named(checked.reason), debug);
  }

  return { ok: true, hooks: { events: checked.events, declaresModule: checked.declaresModule } };
}

async function readStandardFile(
  context: ComposeContext,
): Promise<{ readonly ok: true; readonly hooks?: FileHooks } | Refusal> {
  const standard = await locateManifestCandidate(context.boundary, context.standardPath);
  if (standard.kind === "absent") {
    return { ok: true };
  }

  if (standard.kind !== "open") {
    return refused(`Path escapes plugin directory: ${STANDARD_FILE} (hooks)`, context.debug);
  }

  if ((await context.statKind(standard.path)) !== "file") {
    return { ok: true };
  }

  // Read failures keep their identity for the outer probe classifier.
  const raw = await context.readFileText(standard.path);
  return parseFileText(
    raw,
    "standard-file",
    { notJson: (message) => `hooks.json is not valid JSON: ${message}`, named: (reason) => reason },
    context.debug,
  );
}

/**
 * HSRC-02 / NFR-10 / D-14: the containment check of a manifest path, before
 * any stat or read. An absolute path, a path that leaves the plugin root, and
 * a link that points outside the source boundary are refused in Claude Code's
 * words.
 */
async function containedNamedPath(
  context: ComposeContext,
  raw: string,
): Promise<{ readonly ok: true; readonly absolutePath: string } | Refusal> {
  const contained = await resolveContainedComponentPath(
    context.pluginRoot,
    raw,
    "hooks",
    context.boundary,
  );
  return contained.ok
    ? contained
    : refused(`Path escapes plugin directory: ${raw} (hooks)`, context.debug);
}

// D-CF5-27: the standard file loads on its own, so a manifest path to it adds
// nothing. The check reads the path as written, before the containment check,
// so a `hooks/` directory or `hooks/hooks.json` that is a symbolic link inside
// the plugin loads as it does when no manifest path names it. An absolute path
// is never the standard file: it fails the containment check, as Claude Code
// refuses it.
function namesStandardFile(context: ComposeContext, raw: string): boolean {
  if (path.isAbsolute(raw) || path.resolve(context.pluginRoot, raw) !== context.standardPath) {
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

  // Read failures keep their identity for the outer probe classifier. Every
  // reason names the file as the manifest writes it.
  const text = await context.readFileText(absolutePath);
  const named = (reason: string): string => `${raw}: ${reason}`;
  const parsed = parseFileText(text, "named-file", { notJson: named, named }, context.debug);
  if (!parsed.ok) {
    return parsed;
  }

  context.loaded.add(absolutePath);
  return {
    ok: true,
    hooks: parsed.hooks,
    namedFile: path.relative(context.pluginRoot, path.resolve(context.pluginRoot, raw)),
  };
}

async function namedFileElement(context: ComposeContext, raw: string): Promise<ElementOutcome> {
  if (namesStandardFile(context, raw)) {
    return { ok: true };
  }

  const contained = await containedNamedPath(context, raw);
  if (!contained.ok) {
    return contained;
  }

  const { absolutePath } = contained;
  return namesLoadedFile(context, raw, absolutePath)
    ? { ok: true }
    : loadNamedFile(context, raw, absolutePath);
}

// `undefined`, `null`, and `""` declare nothing. A string is a path, and any
// other value is an inline event map, which `label` names in a refusal.
async function manifestElement(
  context: ComposeContext,
  element: unknown,
  label: string,
): Promise<ElementOutcome> {
  if (element === undefined || element === null || element === "") {
    return { ok: true };
  }

  if (typeof element === "string") {
    return namedFileElement(context, element);
  }

  const checked = parseHooksValue(element, "inline");
  if (!checked.ok) {
    return refused(`${label}${checked.reason}`, context.debug);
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
  for (const [index, element] of elements.entries()) {
    const label = Array.isArray(field) ? `hooks.${String(index)}` : "hooks";
    // eslint-disable-next-line no-await-in-loop -- elements load in manifest order, and the duplicate check reads the earlier loads
    const outcome = await manifestElement(context, element, label);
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

// D-CF5-20: `undefined`, `null`, and `""` declare nothing. A path or an array
// is a form Claude Code does not yet load from an entry, so nothing is read.
// Any other value is an inline event map.
function entrySource(hooks: unknown, debug: (line: string) => void): EntryOutcome {
  if (hooks === undefined || hooks === null || hooks === "") {
    return { ok: true };
  }

  if (typeof hooks === "string" || Array.isArray(hooks)) {
    return { ok: true, formRefused: true };
  }

  const checked = parseHooksValue(hooks, "inline");
  return checked.ok
    ? { ok: true, events: checked.events }
    : refused(`marketplace entry hooks${checked.reason}`, debug);
}

// HSRC-03 / HSRC-04: each event of the entry replaces that event of the
// composed map. A `Map` keeps a replaced event in its place and appends a new
// one. With no plugin.json, an entry that names an event starts from nothing.
function applyEntryEvents(
  composed: HooksConfig,
  entryEvents: HooksConfig,
  hasManifest: boolean,
): HooksConfig {
  const events = Object.entries(entryEvents);
  if (events.length === 0) {
    return composed;
  }

  const merged = new Map(hasManifest ? Object.entries(composed) : []);
  for (const [event, groups] of events) {
    merged.set(event, groups);
  }

  return Object.fromEntries(merged);
}

function declaredEventsOf(events: HooksConfig): string[] {
  return Object.entries(events)
    .filter(([event, groups]) => event.trim().length > 0 && groups.length > 0)
    .map(([event]) => event);
}

/**
 * Composes the hooks of `hooks/hooks.json`, of each element of the manifest
 * `hooks` field, and of the entry's inline `hooks`, then partitions the
 * composed map once (HSRC-01 to HSRC-04, D-RG2-01). A `manifest` of `null`
 * means the plugin has no plugin.json. The standard file is read only when it
 * is a file, and a read error propagates. A source that is not valid JSON or
 * fails the hook schema, and a path that Claude Code refuses, return the note
 * (D-RG2-02).
 */
export async function composeHooks(
  input: {
    readonly pluginRoot: string;
    readonly boundary?: ManifestBoundary | undefined;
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
    boundary: input.boundary ?? copyManifestBoundary(input.pluginRoot),
    pluginRoot: input.pluginRoot,
    pluginName: input.pluginName,
    standardPath: path.resolve(input.pluginRoot, STANDARD_FILE),
    loaded: new Set<string>(),
  };
  const standard = await readStandardFile(context);
  if (!standard.ok) {
    return standard;
  }

  const manifest = await manifestSources(context, input.manifest?.hooks);
  if (!manifest.ok) {
    return manifest;
  }

  const entry = entrySource(input.entry.hooks, context.debug);
  if (!entry.ok) {
    return entry;
  }

  const sources =
    standard.hooks === undefined ? manifest.sources : [standard.hooks, ...manifest.sources];
  const composed = applyEntryEvents(
    mergeEvents(sources),
    entry.events ?? {},
    input.manifest !== null,
  );
  const partition = partitionHooks(composed);
  return {
    ok: true,
    value: partition.supported,
    dropped: partition.dropped,
    mismatched: partition.mismatched,
    matcherMismatched: matcherMismatchedHooks(partition.supported),
    declaredEvents: declaredEventsOf(composed),
    declaresModule: sources.some((source) => source.declaresModule),
    namedFiles: manifest.namedFiles,
    ...(entry.formRefused && { entryFormRefused: true }),
  };
}
