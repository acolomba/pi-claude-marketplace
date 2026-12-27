// orchestrators/reconcile/option-withhold.ts
//
// D-PO1-05: the step that brings the entries of one scope's `mcp-adapter.json`
// up to date with the options of their plugins. It holds back each server
// whose options keep it from running, and releases a server that they no
// longer keep back (`bridges/mcp/option-withhold.ts`). It also writes the
// commands that give a server a secret again (D-PO5-02). It judges the servers
// that the install record declares, with the values that the user saved. A
// record whose stored `userConfig` does not parse gives no option a value, so
// each of its servers that names an option is held back (D-PG10-25).
//
// It amends APL-D1 (a load changes no installation state) as D-MB-03 does: a
// saved value, a variable of Pi's environment, or a record can change with no
// plugin command, and pi-mcp-adapter would otherwise start the server with
// blank option values. It runs after the read pass, under the scope's state
// lock, and saves no state, so it changes no installation state. A pristine
// scope, and a scope with no `mcp-adapter.json`, take no lock and write
// nothing. A pi-subagents background child's MCP load step is a no-op, so it
// skips this one too (D-MB-12).
//
// This is the step of a load. `orchestrators/option-sync.ts` runs it earlier
// too, at the start of the extension and at the start and the end of a session,
// where no notice can be shown, so it leaves a commented file to the load
// (AFILE-04). `/claude:plugin configure` runs it after it saved a value
// (D-PO1-07).
//
// GEN-02: a scope of another generation keeps its files. The step asks the
// generation probe before it takes the scope's lock, as the agent grants step
// does, so the release that wrote that scope can take the lock meanwhile.
//
// NFR-5: no network. This module stays outside `NETWORK_SEAMS`.

import { ADAPTER_SERVER_KEYS, readMcpConfigDoc } from "../../bridges/mcp/adapter-doc.ts";
import { withAdapterOptionValues } from "../../bridges/mcp/adapter-escape.ts";
import { optionBlockedNotice, syncWithheldOptionServers } from "../../bridges/mcp/index.ts";
import { mcpOptionBlock } from "../../domain/claude-mcp-variables.ts";
import { declaredOptions, ownedOptions } from "../../domain/user-config.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { optionOwnerOf } from "../../persistence/option-owner.ts";
import { readSavedOptions } from "../../persistence/saved-options.ts";
import { recordedOptionsOf } from "../../persistence/state-io.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { McpConfigFileError } from "../../shared/errors-bridges.ts";
import { errorMessage } from "../../shared/errors.ts";
import { pathExists } from "../../shared/fs-utils.ts";
import { ownValue } from "../../shared/own-key.ts";
import { withLockedStateTransaction } from "../../transaction/with-state-guard.ts";
import { withMovableFileSecrets } from "../file-secrets.ts";
import { recordedMcpServers, recordedServersSourceFor } from "../mcp/recorded-servers.ts";
import { otherGenerationScopes } from "../state-generation.ts";

import type { OwnerServerFacts } from "../../bridges/mcp/index.ts";
import type { ClaudeEnv } from "../../domain/claude-mcp-variables.ts";
import type { OptionOwner } from "../../domain/option-values.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
import type { SavedOptions } from "../../persistence/saved-options.ts";
import type { ExtensionState } from "../../persistence/state-io.ts";
import type { McpConfigNotice } from "../../shared/notification-types.ts";
import type { Scope } from "../../shared/types.ts";
import type { McpLoadStepInput } from "./types.ts";

/** The data folder that a stage gives the plugin, or nothing when the stage refuses it (NFR-10). */
async function pluginDataOf(
  locations: ScopedLocations,
  marketplace: string,
  plugin: string,
): Promise<string | undefined> {
  try {
    return await locations.pluginDataDir(marketplace, plugin);
  } catch (err) {
    hookDebugLog(
      `MCP secret commands of ${plugin}@${marketplace} not synced: ${errorMessage(err)}`,
      "mcp",
    );
    return undefined;
  }
}

/** The facts of one plugin, and whose saved values its options got (D-PO-06). */
interface OwnedServerFacts extends OwnerServerFacts {
  readonly owner: OptionOwner;
}

/** The facts of each plugin, by marketplace and then plugin. */
type ServerFacts = Readonly<Record<string, Readonly<Record<string, OwnedServerFacts>>>>;

/**
 * The facts of each plugin that `state` records, by marketplace and then
 * plugin: its declared servers, and its options with the saved values.
 */
async function serverFactsOf(
  state: ExtensionState,
  locations: ScopedLocations,
  saved: SavedOptions,
): Promise<ServerFacts> {
  const marketplaces = Object.entries(state.marketplaces).map(async ([marketplace, mp]) => {
    const plugins = Object.entries(mp.plugins).map(async ([plugin, record]) => {
      const owner = optionOwnerOf(plugin, mp);
      const facts: OwnedServerFacts = {
        owner,
        servers: await recordedMcpServers(recordedServersSourceFor(locations, mp, plugin)),
        options: ownedOptions(recordedOptionsOf(record, saved.of(owner)), owner),
        pluginRoot: record.resolvedSource,
        pluginData: await pluginDataOf(locations, marketplace, plugin),
      };
      return [plugin, facts] as const;
    });
    return [marketplace, Object.fromEntries(await Promise.all(plugins))] as const;
  });
  return Object.fromEntries(await Promise.all(marketplaces));
}

/** What the sync of one scope reports, and the facts that it judged the entries by. */
interface SyncedScope {
  readonly notices: readonly McpConfigNotice[];
  readonly facts: ServerFacts;
}

/** Syncs the entries of one scope, or gives nothing for a scope that has none to sync. */
async function syncScope(
  { scope, cwd }: Pick<McpLoadStepInput, "scope" | "cwd">,
  { env, keepCommentedFile }: { readonly env: ClaudeEnv; readonly keepCommentedFile: boolean },
): Promise<SyncedScope | undefined> {
  const locations = locationsFor(scope, cwd);
  const [hasState, hasAdapterFile] = await Promise.all([
    pathExists(locations.stateJsonPath),
    pathExists(locations.mcpAdapterJsonPath),
  ]);
  if (!hasState || !hasAdapterFile) {
    return undefined;
  }

  if ((await otherGenerationScopes(cwd, { scopes: [scope] })).length > 0) {
    hookDebugLog(
      `plugin options of the ${scope} scope skipped: its state.json is of another generation`,
      "mcp",
    );
    return undefined;
  }

  const saved = await readSavedOptions(locationsFor("user", cwd));
  return withLockedStateTransaction(locations, async (tx) => {
    const facts = await serverFactsOf(tx.state, locations, saved);
    const notices = await syncWithheldOptionServers({
      scope,
      cwd,
      filePath: locations.mcpAdapterJsonPath,
      env,
      keepCommentedFile,
      factsOf: ({ marketplace, plugin }) => ownValue(ownValue(facts, marketplace), plugin),
    });
    return { notices, facts };
  });
}

/**
 * D-PO1-05: holds back and releases the entries of one scope by the options
 * of their plugins. `env` fills the variable names inside an option value.
 * `keepCommentedFile` leaves a file that holds comments to a caller that can
 * report them (AFILE-04).
 */
export async function syncOptionServers(
  { scope, cwd, notices }: McpLoadStepInput,
  {
    env = process.env,
    keepCommentedFile = false,
  }: { readonly env?: ClaudeEnv; readonly keepCommentedFile?: boolean } = {},
): Promise<void> {
  const synced = await syncScope({ scope, cwd }, { env, keepCommentedFile });
  notices.push(...(synced?.notices ?? []));
}

/** One scope of a plugin whose option values changed. */
export interface PluginServersInput {
  readonly scope: Scope;
  readonly cwd: string;
  readonly plugin: string;
  readonly marketplace: string;
}

/**
 * Whether pi-mcp-adapter cannot read the text of the file, so no entry in it
 * runs. A file that cannot be opened throws.
 */
async function isUnusableAdapterFile(filePath: string): Promise<boolean> {
  try {
    await readMcpConfigDoc(filePath, ADAPTER_SERVER_KEYS);
    return false;
  } catch (err) {
    if (err instanceof McpConfigFileError) {
      return true;
    }

    throw err;
  }
}

/**
 * D-PO1-07: syncs the entries of one scope after the options of a plugin
 * changed. It gives the notices of the sync, and then one `option-blocked`
 * notice for each server of the plugin that its options still hold back, as
 * an install gives them (D-PG10-21). A file that pi-mcp-adapter cannot read
 * gives the `left-unchanged` notice alone (AFILE-02).
 */
export async function syncPluginOptionServers(
  { scope, cwd, plugin, marketplace }: PluginServersInput,
  env: ClaudeEnv = process.env,
): Promise<readonly McpConfigNotice[]> {
  const synced = await syncScope({ scope, cwd }, { env, keepCommentedFile: false });
  if (synced === undefined) {
    return [];
  }

  const file = "mcp-adapter.json";
  if (await isUnusableAdapterFile(locationsFor(scope, cwd).mcpAdapterJsonPath)) {
    return [{ kind: "left-unchanged", scope, file }];
  }

  const facts = ownValue(ownValue(synced.facts, marketplace), plugin);
  if (facts?.servers.kind !== "recorded") {
    return synced.notices;
  }

  const { owner } = facts;
  const place = { scope, cwd, plugin, marketplace, owner };
  const recorded = await withMovableFileSecrets(facts.options, place);
  const options = declaredOptions(withAdapterOptionValues(recorded, env));
  if (options === undefined) {
    return synced.notices;
  }

  const blocked = facts.servers.servers.flatMap(({ name: server, config }): McpConfigNotice[] => {
    const block = mcpOptionBlock(config, options, env);
    return block === undefined
      ? []
      : [optionBlockedNotice({ scope, plugin, marketplace, server }, block, options)];
  });
  return [...synced.notices, ...blocked];
}
