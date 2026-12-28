// orchestrators/plugin/info.ts
//
// Read-only info surface for `info <plugin>@<marketplace>`. MUST NOT
// touch the network (NFR-5) -- no `platform/git`, no `DEFAULT_GIT_OPS`,
// no `refreshGitHubClone`. The architecture gate enforces this structurally.
// IL-2: exactly one `notify()` call per invocation.
//
// INFO-05 source-kind gate: `"path"` sources are locally resolvable.
// `npm` / `unknown` sources stay unresolved (`componentsResolved: false`).
// The gate excludes non-resolvable SOURCES, not the not-installable
// verdict: a path-source plugin whose resolver returned
// `installable: false` (e.g. unsupported hooks, persistence-vs-disk
// disagreement) still enumerates components from disk via
// `composeResolvedComponents` on the not-installable variant -- both
// variants carry symmetric `componentPaths` / `mcpServers`, and the hooks
// line comes from the composed `hooksValue` of every hook source (HSRC-05).
//
// RSTA-01 / RSTA-04 / RSTA-05 / RSTA-06 / D-80-04: a git source (url /
// git-subdir / github) is classified from its fs-only clone/mirror
// presence via `makePresenceProbe`. A COLD clone renders `(remote)` +
// `components: not resolved`, plus the entry-declared `dependencies:` line
// when the entry declares one (D-01-32); a WARM one resolves fs-only via the
// three-way resolver against the on-disk tree (available /
// partially-available / unavailable) and enumerates components from
// that warm `pluginRoot`. Reading the warm clone is fs-only -- never a
// fetch -- so NFR-5 holds.

import path from "node:path";

import { discoverPluginAgents, leftOutNotices } from "../../bridges/agents/index.ts";
import { discoverPluginWorkflows } from "../../bridges/workflows/index.ts";
import {
  scanClaudeServerVariables,
  type ClaudeEnv,
  type ServerVariableScan,
} from "../../domain/claude-mcp-variables.ts";
import {
  isMarketplaceRootSource,
  refusedListedSkillPathMessages,
  resolveContainedComponentPath,
} from "../../domain/component-paths.ts";
import { BUCKET_A_EVENTS } from "../../domain/components/hook-events.ts";
import { isClaudeHookEvent } from "../../domain/components/hooks/claude-hook-events.ts";
import {
  type AgentHookFlags,
  needsPiSubagents,
} from "../../domain/components/hooks/pi-subagents-need.ts";
import {
  hookSummaryEntriesFromPersisted,
  projectHookSummaryEntries,
} from "../../domain/components/hooks.ts";
import {
  isRenderableDependencyToken,
  parseDeclaredDependencies,
  type DeclaredDependency,
} from "../../domain/dependencies.ts";
import { forkFrontmatterOf } from "../../domain/fork-plan.ts";
import { httpHookHosts } from "../../domain/hooks-resolution.ts";
import {
  copyManifestBoundary,
  inPlaceManifestBoundary,
} from "../../domain/manifest-containment.ts";
import { lookupDeclaredPlugin } from "../../domain/manifest-lookup.ts";
import { MANIFEST_CANDIDATES } from "../../domain/manifest-path.ts";
import { loadMarketplaceManifest, type MarketplaceManifest } from "../../domain/manifest.ts";
import { hasMcpToolHook, profileFor } from "../../domain/mcp-implementation.ts";
import { type DroppedMcpServer } from "../../domain/mcp-server-features.ts";
import { assertRecordedMarketplaceName, mcpServerDisplayName } from "../../domain/name.ts";
import { optionStatesOf } from "../../domain/option-state.ts";
import { resolutionFor, resolveStrict } from "../../domain/plugin-resolver.ts";
import { parseSkillSourceFrontmatter } from "../../domain/skill-source-frontmatter.ts";
import {
  parsePluginSource,
  type GitBackedSource,
  type ParsedSource,
  type PathSource,
} from "../../domain/source.ts";
import { rowClaimsInstallDisabled } from "../../domain/unsupported-components.ts";
import {
  parseUserConfig,
  type ResolvedOptions,
  type UserConfigSchema,
} from "../../domain/user-config.ts";
import { declaredVersionWithPin, shaVersion } from "../../domain/version.ts";
import { forMessage } from "../../domain/workflow-script.ts";
import { loadAgentsIndex } from "../../persistence/agents-index-io.ts";
import { locationsFor, type ScopedLocations } from "../../persistence/locations.ts";
import { optionOwnerOf } from "../../persistence/option-owner.ts";
import { readSavedOptions, type SavedOptions } from "../../persistence/saved-options.ts";
import {
  isRecordedButDisabled,
  loadState,
  recordedOptionsOf,
  type ExtensionState,
  type PluginInstallRecord,
} from "../../persistence/state-io.ts";
import { workflowDirsRelation } from "../../persistence/workflow-dirs.ts";
import { mcpStatusLookup } from "../../platform/mcp-status.ts";
import { stripBom } from "../../shared/bom.ts";
import { companionRequirements, type McpDependency } from "../../shared/concerns/soft-dep.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import {
  errorMessage,
  isErrnoException,
  rethrowInvalidGitHubBaseUrl,
  StateLockCompromisedError,
  StateLockHeldError,
} from "../../shared/errors.ts";
import { classifyGitFailure } from "../../shared/git-failure-classifiers.ts";
import { notify } from "../../shared/notification-dispatch.ts";
import { agentGrantLeftOut, printable } from "../../shared/notification-mcp.ts";
import { type ContentReason } from "../../shared/notification-types.ts";
import {
  type MarketplaceDetails,
  type McpServerSummaryEntry,
  type NotificationMessage,
  type PluginInfoMessage,
  type PluginInfoRow,
  type PluginOptionState,
} from "../../shared/notification-types.ts";
import {
  notifyWithContext,
  type MarketplaceRows,
  type Plural,
} from "../../shared/notify-context.ts";
import { ownValue } from "../../shared/own-key.ts";
import { assertPathInside } from "../../shared/path-safety.ts";
import {
  narrowProbeError,
  narrowResolverNotes,
  narrowUnsupportedKinds,
} from "../../shared/probe-classifiers.ts";
import { redactAbsolutePaths } from "../../shared/redact-absolute-paths.ts";
import { withExistingScopeLock } from "../../transaction/with-state-guard.ts";
import { authBundleFor } from "../auth-host.ts";
import { pluginCloneTransport, withOwnCloneNotes } from "../github-transport.ts";
import {
  crossScopeFlag,
  defaultPluginTransportContext,
  marketplaceNotAddedMessage,
} from "../marketplace/shared.ts";
import { recordedServersSourceFor, recordedMcpServers } from "../mcp/recorded-servers.ts";
import { optionFaultReasonOf, refusedOptionSentences } from "../reconcile/delisted-plugins.ts";
import { collectMarketplaceRecordsByScope, type ScopedMarketplaceRecord } from "../scope-fanout.ts";

import {
  canonicalCloneUrl,
  isPinnedSource,
  materializeOrRefreshPluginMirror,
  materializePluginClone,
  resolveGitPluginRootWithSubdir,
  resolvePluginPin,
  sourceWantsSubmodules,
} from "./clone-cache.ts";
import { workflowAgentNotes } from "./discover-names.ts";
import { makePresenceProbe } from "./git-source-probe.ts";
import { withMcpServerStatus } from "./info-mcp-status.ts";
import {
  PLUGIN_INFO_CONTEXT,
  type PluginInfoCascadeMsg,
  withInfoCloneNote,
} from "./info.messaging.ts";
import { readRecordMcpVerdict } from "./mcp-verdict-read.ts";
import { mcpDependencyOf, recordMcpDependency } from "./mcp-verdict.ts";
import {
  hookMatcherMismatchText,
  hookTypeMismatchText,
  resolveDeclaredPluginVersion,
} from "./shared.ts";

import type { ActiveMcpImplementation, McpToolHookFlags } from "../../domain/mcp-implementation.ts";
import type { SavedPluginOptions } from "../../domain/option-values.ts";
import type {
  GitPluginRootResult,
  MaterializablePlugin,
  RefusedListedSkillPath,
  ResolveContext,
  ResolvedPluginInstallable,
  ResolvedPluginUnavailable,
  ResolvedPluginPartiallyAvailable,
} from "../../domain/resolver-types.ts";
import type { McpStatusReaders } from "../../platform/mcp-status.ts";
import type { NotificationContext, SoftDepStatus } from "../../platform/pi-api.ts";
import type { HookSummaryEntry } from "../../shared/concerns/hooks.ts";
import type { NotificationRun } from "../../shared/notification-run.ts";
import type { Scope } from "../../shared/types.ts";
import type { CloneTransport, PluginTransportContext } from "../github-transport.ts";
import type { PinnedGitSource } from "./clone-cache.ts";
import type { WorkflowNoteScript } from "./discover-names.ts";
import type { Dirent } from "node:fs";

// INFO-05: BUCKET_A_EVENTS is a string[] tuple; rewrap as a Set for O(1)
// membership tests in `readLenientHookSummary`'s per-event supported flag.
// Module-scope so the Set is allocated once across all info.ts call sites.
const BUCKET_A_EVENTS_SET: ReadonlySet<string> = new Set<string>(BUCKET_A_EVENTS);

export interface GetPluginInfoOptions {
  readonly ctx: NotificationContext;
  /**
   * D-05: the command run. Info surfaces carry no soft-dependency markers;
   * the run keeps every emission of the command, including the multi-block
   * fan-out and the failure loop, on one snapshot. ADET-01: that snapshot
   * also stamps the `requires:` entries on every resolved row.
   */
  readonly run: NotificationRun;
  /**
   * ASTAT-01 / ASTAT-02 / MSEL-01: the extension load's status readers, one
   * per MCP implementation. Info reads the last statuses from the reader of
   * the run's active implementation (pi-mcp-adapter's under `none`) and
   * stamps each written server's state. It never connects a server and never
   * asks for a snapshot. Under `--scope user` info also reads the project
   * scope's installation record, read-only, to mark the servers it overrides.
   */
  readonly mcpStatus: McpStatusReaders;
  /**
   * BLT-05 / D-MB-09: whether Pi trusts the project, which decides the
   * built-in status `project not trusted`.
   */
  readonly projectTrusted: boolean;
  readonly marketplace: string;
  readonly plugin: string;
  /** When omitted, fan-out across BOTH scopes (project-first per INFO-03). */
  readonly scope?: Scope;
  /**
   * ISO-01: `false` while the scope roots are shared or uncertain. The project
   * scope is then the user scope's own store, so a user row reads no project
   * record and no server reads overridden by it.
   */
  readonly readsProjectScope?: false;
  /** Project-scope cwd (ignored for user scope). */
  readonly cwd: string;
  /**
   * FTCH-03 / D-81-04: fetch the git-source clone/mirror THEN resolve and list
   * components in one step. Network on cache miss (pinned) or on the mirror
   * refresh (unpinned) (D-81-05, MIRR-02); a fetch failure degrades to the
   * existing `components: not resolved` arm with an existing closed-set reason.
   * The one exception is an invalid GitHub base override, which fails the
   * command (GHB-03). Omitted / false keeps info network-free (bare info
   * behaves exactly as before).
   */
  readonly fetch?: boolean;
  /**
   * Test-only clone-cache seam override. When undefined (production), the
   * git-source fetch flows through the real `resolvePluginPin` /
   * `materializePluginClone` / `materializeOrRefreshPluginMirror` imports; tests
   * inject mock-backed versions so `info --fetch` runs without the network.
   */
  readonly cloneCacheSeam?: InfoCloneCacheSeam;
  /**
   * D-SG-19: the command's GitHub transport context for `--fetch`.
   * Omitted, `info --fetch` makes one for the command.
   */
  readonly transportContext?: PluginTransportContext;
}

/**
 * The complete filesystem authority required by the plugin-info surface.
 * Text reads are always UTF-8 and directory listings always return Node
 * directory entries so file-kind classification remains in this module.
 */
export interface PluginInfoReader {
  /** Resolves a local tree using the same path and cached Git context as the strict resolver. */
  readonly resolvePlugin?: typeof resolveStrict;
  readonly readTextFile: (filePath: string) => Promise<string>;
  readonly listDirectory: (directoryPath: string) => Promise<readonly Dirent[]>;
  /** Follows symlinks; true only for a regular file. */
  readonly isRegularFile: (filePath: string) => Promise<boolean>;
}

/**
 * FTCH-04 / NFR-5: injected clone-cache seam for the `info --fetch` hook. info.ts
 * is not in `NETWORK_SEAMS`, so BLOCK F in `eslint.config.js` gates it, and
 * the fetch-materialize flows through the sibling `clone-cache.ts` seam by name
 * -- info NEVER references the git ops directly. Mirrors
 * `install-clone-probe.ts::InstallCloneCacheSeam`. Production leaves it undefined and info
 * uses the real imports (which default to the real git backend internally).
 */
export interface InfoCloneCacheSeam {
  readonly resolvePluginPin: typeof resolvePluginPin;
  readonly materializePluginClone: typeof materializePluginClone;
  readonly materializeOrRefreshPluginMirror: typeof materializeOrRefreshPluginMirror;
}

/**
 * FTCH-03 / D-81-05: derive the per-command fetch context from the caller
 * options. Returns undefined unless `--fetch` was passed (so every row builder
 * stays fs-only for bare info). Production defaults to the real clone-cache
 * imports; tests inject mock-backed seams. Every clone binds the bundle of
 * its address (`authBundleFor`, FTCH-06), and the command's one transport
 * context, the caller's or one `newTransportContext` makes, gives every clone
 * of both scopes one probe (D-SG-19).
 */
function buildInfoFetchContext(
  opts: GetPluginInfoOptions,
  newTransportContext: () => PluginTransportContext,
): InfoFetchContext | undefined {
  if (opts.fetch !== true) {
    return undefined;
  }

  return {
    seam: opts.cloneCacheSeam ?? {
      resolvePluginPin,
      materializePluginClone,
      materializeOrRefreshPluginMirror,
    },
    transportContext: opts.transportContext ?? newTransportContext(),
    subject: `${opts.plugin}@${opts.marketplace}`,
  };
}

type MarketplaceRecord = ExtensionState["marketplaces"][string];

/**
 * A `"path"` source (relative to the marketplace root) is locally
 * resolvable; every other kind lives at an unsynced external location
 * the orchestrator MUST NOT fetch (NFR-5). Exhaustive `switch (src.kind)`
 * over `ParsedSource`; the explicit return type keeps a future source kind a
 * compile-time error rather than silently treating it as local.
 */
function isLocallyResolvable(src: ParsedSource): src is PathSource {
  switch (src.kind) {
    case "path":
      return true;
    case "github":
    case "url":
    case "git-subdir":
    case "npm":
    case "hosted":
    case "unknown":
      return false;
  }
}

/**
 * RSTA-01 / RSTA-06: a git-clonable source (url / git-subdir / github). These
 * three kinds materialize from a remote clone at install time. Offline, a
 * not-installed git entry is classified from its fs-only clone/mirror presence
 * (D-80-04): a COLD clone renders `(remote)`; a WARM one resolves fs-only via
 * the three-way resolver. `npm` / `unknown` are NOT git sources (they stay on
 * the structural `(unavailable)` path), and `path` is the locally-resolvable
 * kind handled by its own arm. Narrows to the git-source union so callers can
 * feed the presence probe (whose input is exactly these three kinds).
 */
function isGitSource(src: ParsedSource): src is GitBackedSource {
  return src.kind === "url" || src.kind === "git-subdir" || src.kind === "github";
}

/**
 * Re-derive `pluginRoot` for a path-source plugin so the info surface
 * can call `composeResolvedComponents` against the resolver's
 * NOT-installable variant (NFR-7 keeps `pluginRoot` off that variant).
 * Mirrors `preflightStages`'s derivation -- same `path.resolve` against
 * `marketplaceRoot` + the raw user input -- AND re-asserts NFR-10
 * containment via `assertPathInside`. The resolver's `sourceEscapeReason`
 * accepted these paths at install time, but the marketplace clone can
 * mutate between install and info-render (manifest edit, symlink swap),
 * so a fresh check here prevents `composeResolvedComponents` from
 * walking a directory outside the marketplace root. A containment
 * failure throws `PathContainmentError`. This throw is raised BEFORE
 * `buildNotInstallablePathRowFields`'s inner try (which wraps
 * `composeResolvedComponents` only), so it propagates past that helper to
 * the ROW builder. Both row callers -- `buildInstalledRow` and
 * `buildNotInstalledRow` (WR-02) -- wrap their `buildNonInstallableRowFields`
 * call in an outer try/catch, so the error surfaces via `narrowProbeError`'s
 * generic-Error arm (`unreadable`) rather than escaping `getPluginInfoWithReader`.
 * The programmer-bug `throw new Error(...)` on the non-path source kind
 * likewise propagates to and is classified by those same outer catches.
 */
async function derivePluginRootForInfo(
  marketplaceRoot: string,
  source: PathSource,
): Promise<string> {
  const pluginRoot = path.resolve(marketplaceRoot, source.raw);
  await assertPathInside(marketplaceRoot, pluginRoot, `plugin source for "${source.raw}"`);
  return pluginRoot;
}

/** The component kinds `info` lists by name from their directories. */
type NamedComponentKind = "skills" | "commands" | "agents";

/**
 * Extracts the displayable name from a single directory entry per `kind`, or
 * `undefined` when the entry does not qualify.
 */
function nameFromEntry(
  entry: { name: string; isDirectory(): boolean; isFile(): boolean },
  kind: NamedComponentKind,
): string | undefined {
  if (kind === "skills") {
    return entry.isDirectory() ? entry.name : undefined;
  }

  // commands + agents: `.md` files; strip the suffix for display.
  return entry.isFile() && entry.name.endsWith(".md") ? entry.name.slice(0, -3) : undefined;
}

/** A listed component's name and the file its frontmatter is read from. */
type ComponentFile = readonly [name: string, file: string];

/** D-RG6-07: the file that holds a listed component's frontmatter. */
function componentFile(abs: string, name: string, kind: NamedComponentKind): string {
  return kind === "skills" ? path.join(abs, name, "SKILL.md") : path.join(abs, `${name}.md`);
}

/**
 * D-PG4-01: the names one declared directory contributes, each with the file
 * that holds its frontmatter (D-RG6-07). A skills directory
 * whose entries hold a regular file `SKILL.md` is itself one skill, named by
 * its folder, as the skills bridge's `isSelfSkillDir` reads it; a `SKILL.md`
 * directory or link does not count.
 */
function componentFilesFromEntries(
  abs: string,
  entries: readonly { name: string; isDirectory(): boolean; isFile(): boolean }[],
  kind: NamedComponentKind,
): readonly ComponentFile[] {
  if (kind === "skills" && entries.some((entry) => entry.name === "SKILL.md" && entry.isFile())) {
    return [[path.basename(abs), path.join(abs, "SKILL.md")]];
  }

  return entries.flatMap((entry) => {
    const name = nameFromEntry(entry, kind);
    return name === undefined ? [] : [[name, componentFile(abs, name, kind)] as const];
  });
}

/**
 * Read directory entries. ENOENT / ENOTDIR yield an empty array
 * (declared dir doesn't exist yet -- a legitimate "no components in
 * this kind" state). Every other failure (EACCES, EPERM, EIO, ...)
 * PROPAGATES so the row builder can classify via `narrowProbeError`
 * and surface a `{permission denied}` / `{unreadable}` reason rather
 * than silently rendering as "no components declared".
 */
async function readEntriesOrEmpty(
  reader: PluginInfoReader,
  abs: string,
): Promise<readonly { name: string; isDirectory(): boolean; isFile(): boolean }[]> {
  return (await readEntriesOrMissing(reader, abs)) ?? [];
}

/**
 * Read directory entries, or `undefined` when `abs` is missing or is not a
 * directory (ENOENT / ENOTDIR). Every other failure propagates, as in
 * `readEntriesOrEmpty`.
 */
async function readEntriesOrMissing(
  reader: PluginInfoReader,
  abs: string,
): Promise<readonly { name: string; isDirectory(): boolean; isFile(): boolean }[] | undefined> {
  try {
    return await reader.listDirectory(abs);
  } catch (err) {
    if (isErrnoException(err) && (err.code === "ENOENT" || err.code === "ENOTDIR")) {
      return undefined;
    }

    throw err;
  }
}

/**
 * Walk one or more component-kind DIRECTORIES (relative to the plugin
 * root) and accumulate the per-kind component NAMES, each with the file that
 * holds its frontmatter (D-RG6-07).
 *
 * For each declared directory:
 *   - skills:   a directory that holds a regular `SKILL.md` is one skill
 *               named by its folder, and its subfolders are not skills
 *               (D-PG4-01); any other directory lists its subdirectory
 *               NAMES (`isSkillDir` filtering is bridge-layer only -- info
 *               surfaces authoring intent).
 *   - commands: file entries -> basename minus `.md` suffix.
 *   - agents:   file entries -> basename minus `.md` suffix.
 *
 * Read failures of ENOENT/ENOTDIR yield an empty bucket (declared dir
 * doesn't exist yet -- legitimate "no components" state). Every other
 * failure propagates so the row builder can classify via
 * `narrowProbeError` and surface a `{permission denied}` / `{unreadable}`
 * reason rather than silently rendering as "no components". The
 * renderer requires PRE-SORTED arrays; `componentNames` sorts them.
 */
async function discoverComponentFiles(
  reader: PluginInfoReader,
  pluginRoot: string,
  componentDirs: readonly string[],
  kind: NamedComponentKind,
): Promise<ReadonlyMap<string, string>> {
  const found: ComponentFile[] = [];
  for (const rel of componentDirs) {
    const abs = path.isAbsolute(rel) ? rel : path.join(pluginRoot, rel);
    // eslint-disable-next-line no-await-in-loop -- bounded by the declared component dirs, one readdir each
    const entries = await readEntriesOrEmpty(reader, abs);
    found.push(...componentFilesFromEntries(abs, entries, kind));
  }

  // The first directory that lists a name keeps it: the map is built in
  // reverse, so an earlier entry overwrites a later one.
  found.reverse();
  return new Map(found);
}

/** The sorted names of `files`, as `discoverComponentFiles` found them. */
function componentNames(files: ReadonlyMap<string, string>): readonly string[] {
  return sortComponentNames([...files.keys()]);
}

/**
 * D-RG6-07: whether a listed skill or command file's frontmatter forks. A
 * file that does not read or does not parse forks nothing, as the bridges
 * stage such a file with no fork.
 */
async function fileForks(reader: PluginInfoReader, file: string): Promise<boolean> {
  try {
    const { frontmatter } = parseSkillSourceFrontmatter(
      stripBom(await reader.readTextFile(file)),
    ).parsed;
    return forkFrontmatterOf(frontmatter) !== undefined;
  } catch {
    return false;
  }
}

/** D-RG6-07: how many of the listed skill and command files fork. */
async function forkingFileCount(
  reader: PluginInfoReader,
  files: readonly string[],
): Promise<number> {
  const forks = await Promise.all(files.map((file) => fileForks(reader, file)));
  return forks.filter(Boolean).length;
}

/** D-01-30: a resolved sha renders short-formed to its first seven characters. */
const SHORT_SHA_LENGTH = 7;

/** A dependency whose marketplace is settled, so it has a renderable address. */
interface AddressedDependency extends DeclaredDependency {
  readonly marketplace: string;
}

/**
 * D-01-02 / D-01-03: an element that declared no marketplace resolves in the
 * DECLARING plugin's own marketplace, which is the real resolution target.
 * A bare string that carried an address was already split into a name and a
 * marketplace by the parser, so it keeps what it declared.
 */
function withDeclaringMarketplace(
  dependency: DeclaredDependency,
  declaringMarketplace: string,
): AddressedDependency | undefined {
  const marketplace = dependency.marketplace ?? declaringMarketplace;
  return isRenderableDependencyToken(marketplace) ? { ...dependency, marketplace } : undefined;
}

/**
 * D-01-31: elements resolving to the same `<name>@<marketplace>` collapse to
 * one, the LAST declaration winning, and the discarded one is not surfaced.
 * The insertion order of the surviving keys is the first declaration's, which
 * is what keeps the D-01-04 name-tie ordering stable.
 *
 * This is the right rule WITHIN one manifest and the wrong one ACROSS
 * manifests, where ranges accumulate and intersect instead.
 */
function collapseByAddress(
  dependencies: readonly AddressedDependency[],
): readonly AddressedDependency[] {
  const byAddress = new Map<string, AddressedDependency>();
  for (const dependency of dependencies) {
    byAddress.set(`${dependency.name}@${dependency.marketplace}`, dependency);
  }

  return [...byAddress.values()];
}

/**
 * D-01-30: the address, followed by the constraint parenthetical when the
 * element declared one. A version range renders BARE (it is self-evidently a
 * version); a sha renders LABELLED and short-formed. Both present share ONE
 * parenthetical, version first.
 */
function renderDependency(dependency: AddressedDependency): string {
  const address = `${dependency.name}@${dependency.marketplace}`;
  const constraints: string[] = [];
  if (dependency.version !== undefined) {
    constraints.push(dependency.version);
  }

  if (dependency.sha !== undefined) {
    constraints.push(`sha ${dependency.sha.slice(0, SHORT_SHA_LENGTH)}`);
  }

  return constraints.length === 0 ? address : `${address} (${constraints.join(", ")})`;
}

/**
 * Render a manifest entry's `dependencies` field into the pre-sorted
 * `readonly string[]` the renderer's precondition requires (DEPS-01,
 * DEPS-02). The schema keeps the field opaque (`Type.Unknown()`), so
 * `parseDeclaredDependencies` owns every question about which elements are
 * usable; this adds only the four caller-side rules -- the marketplace
 * fill-in, the last-wins collapse, the ordering, and the byte form.
 *
 * D-01-04: the sort key is the dependency NAME, not the rendered display
 * string, so identity ordering survives a change to the render form. The sort
 * is stable, so two entries sharing a name keep their post-collapse
 * declaration order.
 *
 * An empty array declares nothing; undefined rejects the entire declaration,
 * including an unrenderable marketplace supplied by the caller.
 */
function renderDependencyList(
  raw: unknown,
  declaringMarketplace: string,
): readonly string[] | undefined {
  const declaration = parseDeclaredDependencies(raw);
  if (!declaration.ok) {
    return undefined;
  }

  const declared: AddressedDependency[] = [];
  for (const dependency of declaration.dependencies) {
    const addressed = withDeclaringMarketplace(dependency, declaringMarketplace);
    if (addressed === undefined) {
      return undefined;
    }

    declared.push(addressed);
  }

  return [...collapseByAddress(declared)]
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }))
    .map(renderDependency);
}

/**
 * D-01-32: the raw `dependencies` value the plugin's OWN manifest declares, or
 * the fact that no manifest could be read at all. The value stays `unknown`
 * because the manifest schema keeps the field opaque -- every question about
 * which elements are usable belongs to `parseDeclaredDependencies`, exactly as
 * it does for the marketplace entry's copy of the same field.
 */
type OwnManifestRead =
  { readonly kind: "readable"; readonly dependencies: unknown } | { readonly kind: "not-readable" };

const OWN_MANIFEST_NOT_READABLE: OwnManifestRead = { kind: "not-readable" };

/**
 * D-01-32 / NFR-5: the plugin root `readOwnManifestDependencies` may open, or
 * `undefined` where no root is readable WITHOUT a network call.
 *
 * A path source derives its root through `derivePluginRootForInfo`, whose
 * `assertPathInside` re-check IS the NFR-10 containment guarantee for the read.
 * That function THROWS on a refusal, and this call site sits at BLOCK level --
 * above the row builders whose outer try/catch normally absorbs it -- so the
 * failure is caught HERE and reported as "no root". A path containment refuses
 * is a path this surface may not read, which is precisely the condition the
 * marketplace-entry fallback covers.
 *
 * The catch is deliberately TOTAL rather than `PathContainmentError`-only:
 * `assertPathInside` also lstats each component, so a source string the OS
 * rejects outright (an interior NUL byte) throws a plain `TypeError` from the
 * syscall layer instead. Neither failure may escape a read-only block, and
 * neither is this function's to CLASSIFY -- the row builders reach the same
 * derivation a moment later behind their own catch and render the closed-set
 * `{unreadable}` brace the surface already pins. All that is decided here is
 * whether a manifest can be opened.
 *
 * A git source goes through the fs-only `makePresenceProbe`, and ONLY its
 * `materialized` arm yields a root: `not-cached`, `escapes` and
 * `missing-subdir` each mean there is no local tree this surface may read. The
 * materializing fetch probe is NEVER reached from here, not even when
 * `--fetch` was passed -- "readable" never means fetching (D-01-32), NFR-5
 * forbids `info` touching the network, and BLOCK F in `eslint.config.js` gates
 * this file, which is not in `NETWORK_SEAMS`. The consequence is deliberate and worth
 * stating: on a cold `--fetch` run the dependency list comes from the entry
 * even though the row builders materialize a clone moments later.
 *
 * A probe throw -- a mirror that exists but whose `.git/HEAD` is corrupt or
 * concurrently rewritten -- folds to `undefined` rather than propagating, the
 * same degrade `pluginFactReader` applies to the same failure. One broken
 * mirror must not fail a whole read-only block.
 */
async function resolveInfoPluginRootFsOnly(
  marketplaceRoot: string,
  source: ParsedSource,
  locations: ScopedLocations,
): Promise<string | undefined> {
  if (isLocallyResolvable(source)) {
    try {
      return await derivePluginRootForInfo(marketplaceRoot, source);
    } catch {
      return undefined;
    }
  }

  if (!isGitSource(source)) {
    return undefined;
  }

  try {
    const presence = await makePresenceProbe(locations)(source);
    return presence.kind === "materialized" ? presence.pluginRoot : undefined;
  } catch {
    return undefined;
  }
}

/** One manifest candidate as this surface sees it. Nothing here throws. */
type ManifestCandidateRead =
  | { readonly kind: "absent" }
  | { readonly kind: "text"; readonly raw: string }
  | { readonly kind: "unusable" };

/**
 * Read ONE manifest candidate under the tolerant fs-only contract this file
 * already follows for `hooks.json`: nothing propagates, and the caller decides
 * what a failure means.
 *
 * Non-files, ENOENT and ENOTDIR mean absence. Stat precedes the read so a
 * device or FIFO cannot supply bytes or block the command. Other failures
 * stop the candidate walk, as required by the shared manifest policy.
 */
async function readManifestCandidate(
  reader: PluginInfoReader,
  absPath: string,
): Promise<ManifestCandidateRead> {
  try {
    if (!(await reader.isRegularFile(absPath))) {
      return { kind: "absent" };
    }

    return { kind: "text", raw: await reader.readTextFile(absPath) };
  } catch (err) {
    const code = isErrnoException(err) ? err.code : undefined;
    return code === "ENOENT" || code === "ENOTDIR" ? { kind: "absent" } : { kind: "unusable" };
  }
}

/**
 * Parse one manifest candidate's bytes into the `dependencies` value it
 * declares. A parse throw, or a payload that is not a JSON object, is a
 * present-but-unusable manifest and reads as not-readable -- never as a
 * manifest declaring nothing.
 */
function parseOwnManifest(raw: string): OwnManifestRead {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return OWN_MANIFEST_NOT_READABLE;
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return OWN_MANIFEST_NOT_READABLE;
  }

  return {
    kind: "readable",
    dependencies: "dependencies" in parsed ? parsed.dependencies : undefined,
  };
}

/**
 * D-01-32: the `dependencies` value the plugin's OWN manifest declares, read
 * from the first `MANIFEST_CANDIDATES` location that exists under
 * `pluginRoot`. This is the THIRD reader of that shared ordering, alongside
 * `domain/plugin-resolver.ts::readManifest` and
 * `orchestrators/plugin/shared.ts::resolvePluginVersion` tier 1; it keeps its
 * own I/O and its own error contract, and shares only the ordering (D-01-06).
 *
 * D-01-07: the walk falls through on ABSENCE ONLY. The first candidate that
 * exists is this plugin's manifest, and a candidate that exists but cannot be
 * used ends the walk as not-readable rather than handing off to its sibling.
 *
 * Upstream treats `plugin.json` as authoritative and the marketplace entry as a
 * mirror that can go stale. We render the authoritative source and stay SILENT
 * about a disagreement; upstream logs one, and we deliberately do not.
 *
 * The warm/cold render-symmetry exception this creates is scoped to the
 * `dependencies` field ONLY (D-01-32). Do not generalize it: `defaultEnabled`
 * and every other manifest-side claim on the read surfaces stay entry-sourced,
 * and `entryDeclaresInstallDisabled`'s one-parameter containment argument in
 * `domain/unsupported-components.ts` is untouched.
 *
 * NFR-5: reads `<pluginRoot>/<candidate>` only, no network.
 */
async function readOwnManifestDependencies(
  reader: PluginInfoReader,
  pluginRoot: string,
): Promise<OwnManifestRead> {
  for (const candidate of MANIFEST_CANDIDATES) {
    // eslint-disable-next-line no-await-in-loop -- the first existing manifest candidate decides the read
    const read = await readManifestCandidate(reader, path.join(pluginRoot, candidate));
    if (read.kind === "absent") {
      continue;
    }

    return read.kind === "text" ? parseOwnManifest(read.raw) : OWN_MANIFEST_NOT_READABLE;
  }

  return OWN_MANIFEST_NOT_READABLE;
}

/**
 * PHOOK-05 / D-71-05: project the partition's `dropped` enumeration to
 * lenient `HookSummaryEntry` rows so a partially-available plugin enumerates
 * the handlers the install path WILL drop. A `kind:"event"` drop (a whole
 * non-bucket-A event, P1) renders bare `<event> (unsupported)`; a
 * `kind:"group"` (P2-P5) or `kind:"handler"` (P6) drop renders at
 * matcher-group granularity `<event>(<matcher>) (unsupported)`. Multiple
 * handler drops sharing one matcher group collapse to a single line
 * (matcher-group granularity), so the dropped block mirrors the supported
 * block's one-line-per-group convention (FSTAT-07 dropped-component detail).
 */
function projectDroppedHookEntries(
  dropped: NonNullable<MaterializablePlugin["droppedHooks"]>,
): readonly HookSummaryEntry[] {
  const entries: HookSummaryEntry[] = [];
  const seen = new Set<string>();
  for (const drop of dropped) {
    const matcher = drop.kind === "event" ? undefined : drop.matcher;
    // The separator is U+0000 because it cannot occur in an event name or a
    // matcher, so no `(event, matcher)` pair can collide with another. Written
    // as an ESCAPE rather than a literal control character: a raw NUL byte in
    // the source makes `grep` and other line tools classify this whole file as
    // binary and refuse to print matches.
    const key = `${drop.event}\u0000${matcher ?? ""}`;
    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    entries.push({
      kind: "lenient",
      event: drop.event,
      supported: false,
      ...(matcher !== undefined && { matcher }),
    });
  }

  return entries;
}

/**
 * INFO-05 / HOOK-01: best-effort hooks reader for the info surface ONLY.
 * Runs only for the stand-in of an unavailable plugin that carries no
 * declared hook events (`lenientHooksFile`), such as a plugin that a
 * malformed source refused. Every other arm takes its hooks line from the
 * resolver (HSRC-05). When `hooks/hooks.json` does not exist, it returns
 * `undefined` and the row omits the `hooks:` block. It never feeds the
 * install path.
 *
 * Returns one lenient entry per declared event whose `groups` array is
 * non-empty (entries with an empty / whitespace-only event key are
 * skipped so a malformed `{"hooks": {"": [...]}}` payload cannot render
 * as a blank row), with `supported` set to the bucket-A membership of
 * the event key.
 *
 * Error contract, as `readEntriesOrEmpty`: ENOENT / ENOTDIR / SyntaxError
 * / wrong-shape collapse to `undefined`; EACCES / EPERM / EIO and every
 * other programmer-bug throw PROPAGATE to the row builder's outer catch
 * for classification via `narrowProbeError`. NFR-5: reads
 * `<pluginRoot>/hooks/hooks.json` only, no network.
 */
async function readLenientHookSummary(
  reader: PluginInfoReader,
  pluginRoot: string,
): Promise<readonly HookSummaryEntry[] | undefined> {
  const hooksJsonPath = path.join(pluginRoot, "hooks", "hooks.json");
  const raw = await readLenientHooksFile(reader, hooksJsonPath);
  if (raw === undefined) {
    return undefined;
  }

  const data = parseLenientHooksJson(raw);
  if (data === undefined) {
    return undefined;
  }

  if (typeof data !== "object" || data === null || !("hooks" in data)) {
    return undefined;
  }

  const hooks = data.hooks;
  if (typeof hooks !== "object" || hooks === null || Array.isArray(hooks)) {
    return undefined;
  }

  const events = Object.entries(hooks)
    .filter(
      ([event, groups]: [string, unknown]) =>
        event.trim().length > 0 && Array.isArray(groups) && groups.length > 0,
    )
    .map(([event]) => event);
  return events.length === 0 ? undefined : lenientHookEntries(events);
}

/** INFO-05: one lenient line per event, flagged by its bucket-A membership. */
function lenientHookEntries(events: readonly string[]): readonly HookSummaryEntry[] {
  return events.map((event) => ({
    kind: "lenient",
    event,
    supported: BUCKET_A_EVENTS_SET.has(event),
  }));
}

/**
 * Lenient hooks file read. ENOENT / ENOTDIR collapse to `undefined`
 * (no hooks file, or a parent path component is not a directory --
 * legitimate "no hooks declared" state). Every other failure
 * (EACCES / EPERM / EIO / programmer-bug) PROPAGATES.
 */
async function readLenientHooksFile(
  reader: PluginInfoReader,
  absPath: string,
): Promise<string | undefined> {
  try {
    return await reader.readTextFile(absPath);
  } catch (err) {
    if (isErrnoException(err) && (err.code === "ENOENT" || err.code === "ENOTDIR")) {
      return undefined;
    }

    throw err;
  }
}

/**
 * Lenient hooks file parse. Native `JSON.parse` failures collapse to
 * `undefined` because the row-level `{unsupported hooks}` brace already
 * carries the user-visible signal.
 */
function parseLenientHooksJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

/** The hook fields of a resolved plugin, or of an info stand-in for one. */
interface ResolvedHookFields extends AgentHookFlags, McpToolHookFlags {
  /** HSRC-05: carried by the materializable arms only. */
  readonly hooksValue?: MaterializablePlugin["hooksValue"];
  readonly skillHttpHookHosts?: readonly string[];
  readonly droppedHooks?: MaterializablePlugin["droppedHooks"];
  /** HSRC-05: carried by every arm whose composed hooks stage nothing. */
  readonly hooksDeclaredEvents?: readonly string[];
  /**
   * INFO-05: set on the stand-in of an unavailable plugin that carries no
   * declared events, such as one a malformed source refused.
   */
  readonly lenientHooksFile?: true;
  /** HSRC-02 / D-RG2-02: carried by the stand-in of an unavailable plugin only. */
  readonly refusal?: string;
  /** D-CF5-20: the marketplace entry's `hooks` is a path or an array. */
  readonly hooksEntryFormRefused?: true;
}

/**
 * D-RG2-02: the hooks line as info shows it. The plugin writes each event name
 * and matcher, so every control and format character in them is escaped, as
 * in a refusal note, and a line break cannot start a line of its own.
 */
function shownHookEntries(entries: readonly HookSummaryEntry[]): readonly HookSummaryEntry[] {
  return entries.map((entry) => {
    if ("kind" in entry) {
      return {
        ...entry,
        event: forMessage(entry.event),
        ...(entry.matcher !== undefined && { matcher: forMessage(entry.matcher) }),
      };
    }

    return "matcher" in entry ? { ...entry, matcher: forMessage(entry.matcher) } : entry;
  });
}

/**
 * HSRC-05: the hooks line of a resolved plugin, with no file read when the
 * resolver composed its hooks. `hooksValue` gives the supported groups in
 * staged order, then the dropped hooks. `hooksDeclaredEvents` gives one
 * lenient line per event. Only a stand-in with `lenientHooksFile` reads
 * `hooks/hooks.json`, through the INFO-05 lenient reader.
 */
async function hookSummaryEntriesOf(
  reader: PluginInfoReader,
  pluginRoot: string,
  resolved: ResolvedHookFields,
): Promise<readonly HookSummaryEntry[] | undefined> {
  if (resolved.hooksValue !== undefined) {
    return [
      ...projectHookSummaryEntries(resolved.hooksValue),
      ...projectDroppedHookEntries(resolved.droppedHooks ?? []),
    ];
  }

  // D-RG10-05: a skill can drop hooks even when the plugin stages none.
  if (resolved.hooksDeclaredEvents !== undefined || resolved.droppedHooks !== undefined) {
    const events = resolved.hooksDeclaredEvents ?? [];
    const dropped = projectDroppedHookEntries(resolved.droppedHooks ?? []);
    return [
      ...lenientHookEntries(events),
      ...dropped.filter((hook) => isClaudeHookEvent(hook.event) && !events.includes(hook.event)),
    ];
  }

  return resolved.lenientHooksFile === true
    ? readLenientHookSummary(reader, pluginRoot)
    : undefined;
}

/**
 * Compose the resolved-components field of a `PluginInfoRow`. Walks
 * `resolved.componentPaths` to discover per-kind component names on
 * disk. MREC-04: for MCP servers, `resolved` is the active implementation's
 * view: every declared server it does not leave out is written, in declared
 * order, and each one it leaves out rides beside them with the feature that
 * blocks it under that implementation.
 * For hooks, the resolver's composed value of every source gives the entries
 * (HSRC-05, `hookSummaryEntriesOf`). Empty per-kind
 * arrays return `undefined` so the renderer omits the line (the
 * renderer assumes pre-sorted input and does not sort defensively).
 *
 * AVAR-04 / AVAR-05: each written server's raw config is scanned against
 * `env` for its unset and withheld variable names. The scan is read-only and
 * returns names only. A left-out server is not scanned.
 *
 * WFLW-04 / WR-09: the workflow names and the file advisories come from one
 * pass, `previewFileAdvisories`.
 *
 * SURF-01: object-literal field placement is documentation
 * only -- the renderer iterates `COMPONENT_KINDS` to enforce the
 * `["agents", "commands", "hooks", "mcp", "skills", "workflows"]` ordering.
 * Source placement matches the alphabetical order for readability.
 */
async function composeResolvedComponents(
  reader: PluginInfoReader,
  env: ClaudeEnv,
  pluginRoot: string,
  resolved: ResolvedHookFields & {
    readonly componentPaths: {
      readonly skills: readonly string[];
      readonly commands: readonly string[];
      readonly agents: readonly string[];
      /**
       * WFLW-04: REQUIRED, so every producer of this shape -- including the
       * two lenient maps this surface re-derives for the arms the resolver
       * could not resolve -- is compile-forced to answer for the kind.
       */
      readonly workflows: readonly string[];
    };
    readonly declaredMcpServers: Record<string, unknown>;
    readonly droppedMcpServers?: readonly DroppedMcpServer[];
    /** D-PG4-01: carried by the materializable arms only. */
    readonly refusedListedSkillPaths?: readonly RefusedListedSkillPath[];
    /** HTYP-01: carried by the materializable arms only. */
    readonly hookTypeMismatches?: MaterializablePlugin["hookTypeMismatches"];
    /** HEVT-02: carried by the materializable arms only. */
    readonly hookMatcherMismatches?: MaterializablePlugin["hookMatcherMismatches"];
    /** D-PO3-06: carried by the materializable arms only. */
    readonly declaredUserConfig?: UserConfigSchema;
  },
  pluginName: string,
  mcpImplementation: ActiveMcpImplementation,
): Promise<{
  readonly components: {
    readonly agents?: readonly string[];
    readonly commands?: readonly string[];
    readonly hooks?: readonly HookSummaryEntry[];
    readonly mcp?: readonly McpServerSummaryEntry[];
    readonly skills?: readonly string[];
    readonly workflows?: readonly string[];
  };
  readonly notes: readonly string[];
  /** D-P3-08: the MCP dependency of the declared servers, for the `requires:` line. */
  readonly mcpDependency: McpDependency | false;
  /** D-RG6-07: how many listed skills and commands fork, for the `requires:` line. */
  readonly forkCount: number;
  readonly agentHookFlags: AgentHookFlags;
  readonly declaredUserConfig: UserConfigSchema | undefined;
}> {
  const agents = componentNames(
    await discoverComponentFiles(reader, pluginRoot, resolved.componentPaths.agents, "agents"),
  );
  const commandFiles = await discoverComponentFiles(
    reader,
    pluginRoot,
    resolved.componentPaths.commands,
    "commands",
  );
  const skillFiles = await discoverComponentFiles(
    reader,
    pluginRoot,
    resolved.componentPaths.skills,
    "skills",
  );
  const commands = componentNames(commandFiles);
  const skills = componentNames(skillFiles);
  const written = writtenMcpServers(resolved.declaredMcpServers, resolved.droppedMcpServers);
  const scans = new Map(
    written.map(([server, config]) => [server, scanClaudeServerVariables(config, env)]),
  );
  const mcp = composeMcpEntries(
    pluginName,
    mcpImplementation,
    written.map(([server]) => server),
    resolved.droppedMcpServers,
    scans,
  );

  // SURF-01 / D-63-07: the hooks line is projected once, at message build
  // time. A lenient read failure propagates to the row builder's catch, where
  // `narrowProbeError` classifies it.
  const hooks = await hookSummaryEntriesOf(reader, pluginRoot, resolved);

  const { workflows, notes } = await previewFileAdvisories(pluginName, pluginRoot, resolved);

  return {
    components: {
      ...(agents.length > 0 && { agents }),
      ...(commands.length > 0 && { commands }),
      ...(hooks !== undefined && hooks.length > 0 && { hooks: shownHookEntries(hooks) }),
      ...(mcp.length > 0 && { mcp }),
      ...(skills.length > 0 && { skills }),
      ...(workflows.length > 0 && { workflows }),
    },
    notes: [...notes, ...mcpToolHookNotes(resolved, mcpImplementation)],
    mcpDependency: mcpDependencyOf(Object.values(resolved.declaredMcpServers), resolved),
    forkCount: await forkingFileCount(reader, [...skillFiles.values(), ...commandFiles.values()]),
    agentHookFlags: agentHookFlagsOf(resolved),
    declaredUserConfig: resolved.declaredUserConfig,
  };
}

// HSRC-04 / D-CF5-20: Claude Code's sentence for an entry `hooks` in the
// path or array form.
const ENTRY_HOOKS_FORM_NOTE =
  "hooks: the file-path and array forms are not yet supported in a marketplace entry. Define hooks in the plugin's own hooks/hooks.json (or its plugin.json), or inline them here as an object mapping hook event names to matcher arrays.";

/**
 * WR-09: the advisories of a plugin's current files, beside the names of its
 * admitted workflows, from one discovery pass.
 *
 * WFLW-04: `workflows` is the one kind whose names cannot be read off the
 * directory listing -- each command is named by its script's own `meta.name`,
 * so the discovery pass that reads the bodies is the only producer. It runs in
 * the `preview` tense here: nothing on this surface writes to disk. The same
 * pass yields the names and the per-file advisories, so no second discovery
 * runs. `notes` is free text, already reduced and already ordered, and the
 * caller spreads it onto the row only when non-empty.
 *
 * D-PG4-01: the listed skills paths of a root-source entry that do not load
 * come first, with their absolute paths reduced as install reduces them.
 *
 * PG-SEC-01 / D-PG4-12 / D-PG4-13 and PG-WF-02 / D-PG8-04: the workflow agent
 * notes follow the workflow advisories. They are recomputed at every run and
 * never stored.
 *
 * HTYP-01 / D-RG1-02: one note per hook whose type Claude Code does not run on
 * its event comes after them, in declaration order. Only the materializable
 * arms carry the list, so an unavailable plugin gets no such note. The HEVT-02
 * matcher notes and the HTTP hook hosts follow.
 *
 * HSRC-02 / D-RG2-02: the reason that a hooks source is refused comes first.
 * It holds a path as the manifest writes it, and an absolute path is reduced,
 * so no path of the machine is shown (T-02-13).
 *
 * HSRC-04 / D-CF5-20: when the marketplace entry's `hooks` is a path or an
 * array, which this extension does not read, a note that names the forms an
 * entry accepts comes before the hook type notes.
 *
 * RMV-04: an installed row takes only `notes` from here, because its workflow
 * names come from its record.
 */
async function previewFileAdvisories(
  pluginName: string,
  pluginRoot: string,
  resolved: ResolvedHookFields & {
    readonly componentPaths: {
      readonly agents: readonly string[];
      readonly workflows: readonly string[];
    };
    readonly refusedListedSkillPaths?: readonly RefusedListedSkillPath[];
    readonly hookTypeMismatches?: MaterializablePlugin["hookTypeMismatches"];
    readonly hookMatcherMismatches?: MaterializablePlugin["hookMatcherMismatches"];
  },
): Promise<{ readonly workflows: readonly string[]; readonly notes: readonly string[] }> {
  const workflows = await previewWorkflows(pluginRoot, resolved.componentPaths.workflows, {
    pluginName,
  });
  const workflowNotes = await previewWorkflowAgentNotes(
    pluginName,
    pluginRoot,
    resolved.componentPaths.agents,
    workflows.discovered,
  );
  return {
    workflows: workflows.names,
    notes: [
      ...(resolved.refusal === undefined ? [] : [redactAbsolutePaths(resolved.refusal)]),
      ...refusedListedSkillPathMessages(resolved.refusedListedSkillPaths).map((message) =>
        redactAbsolutePaths(message),
      ),
      ...workflows.warnings,
      ...workflowNotes,
      ...(resolved.hooksEntryFormRefused === true ? [ENTRY_HOOKS_FORM_NOTE] : []),
      ...(resolved.hookTypeMismatches ?? []).map((hook) => hookTypeMismatchText(hook)),
      ...distinctMatchers(resolved.hookMatcherMismatches).map((hook) =>
        hookMatcherMismatchText(hook),
      ),
      ...httpHookHostNotes(resolved),
    ],
  };
}

function httpHookHostNotes(resolved: ResolvedHookFields): string[] {
  const hosts = new Set([
    ...httpHookHosts(resolved.hooksValue ?? {}),
    ...(resolved.skillHttpHookHosts ?? []),
  ]);
  const names = [...hosts].sort(compareComponentNames);
  return names.length === 0 ? [] : [`HTTP hook hosts: ${names.map(forMessage).join(", ")}`];
}

/**
 * HEVT-02 / D-RG3-02 / D-RG9-03: the first hook of each distinct event and
 * matcher, in the order of the mismatches, so a matcher gets one note per event
 * however many hooks it holds. The key is a JSON pair, so no matcher text can
 * collide with another pair.
 */
function distinctMatchers(
  hooks: MaterializablePlugin["hookMatcherMismatches"],
): NonNullable<MaterializablePlugin["hookMatcherMismatches"]> {
  const seen = new Set<string>();
  return (hooks ?? []).filter((hook) => {
    const key = JSON.stringify([hook.event, hook.matcher]);
    const first = !seen.has(key);
    seen.add(key);
    return first;
  });
}

const MCP_TOOL_HOOK_NOTE =
  "mcp_tool hooks do not run: Pi's built-in MCP has no call for an extension";

/** D-RG14-04: the line that says why a plugin's MCP tool hooks do not run. */
function mcpToolHookNotes(
  flags: McpToolHookFlags,
  mcpImplementation: ActiveMcpImplementation,
): readonly string[] {
  return mcpImplementation === "builtin" && hasMcpToolHook(flags) ? [MCP_TOOL_HOOK_NOTE] : [];
}

/**
 * D-PO1-08: one line about the refused options of a record, with a full
 * sentence for each one. It never repeats a saved value (D-PO1-09).
 */
function refusedOptionNotes(
  record: PluginInstallRecord,
  options: ResolvedOptions,
): readonly string[] {
  const sentences = refusedOptionSentences(record, options).map((sentence) =>
    sentence.endsWith(".") ? sentence : `${sentence}.`,
  );
  return sentences.length === 0 ? [] : [sentences.join(" ")];
}

/**
 * D-PO3-06: the options that a record declares, with their states. A record
 * whose options do not parse gives none, because its row says `{unreadable}`
 * (D-PG10-25).
 */
function recordOptionStates(
  record: PluginInstallRecord,
  saved: SavedPluginOptions,
): readonly PluginOptionState[] {
  // D-PG10-14: `null` records a plugin that declares no options.
  const declared = parseUserConfig(record.userConfig ?? {});
  return declared.kind === "ok" ? optionStatesOf(declared.schema, saved) : [];
}

/**
 * MREC-04: the declared servers a view does not leave out, with their declared
 * configs, in declared order.
 */
function writtenMcpServers(
  declared: Record<string, unknown>,
  dropped: readonly DroppedMcpServer[] = [],
): readonly (readonly [string, unknown])[] {
  const leftOut = new Set(dropped.map(({ server }) => server));
  return Object.entries(declared).filter(([server]) => !leftOut.has(server));
}

/**
 * WR-09: the advisory field, carried only when there is something to say.
 *
 * Every row builder spreads this rather than testing emptiness itself, so the
 * "omit when empty" decision -- the one that keeps an unaffected row's bytes
 * unchanged -- has a single site rather than one per builder.
 */
function advisoryFields(notes: readonly string[]): { notes?: readonly string[] } {
  return notes.length > 0 ? { notes } : {};
}

/** D-PO3-06: the options field, carried only by a plugin that declares options. */
function optionFields(options: readonly PluginOptionState[]): Pick<PluginInfoRow, "options"> {
  return options.length > 0 ? { options } : {};
}

/**
 * WFLW-04 / WR-09: ONE discovery pass over the declared workflows directories,
 * yielding the generated `<plugin>:<name>` of every ADMITTED script, sorted,
 * beside the preview-tense advisory for every script that earned one.
 *
 * Only the `named` arm is listed, because it is the only arm an envelope is
 * written for, so this surface agrees with what install puts on disk. A gate
 * caveat rides its own discovery warning and is not repeated on the name.
 *
 * The names are taken off the verdict rather than recomposed: the generated
 * name has one composer (`domain/workflow-script.ts`), which owns the
 * engine-parity clauses, and a second one here would drift from it. Nothing is
 * enumerated from the saved directory either -- that directory is shared with
 * the user's own workflows and with every other plugin.
 *
 * NFR-9: each advisory embeds the ABSOLUTE directory the pass walked, so every
 * one is reduced HERE, at the composition site, the same way
 * `surfaceDiscoveryWarnings` reduces this exact string family before it reaches
 * a user. Two consequences follow and both are wanted: the row stops disclosing
 * the resolved home path, and its bytes stop varying by machine.
 *
 * NFR-10: a declared path that escapes the plugin root raises out of the
 * discovery pass, which is what the row builders' existing catch turns into
 * the not-resolved marker rather than a listing of somewhere else's contents.
 */
async function previewWorkflows(
  pluginRoot: string,
  declared: readonly string[],
  opts: { readonly pluginName: string },
): Promise<{
  readonly names: readonly string[];
  readonly warnings: readonly string[];
  /** The discovered records, which the workflow agent notes read (PG-SEC-01, PG-WF-02). */
  readonly discovered: readonly WorkflowNoteScript[];
}> {
  const { discovered, warnings } = await discoverPluginWorkflows({
    pluginName: opts.pluginName,
    resolved: { pluginRoot, componentPaths: { workflows: declared } },
    // WR-09: a read-only surface states what WOULD happen, never what did.
    tense: "preview",
  });

  return {
    names: sortComponentNames(
      discovered
        .map((record) => record.verdict)
        .filter((verdict) => verdict.outcome === "named")
        .map((verdict) => verdict.generatedName),
    ),
    warnings: warnings.map((warning) => redactAbsolutePaths(warning)),
    discovered,
  };
}

/**
 * PG-SEC-01 / D-PG4-12 and PG-WF-02 / D-PG8-04: the workflow agent notes of
 * this row, for an agent type that restricts its tools and for one the plugin
 * does not install, from the join that install and update use. Nothing is read when no admitted script names an
 * agent type as a literal, so an unaffected row reads no agent file.
 *
 * NFR-10: each agents path must resolve inside the plugin root before any
 * read, because the lenient listing of a refused plugin carries the entry's
 * raw strings. A refused path is not read.
 *
 * D-PG4-11: a note may cost itself and never the row, so a throw from the
 * agent read, such as an unsafe agent name, yields no notes.
 */
async function previewWorkflowAgentNotes(
  pluginName: string,
  pluginRoot: string,
  agentPaths: readonly string[],
  workflows: readonly WorkflowNoteScript[],
): Promise<readonly string[]> {
  const namesAgentTypes = workflows.some(
    ({ verdict }) => verdict.outcome === "named" && verdict.agentTypes !== undefined,
  );
  if (!namesAgentTypes) {
    return [];
  }

  try {
    const contained = await Promise.all(
      agentPaths.map(async (raw) => resolveContainedComponentPath(pluginRoot, raw, "agents path")),
    );
    const agentsDirs = contained.flatMap((result) => (result.ok ? [result.absolutePath] : []));
    const { discovered } = await discoverPluginAgents({ pluginName, agentsDirs });

    return workflowAgentNotes(pluginName, discovered, workflows).map((note) =>
      redactAbsolutePaths(note),
    );
  } catch (err) {
    hookDebugLog(`info: workflow agent notes skipped for "${pluginName}": ${errorMessage(err)}`);
    return [];
  }
}

/**
 * D-96-04: one built block plus the identity of the arm that built it.
 *
 * `skipReason` is reported by the producer rather than re-derived from the
 * rendered row. Inferring it from `status !== "failed" && reasons includes
 * "not in manifest"` would be exact only for as long as the state-only arm
 * remains the sole producer of that pairing -- a future arm stamping the
 * same reason on a non-failed row would silently acquire a `warning`-severity
 * fetch-skip note on a read-only surface. A discriminator costs one field and
 * cannot drift.
 *
 * D-100-08 / ENBL-17: the field carries the skip REASON rather than a
 * state-only boolean, because two independent causes now reach the same block
 * -- a record its manifest no longer declares, and a record the user disabled.
 * One optional field is what makes "a scope contributes at most one skip row"
 * structural: two per-cause lists could concatenate, one field cannot.
 *
 * When BOTH causes apply the producer reports `already disabled`. The two rows
 * answer different questions: the fetch note answers why the FETCH did nothing,
 * and disabled-ness is the proximate answer (a disabled scope is skipped
 * whatever the manifest says, while manifest absence only skips a scope that
 * was otherwise fetchable), whereas the inventory row answers what constrains
 * the user next and keeps `not in manifest` per `D-100-07`.
 */
interface InfoBlock extends CompanionNeeds {
  readonly block: PluginInfoMessage;
  /**
   * Why a `--fetch` fetched nothing for this block. ABSENT means the block is
   * fetchable and the flag was honored.
   */
  readonly skipReason?: ContentReason;
}

/**
 * D-P3-08: a row with the MCP dependency of the servers its builder composed.
 * Every row builder returns this, so the dependency reaches `InfoBlock` from
 * the same servers the row lists; an arm that composes no MCP component
 * carries `false`.
 */
interface ComposedRow extends CompanionNeeds {
  readonly row: PluginInfoRow;
  /**
   * D-PO3-06: the options that the plugin's files declare. Only the rows of a
   * plugin that is not installed take them; an installation record has its own.
   */
  readonly declaredUserConfig?: UserConfigSchema | undefined;
}

/**
 * What a row's components need beside its own lines, which the `requires:`
 * line names. It rides beside the row and never in its `components`, so the
 * wire row keeps its shape.
 */
interface CompanionNeeds {
  /**
   * D-P3-08: the MCP dependency of the servers the row's builder composed;
   * `false` for an arm that composed none.
   */
  readonly mcpDependency: McpDependency | false;
  /** D-RG6-07: how many of the row's skills and commands fork. */
  readonly forkCount: number;
  readonly agentHookFlags: AgentHookFlags;
}

/** Keep the private requirements separate from the public event and matcher list. */
function agentHookFlagsOf({ agentHook, skillAgentHook }: AgentHookFlags): AgentHookFlags {
  return {
    ...(agentHook === true && { agentHook }),
    ...(skillAgentHook === true && { skillAgentHook }),
  };
}

/** A row that composed no component: it needs no companion. */
const NO_COMPANION_NEEDS: CompanionNeeds = {
  mcpDependency: false,
  forkCount: 0,
  agentHookFlags: {},
};

/** D-P3-08: a row whose builder composed no MCP component. */
function withoutMcpDependency(row: PluginInfoRow): ComposedRow {
  return { row, ...NO_COMPANION_NEEDS };
}

/** An `(unavailable)` row whose reason `narrowProbeError` classifies from a probe throw. */
function probeErrorRow(
  err: unknown,
  pluginName: string,
  version: string | undefined,
  description: string | undefined,
): ComposedRow {
  const reasons: readonly ContentReason[] = [narrowProbeError(err)];
  return withoutMcpDependency({
    status: "unavailable",
    name: pluginName,
    ...(version !== undefined && { version }),
    ...(description !== undefined && { description }),
    reasons,
    componentsResolved: false,
  });
}

/**
 * Build a `PluginInfoMessage` for ONE scope-record pair. Branches:
 *   (a) Manifest read failure -> `(failed) {<reason>}` row, reason
 *       classified via `narrowProbeError`.
 *   (b) Plugin name not in manifest -> installation record present:
 *       `(installed)` / `(partially-installed)` row built from the
 *       record; no record: `(failed) {not in manifest}`.
 *   (c) Installed -> `(installed)` row + (path source -> the components
 *       its record holds; other sources -> `components: not resolved`).
 *   (d) Available (resolveStrict installable) -> `(available)` row.
 *   (e) Unavailable (resolveStrict not installable OR threw) ->
 *       `(unavailable)` row with closed-set reasons.
 */
async function buildBlock(args: {
  reader: PluginInfoReader;
  /** AVAR-04: the environment the MCP variable lists are computed from. */
  readonly env: ClaudeEnv;
  marketplace: string;
  pluginName: string;
  scope: Scope;
  mpRecord: MarketplaceRecord;
  autoupdate: boolean;
  /**
   * DFEN-04: the user's own `enabled` opinion for this
   * `<plugin>@<marketplace>` key in THIS scope's merged base+local config
   * view, or `undefined` where the user has stated none. Gates the
   * install-time claim -- see `applyInstallDisabledRowShape`.
   */
  declaredEnabled: boolean | undefined;
  cwd: string;
  /** WISO-05: compares the project's and the user's saved workflow folders. */
  readonly relateWorkflowDirs: typeof workflowDirsRelation;
  /** MREC-04 / D-P3-05: the run's MCP implementation, whose view every row reads. */
  readonly mcpImplementation: ActiveMcpImplementation;
  /** D-PO1-03: what the user saved for the plugin's options, in either scope. */
  readonly saved: SavedPluginOptions;
  fetchCtx?: InfoFetchContext;
}): Promise<InfoBlock> {
  const {
    reader,
    env,
    marketplace,
    pluginName,
    scope,
    mpRecord,
    autoupdate,
    declaredEnabled,
    cwd,
    relateWorkflowDirs,
    mcpImplementation,
    saved,
    fetchCtx,
  } = args;
  const marketplaceDetails = { autoupdate };

  // RSTA-06 / NFR-5: the per-scope locations feed `makePresenceProbe`'s
  // fs-only clone/mirror presence check so a git-source row resolves warm
  // trees without touching the network. Built once per block.
  const locations = locationsFor(scope, cwd);

  // (a) Manifest read failure -> bare `(failed) {<reason>}` row under
  // the marketplace header. The reason is CLASSIFIED via the same
  // `narrowProbeError` ladder used elsewhere in this file so an
  // EACCES, ENOENT, or SyntaxError on `marketplace.json` produces the
  // same closed-set Reason that `list.ts` would surface for the same
  // failure -- the two read-only surfaces stay in lockstep. The
  // `componentsResolved: true` arm with an EMPTY components map keeps
  // the renderer's switch quiet (no `components: not resolved` marker,
  // no per-kind lines) -- a failure row is its own structural signal;
  // INFO-05's marker is reserved for the external-source row of a plugin
  // that is not installed.
  let manifest: MarketplaceManifest;
  try {
    manifest = await loadMarketplaceManifest(mpRecord.manifestPath);
    // D-PL5-28: a marketplace Claude Code refuses fails as an invalid manifest.
    assertRecordedMarketplaceName(mpRecord.name, mpRecord.source as ParsedSource, manifest.name);
  } catch (err) {
    return wrapBlock(
      marketplace,
      scope,
      marketplaceDetails,
      {
        status: "failed",
        name: pluginName,
        reasons: [narrowProbeError(err)],
        componentsResolved: true,
        components: {},
      },
      NO_COMPANION_NEEDS,
    );
  }

  // (b) Plugin name not in the LOADED manifest. INFO-09 / INFO-10: an
  // installation record that outlived its manifest entry is still
  // installed -- the absence is a reason on an installed row, not a
  // verdict. Only a name in NEITHER the manifest NOR the installation
  // records is a failure (BOUND-02); that arm keeps the
  // `componentsResolved: true` + empty components rationale of (a).
  //
  // The record read is hoisted above the membership lookup so both
  // branches can read it. Both MUST stay below arm (a): a manifest that
  // could not be read licenses no membership claim, so no record may
  // rescue that block (BOUND-01) -- which is why `lookupDeclaredPlugin`
  // (D-99-02a) is reachable only on the successful-read path and answers
  // `declared` or `absent`, never "unknown".
  const installed = await readInstalledRecord({
    env,
    locations,
    mpRecord,
    pluginName,
    mcpImplementation,
    cwd,
    relateWorkflowDirs,
    saved,
  });
  const lookup = lookupDeclaredPlugin(manifest, pluginName);
  if (lookup.kind === "absent") {
    if (installed !== undefined) {
      const stateOnly = buildStateOnlyInstalledRow(pluginName, installed);
      return wrapBlock(
        marketplace,
        scope,
        marketplaceDetails,
        applyRecordRowShape(stateOnly.row, installed),
        stateOnly,
        skipReasonFor(installed.record, true),
      );
    }

    return wrapBlock(
      marketplace,
      scope,
      marketplaceDetails,
      {
        status: "failed",
        name: pluginName,
        reasons: ["not in manifest"],
        componentsResolved: true,
        components: {},
      },
      NO_COMPANION_NEEDS,
    );
  }

  const entry = lookup.entry;
  const manifestVersion = entry.version;
  const description = entry.description;
  // INFO-05 source-kind gate. `parsedSource` is threaded into both row
  // builders so the not-installable arms can enumerate components from
  // disk against the resolver's not-installable variant when the source
  // is path-resolvable; a non-path source that is not installed still emits
  // `componentsResolved: false`. Computed BEFORE the dependency value
  // because the D-01-32 read below is source-kind-dependent.
  const parsedSource = parsePluginSource((entry as Record<string, unknown>).source);

  if (isUnsupportedEntrySource(entry.source)) {
    return invalidManifestBlock({
      marketplace,
      scope,
      marketplaceDetails,
      entry,
      installed,
      reason: "unsupported source",
    });
  }

  // D-01-32: the plugin's OWN `plugin.json` outranks the marketplace entry for
  // `dependencies` whenever it is readable without a network call; the entry is
  // the fallback when it is not. A readable manifest is AUTHORITATIVE even
  // where it declares nothing -- an absent `dependencies` key means the plugin
  // declares no dependencies, not that the entry's list should reappear behind
  // it.
  const ownPluginRoot = await resolveInfoPluginRootFsOnly(
    mpRecord.marketplaceRoot,
    parsedSource,
    locations,
  );
  const ownManifest =
    ownPluginRoot === undefined
      ? OWN_MANIFEST_NOT_READABLE
      : await readOwnManifestDependencies(reader, ownPluginRoot);
  const dependencyList = renderDependencyList(
    ownManifest.kind === "readable" ? ownManifest.dependencies : entry.dependencies,
    marketplace,
  );
  if (dependencyList === undefined) {
    return invalidManifestBlock({
      marketplace,
      scope,
      marketplaceDetails,
      entry,
      installed,
      reason: "invalid manifest",
    });
  }

  const dependencies = dependencyList.length === 0 ? undefined : dependencyList;

  // (c) Installed bucket.
  if (installed !== undefined) {
    // D-100-08 / ENBL-17: a disabled record has no materialized artifacts to
    // refresh (ENBL-02), so the fetch is DECLINED here rather than run and then
    // described as skipped. `skipReason` below and this gate are ONE decision:
    // without the gate a disabled git-source record the manifest still declares
    // would clone and fetch for real, then carry an `already disabled` note
    // whose whole purpose is to say the fetch did nothing. The arm (b) sibling
    // needs no gate -- `buildStateOnlyInstalledRow` cannot express a fetch.
    const blockFetchCtx = isRecordedButDisabled(installed.record) ? undefined : fetchCtx;
    const composed = await buildInstalledRow({
      reader,
      pluginName,
      version: installed.record.version,
      description,
      dependencies,
      entry,
      mpRecord,
      installed,
      parsedSource,
      locations,
      mcpImplementation,
      ...(blockFetchCtx !== undefined && { fetchCtx: blockFetchCtx }),
    });
    return wrapBlock(
      marketplace,
      scope,
      marketplaceDetails,
      applyRecordRowShape(composed.row, installed),
      composed,
      skipReasonFor(installed.record, false),
    );
  }

  // (d) / (e) Not installed -> resolve to classify remote / available /
  // partially-available / unavailable.
  const composed = await buildNotInstalledRow({
    reader,
    env,
    pluginName,
    version: manifestVersion,
    description,
    dependencies,
    entry,
    mpRecord,
    parsedSource,
    locations,
    mcpImplementation,
    ...(fetchCtx !== undefined && { fetchCtx }),
  });
  return wrapBlock(
    marketplace,
    scope,
    marketplaceDetails,
    applyInstallDisabledRowShape(withDeclaredOptions(composed, saved), entry, declaredEnabled),
    composed,
  );
}

/**
 * D-P3-04: an installation record with its MCP verdict for the run's
 * implementation, read offline once per block, so every record-backed status,
 * reason, and server line in the block agrees.
 */
interface InstalledRecordView {
  readonly record: PluginInstallRecord;
  readonly verdict: Awaited<ReturnType<typeof readRecordMcpVerdict>>;
  /** The run's MCP implementation, whose view `verdict` is. */
  readonly mcpImplementation: ActiveMcpImplementation;
  /** D-PO1-08: the record's options with the values that the user saved. */
  readonly options: ResolvedOptions;
  /** RMV-04: the components the record holds, which every installed row lists. */
  readonly inventory: RecordInventory;
}

/**
 * The block's installation record, its effective MCP verdict, and the
 * components it holds, when one exists. `locations` are those of the scope
 * whose state file holds `mpRecord` (UF-1).
 */
async function readInstalledRecord(args: {
  readonly env: ClaudeEnv;
  readonly locations: ScopedLocations;
  readonly mpRecord: MarketplaceRecord;
  readonly pluginName: string;
  readonly mcpImplementation: ActiveMcpImplementation;
  readonly cwd: string;
  readonly relateWorkflowDirs: typeof workflowDirsRelation;
  /** D-PO1-03: what the user saved for the plugin's options. */
  readonly saved: SavedPluginOptions;
}): Promise<InstalledRecordView | undefined> {
  const { locations, mpRecord, pluginName, mcpImplementation } = args;
  const record = ownValue(mpRecord.plugins, pluginName);
  if (record === undefined) {
    return undefined;
  }

  const verdict = await readRecordMcpVerdict(
    recordedServersSourceFor(locations, mpRecord, pluginName),
    mcpImplementation,
  );
  const options = recordedOptionsOf(record, args.saved);
  const view = { record, verdict, mcpImplementation, options };
  const inventory = composeRecordComponents(args, view);
  const grantNotes = await agentGrantNotes(args, record);
  const folderNotes = await workflowFolderNotes(args, record);
  return {
    ...view,
    inventory: { ...inventory, notes: [...inventory.notes, ...grantNotes, ...folderNotes] },
  };
}

/**
 * D-PO5-04: one line for each grant that a generated agent of the plugin does not
 * get, because its server runs without an entry. The agents index says what the
 * files hold. An index that cannot be read gives no line, because the rest of the
 * block is still right.
 */
async function agentGrantNotes(
  {
    locations,
    mpRecord,
    pluginName,
  }: {
    readonly locations: ScopedLocations;
    readonly mpRecord: MarketplaceRecord;
    readonly pluginName: string;
  },
  record: PluginInstallRecord,
): Promise<readonly string[]> {
  if (isRecordedButDisabled(record)) {
    return [];
  }

  try {
    const { agents } = await loadAgentsIndex(locations);
    return agents
      .filter((row) => row.plugin === pluginName && row.marketplace === mpRecord.name)
      .flatMap(({ memoryForm }) =>
        memoryForm === undefined
          ? []
          : leftOutNotices({ scope: locations.scope, plugin: pluginName }, memoryForm),
      )
      .map((notice) =>
        redactAbsolutePaths(`agent "${printable(notice.agent)}" ${agentGrantLeftOut(notice)}`),
      );
  } catch (err) {
    hookDebugLog(
      `info: notes on the MCP grants of "${pluginName}" skipped: ${errorMessage(err)}`,
      "mcp",
    );
    return [];
  }
}

/**
 * WISO-05 / D-SI-02: the line that says an enabled project record's workflows
 * show, or may show, in every project, because the project's saved workflow
 * folder is, or may be, the user's, and how to fix it. The folders are compared
 * only for such a record. The comparison reads only the local disk (NFR-5).
 */
async function workflowFolderNotes(
  args: {
    readonly locations: ScopedLocations;
    readonly cwd: string;
    readonly relateWorkflowDirs: typeof workflowDirsRelation;
  },
  record: PluginInstallRecord,
): Promise<readonly string[]> {
  if (
    args.locations.scope !== "project" ||
    isRecordedButDisabled(record) ||
    record.resources.workflows.length === 0
  ) {
    return [];
  }

  const relation = await args.relateWorkflowDirs(args.cwd);
  if (relation.kind === "distinct") {
    return [];
  }

  const problem =
    relation.kind === "shared"
      ? "workflows show in every project: this project's .pi/workflows folder is your user workflow folder."
      : "workflows may show in every project: it is not clear whether this project's .pi/workflows folder is your user workflow folder.";
  return [
    `${problem} To fix it, uninstall the plugin at project scope and install it at user scope.`,
  ];
}

/** Recognizes the stub used for an invalid marketplace entry. */
function isUnsupportedEntrySource(source: unknown): boolean {
  return (
    typeof source === "object" &&
    source !== null &&
    "source" in source &&
    source.source === "unsupported"
  );
}

/**
 * Reports a rejected manifest while preserving the recorded install state.
 */
function invalidManifestBlock(args: {
  marketplace: string;
  scope: Scope;
  marketplaceDetails: { readonly autoupdate: boolean };
  entry: MarketplaceManifest["plugins"][number];
  installed: InstalledRecordView | undefined;
  reason: "invalid manifest" | "unsupported source";
}): InfoBlock {
  const { marketplace, scope, marketplaceDetails, entry, installed } = args;
  if (installed === undefined) {
    return wrapBlock(
      marketplace,
      scope,
      marketplaceDetails,
      {
        status: "unavailable",
        name: entry.name,
        ...(entry.version !== undefined && { version: entry.version }),
        ...(entry.description !== undefined && { description: entry.description }),
        reasons: [args.reason],
        componentsResolved: false,
      },
      NO_COMPANION_NEEDS,
    );
  }

  // RMV-04: an installed plugin lists what its record holds.
  const composed = recordInstalledRow(
    { pluginName: entry.name, version: installed.record.version, description: entry.description },
    {
      status: derivePersistedInstalledStatus(installed.verdict.effective.unsupported),
      reasons: [args.reason],
      notes: [],
    },
    installed.inventory,
  );
  return wrapBlock(
    marketplace,
    scope,
    marketplaceDetails,
    applyRecordRowShape(composed.row, installed),
    composed,
    skipReasonFor(installed.record, false),
  );
}

/**
 * D-96-04: the single `InfoBlock` constructor. `skipReason` defaults to absent
 * so only the arms that CANNOT fetch have to say so, and a new arm cannot
 * acquire a skip note by accident. D-P3-08 / D-RG6-07: `needs` is required, so
 * every arm answers for the MCP and fork entries of its `requires:` line.
 */
function wrapBlock(
  marketplace: string,
  scope: Scope,
  marketplaceDetails: { readonly autoupdate: boolean },
  plugin: PluginInfoRow,
  needs: CompanionNeeds,
  skipReason?: ContentReason,
): InfoBlock {
  return {
    block: {
      kind: "plugin-info",
      marketplaceName: marketplace,
      marketplaceScope: scope,
      marketplaceDetails,
      plugin,
    },
    mcpDependency: needs.mcpDependency,
    forkCount: needs.forkCount,
    agentHookFlags: needs.agentHookFlags,
    ...(skipReason !== undefined && { skipReason }),
  };
}

/**
 * ENBL-16 / D-100-07: the reasons a disabled row may carry.
 *
 * Manifest absence plus the failure class, and nothing else. Both halves answer
 * the same question -- what stops the user's next action -- because `enable`
 * re-runs the install ledger against the marketplace entry and its source: a
 * name the manifest no longer declares has nothing to resolve, and a source
 * that cannot be read has nothing to materialize. The unsupported-kind tokens
 * and the soft-dependency markers are excluded because they describe a runtime
 * the disable suspended, and they return on their own once the plugin is
 * enabled again. `invalid options` stays, because a refused saved value is
 * the user's to correct before the plugin is of use (D-PO1-08).
 *
 * `unparseable` and `invalid manifest` are deliberately absent: both name a
 * marketplace-manifest defect, and a block that could not read its manifest
 * never reaches this shape (arm (a) returns first).
 */
const DISABLED_ROW_REASONS: ReadonlySet<ContentReason> = new Set<ContentReason>([
  "not in manifest",
  "source missing",
  "unreadable",
  "permission denied",
  "network unreachable",
  "authentication required",
  "invalid options",
]);

/**
 * D-100-08 / ENBL-16 / ENBL-17: the disabled row's shape. Applied at every arm
 * of `buildBlock` that can see an installation record, and read through the
 * shared predicate so this site cannot drift from the single definition of
 * disabled-ness.
 *
 * Two edits, one rule: report the durable facts that constrain what the user
 * can do next, and hide the facts about runtime behavior that is currently
 * suspended.
 *
 * The status wins over whatever the arm derived, because
 * `derivePersistedInstalledStatus` answers a different question -- whether the
 * install dropped components -- and can return nothing but `installed` or
 * `partially-installed`, so an un-injected disabled record would tell the user
 * a suspended plugin is running.
 *
 * The reason brace narrows to `DISABLED_ROW_REASONS` -- manifest absence and
 * the failure class. `enable` re-runs the install ledger, which resolves the
 * plugin from the marketplace manifest and reads its source, so both kinds of
 * fact block the user's next action and both stay. A dropped component kind and
 * a soft-dependency marker describe a runtime that is not running; they stay
 * hidden until the plugin is re-enabled, at which point the enabled row reports
 * them again.
 *
 * Parity with `list-installed-row.ts::composeInstalledListRow` holds for every input the list
 * surface can express: that builder reads the record alone and runs no probe,
 * so manifest absence is the only reason it ever HAS. This surface additionally
 * reads disk, so it can name a read failure the list surface never learns
 * about; suppressing it here would not buy agreement, it would only drop the
 * one fact the extra read produced.
 */
function applyDisabledRowShape(
  row: PluginInfoRow,
  record: MarketplaceRecord["plugins"][string],
): PluginInfoRow {
  if (!isRecordedButDisabled(record)) {
    return row;
  }

  return {
    ...row,
    status: "disabled",
    reasons: (row.reasons ?? []).filter((reason) => DISABLED_ROW_REASONS.has(reason)),
  };
}

/**
 * D-PG10-25 / D-PO1-08: the row of an installation record. The reason of its
 * options goes last in its reasons, once, and the disabled shape keeps it, so
 * every arm that sees a record shows the fault.
 */
function applyRecordRowShape(
  row: PluginInfoRow,
  { record, options }: Pick<InstalledRecordView, "record" | "options">,
): PluginInfoRow {
  const reason = optionFaultReasonOf(options);
  if (reason === undefined) {
    return applyDisabledRowShape(row, record);
  }

  const reasons = new Set<ContentReason>([...(row.reasons ?? []), reason]);
  return applyDisabledRowShape({ ...row, reasons: [...reasons] }, record);
}

/**
 * OUT-03: which info statuses admit the author-declared
 * install-time claim.
 *
 * A TOTAL map rather than a membership set, and the totality is the whole
 * point. A `ReadonlySet` of three statuses is a runtime test: a ninth info
 * status added to `PluginInfoRow` later would inherit "does not carry the
 * token" silently, and no build step would say so. Keyed by the closed status
 * union and pinned with `as const satisfies`, a new status instead fails to
 * compile HERE -- the same missing-arm-is-a-compile-error discipline the render
 * maps already hold this surface to. `DISABLED_ROW_REASONS` above is not a
 * counter-example: its members are drawn from the large reason-token tuple,
 * where a total map would enumerate dozens of irrelevant keys, while an
 * eight-member status union is precisely the case this idiom exists for.
 *
 * The five `false` keys fall into two groups.
 *
 * `unavailable` is the exclusion of a plugin that cannot install: a structural
 * defect, or no supported component (D-NSC-01). Nothing will install at all, so
 * the claim would describe an install that cannot happen, and that row's brace
 * already carries the blocker.
 *
 * `installed`, `partially-installed` and `disabled` describe an installation
 * RECORD, and `failed` describes a block that could not be built at all. The
 * token is a claim about a FUTURE install; on a record the action is already
 * taken, so the row reports durable facts about what exists rather than a
 * prediction about what an install would do. A `disabled` record is the sharp
 * case: its disabled-ness is a recorded fact, not the same statement as "an
 * install of this would land disabled", and reporting both would say one thing
 * twice in two tenses.
 */
const INSTALL_DISABLED_ROW_STATUSES = {
  available: true,
  remote: true,
  "partially-available": true,
  unavailable: false,
  installed: false,
  "partially-installed": false,
  disabled: false,
  failed: false,
} as const satisfies Record<PluginInfoRow["status"], boolean>;

/**
 * OUT-03 / OUT-05 / DOC-02: stamp the author-declared
 * install-time claim onto a not-installed candidate row.
 *
 * DFEN-04: both inputs of the claim -- the user's config opinion
 * (`declaredEnabled`) and the marketplace entry -- are weighed by the shared
 * `rowClaimsInstallDisabled` so this surface and `list` cannot answer the
 * question differently. Read that function for the precedence and for why the
 * plugin's own manifest is never consulted. What is decided HERE is only which
 * ROW SHAPES may carry the answer.
 *
 * OUT-03: applied at the single not-installed CONSUMER, never at the
 * producers. The not-installed path has eight return sites across five builder
 * functions, three of which never receive the entry at all -- so threading a
 * flag would cost five signature edits, would still miss any sixth builder
 * added later, and would give no compile-time guarantee that it had not. One
 * consumer is the only form that cannot miss an arm. This is the sibling shape
 * of `applyDisabledRowShape`, applied at the same function's other arms.
 *
 * OUT-03: a row already reporting a read failure still gets the token, and
 * that is deliberate rather than an accident of applying one function to every
 * arm. The failure names why the tree could not be read; the token names what
 * an install would do. The two are independent, so a degraded row states both.
 * Suppressing the combination would mean gating on the row already having
 * reasons, which would ALSO suppress the token on the clean
 * `partially-available` row and contradict OUT-03.
 *
 * OUT-05: the token appends at the TAIL, which is observable -- `composeReasons`
 * joins in array order with no per-row sort -- and matches how the sibling list
 * surface composes the same pair, so one plugin reads the same on both surfaces.
 *
 * `reasons` is set unconditionally rather than through a conditional spread.
 * `composeReasons` returns the empty string for an absent list and for an empty
 * one alike, so the two render byte-identically; `applyDisabledRowShape` above
 * has shipped on exactly that basis. No defensive machinery is needed for a
 * byte difference that does not exist.
 */
function applyInstallDisabledRowShape(
  row: PluginInfoRow,
  entry: MarketplaceManifest["plugins"][number],
  declaredEnabled: boolean | undefined,
): PluginInfoRow {
  if (
    !rowClaimsInstallDisabled(entry, declaredEnabled) ||
    !INSTALL_DISABLED_ROW_STATUSES[row.status]
  ) {
    return row;
  }

  return { ...row, reasons: [...(row.reasons ?? []), "installs disabled"] };
}

/**
 * D-PO3-06: the row of a plugin that is not installed, with the options that
 * its files declare. A value that the user saved before counts. A plugin whose
 * files are not read has no options here. Applied at the one consumer of the
 * not-installed builders, as `applyInstallDisabledRowShape` is.
 */
function withDeclaredOptions(
  { row, declaredUserConfig }: ComposedRow,
  saved: SavedPluginOptions,
): PluginInfoRow {
  return { ...row, ...optionFields(optionStatesOf(declaredUserConfig ?? {}, saved)) };
}

/**
 * D-100-08 / ENBL-17 / D-96-04: the producer's answer to "why would a `--fetch`
 * do nothing here". `manifestAbsent` is the caller's arm, not a re-derivation:
 * only the state-only arm has no manifest entry to fetch from. Disabled-ness
 * wins when both hold -- see `InfoBlock`.
 */
function skipReasonFor(
  record: MarketplaceRecord["plugins"][string],
  manifestAbsent: boolean,
): ContentReason | undefined {
  if (isRecordedButDisabled(record)) {
    return "already disabled";
  }

  return manifestAbsent ? "not in manifest" : undefined;
}

/**
 * INFO-09 / INFO-10 / INFO-11 / D-96-01: describe an installation record whose
 * marketplace manifest LOADED but no longer declares it. Every fact comes from
 * the record: `version` (the schema declares it required, so there is nothing
 * to fall back to), the `(installed)` / `(partially-installed)` split from the
 * persisted `compatibility.unsupported`, and the component inventory from
 * `resources.*`.
 *
 * No `description` and no `dependencies`: both are manifest-only metadata and
 * are NOT reconstructed.
 *
 * NFR-5 / INFO-12: the parameter list takes no `fetchCtx` and no manifest
 * entry, and the body constructs no probe, so the arm is network-free by
 * signature rather than by control flow. It calls neither git-source row
 * builder, so neither `makeFetchProbe` call site is reachable from here: a
 * signature that cannot express a fetch is a stronger guarantee than a branch
 * that declines one, and adding a `fetchCtx` parameter would silently dissolve
 * it. What keeps that true under change is the pair of zero-call INFO-12 cases
 * in `test/orchestrators/plugin/info.test.ts`, which inject the clone-cache
 * and credential seams and pin every counter on both mocks at 0 -- once for a
 * `--fetch` run and once for a bare `info` run -- an assertion that can fail,
 * not a reading of the control flow.
 */
function buildStateOnlyInstalledRow(
  pluginName: string,
  installed: InstalledRecordView,
): ComposedRow {
  const { unsupported } = installed.verdict.effective;
  return recordInstalledRow(
    { pluginName, version: installed.record.version, description: undefined },
    {
      status: derivePersistedInstalledStatus(unsupported),
      // INFO-10: absence FIRST, then the kind tokens. `composeReasons`
      // joins in array order, and `narrowUnsupportedKinds` stays the sole
      // producer of the kind tokens (the same ordering rule
      // `list-installed-row.ts::composeInstalledListRow` implements).
      reasons: ["not in manifest", ...narrowUnsupportedKinds(unsupported)],
      notes: [],
    },
    installed.inventory,
  );
}

/**
 * RMV-04: what the catalog says of an installed plugin. The row's status,
 * reasons, file advisories, and dependencies come from it; its components
 * come from the record.
 */
interface InstalledCatalogFacts {
  /** GIT-03: `failed` is the lock-held outcome of `info --fetch`. */
  readonly status: "installed" | "partially-installed" | "failed";
  readonly reasons: readonly ContentReason[];
  /** WR-09: the advisories of the plugin's current files. */
  readonly notes: readonly string[];
  readonly dependencies?: readonly string[];
}

/**
 * RMV-04 / INFO-11 / D-96-01: the row of an installed plugin. Its component
 * lines, its own notes, and the MCP dependency of its `requires:` line come
 * from the record; the rest comes from `facts`. The record's notes follow the
 * catalog's advisories. `componentsResolved: true` is load-bearing --
 * `false` emits the `components: not resolved` marker, which would deny
 * components the record holds.
 */
function recordInstalledRow(
  identity: {
    readonly pluginName: string;
    readonly version: string;
    readonly description: string | undefined;
  },
  facts: InstalledCatalogFacts,
  inventory: RecordInventory,
): ComposedRow {
  const { description } = identity;
  const { reasons } = facts;
  return {
    row: {
      status: facts.status,
      name: identity.pluginName,
      version: identity.version,
      ...(description !== undefined && { description }),
      ...(reasons.length > 0 && { reasons }),
      ...advisoryFields([...facts.notes, ...inventory.notes]),
      ...optionFields(inventory.options),
      componentsResolved: true,
      components: inventory.components,
      ...(facts.dependencies !== undefined && { dependencies: facts.dependencies }),
    },
    mcpDependency: inventory.mcpDependency,
    forkCount: inventory.forkCount,
    agentHookFlags: inventory.agentHookFlags,
  };
}

/**
 * FSTAT-01 / D-66-01: the single persisted-record status derivation shared by
 * the non-path installed row and the state-only row. Extracted so the two
 * arms cannot drift (and so `sonarjs/no-identical-functions` has one copy to
 * look at). D-P3-05: it reads the record's effective `unsupported` kind list
 * for the run's MCP implementation, so a switch needs no reinstall.
 */
function derivePersistedInstalledStatus(
  unsupported: readonly string[],
): "installed" | "partially-installed" {
  return unsupported.length > 0 ? "partially-installed" : "installed";
}

/** RMV-04: the components an installation record holds, as an installed row lists them. */
interface RecordInventory {
  readonly components: Extract<PluginInfoRow, { componentsResolved: true }>["components"];
  /**
   * D-P3-08 / P3-DC-24: the MCP dependency of the recorded servers, or the
   * adapter alone over the staged servers when they cannot be read.
   */
  readonly mcpDependency: McpDependency | false;
  /**
   * D-RG6-07: the record's fork count; a record written before it has none
   * (GEN-01).
   */
  readonly forkCount: number;
  readonly agentHookFlags: AgentHookFlags;
  /** D-PO3-06: the options the record declares, with their states. */
  readonly options: readonly PluginOptionState[];
  /**
   * The D-RG14-04 line about MCP tool hooks that do not run, the D-PO1-08 line
   * about the record's refused options, then the WISO-05 line about a shared
   * workflow folder.
   */
  readonly notes: readonly string[];
}

/**
 * RMV-04 / INFO-11 / D-96-01: the one source of an installed plugin's
 * components, whatever its source kind and whether or not the marketplace
 * still lists it, read from the installation record and never from the
 * plugin's files, as Claude Code lists an installed plugin's own copy. The
 * five name-list `resources` arrays render VERBATIM as the Pi-generated
 * installed names (`<plugin>-<skill>`, `<plugin>:<command>`,
 * `pi-claude-marketplace-<plugin>-<agent>`, `<plugin>:<workflow>`); MCP servers
 * are the sole exception by data shape, holding their raw source keys. A
 * plugin that is not installed shows source names instead, which the output
 * catalog documents.
 *
 * WFLW-04: `workflows` comes from the record for the same reason every other
 * name-list kind does -- the saved directory the envelopes live in is shared
 * with the user's own workflows and with every other plugin, so listing it
 * would attribute foreign names to this plugin. No discovery runs here: it
 * reads no plugin source and opens no script.
 *
 * Sorting reuses `componentNames`' comparator so the two surfaces
 * order identically. Entries are copied, never de-duplicated: `resources.*` is
 * the record of what was materialized, and hiding a duplicate would hide a
 * real state defect.
 *
 * D-RG14-04: a disabled record gets no note about its MCP tool hooks, because
 * none of its hooks run.
 *
 * INFO-11 / RMV-04: hook entries come from `hookEntries` alone, in the order
 * the record holds them, and no hooks file is opened.
 */
function composeRecordComponents(
  args: {
    readonly env: ClaudeEnv;
    readonly pluginName: string;
    readonly saved: SavedPluginOptions;
  },
  installed: Omit<InstalledRecordView, "inventory">,
): RecordInventory {
  const { env, pluginName, saved } = args;
  const { record } = installed;
  const agents = sortComponentNames(record.resources.agents);
  const commands = sortComponentNames(record.resources.prompts);
  const mcp = recordMcpEntries(pluginName, installed, env);
  const skills = sortComponentNames(record.resources.skills);
  const workflows = sortComponentNames(record.resources.workflows);
  const hooks = hookSummaryEntriesFromPersisted(record.hookEntries);

  return {
    components: {
      ...(agents.length > 0 && { agents }),
      ...(commands.length > 0 && { commands }),
      ...(hooks.length > 0 && { hooks: shownHookEntries(hooks) }),
      ...(mcp.length > 0 && { mcp }),
      ...(skills.length > 0 && { skills }),
      ...(workflows.length > 0 && { workflows }),
    },
    mcpDependency: recordMcpDependency(installed.verdict.recorded, record),
    forkCount: record.forkCount ?? 0,
    agentHookFlags: agentHookFlagsOf(record),
    options: recordOptionStates(record, saved),
    notes: [
      ...(isRecordedButDisabled(record)
        ? []
        : mcpToolHookNotes(record, installed.mcpImplementation)),
      ...refusedOptionNotes(record, installed.options),
    ],
  };
}

/**
 * MREC-04 / D-P3-04: the record arm's `mcp:` entries for the run's MCP
 * implementation. The recorded servers the effective verdict does not block
 * are written, and the blocked ones are left out with their feature. When the
 * recorded servers cannot be read, because the record's plugin root is
 * outside its sources, the stored verdict stands (UF-1): the arm shows the
 * servers install staged and leaves none out.
 *
 * AVAR-04 / AVAR-05: each written server's stored config is scanned against
 * `env` for its unset and withheld variable names, as the resolved arm scans
 * a declared one. Servers that cannot be read have no config to scan.
 */
function recordMcpEntries(
  pluginName: string,
  installed: Omit<InstalledRecordView, "inventory">,
  env: ClaudeEnv,
): readonly McpServerSummaryEntry[] {
  const { mcpImplementation } = installed;
  const { recorded, effective } = installed.verdict;
  if (recorded.kind === "unreadable") {
    return composeMcpEntries(pluginName, mcpImplementation, installed.record.resources.mcpServers);
  }

  const leftOut = new Set(effective.blocked.map(({ server }) => server));
  const written = recorded.servers.filter(({ name }) => !leftOut.has(name));
  const scans = new Map(
    written.map(({ name, config }) => [name, scanClaudeServerVariables(config, env)]),
  );
  return composeMcpEntries(
    pluginName,
    mcpImplementation,
    written.map(({ name }) => name),
    effective.blocked,
    scans,
  );
}

/** The `componentNames` ordering, applied to a persisted name list. */
function sortComponentNames(names: readonly string[]): readonly string[] {
  return [...names].sort(compareComponentNames);
}

function compareComponentNames(a: string, b: string): number {
  return a.localeCompare(b, undefined, { sensitivity: "base" });
}

/**
 * ANAME-01 / ANAME-07: the `mcp:` entries for both info arms. Every server
 * carries the name Claude Code gives it, and a server a partial install
 * leaves out also carries the feature that blocks it, under the run's MCP
 * implementation (MREC-04). The record arm passes no dropped servers only
 * when the recorded servers cannot be read.
 *
 * D-MSN-01: under an active MCP implementation, every server also carries
 * the name that implementation registers it under, which the row shows in
 * place of Claude Code's. A left-out server carries the name the
 * implementation would use. With no active implementation the entry has only
 * Claude Code's name. The entries stay sorted by Claude Code's name, so the
 * order is the same under every implementation.
 *
 * AVAR-04 / AVAR-05: `scans` holds each written server's unset and withheld
 * variable names, which the entry carries only when non-empty. The record arm
 * passes no scans only when the recorded servers cannot be read.
 */
function composeMcpEntries(
  pluginName: string,
  mcpImplementation: ActiveMcpImplementation,
  servers: readonly string[],
  dropped: readonly DroppedMcpServer[] = [],
  scans?: ReadonlyMap<string, ServerVariableScan>,
): readonly McpServerSummaryEntry[] {
  const written: readonly McpServerSummaryEntry[] = servers.map((server) => ({
    ...mcpServerNames(pluginName, server, mcpImplementation),
    ...variableFields(scans?.get(server)),
  }));
  const leftOut: readonly McpServerSummaryEntry[] = dropped.map(({ server, feature }) => ({
    ...mcpServerNames(pluginName, server, mcpImplementation),
    unsupportedFeature: feature,
  }));
  return [...written, ...leftOut].sort((a, b) => compareComponentNames(a.name, b.name));
}

/** D-MSN-01: one server's Claude Code name, and its registered name under an active implementation. */
function mcpServerNames(
  pluginName: string,
  server: string,
  mcpImplementation: ActiveMcpImplementation,
): Pick<McpServerSummaryEntry, "name" | "registeredName"> {
  const name = mcpServerDisplayName(pluginName, server);
  if (mcpImplementation === "none") {
    return { name };
  }

  return { name, registeredName: profileFor(mcpImplementation).serverName(pluginName, server) };
}

function variableFields(
  scan: ServerVariableScan | undefined,
): Pick<McpServerSummaryEntry, "unsetVariables" | "withheldVariables"> {
  if (scan === undefined) {
    return {};
  }

  return {
    ...(scan.unset.length > 0 && { unsetVariables: scan.unset }),
    ...(scan.withheld.length > 0 && { withheldVariables: scan.withheld }),
  };
}

/** A path source and the root of the marketplace that holds it. */
interface PathSourceInMarketplace {
  readonly marketplaceRoot: string;
  readonly parsedSource: PathSource;
}

/** The status-free row fields of a not-installable path-source row. */
type NotInstallableRowFields =
  | {
      readonly reasons?: readonly ContentReason[];
      readonly notes?: readonly string[];
      readonly componentsResolved: true;
      readonly components: Awaited<ReturnType<typeof composeResolvedComponents>>["components"];
    }
  | {
      readonly reasons: readonly ContentReason[];
      readonly componentsResolved: false;
    };

/**
 * Build the `componentsResolved` arm for a path-source plugin whose
 * resolver returned the not-installable variant. NFR-7 keeps
 * `pluginRoot` off that variant, so it is re-derived locally; the
 * not-installable variant carries the same `componentPaths` /
 * `mcpServers` / `hooksValue` shape `composeResolvedComponents`
 * consumes. A discovery throw (EACCES on a component dir, etc.) falls
 * back to `componentsResolved: false` with `narrowProbeError(err)`
 * appended to the resolver reasons.
 *
 * Called from `buildNotInstalledRow` when the plugin is not installed and
 * `resolveStrict` returned the not-installable variant (path source with
 * unsupported manifest fields / unsupported hooks).
 */
async function buildNotInstallablePathRowFields(
  reader: PluginInfoReader,
  env: ClaudeEnv,
  pluginName: string,
  resolveComponents: (
    pluginRoot: string,
  ) => Promise<Parameters<typeof composeResolvedComponents>[3]>,
  resolverReasons: readonly ContentReason[],
  source: PathSourceInMarketplace,
  mcpImplementation: ActiveMcpImplementation,
): Promise<Omit<ComposedRow, "row"> & { readonly fields: NotInstallableRowFields }> {
  const pluginRoot = await derivePluginRootForInfo(source.marketplaceRoot, source.parsedSource);
  // NFR-7 / INFO-05: only `resolveComponents` and `composeResolvedComponents`
  // failures (component-dir EACCES, hooks-file EACCES/EIO, malformed JSON the
  // lenient reader propagates) fall into the `narrowProbeError(err)`
  // arm here. `derivePluginRootForInfo`'s own throws -- the
  // `PathContainmentError` from `assertPathInside` -- propagate
  // unmasked to the caller; classifying them as IO probe failures
  // would mis-route a path-escape as a transient disk error.
  try {
    const resolvedComponents = await composeResolvedComponents(
      reader,
      env,
      pluginRoot,
      await resolveComponents(pluginRoot),
      pluginName,
      mcpImplementation,
    );
    return {
      fields: {
        ...(resolverReasons.length > 0 && { reasons: resolverReasons }),
        ...advisoryFields(resolvedComponents.notes),
        componentsResolved: true,
        components: resolvedComponents.components,
      },
      mcpDependency: resolvedComponents.mcpDependency,
      forkCount: resolvedComponents.forkCount,
      agentHookFlags: resolvedComponents.agentHookFlags,
      declaredUserConfig: resolvedComponents.declaredUserConfig,
    };
  } catch (err) {
    return {
      fields: { reasons: [...resolverReasons, narrowProbeError(err)], componentsResolved: false },
      ...NO_COMPANION_NEEDS,
    };
  }
}

/** The per-kind component directories `deriveLenientComponentPaths` collects. */
interface LenientComponentPaths {
  skills: string[];
  commands: string[];
  agents: string[];
  workflows: string[];
}

/**
 * D-64-05: re-derive the component-path map for the MINIMAL `unavailable`
 * arm, which (unlike `installable` / `partially-available`) does not carry
 * `componentPaths`. The info surface re-resolves independently from the
 * marketplace entry's declared component paths plus the conventional
 * `<pluginRoot>/<kind>` locations, under the strict resolver's rules:
 * `skills` starts from `skills/` (D-CF1-06), except for a root-source entry
 * that lists skills (D-PG4-01, `rootSourceLenientSkillPaths`), and so does `commands`,
 * because a marketplace entry's `commands` adds to `commands/` (D-CF3-04;
 * the entry holds no `plugin.json` declaration, the one that replaces the
 * folder). `agents` and `workflows` start from their conventional folder only
 * when the entry's declaration for that kind is falsy, so a declared path
 * replaces the folder (D-CF1-06).
 * `composeResolvedComponents` tolerates missing directories (ENOENT -> empty),
 * so a declared-but-absent or convention-absent directory contributes nothing.
 * This keeps the `(unavailable)`/`(installed)` path-source rows enumerating
 * on-disk components without reading the arm's stripped fields (NFR-7).
 */
function deriveLenientComponentPaths(
  entry: MarketplaceManifest["plugins"][number],
  rootSourceSkills: string[] | undefined,
): LenientComponentPaths {
  const out: LenientComponentPaths = { skills: [], commands: [], agents: [], workflows: [] };
  for (const kind of ["skills", "commands", "agents", "workflows"] as const) {
    if (kind === "skills" && rootSourceSkills !== undefined) {
      out.skills = rootSourceSkills;
      continue;
    }

    const declared = (entry as Record<string, unknown>)[kind];
    if (kind === "skills" || kind === "commands" || !declared) {
      out[kind].push(kind);
    }

    for (const d of asDeclaredList(declared)) {
      if (typeof d === "string" && !out[kind].includes(d)) {
        out[kind].push(d);
      }
    }
  }

  return out;
}

/**
 * D-PG4-01, as in Claude Code: the lenient `skills` paths of a
 * root-source entry that lists at least one string, or `undefined` when the
 * D-CF1-06 rule applies. The listed strings that are relative and stay inside
 * the plugin root replace the `skills/` folder, in listed order and once each;
 * the folder follows only when the root itself is listed. When no kept string
 * names a directory, an absolute or escaping string leaves nothing listed, and
 * otherwise the D-CF1-06 rule applies, as the strict rule falls back. The
 * containment test is lexical, so an absolute or escaping string never reaches
 * a directory read.
 */
async function rootSourceLenientSkillPaths(
  reader: PluginInfoReader,
  pluginRoot: string,
  entry: MarketplaceManifest["plugins"][number],
): Promise<string[] | undefined> {
  const listed = asDeclaredList((entry as Record<string, unknown>).skills).filter(
    (declared) => typeof declared === "string",
  );
  if (!isMarketplaceRootSource(entry.source) || listed.length === 0) {
    return undefined;
  }

  const contained = listed.map((declared) => containedRelativePath(declared));
  const kept = [...new Set(contained.flatMap((relative) => relative ?? []))];
  const directories = await Promise.all(
    kept.map(
      async (relative) =>
        (await readEntriesOrMissing(reader, path.join(pluginRoot, relative))) !== undefined,
    ),
  );
  if (!directories.includes(true)) {
    return contained.includes(undefined) ? [] : undefined;
  }

  if (kept.includes(".") && !kept.includes("skills")) {
    kept.push("skills");
  }

  return kept;
}

/**
 * The lexically normalized form of a relative path that stays inside the
 * plugin root, `.` for the root itself, or `undefined` for an absolute or
 * escaping path. The normalization works on the string alone, so the
 * process's working directory never decides the answer, and no filesystem
 * read is made.
 */
function containedRelativePath(declared: string): string | undefined {
  if (path.isAbsolute(declared)) {
    return undefined;
  }

  const normalized = path.normalize(declared);
  const relative = normalized.endsWith(path.sep) ? normalized.slice(0, -1) : normalized;
  if (relative === ".." || relative.startsWith(`..${path.sep}`)) {
    return undefined;
  }

  return relative;
}

/**
 * Normalize a raw entry component field to a flat list (undefined/null/"" ->
 * []). An empty string declares nothing, as in the strict resolver (D-CF1-06).
 */
function asDeclaredList(raw: unknown): readonly unknown[] {
  if (Array.isArray(raw)) {
    return raw;
  }

  if (raw === undefined || raw === null || raw === "") {
    return [];
  }

  return [raw];
}

/**
 * HSRC-05 / INFO-05: the hook fields of an unavailable plugin's stand-in. The
 * declared events of a plugin with nothing to install (D-NSC-01) give its
 * hooks line; any other unavailable plugin keeps the lenient file read. The
 * reason for a refused hooks source (HSRC-02) and a refused entry
 * hooks form (D-CF5-20) ride along.
 */
function unavailableHookFields(resolved: ResolvedPluginUnavailable): ResolvedHookFields {
  return {
    ...(resolved.hooksDeclaredEvents === undefined
      ? { lenientHooksFile: true }
      : { hooksDeclaredEvents: resolved.hooksDeclaredEvents }),
    ...(resolved.refusal !== undefined && { refusal: resolved.refusal }),
    ...(resolved.hooksEntryFormRefused !== undefined && {
      hooksEntryFormRefused: resolved.hooksEntryFormRefused,
    }),
  };
}

/**
 * Build the not-installable row fields for either non-installable arm.
 * `partially-available` carries the full component payload (read directly);
 * `unavailable` is minimal, so its component paths are re-derived
 * independently via `deriveLenientComponentPaths` (D-64-05).
 *
 * D-64-02 / RSTATE-05: the per-kind unsupported markers for the `partially-available`
 * arm derive from the typed `unsupported[]` component-kind list via the shared
 * render helper; the `unavailable` arm's reasons stay on the `notes` path via
 * `narrowResolverNotes`, which gives the kinds' own tokens when every note
 * names a kind (D-NSC-01).
 */
function buildNonInstallableRowFields(
  reader: PluginInfoReader,
  env: ClaudeEnv,
  pluginName: string,
  resolved: ResolvedPluginPartiallyAvailable | ResolvedPluginUnavailable,
  entry: MarketplaceManifest["plugins"][number],
  source: PathSourceInMarketplace,
  mcpImplementation: ActiveMcpImplementation,
): ReturnType<typeof buildNotInstallablePathRowFields> {
  // WR-03: discriminate the union with an exhaustive `switch (resolved.state)`;
  // the return type makes a future variant a compile-time failure.
  switch (resolved.state) {
    case "partially-available":
      return buildNotInstallablePathRowFields(
        reader,
        env,
        pluginName,
        () => Promise.resolve(resolved),
        narrowUnsupportedKinds(resolved.unsupported),
        source,
        mcpImplementation,
      );
    case "unavailable":
      return buildNotInstallablePathRowFields(
        reader,
        env,
        pluginName,
        async (pluginRoot) => ({
          componentPaths: deriveLenientComponentPaths(
            entry,
            await rootSourceLenientSkillPaths(reader, pluginRoot, entry),
          ),
          declaredMcpServers: {},
          ...unavailableHookFields(resolved),
        }),
        narrowResolverNotes(resolved.notes),
        source,
        mcpImplementation,
      );
  }
}

/**
 * FSTAT-01 / D-66-01: the facts of an installed plugin whose files info does
 * not read -- a non-path source, which INFO-05 never fetches (NFR-5), or a git
 * source whose clone is cold or no longer resolves installable (D-78-04). The
 * `compatibility.unsupported` kinds the install recorded give the status,
 * through the same single deriver `list` reads, so `info` and `list` never
 * diverge on the derived partial state.
 */
function recordVerdictFacts(installedUnsupported: readonly string[]): InstalledCatalogFacts {
  const status = derivePersistedInstalledStatus(installedUnsupported);
  return {
    status,
    reasons: status === "partially-installed" ? narrowUnsupportedKinds(installedUnsupported) : [],
    notes: [],
  };
}

/**
 * FTCH-06 / D-81-05: the per-command seam context for the `info --fetch`
 * hook. Built once in `getPluginInfoWithReader` when `opts.fetch === true`,
 * threaded down to the git-source row builders. `locations` are supplied
 * per-block by the caller. Each clone binds `authBundleFor` of its address,
 * as the install clone probe does; info reaches the git surface ONLY through
 * the `clone-cache.ts` seam (BLOCK F in `eslint.config.js`, NFR-5).
 */
interface InfoFetchContext {
  readonly seam: InfoCloneCacheSeam;
  /** The command's transport context, shared by both scopes' clones. */
  readonly transportContext: PluginTransportContext;
  /** D-SG-22: the subject the clones note under, `<plugin>@<marketplace>`. */
  readonly subject: string;
}

/**
 * A git-source presence/materialize probe: maps a git source to its on-disk
 * `pluginRoot` (fs-only for bare info, materializing for `info --fetch`). Both
 * arms return the same `GitPluginRootResult` shape so the row builders classify
 * warm/cold identically regardless of which probe ran.
 */
type GitProbe = (source: GitBackedSource) => Promise<GitPluginRootResult>;

/**
 * FTCH-03 / FTCH-04 / D-81-05: build the MATERIALIZING git probe for the
 * `info --fetch` hook. A pinned source (manifest sha) clones once into the
 * per-sha immutable cache (network on cache miss); an unpinned source refreshes
 * the single mutable URL-keyed mirror even when warm (MIRR-02 refresh-on-warm --
 * the mirror refresh IS the consented fetch, so it hits the network on every
 * run). A materialize throw PROPAGATES to the row builder's try/catch. A
 * transport failure degrades there to `components: not resolved` (D-81-04);
 * an invalid GitHub base override is rethrown and fails info (GHB-03). Mirrors
 * `install-clone-probe.ts::probeInstallClone`; the pinned/unpinned fork lives inside the
 * callback so info still names no git surface (it reaches the seam only by name).
 * The probe takes no lock itself: the row builders run it and the row read in
 * one locked body (`runFetchLocked`, GLK-05). The clone and the mirror
 * refresh get a transport over the command's context; a pinned source's pin is
 * its sha and sends nothing.
 *
 * D-SG-36: the mirror of a `github` or `url` source is refreshed with its
 * submodules (`sourceWantsSubmodules`), so a later install copies them from
 * the mirror with no network. The submodules come inside `info --fetch`,
 * which already reaches the network; plain `info` never refreshes (NFR-5).
 */
function makeFetchProbe(locations: ScopedLocations, fetchCtx: InfoFetchContext): GitProbe {
  const transportOf = (gitSource: GitBackedSource): CloneTransport =>
    pluginCloneTransport(fetchCtx.transportContext, gitSource, fetchCtx.subject);

  async function probeUnpinned(gitSource: GitBackedSource): Promise<GitPluginRootResult> {
    const cloneUrl = canonicalCloneUrl(gitSource);
    const authBundle = authBundleFor(cloneUrl, gitSource.kind);
    const { pluginRoot: mirrorRoot, resolvedSha } =
      await fetchCtx.seam.materializeOrRefreshPluginMirror({
        locations,
        cloneUrl,
        ...(gitSource.ref !== undefined && { ref: gitSource.ref }),
        auth: authBundle,
        transport: transportOf(gitSource),
        submodules: sourceWantsSubmodules(gitSource),
      });
    return resolveGitPluginRootWithSubdir(gitSource, mirrorRoot, resolvedSha);
  }

  async function probePinned(gitSource: PinnedGitSource): Promise<GitPluginRootResult> {
    const transport = transportOf(gitSource);
    const { cloneUrl, pin, ref } = await fetchCtx.seam.resolvePluginPin({ source: gitSource });
    const cloneRoot = await fetchCtx.seam.materializePluginClone({
      locations,
      cloneUrl,
      pin,
      ...(ref !== undefined && { ref }),
      resolveAuth: () => authBundleFor(cloneUrl, gitSource.kind),
      transport,
    });
    return resolveGitPluginRootWithSubdir(gitSource, cloneRoot, pin);
  }

  return (gitSource) =>
    isPinnedSource(gitSource) ? probePinned(gitSource) : probeUnpinned(gitSource);
}

/**
 * GIT-03 / GLK-05 / D-PL7-07: probe a git source and build its row from the
 * probe's result. FTCH-03: `info --fetch` materializes the clone/mirror
 * (network on cache miss when pinned, on the mirror refresh when unpinned --
 * D-81-05, MIRR-02) via the fetch probe; bare info uses the fs-only presence
 * probe. On an unpinned `info --fetch` the probe and the row read run in one
 * body under the scope's state lock, so no install copies from the mirror
 * mid-refresh and no cleanup removes the tree the row is read from; a held
 * lock fails the read. A pinned clone is immutable and never touches the
 * mirror, as in `fetch`, and bare info never locks, so both run with no lock.
 */
function runFetchLocked<T>(
  locations: ScopedLocations,
  fetchCtx: InfoFetchContext | undefined,
  gitSource: GitBackedSource,
  buildRow: (presence: GitPluginRootResult) => Promise<T>,
): Promise<T> {
  const probe =
    fetchCtx !== undefined ? makeFetchProbe(locations, fetchCtx) : makePresenceProbe(locations);
  async function probeAndBuild(): Promise<T> {
    return buildRow(await probe(gitSource));
  }

  return fetchCtx !== undefined && gitSource.sha === undefined
    ? withExistingScopeLock(locations, probeAndBuild)
    : probeAndBuild();
}

/**
 * GIT-03: `info --fetch` refreshes under the scope's state lock, so a lock
 * another process holds fails the read, as it fails every command that needs
 * the lock, instead of degrading like a transport failure.
 */
function lockHeldRow(pluginName: string, version: string | undefined): PluginInfoRow {
  return {
    status: "failed",
    name: pluginName,
    ...(version !== undefined && { version }),
    reasons: ["lock held"],
    componentsResolved: true,
    components: {},
  };
}

/**
 * FTCH-04 / D-81-04 / GLK-01: fold a git-source fetch/read throw to a
 * closed-set reason. An `info --fetch` materialize failure narrows through the
 * shared host ladder with the plugin-clone rule (D-PL7-02): git's `https-auth`
 * failure (GAUTH-04) ->
 * `authentication required`, a host git cannot reach -> `network
 * unreachable`, a host 404/410 or a missing pin -> `source missing`, any
 * other HTTP status -> `network error`, as `fetch` and install read the same
 * answer. Info rows have no cause slot,
 * so the reason token is the whole report (D-PL7-03). Any other throw
 * (warm-tree disk error, etc.) falls through to the existing
 * `narrowProbeError` ladder. Never returns a new REASONS member.
 */
function foldFetchOrProbeError(err: unknown): ContentReason {
  return classifyGitFailure(err, { notFound: "source missing" })?.reason ?? narrowProbeError(err);
}

/**
 * RSTA-04 / D-78-04 / RMV-04 / NFR-5: build the row of an installed git source
 * (url / git-subdir / github). Its component lines come from the record, as
 * every installed row's do, and so do its status and reasons; its clone gives
 * only the file advisories and the dependencies.
 * `makePresenceProbe(locations)` returns `materialized` for a WARM
 * clone/mirror, whose `pluginRoot` is the on-disk tree:
 *   - `installable` -> the record's status with the WR-09 advisories and the
 *     dependencies of the warm tree.
 *   - non-installable -> the record's status (the install itself succeeded; a
 *     live resolver defect does not un-install it).
 * A COLD/missing clone (`not-cached`) OR a resolve or read throw keeps the
 * record's `(installed)` / `(partially-installed)` status, NEVER `(remote)`
 * (that derives only on the not-installed path) nor `(unavailable)`. No
 * network for bare info; on an unpinned `info --fetch` the lock covers the
 * materialize and the row read (GLK-05).
 */
async function buildInstalledGitRow(opts: {
  reader: PluginInfoReader;
  pluginName: string;
  version: string;
  description: string | undefined;
  dependencies: readonly string[] | undefined;
  entry: MarketplaceManifest["plugins"][number];
  mpRecord: MarketplaceRecord;
  readonly installed: InstalledRecordView;
  gitSource: GitBackedSource;
  locations: ScopedLocations;
  readonly mcpImplementation: ActiveMcpImplementation;
  fetchCtx?: InfoFetchContext;
}): Promise<ComposedRow> {
  const { pluginName, version, description, installed, gitSource, locations, fetchCtx } = opts;
  // D-P3-05: the record's effective `unsupported` kinds for the run's implementation.
  const recorded = recordVerdictFacts(installed.verdict.effective.unsupported);
  let facts = recorded;
  try {
    facts = await runFetchLocked(locations, fetchCtx, gitSource, (presence) =>
      installedGitFacts(opts, presence, recorded),
    );
  } catch (err) {
    // GHB-03: an invalid GitHub base override fails the command. Bare info
    // never reads the variable, so this only fires for `info --fetch`.
    rethrowInvalidGitHubBaseUrl(err);
    // D-78-04: a warm-tree resolve/read failure OR a fetch failure never
    // un-installs the plugin; the recorded status holds either way. Bare info
    // degrades silently (the fs-only probe carries no fetch consent), but
    // `info --fetch` surfaces the consented fetch/read failure as an existing
    // closed-set reason on the recorded row (D-81-04 parity with the
    // not-installed arm) -- otherwise a failed `--fetch` would render
    // byte-identical to bare info.
    if (err instanceof StateLockHeldError || err instanceof StateLockCompromisedError) {
      return recordInstalledRow(
        { pluginName, version, description: undefined },
        { status: "failed", reasons: ["lock held"], notes: [] },
        installed.inventory,
      );
    }

    if (fetchCtx !== undefined) {
      facts = { ...recorded, reasons: [...recorded.reasons, foldFetchOrProbeError(err)] };
    }
  }

  return recordInstalledRow({ pluginName, version, description }, facts, installed.inventory);
}

/**
 * RSTA-04 / D-78-04: the facts of an installed git source. A warm clone that
 * resolves installable adds its file advisories and dependencies to the
 * record's facts. A partially available tree adds only the HTTP hosts.
 * An unavailable or cold tree keeps the record's facts.
 */
async function installedGitFacts(
  opts: {
    readonly reader: PluginInfoReader;
    readonly pluginName: string;
    readonly dependencies: readonly string[] | undefined;
    readonly entry: MarketplaceManifest["plugins"][number];
    readonly mpRecord: MarketplaceRecord;
    readonly mcpImplementation: ActiveMcpImplementation;
  },
  presence: GitPluginRootResult,
  recorded: InstalledCatalogFacts,
): Promise<InstalledCatalogFacts> {
  if (presence.kind !== "materialized") {
    return recorded;
  }

  const { reader, mpRecord } = opts;
  // MREC-04: the active implementation's view of the warm tree.
  const resolved = resolutionFor(
    await (reader.resolvePlugin ?? resolveStrict)(opts.entry, {
      marketplaceRoot: mpRecord.marketplaceRoot,
      marketplaceName: mpRecord.name,
      marketplaceSource: mpRecord.source,
      readFileText: (filePath) => reader.readTextFile(filePath),
      // The tree the probe just materialized; probing again would fetch twice.
      resolveGitPluginRoot: () => Promise.resolve(presence),
    }),
    opts.mcpImplementation,
  );
  if (resolved.state === "partially-available") {
    return { ...recorded, notes: httpHookHostNotes(resolved) };
  }

  return resolved.state === "installable"
    ? installableFacts(opts.pluginName, presence.pluginRoot, resolved, {
        recorded,
        dependencies: opts.dependencies,
      })
    : recorded;
}

/**
 * WR-09 / RMV-04: the facts of an installed plugin whose current files
 * resolve installable: the record's status and reasons, the file advisories
 * of those files, and the declared dependencies.
 */
async function installableFacts(
  pluginName: string,
  pluginRoot: string,
  resolved: ResolvedPluginInstallable,
  opts: {
    readonly recorded: InstalledCatalogFacts;
    readonly dependencies: readonly string[] | undefined;
  },
): Promise<InstalledCatalogFacts> {
  const { notes } = await previewFileAdvisories(pluginName, pluginRoot, resolved);
  return {
    ...opts.recorded,
    notes,
    ...(opts.dependencies !== undefined && { dependencies: opts.dependencies }),
  };
}

/**
 * Build an `(installed)` row. RMV-04: every source kind lists the components
 * its record holds and takes the record's status and reasons
 * (`recordVerdictFacts`), as `list` does. A path source's current files add
 * the file advisories (`installedPathFacts`), a git source's warm clone adds
 * them (`buildInstalledGitRow`), and any other source kind, which info never
 * reads (INFO-05, NFR-5), adds none.
 */
async function buildInstalledRow(opts: {
  reader: PluginInfoReader;
  pluginName: string;
  version: string;
  description: string | undefined;
  dependencies: readonly string[] | undefined;
  entry: MarketplaceManifest["plugins"][number];
  mpRecord: MarketplaceRecord;
  readonly installed: InstalledRecordView;
  parsedSource: ParsedSource;
  locations: ScopedLocations;
  readonly mcpImplementation: ActiveMcpImplementation;
  fetchCtx?: InfoFetchContext;
}): Promise<ComposedRow> {
  const {
    reader,
    pluginName,
    version,
    description,
    dependencies,
    entry,
    mpRecord,
    installed,
    parsedSource,
    locations,
    mcpImplementation,
    fetchCtx,
  } = opts;
  if (!isLocallyResolvable(parsedSource)) {
    if (isGitSource(parsedSource)) {
      return buildInstalledGitRow({
        reader,
        pluginName,
        version,
        description,
        dependencies,
        entry,
        mpRecord,
        installed,
        gitSource: parsedSource,
        locations,
        mcpImplementation,
        ...(fetchCtx !== undefined && { fetchCtx }),
      });
    }

    // D-P3-05: the record's effective `unsupported` kinds for the run's implementation.
    return recordInstalledRow(
      { pluginName, version, description },
      recordVerdictFacts(installed.verdict.effective.unsupported),
      installed.inventory,
    );
  }

  const facts = await installedPathFacts({
    reader,
    pluginName,
    dependencies,
    entry,
    source: { marketplaceRoot: mpRecord.marketplaceRoot, parsedSource },
    mpRecord,
    mcpImplementation,
    // D-P3-05: the record's effective `unsupported` kinds for the run's implementation.
    recorded: recordVerdictFacts(installed.verdict.effective.unsupported),
  });
  return recordInstalledRow({ pluginName, version, description }, facts, installed.inventory);
}

/**
 * RMV-04: the facts of an installed path-source plugin. The status and the
 * reasons are the record's (`recorded`), as `list` shows them, so the row
 * agrees with its own record-held components. The current files give the
 * WR-09 file advisories and, for an installable plugin, the dependencies.
 *
 * A failure to resolve or read the plugin -- an escaping plugin root
 * (NFR-10) included -- keeps the record's status, because the record
 * confirms the install, and adds the failure through `narrowProbeError`.
 */
async function installedPathFacts(opts: {
  readonly reader: PluginInfoReader;
  readonly pluginName: string;
  readonly dependencies: readonly string[] | undefined;
  readonly entry: MarketplaceManifest["plugins"][number];
  readonly source: PathSourceInMarketplace;
  readonly mpRecord: MarketplaceRecord;
  readonly mcpImplementation: ActiveMcpImplementation;
  readonly recorded: InstalledCatalogFacts;
}): Promise<InstalledCatalogFacts> {
  const { reader, pluginName, dependencies, entry, mpRecord, recorded } = opts;
  try {
    // MREC-04 / D-P3-05: the active implementation's view decides the row.
    const resolved = resolutionFor(
      await (reader.resolvePlugin ?? resolveStrict)(entry, {
        marketplaceRoot: mpRecord.marketplaceRoot,
        marketplaceName: mpRecord.name,
        marketplaceSource: mpRecord.source,
        readFileText: (filePath) => reader.readTextFile(filePath),
      }),
      opts.mcpImplementation,
    );
    if (resolved.state === "installable") {
      return await installableFacts(pluginName, resolved.pluginRoot, resolved, {
        recorded,
        dependencies,
      });
    }

    return await nonInstallablePathFacts(pluginName, resolved, entry, {
      source: opts.source,
      recorded,
    });
  } catch (err) {
    return withProbeFailure(recorded, err);
  }
}

/** RMV-04: the record's facts with the failure to read the plugin's files added. */
function withProbeFailure(recorded: InstalledCatalogFacts, err: unknown): InstalledCatalogFacts {
  return { ...recorded, reasons: [...recorded.reasons, narrowProbeError(err)], notes: [] };
}

/**
 * RMV-04: the facts of an installed path-source plugin whose current files no
 * longer resolve installable -- the marketplace clone changed, or the manifest
 * now declares an unsupported field (`lspServers`) or a structural defect
 * (malformed hooks or manifest). The status and the reasons stay the record's
 * (`recorded`): the install it describes is still in place, and `list` shows
 * the same (FSTAT-07). Info never emits `partially-upgradable`, a list-only
 * concept.
 *
 * The `unavailable` arm carries no component paths (NFR-7), so its advisories
 * read the entry's declared agents and workflows paths (D-64-05). Its reason
 * for a refused hooks source comes first (HSRC-02). An advisory
 * read failure appends its reason and keeps the row. NFR-10: an escaping
 * plugin root throws to the caller.
 */
async function nonInstallablePathFacts(
  pluginName: string,
  resolved: ResolvedPluginPartiallyAvailable | ResolvedPluginUnavailable,
  entry: MarketplaceManifest["plugins"][number],
  opts: { readonly source: PathSourceInMarketplace; readonly recorded: InstalledCatalogFacts },
): Promise<InstalledCatalogFacts> {
  const { source, recorded } = opts;
  const pluginRoot = await derivePluginRootForInfo(source.marketplaceRoot, source.parsedSource);
  const paths =
    resolved.state === "partially-available"
      ? resolved
      : {
          componentPaths: deriveLenientComponentPaths(entry, undefined),
          ...(resolved.refusal !== undefined && { refusal: resolved.refusal }),
          ...(resolved.hooksEntryFormRefused !== undefined && {
            hooksEntryFormRefused: resolved.hooksEntryFormRefused,
          }),
        };
  try {
    const { notes } = await previewFileAdvisories(pluginName, pluginRoot, paths);
    return { ...recorded, notes };
  } catch (err) {
    return withProbeFailure(recorded, err);
  }
}

/**
 * Build the not-installed row for a PATH source whose resolver returned a
 * non-installable arm (`partially-available` / `unavailable`). Enumerates components
 * from disk via `buildNonInstallableRowFields`.
 *
 * USTAT-01 / D-64-01: de-collapse the row status by resolver STATE -- a
 * partially-available plugin renders the distinct `(partially-available)` /
 * `⊖` token (byte-consistent with the list surface), while a structural
 * `unavailable` keeps `(unavailable)` / `⊘`. Severity is unchanged (token
 * rename only).
 *
 * WR-02: `buildNonInstallableRowFields` -> `derivePluginRootForInfo` can throw
 * `PathContainmentError` (NFR-10) for a not-installed path source whose `source`
 * escapes the marketplace root -- BEFORE the inner try that wraps
 * `composeResolvedComponents` only. Mirror `buildInstalledRow`'s outer catch so
 * the unreadable case renders an `(unavailable)` row via `narrowProbeError`
 * instead of throwing uncaught out of `getPluginInfoWithReader`.
 */
async function buildNotInstalledPathRow(
  reader: PluginInfoReader,
  resolved: ResolvedPluginPartiallyAvailable | ResolvedPluginUnavailable,
  opts: {
    readonly env: ClaudeEnv;
    pluginName: string;
    version: string | undefined;
    description: string | undefined;
    entry: MarketplaceManifest["plugins"][number];
    mpRecord: MarketplaceRecord;
    parsedSource: PathSource;
    readonly mcpImplementation: ActiveMcpImplementation;
  },
): Promise<ComposedRow> {
  const { env, pluginName, version, description, entry, mpRecord, parsedSource } = opts;
  const { mcpImplementation } = opts;
  try {
    const { fields, ...beside } = await buildNonInstallableRowFields(
      reader,
      env,
      pluginName,
      resolved,
      entry,
      { marketplaceRoot: mpRecord.marketplaceRoot, parsedSource },
      mcpImplementation,
    );
    return {
      row: {
        status: resolved.state === "partially-available" ? "partially-available" : "unavailable",
        name: pluginName,
        ...(version !== undefined && { version }),
        ...(description !== undefined && { description }),
        ...fields,
      },
      ...beside,
    };
  } catch (err) {
    // The probe-error catch arm stays `unavailable` (structural).
    return probeErrorRow(err, pluginName, version, description);
  }
}

/**
 * RSTA-01 / D-80-04 / NFR-5: the `(remote)` not-installed row for a git source
 * (url / git-subdir / github) whose clone/mirror is COLD (nothing materialized
 * locally). There is no local tree to resolve, so components stay unresolved --
 * `componentsResolved: false` renders the existing `components: not resolved`
 * marker (D-80-04 preserves that wording). The entry is still a valid install
 * target (install performs the fetch); `(remote)` replaces the manifest-only
 * `(available)` over-claim. `dependencies` is the entry-declared list
 * (D-01-32): the plugin's own `plugin.json` is not readable without a fetch,
 * NFR-5 forbids one, so the entry is the only offline source, and the row
 * carries the list so the `dependencies:` line renders after the marker.
 */
function buildRemoteNotInstalledRow(
  pluginName: string,
  version: string | undefined,
  description: string | undefined,
  dependencies: readonly string[] | undefined,
): PluginInfoRow {
  return {
    status: "remote",
    name: pluginName,
    ...(version !== undefined && { version }),
    ...(description !== undefined && { description }),
    componentsResolved: false,
    ...(dependencies !== undefined && { dependencies }),
  };
}

/**
 * RSTA-04 / RSTA-05 / RSTA-06 / NFR-5: resolve a not-installed git-source plugin
 * against its WARM clone/mirror, fs-only. `makePresenceProbe(locations)` returns
 * `not-cached` for a COLD clone (-> `(remote)` row) or `materialized` for a WARM
 * one, whose `pluginRoot` is the on-disk tree. On warm, `resolveStrict` runs the
 * three-way verdict (the presence probe injected as `resolveGitPluginRoot`):
 *   - `installable` -> `(available)` row with components enumerated fs-only from
 *     the warm `pluginRoot` via `composeResolvedComponents`.
 *   - `partially-available` / `unavailable` -> the SAME reason-brace arm a path
 *     source gets (`buildNotInstalledPathRow`), with components enumerated from
 *     the warm `pluginRoot`.
 * A `resolveStrict` / `composeResolvedComponents` throw folds to
 * `componentsResolved: false` + `narrowProbeError` (never a throw). No network
 * for bare info; on an unpinned `info --fetch` the lock covers the materialize
 * and the row read (GLK-05), and only a probe or lock error reaches the outer
 * fold.
 */
async function buildGitNotInstalledRow(opts: {
  reader: PluginInfoReader;
  readonly env: ClaudeEnv;
  pluginName: string;
  version: string | undefined;
  description: string | undefined;
  dependencies: readonly string[] | undefined;
  entry: MarketplaceManifest["plugins"][number];
  mpRecord: MarketplaceRecord;
  gitSource: GitBackedSource;
  locations: ScopedLocations;
  readonly mcpImplementation: ActiveMcpImplementation;
  fetchCtx?: InfoFetchContext;
}): Promise<ComposedRow> {
  const {
    reader,
    env,
    pluginName,
    version,
    description,
    dependencies,
    entry,
    mpRecord,
    gitSource,
    locations,
    mcpImplementation,
  } = opts;
  const fetchCtx = opts.fetchCtx;
  try {
    return await runFetchLocked(locations, fetchCtx, gitSource, async (presence) => {
      if (presence.kind !== "materialized") {
        return withoutMcpDependency(
          buildRemoteNotInstalledRow(pluginName, version, description, dependencies),
        );
      }

      const pluginRoot = presence.pluginRoot;
      // VER-01: the warm tree's version by the rule an install of it records --
      // the declared version (plugin.json, then the entry), else its commit. The
      // warm tree is a copy, bounded by its plugin directory (D-PL2-17).
      const declared = await resolveDeclaredPluginVersion(entry, copyManifestBoundary(pluginRoot));
      const warmVersion =
        declared === undefined
          ? shaVersion(presence.resolvedSha, gitSource)
          : declaredVersionWithPin(declared, gitSource, mpRecord.name);
      const ctx: ResolveContext = {
        marketplaceRoot: mpRecord.marketplaceRoot,
        marketplaceName: mpRecord.name,
        marketplaceSource: mpRecord.source,
        readFileText: (filePath) => reader.readTextFile(filePath),
        // The tree the probe just materialized; probing again would fetch twice.
        resolveGitPluginRoot: () => Promise.resolve(presence),
      };
      try {
        // MREC-04: the active implementation's view of the warm tree.
        const resolved = resolutionFor(
          await (reader.resolvePlugin ?? resolveStrict)(entry, ctx),
          mcpImplementation,
        );
        if (resolved.state !== "installable") {
          // `return await` so a `composeResolvedComponents` throw inside the helper
          // is caught by THIS try/catch and folds to the unreadable arm below.
          return await buildWarmGitNonInstallableRow(resolved, {
            reader,
            env,
            pluginName,
            version: warmVersion,
            description,
            pluginRoot,
            mcpImplementation,
          });
        }

        return await buildAvailableRow({
          reader,
          env,
          pluginName,
          version: warmVersion,
          description,
          dependencies,
          pluginRoot,
          resolvedForComponents: resolved,
          mcpImplementation,
        });
      } catch (err) {
        // Warm-tree disk error -> fold to `componentsResolved: false` on the
        // `(remote)` token (the clone is present but unreadable); never a throw.
        return withoutMcpDependency({
          status: "remote",
          name: pluginName,
          version: warmVersion,
          ...(description !== undefined && { description }),
          reasons: [narrowProbeError(err)],
          componentsResolved: false,
        });
      }
    });
  } catch (err) {
    // GHB-03: an invalid GitHub base override fails the command.
    rethrowInvalidGitHubBaseUrl(err);
    // D-81-04: any other fetch materialize throw degrades to the existing
    // `components: not resolved` arm with an existing closed-set reason
    // (the host ladder, else the probe-error ladder). The `(remote)` token is
    // the not-installed git surface.
    if (err instanceof StateLockHeldError || err instanceof StateLockCompromisedError) {
      return withoutMcpDependency(lockHeldRow(pluginName, version));
    }

    return withoutMcpDependency({
      status: "remote",
      name: pluginName,
      ...(version !== undefined && { version }),
      ...(description !== undefined && { description }),
      reasons: [foldFetchOrProbeError(err)],
      componentsResolved: false,
    });
  }
}

/**
 * RSTA-04 / RSTA-05: render the not-installable arm of a WARM git-source
 * resolution. Enumerates components fs-only from the warm `pluginRoot` and
 * routes reasons through the same closed-set arms a path source uses --
 * `partially-available` -> `(partially-available)`, `unavailable` ->
 * `(unavailable)` -- so the reason braces match the path-plugin path. A
 * `composeResolvedComponents` throw folds to `componentsResolved: false`.
 */
async function buildWarmGitNonInstallableRow(
  resolved: ResolvedPluginPartiallyAvailable | ResolvedPluginUnavailable,
  opts: {
    reader: PluginInfoReader;
    readonly env: ClaudeEnv;
    pluginName: string;
    version: string | undefined;
    description: string | undefined;
    pluginRoot: string;
    readonly mcpImplementation: ActiveMcpImplementation;
  },
): Promise<ComposedRow> {
  const { reader, env, pluginName, version, description, pluginRoot, mcpImplementation } = opts;
  const status = resolved.state === "partially-available" ? "partially-available" : "unavailable";
  const resolverReasons =
    resolved.state === "partially-available"
      ? narrowUnsupportedKinds(resolved.unsupported)
      : narrowResolverNotes(resolved.notes);
  // The `unavailable` arm carries no `componentPaths` (NFR-7); enumerate from
  // the conventional `<pluginRoot>/{skills,commands,agents,workflows}` locations
  // so the warm tree still lists on-disk components (mirrors
  // `deriveLenientComponentPaths`).
  const forComponents =
    resolved.state === "partially-available"
      ? resolved
      : {
          componentPaths: {
            skills: ["skills"],
            commands: ["commands"],
            agents: ["agents"],
            workflows: ["workflows"],
          },
          declaredMcpServers: {},
          ...unavailableHookFields(resolved),
        };
  try {
    const composed = await composeResolvedComponents(
      reader,
      env,
      pluginRoot,
      forComponents,
      pluginName,
      mcpImplementation,
    );
    return {
      row: {
        status,
        name: pluginName,
        ...(version !== undefined && { version }),
        ...(description !== undefined && { description }),
        ...(resolverReasons.length > 0 && { reasons: resolverReasons }),
        ...advisoryFields(composed.notes),
        componentsResolved: true,
        components: composed.components,
      },
      mcpDependency: composed.mcpDependency,
      forkCount: composed.forkCount,
      agentHookFlags: composed.agentHookFlags,
      declaredUserConfig: composed.declaredUserConfig,
    };
  } catch (err) {
    return withoutMcpDependency({
      status,
      name: pluginName,
      ...(version !== undefined && { version }),
      ...(description !== undefined && { description }),
      reasons: [...resolverReasons, narrowProbeError(err)],
      componentsResolved: false,
    });
  }
}

/**
 * Build the row for a plugin that is NOT in the state's installed
 * bucket. `resolveStrict` decides between `(available)`, `(partially-available)`, and
 * `(unavailable)`; the per-kind component arrays follow the INFO-05
 * source-kind gate.
 */
async function buildNotInstalledRow(opts: {
  reader: PluginInfoReader;
  readonly env: ClaudeEnv;
  pluginName: string;
  version: string | undefined;
  description: string | undefined;
  dependencies: readonly string[] | undefined;
  entry: MarketplaceManifest["plugins"][number];
  mpRecord: MarketplaceRecord;
  parsedSource: ParsedSource;
  locations: ScopedLocations;
  readonly mcpImplementation: ActiveMcpImplementation;
  fetchCtx?: InfoFetchContext;
}): Promise<ComposedRow> {
  const {
    reader,
    env,
    pluginName,
    version,
    description,
    dependencies,
    entry,
    mpRecord,
    parsedSource,
    locations,
    mcpImplementation,
    fetchCtx,
  } = opts;
  // RSTA-01 / RSTA-05 / D-80-04: a NOT-installed git-source entry (url /
  // git-subdir / github) is classified from its clone/mirror presence. Bare info
  // reads it fs-only: a COLD clone renders `(remote)` + `components: not
  // resolved`; a WARM one resolves fs-only via the three-way resolver.
  // FTCH-03: `info --fetch` materializes the clone/mirror first (network on
  // cache miss when pinned, on the mirror refresh when unpinned -- D-81-05,
  // MIRR-02), then resolves the now-warm tree; a fetch throw degrades in-place
  // (D-81-04), except an invalid GitHub base override, which fails info
  // (GHB-03). Branch BEFORE the path `resolveStrict` below (whose git arm maps
  // the absent clone to `unavailable{not installed}`).
  if (isGitSource(parsedSource)) {
    return buildGitNotInstalledRow({
      reader,
      env,
      pluginName,
      version,
      description,
      dependencies,
      entry,
      mpRecord,
      gitSource: parsedSource,
      locations,
      mcpImplementation,
      ...(fetchCtx !== undefined && { fetchCtx }),
    });
  }

  let resolved: Awaited<ReturnType<typeof resolveStrict>>;
  try {
    // MREC-04: the active implementation's view decides the row.
    resolved = resolutionFor(
      await (reader.resolvePlugin ?? resolveStrict)(entry, {
        marketplaceRoot: mpRecord.marketplaceRoot,
        marketplaceName: mpRecord.name,
        marketplaceSource: mpRecord.source,
        readFileText: (filePath) => reader.readTextFile(filePath),
      }),
      mcpImplementation,
    );
  } catch (err) {
    // Probe throw -> classify the underlying failure via the same
    // `narrowProbeError` ladder used by `list.ts`. Hardcoding
    // `"unreadable"` here would diverge from the list surface for the
    // same `EACCES` / `ENOENT` failures. No `resolved` value exists, so
    // there are no `componentPaths` to enumerate.
    return probeErrorRow(err, pluginName, version, description);
  }

  // VER-02: a resolved path tree shows its declared version (plugin.json, then
  // the entry), the version an install of it records. `unavailable` has no root.
  // The path tree is read in place (D-PL2-17).
  const treeVersion =
    resolved.state === "unavailable"
      ? version
      : await resolveDeclaredPluginVersion(
          entry,
          inPlaceManifestBoundary(resolved.pluginRoot, mpRecord.marketplaceRoot),
        );

  if (resolved.state !== "installable") {
    return buildNotInstalledNonInstallableRow(resolved, {
      reader,
      env,
      pluginName,
      version: treeVersion,
      description,
      entry,
      mpRecord,
      parsedSource,
      mcpImplementation,
    });
  }

  // Non-path sources reach the `(unavailable)` arm above because
  // `resolveStrict` returns a structural `unavailable` for them -- so by the
  // time control gets here the source is path-resolvable and
  // `composeResolvedComponents` is safe to call without an external-
  // source short-circuit.
  return buildAvailableRow({
    reader,
    env,
    pluginName,
    version: treeVersion,
    description,
    dependencies,
    pluginRoot: resolved.pluginRoot,
    resolvedForComponents: resolved,
    mcpImplementation,
  });
}

/**
 * Build the not-installed row for a plugin whose `resolveStrict` returned a
 * non-installable arm (`partially-available` / `unavailable`). Non-path sources
 * (npm / unknown -- git sources short-circuit upstream) can only resolve
 * `unavailable` and render its notes without enumerating components; a path
 * source enumerates its on-disk components via `buildNotInstalledPathRow`.
 */
function buildNotInstalledNonInstallableRow(
  resolved: ResolvedPluginPartiallyAvailable | ResolvedPluginUnavailable,
  opts: {
    reader: PluginInfoReader;
    readonly env: ClaudeEnv;
    pluginName: string;
    version: string | undefined;
    description: string | undefined;
    entry: MarketplaceManifest["plugins"][number];
    mpRecord: MarketplaceRecord;
    parsedSource: ParsedSource;
    readonly mcpImplementation: ActiveMcpImplementation;
  },
): Promise<ComposedRow> | ComposedRow {
  const { reader, env, pluginName, version, description, entry, mpRecord, parsedSource } = opts;
  const reasons =
    resolved.state === "unavailable"
      ? narrowResolverNotes(resolved.notes)
      : narrowUnsupportedKinds(resolved.unsupported);

  if (!isLocallyResolvable(parsedSource)) {
    return withoutMcpDependency({
      status: "unavailable",
      name: pluginName,
      ...(version !== undefined && { version }),
      ...(description !== undefined && { description }),
      ...(reasons.length > 0 && { reasons }),
      componentsResolved: false,
    });
  }

  // Path-source `unavailable` re-derives its component payload independently
  // (D-64-05); the partially-available arm carries its component payload into
  // the same builder.
  return buildNotInstalledPathRow(reader, resolved, {
    env,
    pluginName,
    version,
    description,
    entry,
    mpRecord,
    parsedSource,
    mcpImplementation: opts.mcpImplementation,
  });
}

/**
 * `(available)` row constructor for a path-source plugin (the only
 * locally-resolvable kind). Walks `composeResolvedComponents` to gather
 * per-kind names; a non-ENOENT readdir failure during component
 * discovery propagates here and is classified via `narrowProbeError`
 * so a permission-denied directory cannot silently render as
 * "no components".
 */
async function buildAvailableRow(opts: {
  readonly reader: PluginInfoReader;
  readonly env: ClaudeEnv;
  readonly pluginName: string;
  readonly version: string | undefined;
  readonly description: string | undefined;
  readonly dependencies: readonly string[] | undefined;
  readonly pluginRoot: string;
  readonly resolvedForComponents: Parameters<typeof composeResolvedComponents>[3];
  readonly mcpImplementation: ActiveMcpImplementation;
}): Promise<ComposedRow> {
  const { reader, env, pluginName, version, description, dependencies } = opts;

  try {
    const composed = await composeResolvedComponents(
      reader,
      env,
      opts.pluginRoot,
      opts.resolvedForComponents,
      pluginName,
      opts.mcpImplementation,
    );
    return {
      row: {
        status: "available",
        name: pluginName,
        ...(version !== undefined && { version }),
        ...(description !== undefined && { description }),
        ...advisoryFields(composed.notes),
        componentsResolved: true,
        components: composed.components,
        ...(dependencies !== undefined && { dependencies }),
      },
      mcpDependency: composed.mcpDependency,
      forkCount: composed.forkCount,
      agentHookFlags: composed.agentHookFlags,
      declaredUserConfig: composed.declaredUserConfig,
    };
  } catch (err) {
    const reasons: readonly ContentReason[] = [narrowProbeError(err)];
    return withoutMcpDependency({
      status: "available",
      name: pluginName,
      ...(version !== undefined && { version }),
      ...(description !== undefined && { description }),
      reasons,
      componentsResolved: false,
    });
  }
}

/**
 * The list-arm `<autoupdate>` marker composition every cascade block on this
 * surface shares: `details` is stamped ONLY when the flag is true, and
 * `lastUpdatedAt` never rides this surface.
 *
 * The asymmetry is deliberate and belongs to `renderMpHeader`, not to the
 * callers: the list arm omits the marker entirely when autoupdate is false,
 * whereas the STANDALONE info header always spells one of `<autoupdate>` /
 * `<no autoupdate>`. A `--fetch` run on a state-only record therefore prints a
 * bare `● mp [user]` skip-note header beside the info block's
 * `● mp [user] <no autoupdate>` for the same (marketplace, scope) pair. The
 * marker still TRACKS the info block -- it is present in exactly the cases the
 * info block reports autoupdate as on -- and the divergence is recorded in the
 * output catalog's `state-only-fetch-skipped` state. Stamping
 * `details: { autoupdate: false }` here would not change a byte; only a
 * closed-set change to the list-arm header would.
 */
function autoupdateDetails(autoupdate: boolean): {
  readonly details?: Pick<MarketplaceDetails, "autoupdate">;
} {
  return autoupdate ? { details: { autoupdate: true } } : {};
}

/**
 * D-96-04: the `--fetch`-was-skipped note for ONE scope, carried on the list-arm
 * cascade (marketplace header, `details` ONLY when autoupdate is true).
 *
 * `severity: "warning"` is load-bearing rather than decorative: the envelope
 * MAX-reduces its rows, so omitting it routes the whole notification to `info`
 * with no summary line and the note reads as an ordinary success. Warning is
 * the tri-state reading of the outcome -- the user asked for a refreshed state
 * and did not get one -- and matches `update`'s `(skipped) {not in manifest}`
 * precedent.
 *
 * `reason` names WHY nothing was fetched, and differs by cause: `not in
 * manifest` for a state-only record (no manifest entry, so no source to fetch
 * from) and `already disabled` for a recorded-but-disabled record (no
 * materialized artifacts to refresh -- ENBL-02). The producer picks it; see
 * `InfoBlock.skipReason`.
 */
function buildFetchSkipBlock(args: {
  readonly marketplace: string;
  readonly scope: Scope;
  readonly pluginName: string;
  readonly version: string | undefined;
  readonly reason: ContentReason;
  readonly autoupdate: boolean;
}): MarketplaceRows<PluginInfoCascadeMsg> {
  return {
    name: args.marketplace,
    scope: args.scope,
    ...autoupdateDetails(args.autoupdate),
    plugins: [
      {
        status: "skipped",
        name: args.pluginName,
        reasons: [args.reason],
        severity: "warning",
        ...(args.version !== undefined && { version: args.version }),
      },
    ],
  };
}

/**
 * One scope's worth of "nothing was fetched here", before it is rendered. Both
 * skip arms produce this shape; only `reason` tells them apart.
 */
interface SkipSource {
  readonly scope: Scope;
  readonly pluginName: string;
  readonly version: string | undefined;
  readonly reason: ContentReason;
  readonly autoupdate: boolean;
}

/**
 * D-96-04: report a `--fetch` no arm could carry out. A flag that renders
 * identical bytes with and without it teaches the user it worked, so the
 * request is accounted for out loud instead of being swallowed.
 *
 * BOTH non-fetchable causes are covered: a state-only record (no manifest entry
 * to fetch from) and a recorded-but-disabled record (no materialized artifacts
 * to refresh). Each names itself on the block through `skipReason`.
 *
 * IL-2: this is a SECOND notification beside the info block, because the
 * standalone `PluginInfoRow` status set admits no `skipped`, so folding the
 * note into the info block would mean dropping it. The info block keeps its own
 * bytes and its own `info` severity.
 *
 * One notification carries one block per skipped scope, ordered by SCOPE so a
 * mixed disabled + state-only run stays project-first (MSG-GR-3) rather than
 * grouping by cause.
 */
function emitFetchSkip(
  opts: GetPluginInfoOptions,
  scopes: readonly Scope[],
  built: readonly InfoBlock[],
): void {
  if (opts.fetch !== true) {
    return;
  }

  // D-100-08 / ENBL-17: ONE list, keyed by the producer's reason. A scope that
  // carries both causes yields one row, because a block holds a single optional
  // `skipReason`.
  const sources: readonly SkipSource[] = built.flatMap(({ block, skipReason }) =>
    skipReason === undefined
      ? []
      : [
          {
            scope: block.marketplaceScope,
            pluginName: block.plugin.name,
            version: block.plugin.version,
            reason: skipReason,
            autoupdate: block.marketplaceDetails.autoupdate,
          },
        ],
  );

  const skipBlocks = scopes.flatMap((s) =>
    sources
      .filter((src) => src.scope === s)
      .map((src) => buildFetchSkipBlock({ marketplace: opts.marketplace, ...src })),
  );
  const [first, ...remaining] = skipBlocks;
  if (first === undefined) {
    return;
  }

  const rows: Plural<MarketplaceRows<PluginInfoCascadeMsg>> = [first, ...remaining];
  notifyWithContext(opts.ctx, opts.run, PLUGIN_INFO_CONTEXT, rows, undefined, "single");
}

/**
 * ADET-01: stamps the companions that the plugin's components need onto the
 * block's plugin row, each tagged missing per the command run's one
 * soft-dependency snapshot (D-05). D-RG6-07: the pi-subagents entry also
 * counts the block's `forkCount`, which rides beside the row. D-P3-08: the MCP entry comes from the
 * block's `mcpDependency`, the servers its row builder composed, and names
 * the implementation that runs every server, tagged missing exactly when the
 * row's D-MB-07 marker would show; a plugin whose every server both
 * implementations block needs none. An unresolved row and a row that needs no
 * companion keep their shape. A disabled row keeps its component inventory
 * (ENBL-18), so it carries the line too: the line states what the plugin
 * needs, not what is running.
 */
function withCompanionRequirements(built: InfoBlock, softDeps: SoftDepStatus): InfoBlock {
  const plugin = built.block.plugin;
  if (!plugin.componentsResolved) {
    return built;
  }

  const requires = companionRequirements(
    needsPiSubagents(
      plugin.components.agents?.length ?? 0,
      plugin.components.hooks ?? [],
      built.forkCount,
      built.agentHookFlags,
    ),
    built.mcpDependency,
    (plugin.components.workflows?.length ?? 0) > 0,
    softDeps,
  );
  return {
    ...built,
    block: { ...built.block, plugin: { ...plugin, ...(requires.length > 0 && { requires }) } },
  };
}

/**
 * ASTAT-01 / MSEL-01: stamps the block's written MCP servers with the state
 * the run's active MCP implementation last reported, read against the block's
 * own scope record and the same plugin's project-scope record.
 * `mcpStatusLookup` picks the reader (STATUSLOOKUP-01): the built-in one only
 * under `builtin`; under `adapter` and `none` pi-mcp-adapter's, so with no
 * adapter loaded every row reads `status unknown`. Only the built-in lookup
 * carries the project's trust and cwd, for the built-in statuses (BLT-05).
 * MREC-01: under `builtin` the servers come from the record as the
 * registration step reads them, through `recordedMcpServers`, with a source
 * built from the block's own marketplace record and scope, so info stamps
 * the same recorded servers the step reads.
 */
async function withServerStatus(
  built: InfoBlock,
  scoped: ScopedMarketplaceRecord,
  opts: GetPluginInfoOptions,
  projectRecord: PluginInstallRecord | undefined,
): Promise<InfoBlock> {
  const lookup = mcpStatusLookup(opts.mcpStatus, opts.run.softDeps.mcpImplementation, {
    projectTrusted: opts.projectTrusted,
    cwd: opts.cwd,
  });
  // `withMcpServerStatus` reads the servers only for a record that exists,
  // which is the record the block's marketplace record lists.
  const block = await withMcpServerStatus(
    built.block,
    ownValue(scoped.record.plugins, opts.plugin),
    lookup,
    projectRecord,
    () =>
      recordedMcpServers(
        recordedServersSourceFor(locationsFor(scoped.scope, opts.cwd), scoped.record, opts.plugin),
      ),
  );
  return { ...built, block };
}

/**
 * ASTAT-01: the plugin's installation record in the project scope, which
 * decides whether a user row's MCP servers are overridden. The fan-out already
 * read it; under `--scope user` it is read here, and info writes nothing
 * (NFR-5: a local read only).
 */
async function readProjectInstallRecord(
  opts: GetPluginInfoOptions,
  found: readonly ScopedMarketplaceRecord[],
): Promise<PluginInstallRecord | undefined> {
  const project = found.find((f) => f.scope === "project");
  if (project !== undefined) {
    return ownValue(project.record.plugins, opts.plugin);
  }

  if (opts.scope !== "user" || opts.readsProjectScope === false) {
    return undefined;
  }

  try {
    const state = await loadState(locationsFor("project", opts.cwd).extensionRoot);
    return ownValue(ownValue(state.marketplaces, opts.marketplace)?.plugins, opts.plugin);
  } catch {
    // A project state that cannot be read counts as not overriding, so it can
    // never fail a user-scope info.
    return undefined;
  }
}

/**
 * Builds the block of one scope the info fan-out found, with its companion
 * requirements and its MCP server states. D-SG-22: under `--fetch` the scope
 * clones over its own view of the command's notes, so its row names the
 * GitHub clone this scope ran and never the other scope's.
 */
async function buildScopeBlock(args: {
  readonly reader: PluginInfoReader;
  readonly env: ClaudeEnv;
  readonly relateWorkflowDirs: typeof workflowDirsRelation;
  readonly opts: GetPluginInfoOptions;
  readonly scoped: ScopedMarketplaceRecord;
  readonly fetchCtx: InfoFetchContext | undefined;
  readonly projectRecord: PluginInstallRecord | undefined;
  readonly saved: SavedOptions;
}): Promise<InfoBlock> {
  const { reader, env, relateWorkflowDirs, opts, scoped, fetchCtx, projectRecord, saved } = args;
  const scopeFetch =
    fetchCtx === undefined
      ? undefined
      : { ...fetchCtx, transportContext: withOwnCloneNotes(fetchCtx.transportContext) };
  const scopeBlock = await buildBlock({
    reader,
    env,
    marketplace: opts.marketplace,
    pluginName: opts.plugin,
    scope: scoped.scope,
    mpRecord: scoped.record,
    autoupdate: scoped.autoupdate,
    declaredEnabled: scoped.declaredEnabled,
    cwd: opts.cwd,
    relateWorkflowDirs,
    mcpImplementation: opts.run.softDeps.mcpImplementation,
    saved: saved.of(optionOwnerOf(opts.plugin, scoped.record)),
    ...(scopeFetch !== undefined && { fetchCtx: scopeFetch }),
  });
  const noted: InfoBlock = {
    ...scopeBlock,
    block: withInfoCloneNote(
      scopeBlock.block,
      scopeFetch?.transportContext.notes,
      `${opts.plugin}@${opts.marketplace}`,
    ),
  };
  return withServerStatus(
    withCompanionRequirements(noted, opts.run.softDeps),
    scoped,
    opts,
    projectRecord,
  );
}

async function getPluginInfoWithReader(
  reader: PluginInfoReader,
  env: ClaudeEnv,
  newTransportContext: () => PluginTransportContext,
  relateWorkflowDirs: typeof workflowDirsRelation,
  readSaved: typeof readSavedOptions,
  opts: GetPluginInfoOptions,
): Promise<void> {
  // INFO-03 iteration order: project-first per MSG-GR-3 when both
  // scopes are searched; otherwise the explicit scope only.
  const scopes: readonly Scope[] = opts.scope === undefined ? ["project", "user"] : [opts.scope];

  // FTCH-03 / D-81-05: build the fetch context ONCE when `--fetch` is passed so
  // the git-source row builders materialize the clone/mirror (network on cache
  // miss when pinned, on the mirror refresh when unpinned -- MIRR-02) before
  // resolving. Omitted `fetch` leaves it undefined -> every row builder stays
  // on the fs-only presence probe (bare info is network-free).
  const fetchCtx = buildInfoFetchContext(opts, newTransportContext);

  // Collect (scope, record) tuples so the fan-out renderer preserves the
  // outer-loop iteration order. The fan-out itself is shared with the
  // marketplace `info` surface -- see `orchestrators/scope-fanout.ts`.
  //
  // DFEN-04 / D-01: passing the flat `<plugin>@<marketplace>` key makes the
  // same merged read also answer whether the user has stated an `enabled`
  // opinion, which gates the install-time claim on the candidate rows.
  const found = await collectMarketplaceRecordsByScope({
    cwd: opts.cwd,
    scope: opts.scope,
    marketplace: opts.marketplace,
    pluginKey: `${opts.plugin}@${opts.marketplace}`,
  });

  // Branch on the collected marketplaces (a) / (b) / (c) per the file
  // header.
  if (found.length === 0) {
    // The marketplace is absent -> the dedicated `MarketplaceNotAddedMessage`
    // variant (TYPE-01 / D-46-01). `name` carries the MARKETPLACE name -- the
    // user-facing failure is "the marketplace is not added", not "the plugin
    // doesn't exist". `scope` is set when a `--scope` was requested (renders
    // `[user]` / `[project]`); OMITTED when `--scope` was undefined and BOTH
    // scopes missed (the bracket suppresses). `renderMarketplaceNotAdded`
    // emits the bare column-0 row `⊘ <name> [scope?] (failed) {marketplace not added}`.
    const message: NotificationMessage = marketplaceNotAddedMessage({
      name: opts.marketplace,
      scope: opts.scope,
      ...(await crossScopeFlag({
        cwd: opts.cwd,
        marketplace: opts.marketplace,
        scope: opts.scope,
      })),
    });
    notify(opts.ctx, opts.run, message);
    return;
  }

  const projectRecord = await readProjectInstallRecord(opts, found);

  // D-PO1-01: the user scope holds the saved values of both scopes, so one read
  // serves every block of the command. Each block asks for the values of its own
  // scope's source (D-PO-06).
  const saved = await readSaved(locationsFor("user", opts.cwd));

  // D-100-08 / ENBL-17: every found scope goes to `buildBlock`, including a
  // recorded-but-disabled one. A disabled record its manifest still declares
  // resolves exactly as an uninstalled one does, and a disabled record the
  // manifest dropped resolves from its own installation record -- so it reports
  // its description and component inventory instead of a bare foreign-shaped
  // row, while `applyDisabledRowShape` keeps the row saying `(disabled)` and
  // holds its reason brace to at most `{not in manifest}`.

  // Destructure to make the branch choice unambiguous and avoid the
  // silent fall-through hazard `if (found.length === 1) / if (sole !==
  // undefined)` has under `noUncheckedIndexedAccess`.
  const buildScope = (scoped: ScopedMarketplaceRecord): Promise<InfoBlock> =>
    buildScopeBlock({
      reader,
      env,
      relateWorkflowDirs,
      opts,
      scoped,
      fetchCtx,
      projectRecord,
      saved,
    });
  const [sole, ...rest] = found;
  if (sole !== undefined && rest.length === 0) {
    const built = await buildScope(sole);
    notify(opts.ctx, opts.run, built.block);
    emitFetchSkip(opts, scopes, [built]);
    return;
  }

  // (c) Two marketplaces found (BOTH scopes hold the marketplace).
  // Build a block per scope, then SEPARATE `(failed)` blocks (e.g.
  // `{not in manifest}` / `{unreadable}`) from the read-only info blocks
  // before composing the fan-out. The `plugin-info-cascade` wrapper routes to
  // info severity with NO summary line, so a `(failed)` block buried inside it
  // would render summary-less -- exactly the standalone-vs-cascade divergence
  // this surface closes (GRAM-04): the same not-in-manifest failure is LOUD on
  // the single-scope `plugin-info` arm but would be SILENT here. Mirror
  // `getMarketplaceInfo`'s failure separation -- each failed scope is surfaced
  // as its own standalone `plugin-info` notify (which routes to `error` + the
  // `A plugin operation has failed.` summary via the single arm), and only the info
  // blocks form the cascade. This intentionally breaks IL-2's single-notify
  // rule on the partial-failure path so a failure in one scope cannot hide
  // behind a healthy other-scope render; callers wanting strict IL-2 must pass
  // `--scope`. Block order follows the project-first scope iteration (MSG-GR-3).
  const built = await Promise.all(found.map(buildScope));
  const blocks = built.map((b) => b.block);
  const infoBlocks = blocks.filter((b) => b.plugin.status !== "failed");
  const failedBlocks = blocks.filter((b) => b.plugin.status === "failed");

  // Info blocks: a single survivor renders as the bare single-scope shape
  // (no cascade wrapping); two render as the fan-out cascade. The destructure
  // proves the non-empty tuple shape the cascade type requires.
  const [firstInfo, ...remainingInfo] = infoBlocks;
  if (firstInfo !== undefined && remainingInfo.length === 0) {
    notify(opts.ctx, opts.run, firstInfo);
  } else if (firstInfo !== undefined) {
    notify(opts.ctx, opts.run, {
      kind: "plugin-info-cascade",
      blocks: [firstInfo, ...remainingInfo],
    });
  }

  // D-96-04: the skip note comes AFTER the inventory it annotates, matching the
  // single-scope path's order. A `{already disabled}` row printed above the
  // `(disabled)` row that establishes the state reads as a forward reference,
  // and the same (inventory, note) pair must not render in two orders on two
  // paths of one function.
  emitFetchSkip(opts, scopes, built);

  // Surface each failed scope as its own `error`-severity notify (GRAM-04).
  for (const failure of failedBlocks) {
    notify(opts.ctx, opts.run, failure);
  }
}

/**
 * Creates the plugin-info command with an explicit read-only filesystem
 * capability. `env` is the environment the MCP server variable lists are
 * computed from (AVAR-04, AVAR-05); production passes Pi's process
 * environment. `newTransportContext` makes the one transport context of an
 * `info --fetch` command whose caller gives none (D-SG-19).
 * `relateWorkflowDirs` compares the project's and the user's saved workflow
 * folders (WISO-05). `readSaved` reads the option values that the user saved
 * (D-PO1-01), once for each command.
 */
export function createGetPluginInfo(
  reader: PluginInfoReader,
  env: ClaudeEnv = process.env,
  newTransportContext: () => PluginTransportContext = defaultPluginTransportContext,
  relateWorkflowDirs: typeof workflowDirsRelation = workflowDirsRelation,
  readSaved: typeof readSavedOptions = readSavedOptions,
): (opts: GetPluginInfoOptions) => Promise<void> {
  return (opts) =>
    getPluginInfoWithReader(reader, env, newTransportContext, relateWorkflowDirs, readSaved, opts);
}
