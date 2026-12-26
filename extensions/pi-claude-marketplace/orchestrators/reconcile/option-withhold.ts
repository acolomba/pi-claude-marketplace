// orchestrators/reconcile/option-withhold.ts
//
// D-PO1-05: the step that brings the entries of one scope's `mcp-adapter.json`
// up to date with the options of their plugins. It holds back each server
// whose options keep it from running, and releases a server that they no
// longer keep back (`bridges/mcp/option-withhold.ts`). It judges the servers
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
// Pi fires `session_start` before `resources_discover`, and pi-mcp-adapter
// reads its config and starts its servers from its own `session_start`. So the
// extension factory, which Pi awaits before any session event, also runs the
// step for the user scope, as it sets the user scope's option variables
// (D-PG10-23). It leaves a commented file to the load, which reports the
// dropped comments (AFILE-04). The project scope waits for the load, as its
// option variables do.
//
// ISO-04 / D-SI-01: while this project's `.pi` folder is, or may be, the Pi
// agent folder, the factory's step writes nothing: the two scopes share one
// store, and the load that follows reads it once and holds nothing back.
//
// GEN-02: a scope of another generation keeps its files. The step asks the
// generation probe before it takes the scope's lock, as the agent grants step
// does, so the release that wrote that scope can take the lock meanwhile.
//
// NFR-5: no network. This module stays outside `NETWORK_SEAMS`.

import { syncWithheldOptionServers } from "../../bridges/mcp/index.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { readSavedOptions } from "../../persistence/saved-options.ts";
import { scopeRootsRelation } from "../../persistence/scope-roots.ts";
import { recordedOptionsOf } from "../../persistence/state-io.ts";
import { isSubagentChild } from "../../platform/subagent-child.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage } from "../../shared/errors.ts";
import { pathExists } from "../../shared/fs-utils.ts";
import { ownValue } from "../../shared/own-key.ts";
import { withLockedStateTransaction } from "../../transaction/with-state-guard.ts";
import { recordedMcpServers, recordedServersSourceFor } from "../mcp/recorded-servers.ts";
import { scopeRootsDistinct } from "../scope-roots.ts";
import { otherGenerationScopes } from "../state-generation.ts";

import type { OwnerServerFacts } from "../../bridges/mcp/index.ts";
import type { ClaudeEnv } from "../../domain/claude-mcp-variables.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
import type { SavedOptions } from "../../persistence/saved-options.ts";
import type { ExtensionState } from "../../persistence/state-io.ts";
import type { McpLoadStepInput } from "./types.ts";

/**
 * The facts of each plugin that `state` records, by marketplace and then
 * plugin: its declared servers, and its options with the saved values.
 */
async function serverFactsOf(
  state: ExtensionState,
  locations: ScopedLocations,
  saved: SavedOptions,
): Promise<Readonly<Record<string, Readonly<Record<string, OwnerServerFacts>>>>> {
  const marketplaces = Object.entries(state.marketplaces).map(async ([marketplace, mp]) => {
    const plugins = Object.entries(mp.plugins).map(async ([plugin, record]) => {
      const facts: OwnerServerFacts = {
        servers: await recordedMcpServers(recordedServersSourceFor(locations, mp, plugin)),
        options: recordedOptionsOf(record, saved.of(`${plugin}@${marketplace}`)),
      };
      return [plugin, facts] as const;
    });
    return [marketplace, Object.fromEntries(await Promise.all(plugins))] as const;
  });
  return Object.fromEntries(await Promise.all(marketplaces));
}

/**
 * D-PO1-05: holds back and releases the entries of one scope by the options
 * of their plugins. `env` fills the variable names inside an option value.
 * `keepCommentedFile` leaves a file that holds comments to a caller that can
 * report them (AFILE-04).
 */
export async function syncOptionServers(
  input: McpLoadStepInput,
  {
    env = process.env,
    keepCommentedFile = false,
  }: { readonly env?: ClaudeEnv; readonly keepCommentedFile?: boolean } = {},
): Promise<void> {
  const locations = locationsFor(input.scope, input.cwd);
  const [hasState, hasAdapterFile] = await Promise.all([
    pathExists(locations.stateJsonPath),
    pathExists(locations.mcpAdapterJsonPath),
  ]);
  if (!hasState || !hasAdapterFile) {
    return;
  }

  if ((await otherGenerationScopes(input.cwd, { scopes: [input.scope] })).length > 0) {
    hookDebugLog(
      `plugin options of the ${input.scope} scope skipped: its state.json is of another generation`,
      "mcp",
    );
    return;
  }

  const saved = await readSavedOptions(locationsFor("user", input.cwd));
  const notices = await withLockedStateTransaction(locations, async (tx) => {
    const facts = await serverFactsOf(tx.state, locations, saved);
    return syncWithheldOptionServers({
      scope: input.scope,
      filePath: locations.mcpAdapterJsonPath,
      env,
      keepCommentedFile,
      factsOf: ({ marketplace, plugin }) => ownValue(ownValue(facts, marketplace), plugin),
    });
  });
  input.notices.push(...notices);
}

/**
 * D-PO1-05 / NFR-2: the user scope's step at extension load, outside a
 * pi-subagents child (D-MB-12) and only while the two scope roots of `cwd`
 * are distinct (ISO-04). A failure is logged and never stops the load.
 */
export async function withholdUserOptionServersAtStartup(
  cwd: string,
  env: ClaudeEnv,
  relate: typeof scopeRootsRelation = scopeRootsRelation,
): Promise<void> {
  if (isSubagentChild(env)) {
    return;
  }

  try {
    if (!(await scopeRootsDistinct(cwd, relate))) {
      hookDebugLog(
        "plugin options: held-back servers not synced at load: this project's .pi folder is, or may be, the Pi agent folder",
        "mcp",
      );
      return;
    }

    await syncOptionServers({ scope: "user", cwd, notices: [] }, { env, keepCommentedFile: true });
  } catch (err) {
    hookDebugLog(
      `plugin options: held-back servers not synced at load: ${errorMessage(err)}`,
      "mcp",
    );
  }
}
