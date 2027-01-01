/**
 * The plugin MCP servers that pi-mcp-adapter runs from its memory.
 *
 * D-PO5-03: a server whose `command`, `args`, or `url` names a secret has no
 * entry in `mcp-adapter.json`, because the entry would show the secret. When
 * its value is no secret any more, the server still has none until a stage
 * writes it, and it keeps running from here. So this holder takes each server
 * that names an option in one of these fields and has no entry. It builds the
 * server's definition from the install record and the saved values, and registers
 * it with pi-mcp-adapter. A definition is in the memory of this process and of
 * the adapter only. It must never go to a file, a debug line, or a session
 * entry.
 *
 * A server without an entry can find its name taken. The load then says so,
 * without the definition (`taken-names.ts`).
 *
 * The holder also keeps the set of the registered keys, which the tool limits
 * and the hooks bridge read to know the tools of these servers (D-PO5-04). Of
 * the keys that have one namespace in Pi, the set holds one at most.
 *
 * It also answers which servers of a plugin have no entry, so the agent grants
 * step can give each agent a grant that pi-subagents accepts (D-PO5-04). This
 * answer comes from the records and the file of one scope alone: a user's agent
 * file must not change each time the user goes to another project.
 *
 * NFR-2: a scope, a record, or a file that cannot be read is debug-logged on
 * the `mcp` channel, its live servers stay, and the other servers register.
 * NFR-5: reading the records and registering a server use no network. The wake
 * call after a load can, as the sentence with D-PO5-03 allows.
 */

import { randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";

import {
  ADAPTER_SERVER_KEYS,
  isOffSwitch,
  isOnSwitch,
  readMcpConfigDoc,
  storedChoicesFor,
} from "../../bridges/mcp/adapter-doc.ts";
import { withAdapterOptionValues } from "../../bridges/mcp/adapter-escape.ts";
import { runtimeDefinitions } from "../../bridges/mcp/runtime-definition.ts";
import { directOptionKeys, mcpOptionBlock } from "../../domain/claude-mcp-variables.ts";
import { profileFor } from "../../domain/mcp-implementation.ts";
import { foldedMcpServerKey } from "../../domain/name.ts";
import { declaredOptions } from "../../domain/user-config.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { readSavedOptions } from "../../persistence/saved-options.ts";
import { registerRuntimeServer } from "../../platform/mcp-runtime-register.ts";
import { callMcpTool } from "../../platform/mcp-tool-call.ts";
import { isSubagentChild } from "../../platform/subagent-child.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage } from "../../shared/errors.ts";
import { notifyMcpConfigNotices } from "../../shared/notification-dispatch.ts";
import { ownValue } from "../../shared/own-key.ts";
import { settlesWithin } from "../../shared/settles-within.ts";
import { SCOPES } from "../../shared/types.ts";
import { projectScopeLoads } from "../scope-roots.ts";

import { isInFailure, walkEnabledRecords } from "./enabled-records.ts";
import {
  applyHeaderHelper,
  headerHelper,
  resetHeaderHelpers,
  type HeaderHelper,
} from "./header-helper.ts";
import { takenNameNotice } from "./taken-names.ts";

import type { MemoryServersLookup } from "../../bridges/agents/index.ts";
import type { McpConfigDoc } from "../../bridges/mcp/adapter-doc.ts";
import type { ExtensionAPI, ExtensionContext } from "../../platform/pi-api.ts";
import type { NotificationRun } from "../../shared/notification-run.ts";
import type { Scope } from "../../shared/types.ts";
import type { ReadFailure, RecordServers } from "./enabled-records.ts";
import type { NameHolder, WantedServer } from "./taken-names.ts";

/** What each pass over the servers receives. */
export interface RuntimeServerInput {
  readonly pi: Pick<ExtensionAPI, "events">;
  /** `cwd` and `isProjectTrusted()` are read once per pass. */
  readonly ctx: ExtensionContext;
  /** The run whose snapshot names the active MCP implementation (D-05). */
  readonly snapshot: NotificationRun;
}

/** The servers of one load of the extension. */
export interface RuntimeServers {
  /** The user plugin whose live registration owns this adapter key. */
  readonly userOwnerOf: (key: string) => string | undefined;
  /** Registers each server that the records want and that is not registered. */
  readonly atSessionStart: (input: RuntimeServerInput) => Promise<void>;
  /**
   * Makes the registered servers those that the records want after a load, and
   * connects each of them. It tells the user which of them it could not
   * register because the name is taken. It returns after `WAKE_WAIT_MS` at the
   * latest, and the work goes on.
   */
  readonly afterLoad: (input: RuntimeServerInput) => Promise<void>;
  /**
   * D-PO5-04: the servers of each plugin of `scope` that have no entry, as the
   * newest pass found them. A plugin has no answer when that pass did not read
   * its scope or its record, or found no enabled record of it with a server.
   */
  readonly memoryServersOf: (scope: Scope) => MemoryServersLookup;
}

/** What `createRuntimeServers` works with. */
export interface RuntimeServersDeps {
  /** The live set that this holder fills and empties. Its readers share it. */
  readonly keys: Set<string>;
  readonly env: NodeJS.ProcessEnv;
}

/** One server that the records want, with what pi-mcp-adapter starts. */
interface MemoryServer extends WantedServer {
  readonly helper: HeaderHelper | undefined;
  readonly definition: Readonly<Record<string, unknown>>;
}

/** A registered server, and how its registration ends. */
interface LiveServer extends MemoryServer {
  readonly dispose: () => Promise<void>;
}

/** The `mcp-adapter.json` of each scope that loads and whose file can be read. */
type AdapterFiles = ReadonlyMap<Scope, McpConfigDoc>;

/** What the servers of one record are built with. */
interface BuildFacts {
  readonly cwd: string;
  readonly files: AdapterFiles;
  readonly env: NodeJS.ProcessEnv;
  readonly unusedTool: string;
}

/** The servers that do not register because something else has their name, with its holder. */
type TakenNames = ReadonlyMap<MemoryServer, NameHolder>;

/** The servers to register, and those whose name something else has. */
interface ServerChoice {
  /** Every server that the records want, in record order. */
  readonly found: readonly MemoryServer[];
  readonly servers: readonly MemoryServer[];
  readonly taken: TakenNames;
}

/** What one record wants of the adapter's memory. */
interface RecordPlan {
  readonly scope: Scope;
  readonly marketplace: string;
  readonly plugin: string;
  readonly servers: readonly MemoryServer[];
  /** The keys of the servers that would run from memory, but whose options block them. */
  readonly blockedKeys: readonly string[];
}

/** The keys of the servers without an entry, by scope and then by plugin. */
type KeysWithoutEntry = ReadonlyMap<Scope, ReadonlyMap<string, ReadonlySet<string>>>;

/** What one pass over the records and the adapter's files found. */
interface WantedServers extends ServerChoice {
  readonly withoutEntry: KeysWithoutEntry;
  /** The scopes and records that could not be read, whose live servers stay. */
  readonly failures: readonly ReadFailure[];
}

// How long a load waits for the servers to connect. A slow server gets its
// tools later.
const WAKE_WAIT_MS = 10_000;

const ADAPTER_PROFILE = profileFor("adapter");

function debugLog(detail: string): void {
  hookDebugLog(detail, "mcp");
}

/** The declared servers of one record that name an option where an entry would show it. */
interface MemoryCandidates {
  /** Those that run from memory when no file has an entry for them, by their key. */
  readonly helpers: ReadonlyMap<string, HeaderHelper | undefined>;
  readonly runnable: Readonly<Record<string, unknown>>;
  /** The keys of those whose options block them. */
  readonly blockedKeys: readonly string[];
}

/** Direct options and dynamic headers can require a memory registration. */
function memoryCandidatesOf(
  { prefix, servers, options, pluginRoot }: RecordServers,
  env: NodeJS.ProcessEnv,
): MemoryCandidates {
  const runnable: Record<string, unknown> = {};
  const blockedKeys: string[] = [];
  const declared = declaredOptions(withAdapterOptionValues(options, env));
  const helpers = new Map<string, HeaderHelper | undefined>();

  for (const { name, config } of servers) {
    const key = ADAPTER_PROFILE.serverName(prefix, name);
    if (ADAPTER_PROFILE.classify(config).kind !== "supported" || Object.hasOwn(runnable, key)) {
      continue;
    }

    const helper = headerHelper(config, pluginRoot, prefix, name);
    const needsMemory =
      helper !== undefined || (declared !== undefined && directOptionKeys(config).length > 0);
    const block = mcpOptionBlock(config, declared, env);
    if (block !== undefined) {
      debugLog(
        `MCP server ${key} does not run from memory: ${block.reason} (${block.keys.join(", ")})`,
      );
      if (needsMemory) {
        blockedKeys.push(key);
      }
    } else if (needsMemory) {
      runnable[key] = config;
      helpers.set(key, helper);
    }
  }

  return { runnable, blockedKeys, helpers };
}

/** What one record wants of the adapter's memory; no server while its file cannot be read. */
function planOf(record: RecordServers, facts: BuildFacts): RecordPlan {
  const { scope, marketplace, plugin, pluginRoot, pluginData, description } = record;
  const file = facts.files.get(scope);
  if (file === undefined) {
    return { scope, marketplace, plugin, servers: [], blockedKeys: [] };
  }

  const { runnable, blockedKeys, helpers } = memoryCandidatesOf(record, facts.env);
  const definitions = runtimeDefinitions({
    plugin,
    marketplace,
    substitution: {
      pluginRoot,
      pluginData,
      // The rule of the stage: at user scope the adapter reads Pi's own value.
      projectDir: scope === "project" ? facts.cwd : undefined,
      env: facts.env,
      options: declaredOptions(record.options),
    },
    servers: runnable,
    choices: storedChoicesFor(file, plugin, marketplace, Object.keys(runnable)),
    description,
    unusedTool: facts.unusedTool,
  });
  const servers = [...definitions].map(([key, definition]) => ({
    helper: helpers.get(key),
    key,
    scope,
    marketplace,
    plugin,
    definition,
  }));
  return { scope, marketplace, plugin, servers, blockedKeys };
}

function pluginId({ plugin, marketplace }: Pick<RecordPlan, "plugin" | "marketplace">): string {
  return `${plugin}@${marketplace}`;
}

/**
 * D-PO5-04: the servers of each record of one scope that have no entry in its
 * file. An entry that only turns the server off gives it no definition, so it does
 * not count. The options of a server can block it: it is in the set too, so a value
 * that is gone for a while writes no agent file. Of the servers with one
 * namespace in Pi, only one is in a set, and a server that runs comes before a
 * blocked one, because an agent must not get the own tool of another plugin's
 * server.
 */
function keysWithoutEntry(
  plans: readonly RecordPlan[],
  file: McpConfigDoc,
): ReadonlyMap<string, ReadonlySet<string>> {
  const keys = new Map(plans.map((plan) => [pluginId(plan), new Set<string>()]));
  const entries = Object.entries(file.serverMaps.get(file.serverKey) ?? {});
  const namespaces = new Set(
    entries.filter(([, entry]) => !isOffSwitch(entry)).map(([key]) => foldedMcpServerKey(key)),
  );
  const candidates = [
    ...plans.map((plan) => ({ plan, planKeys: plan.servers.map(({ key }) => key) })),
    ...plans.map((plan) => ({ plan, planKeys: plan.blockedKeys })),
  ];
  for (const { plan, planKeys } of candidates) {
    for (const key of planKeys) {
      const namespace = foldedMcpServerKey(key);
      if (!namespaces.has(namespace)) {
        namespaces.add(namespace);
        keys.get(pluginId(plan))?.add(key);
      }
    }
  }

  return keys;
}

/** The entry of `key` in the file of `scope`, or `undefined`. */
function entryOf(files: AdapterFiles, scope: Scope, key: string): unknown {
  const file = files.get(scope);
  return ownValue(file?.serverMaps.get(file.serverKey), key);
}

/**
 * Whether the user's file turns the server `key` off and the project's file only
 * turns it on. pi-mcp-adapter lays the project's fields over the user's ones, and
 * `/mcp-adapter enable` writes only into the project's file. The user's entry
 * still has the name then, so the server cannot start, and the user hears why.
 */
function isTurnedOnInProjectOnly(files: AdapterFiles, key: string): boolean {
  return isOffSwitch(entryOf(files, "user", key)) && isOnSwitch(entryOf(files, "project", key));
}

/**
 * The entry of `mcp-adapter.json` that has the name of `server`. An entry whose
 * key differs only in `-` and `_` has the same namespace in Pi (ANAME-03), so it
 * has the name too, but the exact key comes first. The file of the server's own
 * scope comes first, because the server's own entry can be there. An entry of the
 * project that only turns on what the user's file turns off is no reason to keep
 * the server off, so the user's entry has the name then.
 */
function entryHolderOf(files: AdapterFiles, server: WantedServer): NameHolder | undefined {
  const scopes = [server.scope, ...SCOPES.filter((scope) => scope !== server.scope)];
  const entries = scopes.flatMap((scope) => {
    const file = files.get(scope);
    return Object.entries(file?.serverMaps.get(file.serverKey) ?? {}).map(([key, entry]) => ({
      key,
      holder: { kind: "entry", scope, entry } as const,
    }));
  });
  const namespace = foldedMcpServerKey(server.key);
  const found =
    entries.find(({ key }) => key === server.key) ??
    entries.find(({ key }) => foldedMcpServerKey(key) === namespace);
  return found !== undefined && isTurnedOnInProjectOnly(files, found.key)
    ? { kind: "entry", scope: "user", entry: { disabled: false } }
    : found?.holder;
}

/**
 * D-PO5-03: the project's servers whose options block them, by their namespace in
 * Pi. The project's record decides in the project, so a user's server must not
 * run there in the place of one of them, just as the held-back entry of a
 * project's server keeps the user's one off.
 */
function blockedProjectServers(plans: readonly RecordPlan[]): ReadonlyMap<string, WantedServer> {
  return new Map(
    plans
      .filter(({ scope }) => scope === "project")
      .flatMap(({ scope, marketplace, plugin, blockedKeys }) =>
        blockedKeys.map((key) => [
          foldedMcpServerKey(key),
          { scope, marketplace, plugin, key } satisfies WantedServer,
        ]),
      ),
  );
}

/**
 * One server for each key and each namespace in Pi, in record order. A
 * project's server takes the place of the user's one with the same key, and one
 * whose options block it keeps the user's ones with its namespace off.
 * Of two other servers that share a key or a namespace, the first one stays. A
 * server whose name an entry of the adapter's files has is left out.
 */
function chosenServers(plans: readonly RecordPlan[], files: AdapterFiles): ServerChoice {
  const found = plans.flatMap(({ servers }) => servers);
  const blocked = blockedProjectServers(plans);
  const blockerOf = ({ scope, key }: MemoryServer): WantedServer | undefined =>
    scope === "user" ? blocked.get(foldedMcpServerKey(key)) : undefined;
  const chosen = new Map<string, MemoryServer>();
  for (const server of found) {
    const blocker = blockerOf(server);
    if (blocker !== undefined) {
      debugLog(
        `MCP server ${server.key} of the user scope not registered: the project's server ${blocker.key} has its name and cannot start`,
      );
      continue;
    }

    const namespace = foldedMcpServerKey(server.key);
    const holder = chosen.get(namespace);
    if (holder === undefined || (holder.key === server.key && holder.scope !== server.scope)) {
      chosen.set(namespace, server);
    } else {
      debugLog(`MCP server ${server.key} not registered: ${holder.key} holds its Pi namespace`);
    }
  }

  const taken = new Map<MemoryServer, NameHolder>();
  for (const server of found) {
    const winner = blockerOf(server) ?? chosen.get(foldedMcpServerKey(server.key));
    const entry = entryHolderOf(files, server);
    if (entry !== undefined) {
      taken.set(server, entry);
    } else if (winner !== undefined && winner !== server) {
      taken.set(server, { kind: "server", server: winner });
    }
  }

  return { found, servers: [...chosen.values()].filter((server) => !taken.has(server)), taken };
}

/** Reads the adapter's file of each scope. A file that cannot be read is left out. */
async function readAdapterFiles(scopes: readonly Scope[], cwd: string): Promise<AdapterFiles> {
  const read = await Promise.all(
    scopes.map(async (scope): Promise<(readonly [Scope, McpConfigDoc])[]> => {
      try {
        const { mcpAdapterJsonPath } = locationsFor(scope, cwd);
        return [[scope, await readMcpConfigDoc(mcpAdapterJsonPath, ADAPTER_SERVER_KEYS)]];
      } catch (error: unknown) {
        debugLog(`MCP servers of the ${scope} scope not registered: ${errorMessage(error)}`);
        return [];
      }
    }),
  );
  return new Map(read.flat());
}

/**
 * D-PO5-03: one call of the unused tool to each server, all at once.
 * pi-mcp-adapter connects a server at its first call, and Pi gets the server's
 * tools before the first turn, so hooks and tool limits see the first call to
 * it. No request of the adapter only connects a server, and the adapter's cache
 * never holds the tools of a server in memory, because the unused name gives
 * the definition a new hash at each load. A server that works answers that it
 * has no such tool.
 */
async function wake(
  events: RuntimeServerInput["pi"]["events"],
  servers: readonly MemoryServer[],
  unusedTool: string,
): Promise<void> {
  await Promise.all(
    servers.map(async ({ key }) => {
      const answer = await callMcpTool(events, { server: key, tool: unusedTool, args: {} });
      const code = answer.kind === "failed" ? answer.code : answer.kind;
      if (code !== "tool_not_found") {
        debugLog(`MCP server ${key} is not connected after the load: ${code}`);
      }
    }),
  );
}

/** Whether both are the server of one name of one install record. */
function isSameServer(first: WantedServer, second: WantedServer): boolean {
  return (
    first.scope === second.scope &&
    first.marketplace === second.marketplace &&
    first.plugin === second.plugin &&
    first.key === second.key
  );
}

/** Creates the holder. Creating it reads nothing and calls nothing on Pi. */
export function createRuntimeServers({ keys, env }: RuntimeServersDeps): RuntimeServers {
  const child = isSubagentChild(env);
  const live = new Map<string, LiveServer>();
  const unusedTool = `pcm_${randomUUID().replaceAll("-", "")}`;
  // The number of the newest pass. An older one whose load stopped waiting for
  // it changes nothing more.
  let newest = 0;
  let withoutEntry: KeysWithoutEntry = new Map();

  const wantedServers = async (ctx: ExtensionContext): Promise<WantedServers> => {
    // One read, so the adapter's files, the records, and the values of a pass
    // belong to one folder.
    const cwd = ctx.cwd;
    const projectLoads = await projectScopeLoads(cwd, ctx.isProjectTrusted());
    const saved = await readSavedOptions(locationsFor("user", cwd));
    const scopes: readonly Scope[] = projectLoads ? SCOPES : ["user"];
    const files = await readAdapterFiles(scopes, cwd);
    const { found: plans, failures } = await walkEnabledRecords(
      { cwd, projectLoads, saved },
      (record) => [planOf(record, { cwd, files, env, unusedTool })],
    );
    const unread = scopes.filter((scope) => !files.has(scope)).map((scope) => ({ scope }));
    const foundWithoutEntry = new Map(
      [...files].map(([scope, file]) => [
        scope,
        keysWithoutEntry(
          plans.filter((plan) => plan.scope === scope),
          file,
        ),
      ]),
    );
    const chosen = chosenServers(plans, files);
    await Promise.all(
      chosen.servers.map(({ helper, definition }) =>
        applyHeaderHelper(live, helper, definition, "adapter"),
      ),
    );
    return {
      ...chosen,
      withoutEntry: foundWithoutEntry,
      failures: [...failures, ...unread],
    };
  };

  /**
   * Registers each server whose key and namespace are free, and returns those
   * whose name a live server or the adapter holds already.
   */
  const register = (
    { events }: RuntimeServerInput["pi"],
    servers: readonly MemoryServer[],
  ): TakenNames => {
    const held = new Map(
      [...live.values()].map((server) => [foldedMcpServerKey(server.key), server]),
    );
    const taken = new Map<MemoryServer, NameHolder>();
    for (const server of servers) {
      const holder = held.get(foldedMcpServerKey(server.key));
      if (holder !== undefined) {
        if (!isSameServer(holder, server)) {
          taken.set(server, { kind: "server", server: holder });
        }

        continue;
      }

      const answer = registerRuntimeServer(events, server.key, server.definition);
      if (answer.kind === "registered") {
        live.set(server.key, { ...server, dispose: answer.dispose });
        keys.add(server.key);
      } else if (answer.kind === "taken") {
        taken.set(server, { kind: "unknown" });
      } else {
        debugLog(`MCP server ${server.key} not registered: ${answer.kind}`);
      }
    }

    return taken;
  };

  /** Ends each registration that no record wants as it is, except those of a failure. */
  const endUnwanted = async ({ servers, failures }: WantedServers): Promise<void> => {
    const wanted = new Map(servers.map(({ key, definition }) => [key, definition]));
    const ended = [...live.values()].filter(
      (server) =>
        !isInFailure(server, failures) &&
        !isDeepStrictEqual(wanted.get(server.key), server.definition),
    );
    for (const { key } of ended) {
      live.delete(key);
      keys.delete(key);
    }

    await Promise.all(ended.map(({ dispose }) => dispose()));
  };

  /**
   * D-PO5-03: tells the user which servers did not start because their name is
   * taken. NFR-2: the session can be gone, and then the load goes on. A
   * background child has no user, so it writes a debug line.
   */
  const reportTaken = (
    { ctx, snapshot }: RuntimeServerInput,
    found: readonly MemoryServer[],
    taken: TakenNames,
  ): void => {
    const notices = found.flatMap((server) => {
      const holder = taken.get(server);
      return (holder && takenNameNotice(server, holder)) ?? [];
    });
    if (notices.length === 0) {
      return;
    }

    if (child) {
      const names = notices.map(({ server }) => server).join(", ");
      debugLog(`MCP servers not registered, because their names are taken: ${names}`);
      return;
    }

    try {
      notifyMcpConfigNotices(ctx, snapshot, notices);
    } catch (error: unknown) {
      debugLog(`notice about taken MCP server names not shown: ${errorMessage(error)}`);
    }
  };

  const followLoad = async (input: RuntimeServerInput): Promise<void> => {
    const { pi, ctx } = input;
    const pass = ++newest;
    const wanted = await wantedServers(ctx);
    if (pass !== newest) {
      return;
    }

    withoutEntry = wanted.withoutEntry;
    await endUnwanted(wanted);
    if (pass !== newest) {
      return;
    }

    const taken = new Map([...wanted.taken, ...register(pi, wanted.servers)]);
    const refused = [...taken].flatMap(([server, { kind }]) => (kind === "unknown" ? server : []));
    if (refused.length > 0) {
      // The adapter can still hold the files as they were when Pi loaded it.
      // Any call starts its runtime, which reads them again.
      await callMcpTool(pi.events, { server: unusedTool, tool: unusedTool, args: {} });
      if (pass !== newest) {
        return;
      }

      const stillTaken = register(pi, refused);
      for (const server of refused) {
        taken.delete(server);
      }

      for (const [server, holder] of stillTaken) {
        taken.set(server, holder);
        debugLog(`MCP server ${server.key} not registered: another server has its name`);
      }
    }

    // Before the wake calls, so a server that does not answer cannot hold the
    // notice back.
    reportTaken(input, wanted.found, taken);
    const enabled = [...live.values()].filter(({ definition }) => definition.disabled !== true);
    await wake(pi.events, enabled, unusedTool);
  };

  return {
    userOwnerOf: (key) => {
      const server = live.get(key);
      return server?.scope === "user" ? pluginId(server) : undefined;
    },
    atSessionStart: async ({ pi, ctx, snapshot }) => {
      const pass = ++newest;
      withoutEntry = new Map();
      resetHeaderHelpers(live);
      if (snapshot.softDeps.mcpImplementation !== "adapter") {
        return;
      }

      const wanted = await wantedServers(ctx);
      if (pass === newest) {
        withoutEntry = wanted.withoutEntry;
        // `afterLoad` asks again for a name that is taken now.
        register(pi, wanted.servers);
      }
    },
    afterLoad: async (input) => {
      if (input.snapshot.softDeps.mcpImplementation === "adapter") {
        await settlesWithin(followLoad(input), WAKE_WAIT_MS);
      }
    },
    memoryServersOf: (scope) => (row) => withoutEntry.get(scope)?.get(pluginId(row)),
  };
}
