// domain/plugin-resolver.ts
//
// Plugin compatibility resolver. Returns the discriminated `ResolvedPlugin`
// union locked by NFR-7: TypeScript refuses to compile any code that reads
// `pluginRoot` from the `unavailable` variant.
//
// Strict resolution combines entry, manifest, conventional, and standalone declarations.
//
// The type-only schema retains literal-tagged discriminator variants.
// Literal-tagged variants ARE the discriminator -- TypeScript narrowing
// works automatically on `switch (r.state)` / `if (r.state === ...)`.
//
// RES-01: `installable: true | false` is the primary materializability
// discriminator. The three-way `state` field keeps the secondary
// `"installable" | "partially-available" | "unavailable"` detail. Both true
// arms carry `pluginRoot` + component lists (D-64-06); the false `unavailable`
// arm is the minimal arm of a plugin that cannot install: a structural
// defect, or no supported component (D-NSC-01). It never carries
// `pluginRoot` (D-64-05, NFR-7). Structural precedence
// (D-64-07): a plugin that is both structurally broken AND declares
// unsupported component kinds resolves `unavailable`.
//
// HOOK-01 / WINV-01: `hooks` is admitted alongside `skills` / `commands` /
// `agents` / `workflows` / `mcpServers`. The supported component result is a
// closed set; the path-validation loop iterates a PRIVATE subset
// (`COMPONENT_PATH_KINDS`) because `hooks` carries no per-entry
// component-path semantics. The resolver composes the hooks of every source
// (`hooks/hooks.json`, the `plugin.json` field, and the marketplace entry)
// through `domain/hooks-composition.ts`; a refused source resolves
// `unavailable` (D-57-04, HSRC-02).
//
// MKT-02 / D-PL5-32: a hosted marketplace is one downloaded catalog file with
// no plugin directory, so every path entry it lists resolves `unavailable`
// with Claude Code's own reason.

import { readFile, stat } from "node:fs/promises";
import path from "node:path";

import { isErrnoException, PluginShapeError } from "../shared/errors.ts";
import { PathContainmentError, assertPathInside } from "../shared/path-safety.ts";
import {
  ENTRY_MALFORMED_NOTE,
  MANIFEST_ESCAPE_NOTE,
  MANIFEST_MALFORMED_NOTE,
  MANIFEST_NAME_REFUSED_NOTE,
  MANIFEST_UNPARSEABLE_NOTE,
  narrowUnsupportedKinds,
  SOURCE_DIR_MISSING_NOTE,
  STRICT_CONFLICT_NOTE_TAIL,
  USER_CONFIG_MALFORMED_NOTE,
  USER_CONFIG_UNSET_NOTE,
} from "../shared/probe-classifiers.ts";

import { collectStrictComponentPaths, type ComponentPathResolution } from "./component-paths.ts";
import { manifestFault, type PluginEntry } from "./components/plugin.ts";
import { resolveHooks, type HooksResolution } from "./hooks-resolution.ts";
import {
  copyManifestBoundary,
  inPlaceManifestBoundary,
  locateManifestCandidate,
  type ManifestBoundary,
} from "./manifest-containment.ts";
import { MANIFEST_CANDIDATES } from "./manifest-path.ts";
import { entryFaultOf } from "./manifest.ts";
import { effectiveMcpCompatibility, type ActiveMcpImplementation } from "./mcp-implementation.ts";
import { resolveStrictMcp, type McpResolution } from "./mcp-resolution.ts";
import {
  assertSafeName,
  componentPrefix,
  isReservedRecordKey,
  manifestNameRefusal,
} from "./name.ts";
import { pluginDisplay, type PluginDisplay } from "./plugin-display.ts";
import { readPluginSettings } from "./plugin-settings.ts";
import { resolveSkillHooks } from "./skill-hooks-resolution.ts";
import {
  parseEntrySource,
  parsePluginSource,
  type GitHubSource,
  type GitSubdirSource,
  type PathSource,
  type ParsedSource,
  type UrlSource,
} from "./source.ts";
import { collectUnsupportedKinds } from "./unsupported-components.ts";
import { parseUserConfig, resolveOptions, type UserConfigSchema } from "./user-config.ts";

import type {
  GitPluginRootResult,
  MaterializablePlugin,
  ResolveContext,
  ResolvedPlugin,
  ResolvedPluginInstallable,
  ResolvedPluginPartiallyAvailable,
  ResolvedPluginUnavailable,
  StatKind,
  StatKindReader,
} from "./resolver-types.ts";

async function defaultStatKind(statPath: string): Promise<StatKind> {
  try {
    const stats = await stat(statPath);

    if (stats.isDirectory()) {
      return "dir";
    }

    if (stats.isFile()) {
      return "file";
    }

    return null;
  } catch (err: unknown) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") {
      return null;
    }

    throw err;
  }
}

function statKindOf(ctx: ResolveContext): StatKindReader {
  return ctx.statKind ?? defaultStatKind;
}

function readFileTextOf(ctx: ResolveContext): (p: string) => Promise<string> {
  return ctx.readFileText ?? ((p: string) => readFile(p, "utf8"));
}

// ──────────────────────────────────────────────────────────────────────────
// Helpers
// ──────────────────────────────────────────────────────────────────────────

interface PartialResolution extends ComponentPathResolution, McpResolution, HooksResolution {
  declaredUserConfig?: UserConfigSchema;
}

function emptyResolution(): PartialResolution {
  // hooksValue is left absent (not `undefined`) to satisfy
  // exactOptionalPropertyTypes; consumers narrow on
  // `partial.hooksValue !== undefined`.
  return {
    supported: [],
    unsupported: [],
    notes: [],
    componentPaths: { skills: [], commands: [], agents: [], workflows: [] },
    mcpServers: {},
    declaredMcpServers: {},
  };
}

// D-64-05: the minimal unavailable arm, for a structural defect or for a
// plugin with nothing to install. Takes the notes and, for a plugin with
// nothing to install, its declared hook events (HSRC-05) and whether its
// entry's hooks form is refused (D-CF5-20), or `refusal`: the note that says
// why a hooks source (HSRC-02), conflicting manifests (D-RG2-03), or an entry
// (D-CPL5-08) is refused. It can carry author text but never spreads `pluginRoot` / component lists /
// `componentPaths` / `mcpServers`, so NFR-7 holds by construction.
function unavailable(
  name: string,
  notes: string[],
  extras?: {
    readonly hooksDeclaredEvents?: string[];
    readonly hooksEntryFormRefused?: true;
    readonly manifestDisplay?: PluginDisplay;
    readonly refusal?: string;
  },
): ResolvedPluginUnavailable {
  return {
    state: "unavailable",
    installable: false,
    name,
    notes,
    ...(extras?.hooksDeclaredEvents !== undefined && {
      hooksDeclaredEvents: extras.hooksDeclaredEvents,
    }),
    ...(extras?.hooksEntryFormRefused !== undefined && {
      hooksEntryFormRefused: extras.hooksEntryFormRefused,
    }),
    ...(extras?.manifestDisplay && { manifestDisplay: extras.manifestDisplay }),
    ...(extras?.refusal !== undefined && { refusal: extras.refusal }),
  };
}

/**
 * The plugin metadata each materializable arm carries, resolved once in the
 * preflight stage: `defaultEnabled` (DFEN-03) and `description` (ANAME-06).
 */
interface PluginMetadata {
  readonly texts: Pick<ResolvedPluginInstallable, "manifestDisplay">;
  readonly ownEngines: Pick<ResolvedPluginInstallable, "manifestEngines">;
  readonly ownName: Pick<ResolvedPluginInstallable, "manifestName">;
  readonly defaultEnabled: boolean;
  readonly description: string | undefined;
}

// The non-discriminant payload shared by the two materializable arms.
// Because `ResolvedPluginInstallable` and `ResolvedPluginPartiallyAvailable` differ
// only in `state`, `Omit<..., "state">` is the same structural type for both.
// Each constructor re-adds its own `state` literal and keeps its precise
// discriminated-union return type with no cast.
function materializableFields(
  name: string,
  pluginRoot: string,
  partial: PartialResolution,
  metadata: PluginMetadata,
): Omit<ResolvedPluginInstallable, "state"> {
  const { agentHookFlags = {}, mcpToolHookFlags = {} } = partial;
  return {
    installable: true,
    name,
    pluginRoot,
    supported: partial.supported,
    unsupported: partial.unsupported,
    notes: partial.notes,
    componentPaths: partial.componentPaths,
    // D-CF1-06: component-path collection creates the list only to add a kind.
    ...(partial.shadowedFolders !== undefined && { shadowedFolders: partial.shadowedFolders }),
    ...(partial.refusedListedSkillPaths !== undefined && {
      refusedListedSkillPaths: partial.refusedListedSkillPaths,
    }),
    mcpServers: partial.mcpServers,
    // MREC-01: every non-malformed declared server, for the install record.
    declaredMcpServers: partial.declaredMcpServers,
    ...(partial.mcpBundle !== undefined && { mcpBundle: partial.mcpBundle }),
    ...(partial.hooksValue !== undefined && { hooksValue: partial.hooksValue }),
    ...metadata.ownName,
    ...metadata.ownEngines,
    ...agentHookFlags,
    ...mcpToolHookFlags,
    ...(partial.skillHttpHookHosts !== undefined && {
      skillHttpHookHosts: partial.skillHttpHookHosts,
    }),
    ...(partial.hooksDeclaredEvents !== undefined && {
      hooksDeclaredEvents: partial.hooksDeclaredEvents,
    }),
    ...(partial.hooksNamedFiles !== undefined && { hooksNamedFiles: partial.hooksNamedFiles }),
    ...(partial.hooksEntryFormRefused !== undefined && {
      hooksEntryFormRefused: partial.hooksEntryFormRefused,
    }),
    ...(partial.declaredUserConfig !== undefined && {
      declaredUserConfig: partial.declaredUserConfig,
    }),
    ...(partial.orphanRewake !== undefined && { orphanRewake: partial.orphanRewake }),
    ...(partial.hookTypeMismatches !== undefined && {
      hookTypeMismatches: partial.hookTypeMismatches,
    }),
    ...(partial.hookMatcherMismatches !== undefined && {
      hookMatcherMismatches: partial.hookMatcherMismatches,
    }),
    ...(partial.droppedHooks !== undefined && { droppedHooks: partial.droppedHooks }),
    ...(partial.droppedMcpServers !== undefined && {
      droppedMcpServers: partial.droppedMcpServers,
    }),
    defaultEnabled: metadata.defaultEnabled,
    ...metadata.texts,
    ...(metadata.description !== undefined && { description: metadata.description }),
  };
}

function installable(
  name: string,
  pluginRoot: string,
  partial: PartialResolution,
  metadata: PluginMetadata,
): ResolvedPluginInstallable {
  return {
    state: "installable",
    ...materializableFields(name, pluginRoot, partial, metadata),
  };
}

// D-64-06: the partially-available arm. Identical payload to `installable`
// (including `pluginRoot`); only the `state` tag differs.
function partiallyAvailable(
  name: string,
  pluginRoot: string,
  partial: PartialResolution,
  metadata: PluginMetadata,
): ResolvedPluginPartiallyAvailable {
  return {
    state: "partially-available",
    ...materializableFields(name, pluginRoot, partial, metadata),
  };
}

// PURL-01 / D-77-01: the four installable source kinds return undefined. `path`
// derives its pluginRoot from marketplaceRoot; `url` / `git-subdir` / `github`
// derive theirs from the injected `resolveGitPluginRoot` callback. `npm` stays
// out of scope, and `unknown` is the NFR-12 forward-compat tail. The exhaustive
// switch keeps this sound: a future ParsedSource kind fails the compile.
type SupportedParsedSource = PathSource | GitHubSource | UrlSource | GitSubdirSource;

type SourceSupport =
  | { readonly kind: "supported"; readonly source: SupportedParsedSource }
  | { readonly kind: "rejected"; readonly reason: string };

/**
 * D-CPL5-08: the note of an entry that the reader of `marketplace.json`
 * refused, or `undefined`. The rules are in `domain/manifest.ts`, so the
 * resolver has none of its own.
 */
export function entryDefect(entry: PluginEntry): string | undefined {
  const fault = isReservedRecordKey(entry.name)
    ? `plugin name "${entry.name}" is reserved`
    : entryFaultOf(entry);
  return fault === undefined ? undefined : `${ENTRY_MALFORMED_NOTE}: ${fault}`;
}

function classifySourceSupport(parsedSource: ParsedSource): SourceSupport {
  switch (parsedSource.kind) {
    case "path":
    case "github":
    case "url":
    case "git-subdir":
      return { kind: "supported", source: parsedSource };
    case "npm":
    case "hosted":
      return { kind: "rejected", reason: `unsupported source kind: ${parsedSource.kind}` };
    case "unknown":
      return {
        kind: "rejected",
        reason: `unsupported source kind: unknown (${parsedSource.reason})`,
      };
  }
}

// Claude Code's reason for refusing a relative entry of a url-catalog
// marketplace, verbatim. The em dash stays escaped as `\u2014` because the
// fix-unicode-dashes hook rewrites a literal one.
const HOSTED_PATH_ENTRY_NOTE =
  "its marketplace entry path does not stay inside the marketplace directory (an absolute, climbing, network-shaped, backslash-containing or link-traversing entry, an entry of a fetched marketplace that resolves or opens outside its tree \u2014 or a relative entry in a url-catalog marketplace, which has no local directory)";

function listedByHostedCatalog(ctx: ResolveContext): boolean {
  return parsePluginSource(ctx.marketplaceSource).kind === "hosted";
}

async function sourceEscapeReason(
  ctx: ResolveContext,
  pluginRoot: string,
  rawSource: string,
): Promise<string | undefined> {
  try {
    await assertPathInside(ctx.marketplaceRoot, pluginRoot, `plugin source path "${rawSource}"`);
    return undefined;
  } catch (err: unknown) {
    if (err instanceof PathContainmentError) {
      return `source path escapes marketplace root: ${rawSource}`;
    }

    throw err;
  }
}

/** Distinguishes a missing candidate from a failed filesystem probe. */
async function manifestCandidateIsFile(
  ctx: ResolveContext,
  manifestPath: string,
): Promise<boolean> {
  try {
    return (await statKindOf(ctx)(manifestPath)) === "file";
  } catch (err: unknown) {
    if (isErrnoException(err) && (err.code === "ENOENT" || err.code === "ENOTDIR")) {
      return false;
    }

    // A failed stat is not evidence of absence. The manifest reader lets it
    // propagate, just like a read failure, without trying another file.
    throw err;
  }
}

/**
 * What one manifest read answers: its parsed manifest, or the structural note.
 * `refusal` stands beside the note of a file that is refused for what it holds (D-CPL5-08).
 */
type ManifestRead =
  | { ok: true; manifest: Record<string, unknown> | null }
  | { ok: false; reason: string; refusal?: string; manifest?: Record<string, unknown> };

/**
 * MANF-01 / MANF-02: reads the plugin's own manifest in `MANIFEST_CANDIDATES`
 * order, rejecting unusable candidates rather than trying another file.
 * MANF-05: no manifest at any candidate is a normal outcome, not a failure.
 *
 * D-PL2-24 / D-PL2-17: each candidate is located inside `boundary` first. A
 * link whose target leaves the boundary is the structural `unavailable` note
 * `MANIFEST_ESCAPE_NOTE` with the boundary's name and no path, like the other
 * escape notes (D-64-07). A link that cannot be resolved rethrows its error,
 * the resolver's unreadable-manifest outcome. A dangling link is no manifest.
 */
async function readManifest(
  ctx: ResolveContext,
  boundary: ManifestBoundary,
): Promise<ManifestRead> {
  for (const candidate of MANIFEST_CANDIDATES) {
    // D-01-07: ABSENCE is the only fall-through. The first candidate that
    // exists is this plugin's manifest and its read decides the outcome; a
    // present-but-unusable file never hands off to the next candidate.
    // eslint-disable-next-line no-await-in-loop -- D-01-07: the first existing manifest candidate wins
    const read = await readManifestCandidate(
      ctx,
      boundary,
      path.join(boundary.pluginRoot, candidate),
    );
    if (read !== undefined) {
      return read;
    }
  }

  // D-01-13 / MANF-05: absent at every candidate. A plugin declaring no
  // manifest at all still resolves, and still installs.
  return { ok: true, manifest: null };
}

/** One candidate's read, or `undefined` when it is absent. */
async function readManifestCandidate(
  ctx: ResolveContext,
  boundary: ManifestBoundary,
  candidatePath: string,
): Promise<ManifestRead | undefined> {
  const location = await locateManifestCandidate(boundary, candidatePath);
  switch (location.kind) {
    case "absent":
      return undefined;
    case "escapes":
      return { ok: false, reason: `${MANIFEST_ESCAPE_NOTE} ${boundary.label}` };
    case "unresolvable":
      throw location.error;
    case "open":
      return readOpenedManifest(ctx, location.path);
  }
}

async function readOpenedManifest(
  ctx: ResolveContext,
  manifestPath: string,
): Promise<ManifestRead | undefined> {
  if (!(await manifestCandidateIsFile(ctx, manifestPath))) {
    return undefined;
  }

  // Stat and read failures (e.g. EACCES) retain their identity for the outer probe classifier.
  const raw = await readFileTextOf(ctx)(manifestPath);
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    // D-CPL5-08: the parser's message quotes the file, so the note does not hold it.
    return { ok: false, reason: MANIFEST_UNPARSEABLE_NOTE, refusal: MANIFEST_UNPARSEABLE_NOTE };
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    const reason = `${MANIFEST_MALFORMED_NOTE}: must be object`;
    return { ok: false, reason, refusal: reason };
  }

  const manifest = parsed as Record<string, unknown>;
  const refusal = refusedManifestNote(manifest);
  return refusal === undefined
    ? { ok: true, manifest }
    : { ok: false, reason: refusal, refusal, manifest };
}

/** D-CPL5-02 / D-CPL5-08: why a parsed plugin.json refuses its plugin, or `undefined`. */
function refusedManifestNote(manifest: Readonly<Record<string, unknown>>): string | undefined {
  const name = manifestNameRefusal(manifest.name);
  if (name !== undefined) {
    return `${MANIFEST_NAME_REFUSED_NOTE}: ${name}`;
  }

  const fault = manifestFault(manifest);
  return fault === undefined ? undefined : `${MANIFEST_MALFORMED_NOTE}: ${fault}`;
}

/**
 * DFEN-02: decide the declared install-time enablement. The marketplace ENTRY
 * value wins over the `plugin.json` value in BOTH directions -- an entry `true`
 * beats a manifest `false` just as an entry `false` beats a manifest `true`.
 * Absent at both sites (including a plugin with no `plugin.json` at all, where
 * `manifest` is null) is `true`.
 *
 * DFEN-03: this is the only evaluation of the rule. Callers read the resolved
 * boolean off the materializable arm and never re-derive it.
 *
 * D-101-08: preflight reads manifest metadata before component resolution.
 * A manifest-only `defaultEnabled` never makes a plugin unavailable.
 *
 * Both `typeof` narrows are defense-in-depth, not validation: `entryFault` and
 * `manifestFault` have refused a value of another type already, so only
 * `boolean | undefined` can arrive. They are value tests rather than
 * key-presence tests because an explicitly-`undefined` property satisfies
 * `Type.Optional` and must fall through to the next source, and because the
 * manifest side is typed `unknown` and needs the narrow to type-check at all.
 * A non-boolean smuggled past a validator degrades to the default; there is
 * deliberately no error path here.
 */
function resolveDefaultEnabled(
  entry: PluginEntry,
  manifest: Record<string, unknown> | null,
): boolean {
  if (typeof entry.defaultEnabled === "boolean") {
    return entry.defaultEnabled;
  }

  if (typeof manifest?.defaultEnabled === "boolean") {
    return manifest.defaultEnabled;
  }

  return true;
}

/**
 * ANAME-06: the description written on every MCP server entry of the plugin.
 * The plugin's `plugin.json` value wins over the marketplace entry's, the
 * reverse of the display order (D-CPL5-05), because Claude Code names the plugin manifest
 * first. An empty string counts as absent at either site. Resolved once, here,
 * beside `defaultEnabled` (DFEN-03). The `typeof` narrow is needed because the
 * manifest side is typed `unknown`.
 */
function resolveDescription(
  entry: PluginEntry,
  manifest: Record<string, unknown> | null,
): string | undefined {
  if (typeof manifest?.description === "string" && manifest.description !== "") {
    return manifest.description;
  }

  return entry.description === "" ? undefined : entry.description;
}

type SourcePluginRoot =
  | { kind: "ok"; boundary: ManifestBoundary }
  | { kind: "unavailable"; result: ResolvedPluginUnavailable };

/**
 * PURL-01 / PURL-03: derive the pluginRoot for an already-supported source kind.
 *
 * - `path`, pinned (`ctx.resolvePathPluginRoot` AND `ctx.pathPluginPin` both
 *   present, D-07-06): delegate to the callback and switch on its
 *   discriminated result exactly like the git branch below -- `materialized`
 *   carries the pin-anchored pluginRoot (containment is enforced INSIDE the
 *   callback against ITS OWN clone root, not `marketplaceRoot`, because the
 *   root changes for a pinned install); `escapes` / `missing-subdir` carry
 *   their structural detail; `not-cached` reports the plugin is not
 *   installed.
 * - `path`, unpinned (either field absent): resolve under `marketplaceRoot`
 *   and run the NFR-10 escape check VERBATIM (regression-critical -- a
 *   `../escape` path source resolves `unavailable` with the
 *   marketplace-root escape note; also the back-compat path for `list` /
 *   `info`, which construct a `ResolveContext` with neither field).
 * - `url` / `git-subdir` / `github`: delegate to `ctx.resolveGitPluginRoot`.
 *   Absent callback => `unavailable` (path-only back-compat). Otherwise switch
 *   on the discriminated result: `materialized` carries the clone-anchored
 *   pluginRoot (D-77-03: git-subdir containment is enforced INSIDE the callback,
 *   surfacing here as `escapes`); `escapes` / `missing-subdir` carry their
 *   structural detail; `not-cached` reports the plugin is not installed.
 *
 * `parsedSource` is pre-narrowed by the caller's `sourceUnsupportedReason` gate,
 * so `npm` / `unknown` never reach here.
 *
 * D-PL5-32: a hosted catalog has no plugin directory, so the `path` arm of a
 * marketplace whose recorded source is hosted refuses first, before the
 * pinned callback and the escape check, with Claude Code's reason.
 *
 * D-PL2-17: the verdict carries the manifest boundary with the plugin root.
 * The unpinned path is read in place, bounded by the plugin and marketplace
 * directories; the pinned path and every git source are copies, bounded by
 * the plugin directory.
 */
async function deriveSourcePluginRoot(
  entry: PluginEntry,
  ctx: ResolveContext,
  parsedSource: SupportedParsedSource,
  partial: PartialResolution,
): Promise<SourcePluginRoot> {
  if (parsedSource.kind === "path") {
    if (listedByHostedCatalog(ctx)) {
      return {
        kind: "unavailable",
        result: unavailable(entry.name, [...partial.notes, HOSTED_PATH_ENTRY_NOTE]),
      };
    }

    if (ctx.resolvePathPluginRoot !== undefined && ctx.pathPluginPin !== undefined) {
      const pinnedRoot = await ctx.resolvePathPluginRoot(parsedSource, ctx.pathPluginPin);
      return pluginRootFromResult(entry, partial, pinnedRoot);
    }

    const pluginRoot = path.resolve(ctx.marketplaceRoot, parsedSource.raw);
    const escapeReason = await sourceEscapeReason(ctx, pluginRoot, parsedSource.raw);
    if (escapeReason !== undefined) {
      return {
        kind: "unavailable",
        result: unavailable(entry.name, [...partial.notes, escapeReason]),
      };
    }

    return { kind: "ok", boundary: inPlaceManifestBoundary(pluginRoot, ctx.marketplaceRoot) };
  }

  // url | git-subdir | github -- the injected policy owns clone-vs-probe and,
  // for git-subdir, the clone-root-anchored containment (NFR-10 / PURL-03).
  if (ctx.resolveGitPluginRoot === undefined) {
    return {
      kind: "unavailable",
      result: unavailable(entry.name, [
        ...partial.notes,
        `git source requires a clone-cache resolver`,
      ]),
    };
  }

  const gitRoot = await ctx.resolveGitPluginRoot(parsedSource);
  return pluginRootFromResult(entry, partial, gitRoot);
}

/**
 * Map a pinned-path or git root resolution to the source-root verdict:
 * `materialized` carries the pluginRoot, `escapes` / `missing-subdir` carry
 * their structural detail, and `not-cached` reports the plugin is not installed.
 */
function pluginRootFromResult(
  entry: PluginEntry,
  partial: PartialResolution,
  rootResult: GitPluginRootResult,
): SourcePluginRoot {
  switch (rootResult.kind) {
    case "materialized":
      return { kind: "ok", boundary: copyManifestBoundary(rootResult.pluginRoot) };
    case "escapes":
    case "missing-subdir":
      return {
        kind: "unavailable",
        result: unavailable(entry.name, [...partial.notes, rootResult.detail]),
      };
    case "not-cached":
      return {
        kind: "unavailable",
        result: unavailable(entry.name, [...partial.notes, `not installed`]),
      };
  }
}

/**
 * Steps 1-6 validate the source and metadata before strict resolution. Returns
 * either:
 *   - { kind: "ok", pluginRoot, manifest, partial } -- proceed to component resolution
 *   - { kind: "unavailable", result }               -- structural short-circuit
 *
 * D-64-07: every preflight short-circuit (bad source kind, path escape,
 * missing dir, malformed plugin.json) is a STRUCTURAL defect and resolves
 * `unavailable`.
 */
async function preflightStages(
  entry: PluginEntry,
  ctx: ResolveContext,
): Promise<
  | {
      kind: "ok";
      boundary: ManifestBoundary;
      manifest: Record<string, unknown> | null;
      partial: PartialResolution;
      // DFEN-03 / ANAME-06: resolved here, in the preflight stage before
      // component resolution.
      metadata: PluginMetadata;
    }
  | { kind: "unavailable"; result: ResolvedPluginUnavailable }
> {
  const partial = emptyResolution();
  // Caller bug if name validation throws -- entry came through PLUGIN_ENTRY_VALIDATOR.
  assertSafeName(entry.name);

  // Ahead of the PR-2 classification of the source below, because the stub of
  // a refused entry has an unknown source (D-CPL5-08).
  const defect = entryDefect(entry);
  if (defect !== undefined) {
    return {
      kind: "unavailable",
      result: unavailable(entry.name, [...partial.notes, defect], { refusal: defect }),
    };
  }

  // Classify source. PluginEntry.source is Type.Unknown() per MM-3.
  const parsedSource: ParsedSource = parseEntrySource(entry.source);

  // PR-2 case 1 / PURL-01: url / git-subdir / github / path are installable;
  // npm and unknown reject here.
  const sourceSupport = classifySourceSupport(parsedSource);
  if (sourceSupport.kind === "rejected") {
    return {
      kind: "unavailable",
      result: unavailable(entry.name, [...partial.notes, sourceSupport.reason]),
    };
  }

  // PR-2 case 2 / PURL-01 / PURL-03: derive the pluginRoot. Path sources resolve
  // it under marketplaceRoot with the NFR-10 escape check; git
  // sources delegate to the injected `resolveGitPluginRoot` callback, whose
  // discriminated result already carries the clone-root-anchored containment
  // outcome (D-77-03: git-subdir containment is the callback's responsibility,
  // never a marketplaceRoot-anchored check).
  const rooted = await deriveSourcePluginRoot(entry, ctx, sourceSupport.source, partial);
  if (rooted.kind === "unavailable") {
    return rooted;
  }

  const { boundary } = rooted;
  const pluginRoot = boundary.pluginRoot;

  // PR-2 case 3: source dir does not exist.
  if ((await statKindOf(ctx)(pluginRoot)) !== "dir") {
    return {
      kind: "unavailable",
      result: unavailable(entry.name, [
        ...partial.notes,
        `${SOURCE_DIR_MISSING_NOTE}: ${pluginRoot}`,
      ]),
    };
  }

  // PR-2 case 4: malformed plugin.json (best-effort -- absence is OK).
  const manifestResult = await readManifest(ctx, boundary);
  const display = pluginDisplay(undefined, manifestResult.manifest ?? undefined);
  const texts = Object.keys(display).length === 0 ? {} : { manifestDisplay: display };
  if (!manifestResult.ok) {
    return {
      kind: "unavailable",
      result: unavailable(entry.name, [...partial.notes, manifestResult.reason], {
        ...texts,
        ...(manifestResult.refusal !== undefined && { refusal: manifestResult.refusal }),
      }),
    };
  }

  const conflictNote = strictConflictNote(entry, manifestResult.manifest);
  if (conflictNote !== undefined) {
    return {
      kind: "unavailable",
      result: unavailable(entry.name, [...partial.notes, conflictNote], {
        ...texts,
        refusal: conflictNote,
      }),
    };
  }

  return {
    kind: "ok",
    boundary,
    manifest: manifestResult.manifest,
    partial,
    metadata: {
      texts,
      ownEngines:
        manifestResult.manifest !== null && Object.hasOwn(manifestResult.manifest, "engines")
          ? { manifestEngines: manifestResult.manifest.engines }
          : {},
      ownName: resolveManifestName(entry, manifestResult.manifest),
      defaultEnabled: resolveDefaultEnabled(entry, manifestResult.manifest),
      description: resolveDescription(entry, manifestResult.manifest),
    },
  };
}

/**
 * D-RG2-03: the entry keys that conflict with a `plugin.json` when the entry
 * sets `strict: false`. The key counts whatever its value, an empty `{}` or
 * `[]` included.
 */
const STRICT_CONFLICT_KEYS = ["hooks", "commands", "agents", "skills", "outputStyles", "themes"];

/**
 * HSRC-04 / D-RG2-03: Claude Code's note for an entry with its own
 * `strict: false` that holds a `STRICT_CONFLICT_KEYS` key beside a
 * `plugin.json`, or `undefined`. An entry with a `strict` of another type
 * never gets here, because the reader of `marketplace.json` refuses it.
 */
function strictConflictNote(
  entry: PluginEntry,
  manifest: Record<string, unknown> | null,
): string | undefined {
  const fields: Readonly<Record<string, unknown>> = entry;
  const conflicts =
    manifest !== null &&
    Object.hasOwn(fields, "strict") &&
    fields.strict === false &&
    STRICT_CONFLICT_KEYS.some((key) => Object.hasOwn(fields, key));
  return conflicts ? `Plugin ${entry.name}${STRICT_CONFLICT_NOTE_TAIL}` : undefined;
}

async function addUnsupportedKindNotes(
  entry: PluginEntry,
  manifest: Record<string, unknown> | null,
  boundary: ManifestBoundary,
  ctx: ResolveContext,
  partial: PartialResolution,
): Promise<boolean> {
  const settings = await readPluginSettings(boundary, manifest, async (candidate) => {
    if (!(await manifestCandidateIsFile(ctx, candidate))) {
      throw Object.assign(new Error("No regular settings file"), { code: "ENOENT" });
    }

    return readFileTextOf(ctx)(candidate);
  });
  let dirty = false;
  const kinds = await collectUnsupportedKinds(
    {
      entry,
      manifest,
      pluginRoot: boundary.pluginRoot,
      declaresHonoredSettings: settings !== undefined,
      declaresHookModule: partial.declaresHookModule === true,
      marketplaceName: ctx.marketplaceName,
    },
    statKindOf(ctx),
  );
  for (const kind of kinds) {
    partial.notes.push(`contains ${kind}`);
    partial.unsupported.push(kind);
    dirty = true;
  }

  return dirty;
}

/**
 * D-PG10-05 / D-PG10-06: the plugin's options. As for `mcpServers`, they come
 * from `plugin.json` when one exists and from the marketplace entry otherwise.
 * A malformed declaration is structural and returns true, so the plugin is
 * unavailable and `--partial` cannot admit it. Required options with no
 * default keep the plugin partially available.
 */
function resolveUserConfig(
  entry: PluginEntry,
  manifest: Record<string, unknown> | null,
  partial: PartialResolution,
): boolean {
  const declared = manifest === null ? entry.userConfig : manifest.userConfig;
  if (declared === undefined) {
    return false;
  }

  const parsed = parseUserConfig(declared);
  if (parsed.kind === "malformed") {
    partial.notes.push(`${USER_CONFIG_MALFORMED_NOTE}: ${parsed.detail}`);
    return true;
  }

  partial.declaredUserConfig = parsed.schema;
  const { unsetRequired } = resolveOptions(parsed.schema);
  if (unsetRequired.length > 0) {
    partial.notes.push(`${USER_CONFIG_UNSET_NOTE}: ${unsetRequired.join(", ")}`);
    partial.unsupported.push("userConfig");
  }

  return false;
}

/**
 * MM-5 strict: union of entry + manifest + implicit-by-convention + standalone-file
 * declarations, unless the entry sets `strict: false` beside a `plugin.json`
 * and declares a component key, which makes the plugin unavailable (D-RG2-03).
 */
export async function resolveStrict(
  entry: PluginEntry,
  ctx: ResolveContext,
): Promise<ResolvedPlugin> {
  const pre = await preflightStages(entry, ctx);

  if (pre.kind === "unavailable") {
    return pre.result;
  }

  const { boundary, manifest, partial, metadata } = pre;
  const { pluginRoot } = boundary;
  const prefix = componentPrefix(entry.name, metadata.ownName);
  const dirty = await runStructuralStages({ prefix, entry, ctx, pluginRoot, manifest, partial });
  const optionsDirty = resolveUserConfig(entry, manifest, partial);

  // Step 9 (PR-3 / PR-4): unsupported components declared explicitly or via
  // Claude Code default locations (.lsp.json, monitors/monitors.json, etc.).
  // `settings` comes from the honored keys in settings.json or plugin.json.
  // `mod` comes from the hooks stage's `declaresHookModule` fact.
  // `hooks` is not in UNSUPPORTED_COMPONENT_KINDS -- HOOK-01 admission is
  // owned by step 8b. D-64-07: this signal does NOT feed `dirty` (it is
  // not a structural defect); it is read separately via `partial.unsupported`
  // in the decision below.
  await addUnsupportedKindNotes(entry, manifest, boundary, ctx, partial);

  return decideResolution(entry.name, pluginRoot, partial, dirty || optionsDirty, metadata);
}

/**
 * D-P3-03: one MCP implementation's view of a materializable resolution. The
 * effective read recomputes the parts of the declared servers and of the MCP
 * tool hooks, as `list` does for a stored neutral record, so a fresh resolution
 * and a record read agree on every kind and on its order.
 */
function materializableViewFor(
  resolved: MaterializablePlugin,
  active: ActiveMcpImplementation,
): MaterializablePlugin {
  const effective = effectiveMcpCompatibility(
    {
      compatibility: {
        installable: resolved.state === "installable",
        notes: resolved.notes,
        unsupported: resolved.unsupported,
      },
      ...(resolved.mcpToolHook === true && { mcpToolHook: true }),
      ...(resolved.skillMcpToolHook === true && { skillMcpToolHook: true }),
    },
    {
      kind: "recorded",
      servers: Object.entries(resolved.declaredMcpServers).map(([name, config]) => ({
        name,
        config,
      })),
      bundle: resolved.mcpBundle === true,
    },
    active,
  );
  // Every implementation blocks what the neutral verdict blocks, so a view
  // with no blocked server comes from a resolution with no
  // `droppedMcpServers`, and the spread carries no stale list.
  const view = {
    ...resolved,
    unsupported: [...effective.unsupported],
    ...(effective.blocked.length > 0 && { droppedMcpServers: [...effective.blocked] }),
  };
  return effective.unsupported.length > 0
    ? { ...view, state: "partially-available" }
    : { ...view, state: "installable" };
}

/**
 * D-P3-03: the view of a resolution for one MCP implementation. The
 * resolver's own `state`, `unsupported` kind list, and `droppedMcpServers`
 * are the neutral verdict (D-P3-01); this gives the ones the named implementation
 * sees, so a server only one implementation blocks counts under that one.
 * `"none"` gives the neutral verdict back. No implementation changes an
 * `unavailable` resolution: a structural defect, or a plugin that has nothing
 * any implementation installs. So it returns as is.
 * Every caller names the implementation: there is no default.
 */
export function resolutionFor(
  resolved: MaterializablePlugin,
  active: ActiveMcpImplementation,
): MaterializablePlugin;
export function resolutionFor(
  resolved: ResolvedPlugin,
  active: ActiveMcpImplementation,
): ResolvedPlugin;
export function resolutionFor(
  resolved: ResolvedPlugin,
  active: ActiveMcpImplementation,
): ResolvedPlugin {
  return resolved.state === "unavailable" ? resolved : materializableViewFor(resolved, active);
}

/**
 * D-64-07: the STRUCTURAL accumulator (component-path / mcp / hooks defects).
 * The unsupported-component signal lives separately in `partial.unsupported`.
 * Every stage runs -- the flags are collected and folded at the end rather than
 * short-circuited.
 *
 * Component-path collection owns the closed skills/commands/agents/workflows
 * subset; hooks-config discovery remains the separate shared stage below.
 */
async function runStructuralStages(args: {
  readonly prefix: string;
  readonly entry: PluginEntry;
  readonly ctx: ResolveContext;
  readonly pluginRoot: string;
  readonly manifest: Record<string, unknown> | null;
  readonly partial: PartialResolution;
}): Promise<boolean> {
  const { entry, ctx, pluginRoot, manifest, partial } = args;
  const flags: boolean[] = [];

  flags.push(
    await collectStrictComponentPaths(
      { entry, manifest, pluginRoot, resolution: partial },
      statKindOf(ctx),
    ),
    await resolveStrictMcp(
      { entry, manifest, pluginRoot, resolution: partial },
      { statKind: statKindOf(ctx), readFileText: readFileTextOf(ctx) },
    ),
    // Step 8b (HOOK-01 / D-57-04, HSRC-01 to HSRC-04): compose
    // `<pluginRoot>/hooks/hooks.json`, each element of the manifest `hooks`
    // field (an inline object or the file a path names), and the entry's
    // inline `hooks`, and either add `hooks` to supported (parse OK) or flip
    // installable=false with the parse-failure detail. No file that the entry
    // names is read (D-CF5-20).
    await resolveHooks(
      { pluginRoot, entry, manifest, resolution: partial },
      { statKind: statKindOf(ctx), readFileText: readFileTextOf(ctx) },
    ),
    await resolveSkillHooks(
      { prefix: args.prefix, pluginRoot, resolution: partial },
      { readFileText: readFileTextOf(ctx) },
    ),
  );

  return flags.includes(true);
}

// D-NSC-01 / D-P3-01: a supported kind, or a declared MCP server that at least
// one MCP implementation runs. `droppedMcpServers` names the servers every
// implementation blocks. `mcpServers` is not read, because it holds only the
// servers pi-mcp-adapter runs (MSEL-04).
function hasSupportedComponent(partial: PartialResolution): boolean {
  if (partial.supported.length > 0) {
    return true;
  }

  const blocked = new Set((partial.droppedMcpServers ?? []).map(({ server }) => server));
  return Object.keys(partial.declaredMcpServers).some((server) => !blocked.has(server));
}

// D-NSC-01 / D-90-05: one note for each unsupported kind. A kind whose stage writes no
// note (a dropped hook, a blocked server, a bundle) gets a `contains <kind>`
// note in front of the plugin's own notes. `userConfig` has its own note, the
// unset-options note.
function unsupportedKindNotes(partial: PartialResolution): string[] {
  const added = partial.unsupported
    .filter((kind) => kind !== "userConfig" && !partial.notes.includes(`contains ${kind}`))
    .map((kind) => `contains ${kind}`);
  return [...added, ...partial.notes];
}

/**
 * D-64-01 / D-64-07: the three-way resolver decision, the neutral verdict.
 * Structural precedence: a structural defect (`structuralDirty`) wins over
 * any unsupported-component signal, so a plugin with both resolves
 * `unavailable` with its structural notes first and never leaks `pluginRoot`
 * through the `partially-available` arm. A plugin with no unsupported kind
 * is `installable`.
 *
 * A plugin with an unsupported kind and no supported component also resolves
 * `unavailable`. A supported component is a kind in `supported` (skills,
 * commands, agents, workflows, hooks) or a declared MCP server that at least
 * one MCP implementation runs (D-P3-01). The notes of this arm name each
 * unsupported kind, so a row can show the kind's own reason (D-90-05). Claude
 * Code installs such a plugin because it hosts LSP servers and hook modules.
 * This extension carries none of the plugin's components, so PR-3's
 * partially-available arm would admit an install that writes nothing.
 * D-NSC-01 sets this rule and amends PR-3.
 *
 * `resolutionFor` keeps its per-implementation view. A plugin whose servers
 * one implementation blocks still installs a neutral record that works when
 * the other implementation is active (D-P3-01, D-P3-03), so the view still
 * answers partially available there, and no implementation changes an
 * `unavailable` resolution.
 */
function decideResolution(
  name: string,
  pluginRoot: string,
  partial: PartialResolution,
  structuralDirty: boolean,
  metadata: PluginMetadata,
): ResolvedPlugin {
  if (structuralDirty) {
    const { hooksRefusal } = partial;
    return unavailable(name, partial.notes, {
      ...metadata.texts,
      ...(hooksRefusal !== undefined && { refusal: hooksRefusal }),
    });
  }

  if (partial.unsupported.length === 0) {
    return installable(name, pluginRoot, partial, metadata);
  }

  if (!hasSupportedComponent(partial)) {
    return unavailable(name, unsupportedKindNotes(partial), {
      ...metadata.texts,
      ...(partial.hooksDeclaredEvents !== undefined && {
        hooksDeclaredEvents: partial.hooksDeclaredEvents,
      }),
      ...(partial.hooksEntryFormRefused !== undefined && {
        hooksEntryFormRefused: partial.hooksEntryFormRefused,
      }),
    });
  }

  return partiallyAvailable(name, pluginRoot, partial, metadata);
}

/**
 * NOTINSTALLMSG-01 / PR-6: the reasons of a partially-available plugin's
 * refusal. The resolver writes a `contains <kind>` note for each kind it
 * cannot install. It writes no note for a dropped hook (D-CF5-20) or for a
 * server the active implementation cannot run (MREC-06). With no note, the
 * message would end at the colon. So this gives the notes when there is at
 * least one, and otherwise the kind tokens of `narrowUnsupportedKinds`
 * (D-64-02), which the install row also shows. When a row narrows these
 * tokens again, they add no reason, so every row brace stays the same.
 */
function refusalReasons(resolved: ResolvedPluginPartiallyAvailable): readonly string[] {
  return resolved.notes.length > 0 ? resolved.notes : narrowUnsupportedKinds(resolved.unsupported);
}

/**
 * PR-6: narrow to installable-or-throw.
 *
 * Throws `PluginShapeError` (typed discriminated carrier) so catch sites
 * dispatch on `instanceof PluginShapeError` + `.kind` rather than
 * substring-matching `.message`. The `reasons` array holds the resolver's
 * notes, or, for a partially-available plugin with no note, its kind tokens
 * (`refusalReasons`). These are free-form strings; closed `Reason` narrowing
 * happens at the renderer boundary in `classifyEntityShapeError`.
 */
export function requireInstallable(
  resolved: ResolvedPlugin,
  op: "install" | "update" = "install",
): asserts resolved is ResolvedPluginInstallable {
  if (!resolved.installable) {
    throw new PluginShapeError({
      kind: op === "update" ? "no-longer-installable" : "not-installable",
      plugin: resolved.name,
      reasons: resolved.notes,
      partialable: false,
      unsupportedKinds: [],
      ...(resolved.refusal !== undefined && { refusal: resolved.refusal }),
    });
  }

  if (resolved.state === "installable") {
    return;
  }

  throw new PluginShapeError({
    kind: op === "update" ? "no-longer-installable" : "not-installable",
    plugin: resolved.name,
    reasons: refusalReasons(resolved),
    // SEV-02 / D-69-03: `partially-available` is partially-available; `unavailable`
    // (a structural defect, or a plugin with nothing to install) is one
    // `--partial` cannot help -- carry the distinction the render row uses to
    // condition the `--partial` hint.
    partialable: true,
    // IN-02 / RSTATE-05: thread the typed unsupported-kind list so the
    // failure-row composer renders per-kind markers (e.g. `unsupported hooks`)
    // via the same `narrowUnsupportedKinds` path `list`/`info` use. Only the
    // `partially-available` arm carries the field; `unavailable` keeps an empty list,
    // and its reasons come from `notes`: a structural note, or the kind notes of
    // D-NSC-01.
    unsupportedKinds: resolved.unsupported,
  });
}

/**
 * D-64-04 (RSTATE-04): the `--partial` narrowing gate. Admits both
 * `installable` and `partially-available` (`--partial` can degrade past the
 * unsupported parts)
 * but still rejects `unavailable` (a structural defect, or a plugin with nothing
 * to install -- `--partial` cannot help, NFR-7). Throw shape mirrors `requireInstallable`; `resolved.notes` exists on all
 * three arms so `reasons` compiles.
 *
 * BFILL-01 / D-18-06: reinstall resolves through this gate (the shared
 * runner admits a partial candidate for it), so it can re-materialize a
 * partially-installed (`partially-available`) plugin in place. `install
 * --partial` and `update --partial` resolve through it too.
 */
export function requirePartialInstallable(
  resolved: ResolvedPlugin,
  op: "install" | "update" = "install",
): asserts resolved is ResolvedPluginInstallable | ResolvedPluginPartiallyAvailable {
  if (resolved.installable) {
    return;
  }

  throw new PluginShapeError({
    kind: op === "update" ? "no-longer-installable" : "not-installable",
    plugin: resolved.name,
    reasons: resolved.notes,
    // SEV-02 / D-69-03: this gate only ever throws for `unavailable`
    // (`installable`/`partially-available` return above), which `--partial` cannot help --
    // never partialable.
    partialable: false,
    ...(resolved.refusal !== undefined && { refusal: resolved.refusal }),
  });
}

function resolveManifestName(
  entry: PluginEntry,
  manifest: Record<string, unknown> | null,
): Pick<ResolvedPluginInstallable, "manifestName"> {
  const manifestName = manifest?.name;
  return typeof manifestName === "string" && manifestName !== entry.name ? { manifestName } : {};
}
