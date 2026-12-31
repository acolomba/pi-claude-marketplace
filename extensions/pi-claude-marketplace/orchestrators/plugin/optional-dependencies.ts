// orchestrators/plugin/optional-dependencies.ts
//
// D-CPL5-07: the second step of an install, an update, and an enable: the
// plugins that the plugins of this run list as optional.
//
// The step runs after its plugin is saved and with the state lock released.
// It installs each listed plugin on its own, through the operation that
// installs one missing dependency (MISS-01), which the caller hands in: the
// plugin ledgers may not import each other, and this module names no git
// surface. A failure takes back that one dependency and nothing else.

import { renderDependentKeys } from "../../domain/dependencies.ts";
import { isDeclaredEnabled } from "../../persistence/config-io.ts";
import { hasInvalidConfigLayer, loadMergedScopeConfig } from "../../persistence/config-merge.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { loadState } from "../../persistence/state-io.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage } from "../../shared/errors.ts";
import { ownValue } from "../../shared/own-key.ts";
import { redactedRollbackPartials } from "../../shared/redact-absolute-paths.ts";
import { marketplaceSourceClaims } from "../reconcile/plan.ts";

import { readRecordOptionalDependencies } from "./dependency-index.ts";
import { composeCascadeMemberRow } from "./install-cascade.messaging.ts";
import { installDisplayCause, withCloneNote } from "./install.messaging.ts";
import { leftOutNote, withRowNote } from "./update-row.ts";

import type { ScopeLoadOutcome } from "../../persistence/config-merge.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
import type { ExtensionState } from "../../persistence/state-io.ts";
import type { ContentReason, McpConfigNotice } from "../../shared/notification-types.ts";
import type { DependencyStagingDiagnostic, OptionalDependencyRow } from "../types.ts";
import type { AddressedDependency } from "./dependency-index.ts";
import type {
  InstallMissingDependencyOptions,
  InstallMissingDependencyOutcome,
} from "./install-flow-dependency-ledger.ts";
import type { DeclinedDependency } from "./update-row.ts";

/**
 * What the caller knows about a listed plugin beyond the config of the scope:
 * `own` when this run installs it by name itself, `off` when the user turned
 * it off in the settings the caller reads, and nothing otherwise.
 */
export type OptionalStanding = (key: string) => "own" | "off" | undefined;

/** Inputs of one run of the step. */
export interface OptionalDependencyArgs {
  /** The keys `<plugin>@<marketplace>` this run installed, updated, or enabled. */
  readonly parents: readonly string[];
  /** The operation that installs one missing dependency (MISS-01). */
  readonly install: (
    options: InstallMissingDependencyOptions,
  ) => Promise<InstallMissingDependencyOutcome>;
  readonly shared: Omit<
    InstallMissingDependencyOptions,
    "marketplace" | "plugin" | "ranges" | "requiredBy" | "declarers" | "requirers" | "optional"
  >;
  readonly standing?: OptionalStanding;
  /**
   * D-NBC-04: the run installs each plugin that the config turns off itself,
   * as the rebuild of reset does, so the step says nothing about it.
   */
  readonly declaredOffFollows?: true;
}

/** The full key joins a warning to its row when marketplaces share a plugin name. */
export interface OptionalStagingDiagnostic extends DependencyStagingDiagnostic {
  readonly key: string;
}

/** What one run of the step reports. */
export interface OptionalDependencyRows {
  /** The finished rows, first the installed ones and then the ones left out. */
  readonly rows: readonly OptionalDependencyRow[];
  /**
   * The keys that the user turned off and a parent lists, with that parent, for
   * the sentence on its row. A row of the step's own has its sentence already.
   */
  readonly declined: readonly DeclinedDependency[];
  /** Every declined key, including those reported on a later round's own rows. */
  readonly declinedKeys: readonly string[];
  readonly warning?: string;
  /** The texts of the warnings of the installed ones, for an orchestrated caller. */
  readonly postCommitWarnings: readonly string[];
  readonly mcpConfigNotices: readonly McpConfigNotice[];
  /** The same warnings by plugin, in row order, for a caller that prints them itself. */
  readonly stagingDiagnostics: readonly OptionalStagingDiagnostic[];
}

/** One installed plugin that lists another one as optional. */
interface Listing {
  readonly declarer: string;
  readonly dependency: AddressedDependency;
}

/** One plugin that the parents of a round list, with every listing of it. */
interface Listed {
  readonly key: string;
  readonly plugin: string;
  readonly marketplace: string;
  readonly listings: [Listing, ...Listing[]];
}

/** The scope as a round reads it once, with the lock released. */
interface RoundScope {
  readonly locations: ScopedLocations;
  readonly state: ExtensionState;
  readonly config: ScopeLoadOutcome;
  readonly disabled: ReadonlySet<string>;
  readonly declined: ReadonlySet<string>;
}

/** What the rounds collect. */
interface Collected {
  readonly seen: Set<string>;
  readonly installed: OptionalDependencyRow[];
  readonly leftOut: OptionalDependencyRow[];
  readonly declined: DeclinedDependency[];
  readonly postCommitWarnings: string[];
  readonly mcpConfigNotices: McpConfigNotice[];
  readonly stagingDiagnostics: OptionalStagingDiagnostic[];
  warning?: string;
}

const OPTIONAL_READ_WARNING =
  "Optional dependencies could not be checked. Install any missing plugins you need by name.";

type InstalledOutcome = Extract<InstallMissingDependencyOutcome, { readonly status: "installed" }>;
type FailedOutcome = Extract<InstallMissingDependencyOutcome, { readonly status: "failed" }>;

function splitKey(key: string): { readonly plugin: string; readonly marketplace: string } {
  const at = key.lastIndexOf("@");
  return { plugin: key.slice(0, at), marketplace: key.slice(at + 1) };
}

/** The plugins that `parents` list, each once, in the order they are first listed. */
async function readListed(
  scope: RoundScope,
  parents: readonly string[],
  collected: Collected,
): Promise<readonly Listed[]> {
  const byKey = new Map<string, Listed>();
  for (const declarer of parents) {
    const { plugin, marketplace } = splitKey(declarer);
    const owner = ownValue(scope.state.marketplaces, marketplace);
    if (owner === undefined) {
      continue;
    }

    // eslint-disable-next-line no-await-in-loop -- the order of the listings is the order of the installs
    const read = await readRecordOptionalDependencies(
      { locations: scope.locations },
      owner,
      plugin,
    );
    if (!read.ok) {
      hookDebugLog(`optional dependencies not read: ${read.cause.message}`, "install");
      collected.warning = OPTIONAL_READ_WARNING;
      continue;
    }

    for (const dependency of read.declared) {
      const { name, marketplace: from } = dependency;
      const key = `${name}@${from}`;
      const listing: Listing = { declarer, dependency };
      const listed = byKey.get(key);
      if (listed === undefined) {
        byKey.set(key, { key, plugin: name, marketplace: from, listings: [listing] });
      } else {
        listed.listings.push(listing);
      }
    }
  }

  return [...byKey.values()];
}

/** The row of a listed plugin that stays out, with the plugin that lists it. */
function leftOutRow(
  listed: Listed,
  reasons: readonly ContentReason[],
  error: Error,
  rollback?: FailedOutcome["rollbackPartials"],
): OptionalDependencyRow {
  const declarers = renderDependentKeys(listed.listings.map((listing) => listing.declarer));
  const verb = listed.listings.length === 1 ? "lists" : "list";
  const cause = new Error(`${declarers} ${verb} it as optional`, {
    cause: installDisplayCause(error),
  });
  return rollback === undefined || rollback.length === 0
    ? {
        status: "skipped",
        name: listed.key,
        reasons,
        cause,
        severity: "warning",
        needsReload: false,
      }
    : {
        status: "failed",
        name: listed.key,
        reasons: ["rollback partial"],
        cause,
        severity: "error",
        needsReload: false,
        rollbackPartial: redactedRollbackPartials(rollback),
      };
}

/** The first fault that keeps a listed plugin out before anything is installed. */
function refusalBeforeInstall(
  scope: RoundScope,
  listed: Listed,
): OptionalDependencyRow | undefined {
  if (hasInvalidConfigLayer(scope.config)) {
    return leftOutRow(
      listed,
      ["invalid manifest"],
      new Error("The config files of the scope failed schema validation."),
    );
  }

  return listed.listings.some((listing) => listing.dependency.sha !== undefined)
    ? leftOutRow(
        listed,
        ["invalid manifest"],
        new Error(`Dependency "${listed.key}" names a commit, and sha pinning is not supported.`),
      )
    : undefined;
}

/** The rows, the warnings, and the diagnostics of one installed listing. */
function collectInstalled(
  args: OptionalDependencyArgs,
  key: string,
  outcome: InstalledOutcome,
  collected: Collected,
): readonly string[] {
  const { run, scope, transportContext } = args.shared;
  for (const member of outcome.members) {
    const row: OptionalDependencyRow =
      member.key === key && outcome.disabledRow !== undefined
        ? outcome.disabledRow
        : composeCascadeMemberRow(member, run.softDeps);
    collected.installed.push(withCloneNote(row, transportContext?.notes, member.key));
    const warnings = member.key === key ? outcome.stagingWarnings : member.discoveryWarnings;
    if (warnings !== undefined && warnings.length > 0) {
      collected.stagingDiagnostics.push({
        key: member.key,
        plugin: member.name,
        scope,
        verb: "installed",
        warnings,
      });
    }
  }

  collected.postCommitWarnings.push(...(outcome.postCommitWarnings ?? []));
  return outcome.members.map((member) => member.key);
}

/** Installs one listed plugin and answers the keys that this put on disk. */
async function installListed(
  args: OptionalDependencyArgs,
  scope: RoundScope,
  listed: Listed,
  collected: Collected,
): Promise<readonly string[]> {
  const ranged = listed.listings.flatMap(({ declarer, dependency: { version } }) =>
    version === undefined ? [] : [{ declarer, version }],
  );
  const outcome = await args.install({
    ...args.shared,
    plugin: listed.plugin,
    marketplace: listed.marketplace,
    ranges: ranged.map((listing) => listing.version),
    requiredBy: listed.listings[0].declarer,
    declarers: listed.listings.map((listing) => listing.declarer),
    requirers: ranged.map((listing) => listing.declarer),
    optional: true,
    declinedDependency: (key) => scope.disabled.has(key) || args.standing?.(key) === "off",
  });
  switch (outcome.status) {
    case "skipped":
      return [];
    case "installed":
      collected.mcpConfigNotices.push(...(outcome.mcpConfigNotices ?? []));
      return collectInstalled(args, listed.key, outcome, collected);
    case "failed":
      collected.mcpConfigNotices.push(...(outcome.mcpConfigNotices ?? []));
      collected.leftOut.push(
        withCloneNote(
          leftOutRow(listed, outcome.reasons ?? [], outcome.error, outcome.rollbackPartials),
          args.shared.transportContext?.notes,
          listed.key,
        ),
      );
      return [];
  }
}

/** Decides one listed plugin and answers the keys that this put on disk. */
async function settleListed(
  args: OptionalDependencyArgs,
  scope: RoundScope,
  listed: Listed,
  collected: Collected,
): Promise<readonly string[]> {
  const recorded = ownValue(
    ownValue(scope.state.marketplaces, listed.marketplace)?.plugins,
    listed.plugin,
  );
  const standing = args.standing?.(listed.key);
  if (recorded !== undefined || standing === "own") {
    return [];
  }

  const declaredOff = scope.disabled.has(listed.key);
  if (declaredOff && args.declaredOffFollows === true) {
    return [];
  }

  if (standing === "off" || declaredOff || scope.declined.has(listed.key)) {
    for (const { declarer } of listed.listings) {
      collected.declined.push({ key: listed.key, declarer });
    }

    return [];
  }

  const refusal = refusalBeforeInstall(scope, listed);
  if (refusal !== undefined) {
    collected.leftOut.push(refusal);
    return [];
  }

  try {
    return await installListed(args, scope, listed, collected);
  } catch (error) {
    // GHB-03: the plugin itself is installed, so an invalid GitHub base URL
    // leaves out this dependency and does not fail the command.
    collected.leftOut.push(
      leftOutRow(listed, [], error instanceof Error ? error : new Error(errorMessage(error))),
    );
    return [];
  }
}

/** One round: what the parents list, one by one. Answers the parents of the next. */
async function runRound(
  args: OptionalDependencyArgs,
  parents: readonly string[],
  collected: Collected,
): Promise<readonly string[]> {
  const locations = locationsFor(args.shared.scope, args.shared.cwd);
  const [state, config] = await Promise.all([
    loadState(locations.extensionRoot),
    loadMergedScopeConfig(locations),
  ]);
  const claims = marketplaceSourceClaims(config.merged.marketplaces, state.marketplaces);
  const disabled = new Set<string>();
  for (const [key, declared] of Object.entries(config.merged.plugins)) {
    if (!isDeclaredEnabled(declared.entry)) {
      const { plugin, marketplace } = splitKey(key);
      disabled.add(plugin + "@" + (claims.get(marketplace) ?? marketplace));
    }
  }

  const scope: RoundScope = {
    locations,
    state,
    config,
    disabled,
    declined: new Set(state.declinedOptionalDependencies),
  };
  const next: string[] = [];
  for (const listed of await readListed(scope, parents, collected)) {
    if (collected.seen.has(listed.key)) {
      continue;
    }

    collected.seen.add(listed.key);
    // eslint-disable-next-line no-await-in-loop -- each install takes the scope's one state lock
    next.push(...(await settleListed(args, scope, listed, collected)));
  }

  return next;
}

/**
 * D-CPL5-07: installs the optional dependencies of `args.parents`, and those of
 * each plugin that this installs, and reports what happened to each. It never
 * throws, because the plugin that lists them is installed already.
 */
export async function installOptionalDependencies(
  args: OptionalDependencyArgs,
): Promise<OptionalDependencyRows> {
  const collected: Collected = {
    seen: new Set(args.parents),
    installed: [],
    leftOut: [],
    declined: [],
    postCommitWarnings: [],
    mcpConfigNotices: [],
    stagingDiagnostics: [],
  };
  try {
    let parents: readonly string[] = [...new Set(args.parents)];
    while (parents.length > 0) {
      // eslint-disable-next-line no-await-in-loop -- a round reads what the round before it installed
      parents = await runRound(args, parents, collected);
    }
  } catch (error) {
    hookDebugLog(`optional dependencies not installed: ${errorMessage(error)}`, "install");
    collected.warning = OPTIONAL_READ_WARNING;
  }

  const parents = new Set(args.parents);
  return {
    rows: [
      ...collected.installed.map((row) =>
        withRowNote(row, leftOutNote(collected.declined, row.name)),
      ),
      ...collected.leftOut,
    ],
    declined: collected.declined.filter((entry) => parents.has(entry.declarer)),
    declinedKeys: [...new Set(collected.declined.map(({ key }) => key))],
    ...(collected.warning !== undefined && { warning: collected.warning }),
    postCommitWarnings: collected.postCommitWarnings,
    mcpConfigNotices: collected.mcpConfigNotices,
    stagingDiagnostics: collected.stagingDiagnostics,
  };
}
