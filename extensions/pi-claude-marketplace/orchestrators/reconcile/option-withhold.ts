// orchestrators/reconcile/option-withhold.ts
//
// D-PG10-25: the load's MCP step, which holds back, in one scope's
// `mcp-adapter.json`, the entries that name an option of a plugin whose
// install record's stored `userConfig` does not parse, and restores them once
// the record reads again (`bridges/mcp/option-withhold.ts`). It amends APL-D1
// (a load changes no installation state) as D-MB-03 does: installing or
// editing a record runs no plugin command, and pi-mcp-adapter would otherwise
// start the server with blank option values. It runs after the read pass,
// under the scope's state lock, and saves no state, so it changes no
// installation state. A pristine scope, and a scope with no
// `mcp-adapter.json`, take no lock and write nothing. A pi-subagents
// background child's MCP load step is a no-op, so it skips this one too
// (D-MB-12).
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
import { scopeRootsRelation } from "../../persistence/scope-roots.ts";
import { unreadableUserConfigOf } from "../../persistence/state-io.ts";
import { isSubagentChild } from "../../platform/subagent-child.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage } from "../../shared/errors.ts";
import { pathExists } from "../../shared/fs-utils.ts";
import { ownValue } from "../../shared/own-key.ts";
import { withLockedStateTransaction } from "../../transaction/with-state-guard.ts";
import { scopeRootsDistinct } from "../scope-roots.ts";
import { otherGenerationScopes } from "../state-generation.ts";

import type { RecordedOptionsReading } from "../../bridges/mcp/index.ts";
import type { ExtensionState } from "../../persistence/state-io.ts";
import type { SubagentChildEnv } from "../../platform/subagent-child.ts";
import type { McpLoadStepInput } from "./types.ts";

/** How `state` records the options of `plugin@marketplace`. */
function readingOf(
  state: ExtensionState,
  marketplace: string,
  plugin: string,
): RecordedOptionsReading {
  const record = ownValue(ownValue(state.marketplaces, marketplace)?.plugins, plugin);
  if (record === undefined) {
    return "absent";
  }

  return unreadableUserConfigOf(record) === undefined ? "readable" : "unreadable";
}

/** D-PG10-25: withholds and restores one scope's option-naming entries. */
export async function withholdUnreadableOptionServers(
  input: McpLoadStepInput,
  keepCommentedFile = false,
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

  const notices = await withLockedStateTransaction(locations, (tx) =>
    syncWithheldOptionServers({
      scope: input.scope,
      filePath: locations.mcpAdapterJsonPath,
      keepCommentedFile,
      optionsOf: ({ marketplace, plugin }) => readingOf(tx.state, marketplace, plugin),
    }),
  );
  input.notices.push(...notices);
}

/**
 * D-PG10-25 / NFR-2: the user scope's step at extension load, outside a
 * pi-subagents child (D-MB-12) and only while the two scope roots of `cwd`
 * are distinct (ISO-04). A failure is logged and never stops the load.
 */
export async function withholdUserOptionServersAtStartup(
  cwd: string,
  env: SubagentChildEnv,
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

    await withholdUnreadableOptionServers({ scope: "user", cwd, notices: [] }, true);
  } catch (err) {
    hookDebugLog(
      `plugin options: held-back servers not synced at load: ${errorMessage(err)}`,
      "mcp",
    );
  }
}
