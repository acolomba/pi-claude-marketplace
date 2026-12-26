/**
 * orchestrators/plugin-options.ts -- the plugin option variable I/O shell
 * (D-PG10-11, D-PG10-23).
 *
 * pi-mcp-adapter reads only its config file and the process environment, so an
 * adapter entry references an option through a process variable this extension
 * sets on Pi's process, one per scope, plugin, and option key. This shell reads
 * install state and the user's saved option values, and threads them through
 * the pure ledger core in `shared/session-env.ts` into `process.env` +
 * `PI_CLAUDE_MARKETPLACE_OPTIONS`.
 * Lives in `orchestrators/` (not `shared/`) because it imports `persistence/`,
 * which the D-v1.0-01-11 import-direction rule forbids `shared/` from importing.
 *
 * D-PG10-23: the user scope is applied without a trust answer; the project
 * scope is read only when the load's trust answer is true, and its names are
 * removed when it is false, so an untrusted project's `state.json` never feeds
 * the process environment. A scope whose state cannot be read keeps its names:
 * a removed variable would turn a reference into the empty string.
 *
 * D-PO1-05: a variable holds the value that the user saved, else the option's
 * default, with each `${NAME}` inside it filled from Pi's environment once. The
 * saved values come from the user scope's file for both scopes
 * (D-PO1-01), are read once per apply, and are kept nowhere (D-PO1-03).
 */
import { homedir } from "node:os";

import { adapterOptionValues, ownedOptionVariables } from "../bridges/mcp/adapter-escape.ts";
import { OWNED_VARIABLE_PREFIX } from "../domain/user-config.ts";
import { locationsFor } from "../persistence/locations.ts";
import { isRecordedButDisabled, recordedOptionsOf } from "../persistence/state-io.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import { errorMessage } from "../shared/errors.ts";
import { applyOptionLedger, OPTION_LEDGER_ENV, planOptionLedger } from "../shared/session-env.ts";

import type { ScopedLocations } from "../persistence/locations.ts";
import type { SavedOptions } from "../persistence/saved-options.ts";
import type { ExtensionState } from "../persistence/state-io.ts";
import type { OptionScopeOutcome } from "../shared/session-env.ts";
import type { Scope } from "../shared/types.ts";

/** What the option variables read and write. */
export interface PluginOptionDeps {
  /** The state reader, which writes nothing. */
  readonly loadState: (extensionRoot: string) => Promise<ExtensionState>;
  /** The reader of the user's saved option values, which never throws. */
  readonly readSavedOptions: (user: ScopedLocations) => Promise<SavedOptions>;
  /** The environment the variables live in: Pi's `process.env` in production. */
  readonly env: NodeJS.ProcessEnv;
}

/** The applies the entry point runs. */
export interface PluginOptionVariables {
  /** Applies the user scope and keeps the project's names (the factory has no trust answer). */
  readonly applyUserScope: () => Promise<void>;
  /** Applies both scopes for a load, the project scope only when `projectTrusted` is true. */
  readonly applyForLoad: (cwd: string, projectTrusted: boolean) => Promise<void>;
  /**
   * D-PG10-11: applies again with the working directory and the trust answer
   * of the last load, or the user scope only before any load. It reads no trust.
   */
  readonly applyAgain: () => Promise<void>;
}

interface LastLoad {
  readonly cwd: string;
  readonly projectTrusted: boolean;
}

// One pair per option of the MCP value map of each enabled record, in
// marketplace then plugin order.
function stateVariables(
  scope: Scope,
  state: ExtensionState,
  saved: SavedOptions,
  env: NodeJS.ProcessEnv,
): (readonly [string, string])[] {
  const variables: (readonly [string, string])[] = [];
  for (const [marketplace, mp] of Object.entries(state.marketplaces)) {
    for (const [plugin, record] of Object.entries(mp.plugins)) {
      if (isRecordedButDisabled(record)) {
        continue;
      }

      const owned = ownedOptionVariables(
        { scope, marketplace, plugin },
        adapterOptionValues(
          recordedOptionsOf(record, saved.of(`${plugin}@${marketplace}`)).mcpValues,
          env,
        ),
      );
      variables.push(...[...owned.values()].map(({ name, value }) => [name, value] as const));
    }
  }

  return variables;
}

/** Creates the option variable applies over the readers and one environment. */
export function createPluginOptionVariables(deps: PluginOptionDeps): PluginOptionVariables {
  // The user scope ignores the working directory (`getAgentDir()`), so
  // `homedir()` stands in for it.
  function readSaved(): Promise<SavedOptions> {
    return deps.readSavedOptions(locationsFor("user", homedir()));
  }

  async function scopeOutcome(
    scope: Scope,
    cwd: string,
    saved: SavedOptions,
  ): Promise<OptionScopeOutcome> {
    try {
      const state = await deps.loadState(locationsFor(scope, cwd).extensionRoot);
      return { kind: "fresh", variables: stateVariables(scope, state, saved, deps.env) };
    } catch (err) {
      hookDebugLog(
        `plugin options: kept the ${scope} scope's variables: ${errorMessage(err)}`,
        "env",
      );
      return { kind: "keep" };
    }
  }

  // The reads come first and the prior ledger is read after them, so the
  // change is computed and applied with no await in between.
  function apply(user: OptionScopeOutcome, project: OptionScopeOutcome): void {
    const priorLedger = deps.env[OPTION_LEDGER_ENV] ?? "";
    const change = planOptionLedger(priorLedger, OWNED_VARIABLE_PREFIX, { user, project });
    applyOptionLedger(deps.env, change);
  }

  async function applyUserScope(): Promise<void> {
    apply(await scopeOutcome("user", homedir(), await readSaved()), { kind: "keep" });
  }

  async function applyLoaded(load: LastLoad): Promise<void> {
    const saved = await readSaved();
    const user = await scopeOutcome("user", homedir(), saved);
    const project: OptionScopeOutcome = load.projectTrusted
      ? await scopeOutcome("project", load.cwd, saved)
      : { kind: "remove" };
    apply(user, project);
  }

  let lastLoad: LastLoad | undefined;
  return {
    applyUserScope,
    applyForLoad: async (cwd, projectTrusted) => {
      lastLoad = { cwd, projectTrusted };
      await applyLoaded(lastLoad);
    },
    applyAgain: async () => {
      await (lastLoad === undefined ? applyUserScope() : applyLoaded(lastLoad));
    },
  };
}
