/**
 * orchestrators/option-sync.ts -- the step that makes the option values of a
 * scope ready for pi-mcp-adapter (D-PO1-06).
 *
 * pi-mcp-adapter reads its config and starts its servers in its own
 * `session_start`, and Pi fires that event before `resources_discover`, where
 * this extension's load runs. So a value that the user changed must be in the
 * process variables, and in the held-back state of the entries, before the
 * load. The step runs at three points:
 *
 * - The start of the extension, which Pi awaits before any session event. It
 *   covers the user scope only, because Pi has no trust answer there.
 * - Each `session_start`, as soon as Pi's trust answer is there. It covers the
 *   project scope of a session whose extension loads before pi-mcp-adapter.
 * - Each `session_shutdown` but the last of the process. It covers a hand edit
 *   while pi-mcp-adapter loads first, because Pi awaits the end of a session
 *   before it builds the next one.
 *
 * Each point sets the variables first and then brings the entries up to date,
 * the user scope before the project scope, each under its own lock. The load
 * runs the same two parts again with a notice for the user, so it repairs what
 * a point left: a scope whose lock another process held, a commented file, whose
 * dropped comments need a notice (AFILE-04), and an entry that the point held
 * back, because its move into pi-mcp-adapter's memory drops fields that the user
 * must hear about (D-PO5-03).
 *
 * D-PG10-23: the project scope counts only while Pi trusts the project and the
 * two scope roots are distinct. Else its variables are removed and its
 * `mcp-adapter.json` keeps its bytes. ISO-04 / D-SI-01: while this project's
 * `.pi` folder is, or may be, the Pi agent folder, no entry changes at all: the
 * two scopes share one store, and the load reads it once and holds nothing
 * back. D-MB-12: in a pi-subagents background child the variables are set and
 * no entry changes.
 *
 * NFR-2: nothing here throws, and nothing waits for a lock. A failure is one
 * debug line that holds no option value (D-PO1-09). NFR-5: no network.
 */

import { scopeRootsRelation } from "../persistence/scope-roots.ts";
import { isSubagentChild } from "../platform/subagent-child.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import { errorMessage } from "../shared/errors.ts";

import { syncOptionServers } from "./reconcile/option-withhold.ts";
import { scopeRootsDistinct } from "./scope-roots.ts";

import type { Scope } from "../shared/types.ts";
import type { PluginOptionVariables } from "./plugin-options.ts";

/** What the step reads and changes. */
export interface OptionSyncDeps {
  readonly variables: Pick<PluginOptionVariables, "applyForLoad" | "applyUserScope">;
  /** Pi's `process.env` in production. It fills the variable names inside a value. */
  readonly env: NodeJS.ProcessEnv;
  readonly relate?: typeof scopeRootsRelation;
}

/** The step at the two kinds of point. Neither call throws. */
export interface OptionSync {
  /** The start of the extension, for the user scope. */
  readonly atExtensionStart: (cwd: string) => Promise<void>;
  /** The start or the end of a session in `cwd`, with Pi's trust answer. */
  readonly atSessionPoint: (cwd: string, projectTrusted: boolean) => Promise<void>;
}

/** Creates the step over the option variables of one extension load. */
export function createOptionSync({
  variables,
  env,
  relate = scopeRootsRelation,
}: OptionSyncDeps): OptionSync {
  const child = isSubagentChild(env);

  // A relation that cannot be told counts as not distinct.
  async function rootsDistinct(cwd: string): Promise<boolean> {
    try {
      return await scopeRootsDistinct(cwd, relate);
    } catch (err) {
      hookDebugLog(`scope roots uncertain: ${errorMessage(err)}`, "state");
      return false;
    }
  }

  async function setVariables(apply: () => Promise<void>): Promise<void> {
    try {
      await apply();
    } catch (err) {
      hookDebugLog(`plugin option variables skipped: ${errorMessage(err)}`, "env");
    }
  }

  async function syncScope(scope: Scope, cwd: string): Promise<void> {
    try {
      await syncOptionServers({ scope, cwd, notices: [] }, { env, silent: true });
    } catch (err) {
      hookDebugLog(
        `plugin options: held-back servers of the ${scope} scope not synced: ${errorMessage(err)}`,
        "mcp",
      );
    }
  }

  async function syncEntries(cwd: string, distinct: boolean, project: boolean): Promise<void> {
    if (child) {
      return;
    }

    if (!distinct) {
      hookDebugLog(
        "plugin options: held-back servers not synced: this project's .pi folder is, or may be, the Pi agent folder",
        "mcp",
      );
      return;
    }

    await syncScope("user", cwd);
    if (project) {
      await syncScope("project", cwd);
    }
  }

  return {
    atExtensionStart: async (cwd) => {
      await setVariables(variables.applyUserScope);
      await syncEntries(cwd, await rootsDistinct(cwd), false);
    },
    atSessionPoint: async (cwd, projectTrusted) => {
      const distinct = await rootsDistinct(cwd);
      const project = projectTrusted && distinct;
      await setVariables(() => variables.applyForLoad(cwd, project));
      await syncEntries(cwd, distinct, project);
    },
  };
}
