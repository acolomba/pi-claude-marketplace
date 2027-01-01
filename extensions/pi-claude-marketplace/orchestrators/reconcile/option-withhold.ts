// orchestrators/reconcile/option-withhold.ts
//
// D-PO1-05: the step that brings the entries of one scope's `mcp-adapter.json`
// up to date with the options of their plugins. It holds back each server
// whose options keep it from running, and releases a server that they no
// longer keep back (`bridges/mcp/option-withhold.ts`). It also writes the
// commands that give a server a secret again (D-PO5-02), and takes out the entry
// of a server that now runs from pi-mcp-adapter's memory (D-PO5-03). It judges the servers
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
// where no notice can be shown, so it runs silently there and leaves to the load
// what needs one (AFILE-04, D-PO5-03). `/claude:plugin configure` runs it after
// it saved a value (D-PO1-07), and so does an install with `--config`. It also
// reports a server that waits when the scope has no `mcp-adapter.json`, because
// a server of memory has no entry, and it names each agent that loses tools when
// a server loses its entry (D-PO5-04). It writes no agent file: the agent grants
// step does that at the next start. The agents index stores what the run named, so
// that step does not name it again.
//
// GEN-02: a scope of another generation keeps its files. The step asks the
// generation probe before it takes the scope's lock, as the agent grants step
// does, so the release that wrote that scope can take the lock meanwhile.
//
// NFR-5: no network. This module stays outside `NETWORK_SEAMS`.

import { grantNoticesAfterSave, withToldGrants } from "../../bridges/agents/index.ts";
import {
  ADAPTER_SERVER_KEYS,
  partitionServers,
  readMcpConfigDoc,
} from "../../bridges/mcp/adapter-doc.ts";
import { withAdapterOptionValues } from "../../bridges/mcp/adapter-escape.ts";
import {
  memoryServerKeys,
  optionBlockedNotice,
  syncWithheldOptionServers,
} from "../../bridges/mcp/index.ts";
import { mcpOptionBlock } from "../../domain/claude-mcp-variables.ts";
import { componentPrefix, generatedMcpServerKey } from "../../domain/name.ts";
import { declaredOptions, ownedOptions } from "../../domain/user-config.ts";
import { loadAgentsIndex, saveAgentsIndex } from "../../persistence/agents-index-io.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { optionOwnerOf } from "../../persistence/option-owner.ts";
import { readSavedOptions } from "../../persistence/saved-options.ts";
import { recordedOptionsOf } from "../../persistence/state-io.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { McpConfigFileError } from "../../shared/errors-bridges.ts";
import { errorMessage } from "../../shared/errors.ts";
import { pathExists } from "../../shared/fs-utils.ts";
import { ownValue } from "../../shared/own-key.ts";
import {
  withExistingScopeLock,
  withLockedStateTransaction,
} from "../../transaction/with-state-guard.ts";
import { recordedMcpServers, recordedServersSourceFor } from "../mcp/recorded-servers.ts";
import { otherGenerationScopes } from "../state-generation.ts";

import type { SavedOwner } from "../../bridges/agents/index.ts";
import type { McpConfigDoc } from "../../bridges/mcp/adapter-doc.ts";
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
  readonly prefix: string;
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
        prefix: componentPrefix(plugin, record),
        scope: mp.scope,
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

/** Syncs the entries of one scope, or gives nothing for a scope with no usable record. */
async function syncScope(
  { scope, cwd }: Pick<McpLoadStepInput, "scope" | "cwd">,
  { env, silent }: { readonly env: ClaudeEnv; readonly silent: boolean },
): Promise<SyncedScope | undefined> {
  const locations = locationsFor(scope, cwd);
  if (!(await pathExists(locations.stateJsonPath))) {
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
      silent,
      factsOf: ({ marketplace, plugin }) => ownValue(ownValue(facts, marketplace), plugin),
    });
    return { notices, facts };
  });
}

/**
 * D-PO1-05: holds back and releases the entries of one scope by the options
 * of their plugins. `env` fills the variable names inside an option value.
 * `silent` is for a caller that can show no notice: the run leaves to the load
 * what needs one (`OptionWithholdInput`). A scope with no `mcp-adapter.json` has
 * no entry to sync and takes no lock.
 */
export async function syncOptionServers(
  { scope, cwd, notices }: McpLoadStepInput,
  {
    env = process.env,
    silent = false,
  }: { readonly env?: ClaudeEnv; readonly silent?: boolean } = {},
): Promise<void> {
  if (!(await pathExists(locationsFor(scope, cwd).mcpAdapterJsonPath))) {
    return;
  }

  const synced = await syncScope({ scope, cwd }, { env, silent });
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
 * The file as pi-mcp-adapter reads it, or nothing when it cannot read the text,
 * so no entry in it runs. A missing file has no entry. A file that cannot be
 * opened throws.
 */
async function readableAdapterFile(filePath: string): Promise<McpConfigDoc | undefined> {
  try {
    return await readMcpConfigDoc(filePath, ADAPTER_SERVER_KEYS);
  } catch (err) {
    if (err instanceof McpConfigFileError) {
      return undefined;
    }

    throw err;
  }
}

/**
 * D-PO5-04: stores in the agents index what the notices of this save name. It reads
 * the index again under the scope's state lock. A failure, such as a held lock, gives
 * a debug line, and the next load then names the agents once more.
 */
async function storeToldGrants(
  { scope, cwd, plugin, marketplace }: PluginServersInput,
  servers: ReadonlySet<string>,
): Promise<void> {
  const locations = locationsFor(scope, cwd);
  try {
    await withExistingScopeLock(locations, async (assertLockHeld) => {
      const { agents, corruptions } = await loadAgentsIndex(locations);
      const told = withToldGrants({ scope, plugin, marketplace }, agents, servers);
      // T-04-13: a save would lose a corrupt row.
      if (told !== agents && corruptions.length === 0) {
        assertLockHeld();
        await saveAgentsIndex(locations, { schemaVersion: 1, agents: told });
      }
    });
  } catch (err) {
    hookDebugLog(
      `agents of ${plugin}@${marketplace} that lose MCP tools can be named again: ${errorMessage(err)}`,
      "mcp",
    );
  }
}

/**
 * D-PO5-04: the notices on the agents of the plugin that lose tools, because
 * the servers with the keys `servers` run without an entry. The index is read
 * without the lock, because the answer is only a message. The values are saved
 * already, so an index that cannot be read gives a debug line and no notice.
 */
async function agentGrantNotices(
  input: PluginServersInput,
  servers: ReadonlySet<string>,
): Promise<readonly McpConfigNotice[]> {
  const { scope, cwd, plugin, marketplace } = input;
  try {
    const { agents } = await loadAgentsIndex(locationsFor(scope, cwd));
    const owner: SavedOwner = { scope, plugin, marketplace };
    if (withToldGrants(owner, agents, servers) !== agents) {
      await storeToldGrants(input, servers);
    }

    return grantNoticesAfterSave(owner, agents, servers);
  } catch (err) {
    hookDebugLog(
      `agents of ${plugin}@${marketplace} that lose MCP tools not named: ${errorMessage(err)}`,
      "mcp",
    );
    return [];
  }
}

/**
 * D-PO1-07: syncs the entries of one scope after the options of a plugin
 * changed. It gives the notices of the sync, and then one `option-blocked`
 * notice for each server of the plugin that its options still keep from running,
 * as an install gives them (D-PG10-21). The notice names the file only for a
 * server with an entry in it, and a scope without the file has the notices too
 * (D-PO5-03). The last notices name the agents that lose tools (D-PO5-04). A
 * file that pi-mcp-adapter cannot read gives the `left-unchanged` notice alone
 * (AFILE-02).
 */
export async function syncPluginOptionServers(
  input: PluginServersInput,
  env: ClaudeEnv = process.env,
): Promise<readonly McpConfigNotice[]> {
  const { scope, cwd, plugin, marketplace } = input;
  const synced = await syncScope({ scope, cwd }, { env, silent: false });
  if (synced === undefined) {
    return [];
  }

  const file = "mcp-adapter.json";
  const config = await readableAdapterFile(locationsFor(scope, cwd).mcpAdapterJsonPath);
  if (config === undefined) {
    return [{ kind: "left-unchanged", scope, file }];
  }

  const facts = ownValue(ownValue(synced.facts, marketplace), plugin);
  if (facts?.servers.kind !== "recorded") {
    return synced.notices;
  }

  const options = declaredOptions(withAdapterOptionValues(facts.options, env));
  if (options === undefined) {
    return synced.notices;
  }

  const { ours } = partitionServers(config, plugin, marketplace);
  const blocked = facts.servers.servers.flatMap((declared): McpConfigNotice[] => {
    const server = declared.name;
    const block = mcpOptionBlock(declared.config, options, env);
    const held = Object.hasOwn(ours, generatedMcpServerKey(facts.prefix, server))
      ? ({ file } as const)
      : {};
    return block === undefined
      ? []
      : [optionBlockedNotice({ scope, ...held, plugin, marketplace, server }, block, options)];
  });
  const servers = memoryServerKeys({
    pluginName: facts.prefix,
    servers: facts.servers.servers.map(({ name, config }) => [name, config]),
    options: facts.options,
    env,
  });
  return [...synced.notices, ...blocked, ...(await agentGrantNotices(input, servers))];
}
