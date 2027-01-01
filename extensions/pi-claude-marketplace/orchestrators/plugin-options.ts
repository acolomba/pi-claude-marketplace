/**
 * orchestrators/plugin-options.ts -- the plugin option variable I/O shell
 * (D-PG10-11, D-PG10-23, D-PO1-06).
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
 * D-PG10-23, amended by D-PO1-06: the user scope is applied without a trust
 * answer. The project scope is read only when the trust answer of a session or
 * a load is true, and its names are removed when it is false, so an untrusted
 * project's `state.json` never feeds the process environment. A scope whose state cannot be read keeps its names:
 * a removed variable would turn a reference into the empty string.
 *
 * D-PO1-05: a variable holds the value that the user saved, else the option's
 * default, with each `${NAME}` inside it filled from Pi's environment once. A
 * text that is too long for one variable is refused, because with it in Pi's
 * environment no child process of Pi starts. The saved values come from the user
 * scope's file for both scopes (D-PO1-01), are read once per apply, and are kept
 * nowhere (D-PO1-03).
 *
 * D-PO1-06: the apply after a command leaves the variable of an option that
 * has no usable value now, or whose new value pi-mcp-adapter would expand to a
 * path under the user's home (D-PG10-11). pi-mcp-adapter still holds the
 * enabled entry of its server until the session ends, so a server that starts
 * before then gets the value it had, and not the empty string or the home path.
 * Every other apply removes the variable of the first and sets that of the
 * second, which another server of the plugin can use in a field that is not
 * expanded; the step that sets both holds back the server that must not start
 * (`orchestrators/option-sync.ts`). The variables of a disabled or uninstalled
 * plugin go at once, and so do those of a record whose options do not parse,
 * which names no option; its servers are held back (D-PG10-25).
 *
 * D-PO4-04: a secret never stands in a variable, and every apply removes the
 * variable of an option that became one, also the apply after a command. An old
 * value helps a server that is still in use, but one that became a secret must
 * not stay in Pi's environment, where each child process and the model's bash
 * tool can read it. A server that pi-mcp-adapter starts again before the next
 * reload then gets the empty text.
 */
import { homedir } from "node:os";

import { ownedOptionVariables, withAdapterOptionValues } from "../bridges/mcp/adapter-escape.ts";
import {
  isServerSecret,
  mcpOptionBlock,
  serverOptionKeys,
} from "../domain/claude-mcp-variables.ts";
import {
  OWNED_VARIABLE_PREFIX,
  ownedOptionVariableName,
  refusalsOf,
} from "../domain/user-config.ts";
import { locationsFor } from "../persistence/locations.ts";
import { optionOwnerOf } from "../persistence/option-owner.ts";
import { sessionRecords } from "../persistence/project-disables.ts";
import { isRecordedButDisabled, recordedOptionsOf } from "../persistence/state-io.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import { errorMessage } from "../shared/errors.ts";
import { applyOptionLedger, OPTION_LEDGER_ENV, planOptionLedger } from "../shared/session-env.ts";

import { recordedMcpServers, recordedServersSourceFor } from "./mcp/recorded-servers.ts";

import type { ScopedLocations } from "../persistence/locations.ts";
import type { SavedOptions } from "../persistence/saved-options.ts";
import type { ExtensionState } from "../persistence/state-io.ts";
import type { OptionScopeOutcome } from "../shared/session-env.ts";
import type { Scope } from "../shared/types.ts";
import type { RecordedServersSource } from "./mcp/recorded-servers.ts";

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
  /**
   * Applies both scopes for a load, and for the start or the end of a session
   * (D-PO1-06), the project scope only when `projectTrusted` is true. It keeps
   * both arguments for `applyAgain`.
   */
  readonly applyForLoad: (cwd: string, projectTrusted: boolean) => Promise<void>;
  /**
   * D-PG10-11: applies again with the arguments of the last `applyForLoad`, or
   * the user scope only before any. It reads no trust. It leaves the variable of
   * an option with no usable value, and of one that would start a program
   * under the user's home (D-PO1-06).
   */
  readonly applyAgain: () => Promise<void>;
}

// D-PO1-06: whether a running pi-mcp-adapter can still start a server with the
// variables of an apply, so that it leaves those that the server must not get.
type AdapterEntries = "to be read" | "in use";

interface LastLoad {
  readonly cwd: string;
  readonly projectTrusted: boolean;
}

/** The members of `ResolvedOptions` that say which option is a secret, with none. */
const NO_SECRETS = {
  values: new Map<string, string>(),
  sensitive: new Set<string>(),
} as const;

/** One scope's option variables, and the names of those that a server in use must not get. */
interface StateVariables {
  readonly variables: readonly (readonly [string, string])[];
  readonly unusable: readonly string[];
}

/**
 * D-PO1-06: the option keys of the servers that the record of `source`
 * declares, whose variable must keep what it holds while the entries are in
 * use: a named key that has no value in `values`, an undeclared one included,
 * and a key whose value pi-mcp-adapter would expand to a path under the user's
 * home (D-PG10-11).
 */
async function keptServerKeys(
  source: RecordedServersSource,
  values: ReadonlyMap<string, string>,
  env: NodeJS.ProcessEnv,
): Promise<ReadonlySet<string>> {
  const recorded = await recordedMcpServers(source);
  const servers = recorded.kind === "recorded" ? recorded.servers : [];
  return new Set(
    servers.flatMap(({ config }) => {
      const named = serverOptionKeys(config);
      // A block has one reason, and the home path is the last. With a value for
      // each key that the server names, no other reason is left. A secret has no
      // variable, so the home path of a secret plays no part here.
      const mcpValues = new Map([...named.map((key) => [key, ""] as const), ...values]);
      return [
        ...named.filter((key) => !values.has(key)),
        ...(mcpOptionBlock(config, { ...NO_SECRETS, mcpValues }, env)?.keys ?? []),
      ];
    }),
  );
}

// One pair per option of the MCP value map of each enabled record, and one
// name per option that is refused or required with no value (D-PO1-06), both
// in marketplace then plugin order. While the entries are in use, a key that
// `keptServerKeys` finds gives a name and no pair. A secret gives neither, so
// the ledger removes a variable that an earlier apply set (D-PO4-04).
async function stateVariables(
  locations: ScopedLocations,
  state: ExtensionState,
  saved: SavedOptions,
  { env, entries }: { readonly env: NodeJS.ProcessEnv; readonly entries: AdapterEntries },
): Promise<StateVariables> {
  const enabled = Object.entries(state.marketplaces).flatMap(([marketplace, mp]) =>
    Object.entries(mp.plugins)
      .filter(([, record]) => !isRecordedButDisabled(record))
      .map(([plugin, record]) => ({ marketplace, mp, plugin, record })),
  );
  const found = await Promise.all(
    enabled.map(async ({ marketplace, mp, plugin, record }): Promise<StateVariables> => {
      // D-SI-01: the install named the variables by the scope of the record, and
      // the user's store can hold a record of the project scope.
      const address = { scope: mp.scope, marketplace, plugin };
      const options = withAdapterOptionValues(
        recordedOptionsOf(record, saved.of(optionOwnerOf(plugin, mp))),
        env,
      );
      const values = options.mcpValues;
      const left =
        entries === "in use"
          ? await keptServerKeys(recordedServersSourceFor(locations, mp, plugin), values, env)
          : new Set<string>();
      const usable = new Map([...values].filter(([key]) => !left.has(key)));
      return {
        variables: [...ownedOptionVariables(address, usable).values()].map(
          ({ name, value }) => [name, value] as const,
        ),
        unusable: [...refusalsOf(options).keys(), ...options.unsetRequired, ...left]
          .filter((key) => !isServerSecret(options, key))
          .map((key) => ownedOptionVariableName({ ...address, key })),
      };
    }),
  );
  return {
    variables: found.flatMap(({ variables }) => variables),
    unusable: found.flatMap(({ unusable }) => unusable),
  };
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
    entries: AdapterEntries,
    projectLoads: boolean,
  ): Promise<OptionScopeOutcome> {
    try {
      const locations = locationsFor(scope, cwd);
      const state = await sessionRecords(
        await deps.loadState(locations.extensionRoot),
        locations,
        projectLoads,
      );
      const found = await stateVariables(locations, state, saved, { env: deps.env, entries });
      return {
        kind: "fresh",
        variables: found.variables,
        leave: entries === "in use" ? found.unusable : [],
      };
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

  async function applyUserScope(entries: AdapterEntries): Promise<void> {
    apply(await scopeOutcome("user", homedir(), await readSaved(), entries, false), {
      kind: "keep",
    });
  }

  async function applyLoaded(load: LastLoad, entries: AdapterEntries): Promise<void> {
    const saved = await readSaved();
    const user = await scopeOutcome("user", load.cwd, saved, entries, load.projectTrusted);
    const project: OptionScopeOutcome = load.projectTrusted
      ? await scopeOutcome("project", load.cwd, saved, entries, load.projectTrusted)
      : { kind: "remove" };
    apply(user, project);
  }

  let lastLoad: LastLoad | undefined;
  return {
    applyUserScope: () => applyUserScope("to be read"),
    applyForLoad: async (cwd, projectTrusted) => {
      lastLoad = { cwd, projectTrusted };
      await applyLoaded(lastLoad, "to be read");
    },
    applyAgain: async () => {
      await (lastLoad === undefined ? applyUserScope("in use") : applyLoaded(lastLoad, "in use"));
    },
  };
}
