/**
 * The built-in MCP registration step and its resync.
 *
 * `session-materialize.ts` runs `builtinRegistrationStep` at every
 * `session_start`, and the extension runs `resyncBuiltinRegistrations` after
 * each load reconcile (D-MB-10). Both run one sync: they register each runnable MCP server of each enabled plugin
 * record with Pi's own MCP for the session, under Claude Code's server name
 * (D-MB-02, D-MB-13), and unregister the plugin servers no record wants any
 * more. A server's values are resolved here from the session environment
 * (BLT-02) and the option values that the user saved, which one sync reads
 * once (D-PO1-03, D-PO1-05); nothing is written to a file (D-MB-04).
 *
 * The user scope's records register first, then, only while Pi trusts the
 * project on this call and the two scope roots are distinct, the project
 * scope's (D-MB-09, ISO-04): a shared store registers once, from the user
 * scope. A project server
 * replaces the user server of the same name in place (P2-DC-14), so a user
 * server the project lacks still registers. A background child runs the same
 * steps for its own session (D-MB-12). A name whose registration Pi refuses,
 * because another extension registered it first, is noted for the session, so
 * info reads it as `not loaded` (D-MB-29).
 *
 * One registration per Pi namespace, decided in declaration order as a fresh
 * session decides, so a sync never depends on what an earlier pass
 * registered. Two servers can give one registered name (D-MB-13), such as
 * `my.api` and `my_api` of one plugin: the one declared later registers in
 * the earlier one's place, as a project server replaces a user server
 * (D-MB-23). Two names that differ only by `-` and `_` share one Pi tool
 * namespace: the one declared first keeps it, as Pi refuses the other at a
 * fresh session, and a listed registration of the other is removed
 * (ANAME-03). Each server left out is logged, and its name is owned by the
 * server that holds the namespace, so info reads it as `not loaded`.
 *
 * ASTAT-01: the owners are noted only after the sync reached Pi's registry.
 * When Pi's registry cannot be listed, the sync changes nothing, and the
 * owners of the last sync still describe what Pi runs.
 *
 * MSEL-03: under pi-mcp-adapter, or with no implementation active, both steps
 * return before they read the context, the state, or Pi's registry. Pi reports
 * a registration nothing connects as an extension error, and the adapter
 * would proxy a duplicate. `runtime-servers.ts` registers servers with the
 * adapter itself (D-PO5-03).
 *
 * `enabled-records.ts` walks the records, and refuses one whose plugin root lies
 * outside its own clone root (UF-1, NFR-10).
 *
 * NFR-2: neither step throws. Every skipped record, scope, or server is
 * debug-logged on the `mcp` channel with its name and the error message, never
 * a config value; each absolute path in the line is cut to its last segment,
 * since state, data-directory, and Pi registry errors name absolute paths. The
 * steps never handle `mcp_servers_change`, which would make this extension the
 * connector (PI-11).
 */

import { builtinServerConfig, syncBuiltinRegistrations } from "../../bridges/mcp/index.ts";
import { fillOptionValue, mcpOptionBlock } from "../../domain/claude-mcp-variables.ts";
import { profileFor } from "../../domain/mcp-implementation.ts";
import { foldedMcpServerKey } from "../../domain/name.ts";
import { declaredOptions, withoutLongMcpValues } from "../../domain/user-config.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { readSavedOptions } from "../../persistence/saved-options.ts";
import {
  builtinServerOwner,
  noteBuiltinServerOwners,
  noteFreshBuiltinRegistration,
  noteRefusedBuiltinRegistration,
  noteReplacedBuiltinRegistration,
} from "../../platform/mcp-builtin-status.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage } from "../../shared/errors.ts";
import { redactAbsolutePaths } from "../../shared/redact-absolute-paths.ts";
import { projectScopeLoads } from "../scope-roots.ts";

import { isInFailure, walkEnabledRecords } from "./enabled-records.ts";
import {
  applyHeaderHelper,
  headerHelper,
  resetHeaderHelpers,
  type HeaderHelper,
} from "./header-helper.ts";

import type { McpSubstitutionContext } from "../../bridges/mcp/index.ts";
import type { ClaudeEnv } from "../../domain/claude-mcp-variables.ts";
import type { BuiltinServerOwner } from "../../platform/mcp-builtin-status.ts";
import type { ExtensionContext, McpServerConfig, PiMcpRegistry } from "../../platform/pi-api.ts";
import type { NotificationRun } from "../../shared/notification-run.ts";
import type { ReadFailure, RecordServers } from "./enabled-records.ts";

/** What the registration step and its resync receive. */
export interface BuiltinRegistrationStepInput {
  /** Pi's session MCP registry, the one Pi surface the step may change. */
  readonly pi: PiMcpRegistry;
  readonly ctx: ExtensionContext;
  /** The run whose soft-dependency snapshot names the active implementation (D-05). */
  readonly snapshot: NotificationRun;
}

/** What every record of one session reads besides its own state. */
interface SessionFacts {
  /** The session's working directory: `${CLAUDE_PROJECT_DIR}` for both scopes. */
  readonly cwd: string;
  readonly env: ClaudeEnv;
}

type Registration = readonly [
  name: string,
  config: McpServerConfig,
  owner: BuiltinServerOwner,
  helper: HeaderHelper | undefined,
];

/** The registration that holds a Pi namespace, which a later one of the same name replaces. */
interface Slot {
  holder: Registration;
}

/** The registrations the sync asks Pi for, and the owner of each name it left out. */
interface Decided {
  readonly registrations: Registration[];
  readonly leftOutOwners: [name: string, owner: BuiltinServerOwner][];
}

const BUILTIN_PROFILE = profileFor("builtin");

// P2-DC-10: the status reader reads a replaced server's hidden tools as a
// reconnect, not a `/mcp` disable. D-MB-29: info reads a name whose
// registration Pi refused as `not loaded`, not as the other extension's
// server.
const REGISTRATION_NOTES = {
  replaced: noteReplacedBuiltinRegistration,
  fresh: noteFreshBuiltinRegistration,
  refused: noteRefusedBuiltinRegistration,
};

function debugLog(detail: string): void {
  hookDebugLog(redactAbsolutePaths(detail), "mcp");
}

// D-PG10-21: the command that staged the plugin already reported a server
// that its options block, so the skip is logged and gets no notice.
function skipCause(config: unknown, ctx: McpSubstitutionContext): string {
  const block = mcpOptionBlock(config, ctx.options, undefined);
  return block === undefined
    ? "Pi would not run it as Claude Code does"
    : `it names plugin options (${block.reason}): ${block.keys.join(", ")}`;
}

/**
 * The servers of one record that the built-in profile runs, named and built in
 * the record's server order. The install-time verdict does not filter: a
 * server only pi-mcp-adapter blocks registers here (P2-DC-06). A server whose
 * resolved config Pi would run differently, such as a variable that resolved
 * to a leading `~`, or that names an option with no usable value, is skipped
 * and logged.
 */
function serverRegistrations(
  {
    scope,
    marketplace,
    plugin,
    prefix,
    servers,
    pluginRoot,
    pluginData,
    description,
    options,
  }: RecordServers,
  { cwd, env }: SessionFacts,
): Registration[] {
  // D-PG10-12: the record's options are resolved at every session, a saved
  // value before a default (D-PO1-05), and their values go into the config Pi
  // holds in memory; nothing is written to a file. A stdio server gets them
  // through its environment, so a text that is too long for one is refused.
  const ctx: McpSubstitutionContext = {
    pluginRoot,
    pluginData,
    projectDir: cwd,
    env,
    options: declaredOptions(
      withoutLongMcpValues(options, (value) => fillOptionValue(value, env, ["plain"])),
    ),
  };
  return servers
    .filter(({ config }) => BUILTIN_PROFILE.classify(config).kind === "supported")
    .flatMap(({ name, config }): Registration[] => {
      const serverName = BUILTIN_PROFILE.serverName(prefix, name);
      const built = builtinServerConfig(config, ctx, description);
      if (built === undefined) {
        debugLog(`MCP server ${serverName} not registered: ${skipCause(config, ctx)}`);
        return [];
      }

      return [
        [
          serverName,
          built,
          { scope, marketplace, plugin, server: name },
          headerHelper(config, pluginRoot, prefix, name),
        ],
      ];
    });
}

function describeRegistration([name, , owner]: Registration): string {
  return `${name} for ${owner.server} of ${owner.plugin}@${owner.marketplace} (${owner.scope} scope)`;
}

/**
 * One registration per Pi namespace, in declaration order. A registration
 * with the holder's name replaces the holder in its place (D-MB-23,
 * P2-DC-14), as Pi does when an extension registers its own name again. Any
 * other registration in a held namespace is left out, as Pi's clash check
 * refuses it (ANAME-03). Each left-out registration is logged against the
 * namespace's final holder, and a left-out name spelled other than the
 * holder's gets the holder as its owner.
 */
function onePerNamespace(registrations: readonly Registration[]): Decided {
  const slots = new Map<string, Slot>();
  const leftOut: (readonly [Registration, Slot])[] = [];
  for (const registration of registrations) {
    const namespace = foldedMcpServerKey(registration[0]);
    const slot = slots.get(namespace);
    if (slot === undefined) {
      slots.set(namespace, { holder: registration });
    } else if (slot.holder[0] === registration[0]) {
      leftOut.push([slot.holder, slot]);
      slot.holder = registration;
    } else {
      leftOut.push([registration, slot]);
    }
  }

  const leftOutOwners: [string, BuiltinServerOwner][] = [];
  for (const [registration, { holder }] of leftOut) {
    debugLog(
      `MCP server ${describeRegistration(registration)} not registered: ${describeRegistration(holder)} holds its Pi namespace`,
    );
    if (registration[0] !== holder[0]) {
      leftOutOwners.push([registration[0], holder[2]]);
    }
  }

  return { registrations: [...slots.values()].map(({ holder }) => holder), leftOutOwners };
}

/**
 * The listed servers whose last-noted owner a read failure covers: they keep
 * their registration and their owner on this pass.
 */
function retainedOwners(
  pi: PiMcpRegistry,
  failures: readonly ReadFailure[],
): Map<string, BuiltinServerOwner> {
  const retained = new Map<string, BuiltinServerOwner>();
  if (failures.length === 0) {
    return retained;
  }

  for (const { name } of pi.getMcpServers()) {
    const owner = builtinServerOwner(name);
    if (owner !== undefined && isInFailure(owner, failures)) {
      debugLog(`MCP server ${name} kept registered: its owner could not be read`);
      retained.set(name, owner);
    }
  }

  return retained;
}

async function syncSession({ pi, ctx, snapshot }: BuiltinRegistrationStepInput): Promise<void> {
  if (snapshot.softDeps.mcpImplementation !== "builtin") {
    return;
  }

  try {
    // The step's only read of the process environment. Trust and the
    // scope-roots relation are asked on every call, since the user can trust
    // a project mid-session (ISO-04).
    const cwd = ctx.cwd;
    const saved = await readSavedOptions(locationsFor("user", cwd));
    const facts: SessionFacts = { cwd, env: process.env };
    const projectLoads = await projectScopeLoads(cwd, ctx.isProjectTrusted());
    // D-MB-09 / P2-DC-14: the user registrations come first; a later one of the
    // same name replaces an earlier one in its place.
    const desired = await walkEnabledRecords({ cwd, projectLoads, saved }, (record) =>
      serverRegistrations(record, facts),
    );
    const { registrations, leftOutOwners } = onePerNamespace(desired.found);
    // A scope or record that failed to read keeps its live servers: they are
    // neither unregistered nor dropped from the owner map. This reads the
    // owners the last sync noted.
    const retained = retainedOwners(pi, desired.failures);
    await Promise.all(
      registrations.map(([, config, , helper]) => applyHeaderHelper(pi, helper, config, "builtin")),
    );
    syncBuiltinRegistrations(
      pi,
      new Map(registrations.map(([name, config]) => [name, config])),
      debugLog,
      REGISTRATION_NOTES,
      new Set(retained.keys()),
    );
    // P2-DC-14 / ASTAT-01: info reads which server each name belongs to from
    // here, once the sync reached Pi's registry. A later entry wins: a
    // left-out name, then a retained name, then a name the sync asked for.
    noteBuiltinServerOwners(
      new Map([
        ...leftOutOwners,
        ...retained,
        ...registrations.map(([name, , owner]): [string, BuiltinServerOwner] => [name, owner]),
      ]),
    );
  } catch (error: unknown) {
    debugLog(`MCP built-in registration skipped: ${errorMessage(error)}`);
  }
}

/** D-MB-10: registers the built-in MCP servers at `session_start`. */
export function builtinRegistrationStep(input: BuiltinRegistrationStepInput): Promise<void> {
  resetHeaderHelpers(input.pi);
  return syncSession(input);
}

/** D-MB-10: brings the built-in registrations in line with the records after the load reconcile. */
export function resyncBuiltinRegistrations(input: BuiltinRegistrationStepInput): Promise<void> {
  return syncSession(input);
}
