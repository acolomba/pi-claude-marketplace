/**
 * The step that brings the generated agent files in line with a session.
 *
 * `session-materialize.ts` runs it at every `session_start`, after the two
 * registration steps. The load runs it again at its end (`agentGrantsAfterLoad`),
 * because the load can take the entry of a server away itself: it does so for an
 * entry with fields of the user and for a file with comments, whose changes need
 * a notice (D-PO5-03, AFILE-04), and for a scope whose lock was held before.
 * pi-subagents reads an agent file when it starts the agent, so both runs come
 * before that. Three changes reach an agent file in no other way:
 *
 * - A switch between MCP implementations is installing or removing
 *   pi-mcp-adapter, which runs no plugin command. The step swaps each file
 *   whose stored grant form differs for the active form (MGRT-01, D-MB-03).
 * - A saved secret can take the entry of a server away from
 *   `mcp-adapter.json`. The step gives each agent that grants the server the
 *   form that pi-subagents can start (D-PO5-04).
 * - A changed option value stands only in the user's config. The step writes
 *   the text of each agent that names the option again (D-PO2-05).
 *
 * The file format work lives in the agents bridge
 * (`bridges/agents/grant-rewrite.ts`), and the holder of the servers in memory
 * says which servers have no entry (`runtime-servers.ts`); this step decides
 * when, which scopes, and which option values, and holds the scope's state lock.
 *
 * - In a pi-subagents background child, it returns before it reads the
 *   context; a child changes no installation state (MGRT-02, D-MB-12). With no
 *   active implementation, it swaps no grant and still writes the values.
 * - It handles the user scope, then the project scope only while Pi trusts
 *   the project (D-LOC-01).
 * - While this project's `.pi` folder is, or may be, the Pi agent folder, the
 *   two scopes share one store, and it rewrites no agent file in either scope
 *   (ISO-04, D-SI-01).
 * - Per scope, an unlocked read of the agents index decides whether any row
 *   needs a rewrite; only then does it ask the generation probe, and a scope
 *   whose `state.json` is of another generation keeps every file (GEN-02).
 *   Otherwise it takes the scope's state lock alone and never writes
 *   `state.json`. The rewrite checks the lock is still held before each write
 *   (D-06).
 * - It reads `state.json` and the saved values only for an index with an agent
 *   whose text names an option. A `state.json` that does not load leaves the
 *   texts as they are and blocks no grant swap. An option with no usable value
 *   gets its reference back (D-PO2-07); the load itself tells the user
 *   (D-PO1-08).
 * - A rewrite can leave a tool of a server without an entry out of an agent's
 *   list. The user then reads a notice, once, unless the command that saved the
 *   secret showed it (D-PO5-04). This extension shows what a load changed after the
 *   load. So the run at `session_start` returns its notices, and the run at the end
 *   of the load shows them.
 * - A run that finds nothing to change writes nothing and reports nothing
 *   (RECON-05). A held lock skips the scope at once at `session_start`. The run
 *   at the end of the load tries the lock a few times first, because another load
 *   holds it only for a moment. Then it names each agent whose file is still
 *   behind, because only another load can bring it in line. While pi-subagents is
 *   not loaded, nothing reads the files, so that run neither waits nor names an
 *   agent. Any other failure, a context that throws included, is debug-logged on
 *   the `mcp` channel, and no run rejects (NFR-2).
 */

import { setTimeout as sleep } from "node:timers/promises";

import { needsAgentRewrite, outdatedAgents, rewriteAgents } from "../../bridges/agents/index.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { optionOwnerOf } from "../../persistence/option-owner.ts";
import { readSavedOptions } from "../../persistence/saved-options.ts";
import { scopeRootsRelation } from "../../persistence/scope-roots.ts";
import {
  isRecordedButDisabled,
  loadState,
  type PluginInstallRecord,
  recordedOptionsOf,
} from "../../persistence/state-io.ts";
import { isSubagentChild } from "../../platform/subagent-child.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage, StateLockHeldError } from "../../shared/errors.ts";
import { createRemovalOps } from "../../shared/fs-utils.ts";
import { notifyMcpConfigNotices } from "../../shared/notification-dispatch.ts";
import { withExistingScopeLock } from "../../transaction/with-state-guard.ts";
import { scopeRootsDistinct } from "../scope-roots.ts";
import { recordedPlugins } from "../skill-hooks.ts";
import { otherGenerationScopes } from "../state-generation.ts";

import type {
  AgentOptionsLookup,
  AgentRewriteInput,
  MemoryServersLookup,
} from "../../bridges/agents/index.ts";
import type { McpImplementationId } from "../../domain/mcp-implementation.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
import type { ExtensionContext, PiInventory } from "../../platform/pi-api.ts";
import type { SubagentChildEnv } from "../../platform/subagent-child.ts";
import type { NotificationRun } from "../../shared/notification-run.ts";
import type {
  McpAgentGrantLeftOutNotice,
  McpAgentNotUpdatedNotice,
} from "../../shared/notification-types.ts";
import type { Scope } from "../../shared/types.ts";

/** What the agent grants step receives. */
export interface AgentGrantsStepInput {
  /** Pi's tool and command inventory, read-only. */
  readonly pi: PiInventory;
  readonly ctx: ExtensionContext;
  /** The run whose soft-dependency snapshot names the active implementation (D-05). */
  readonly snapshot: NotificationRun;
}

/** What the agent grants step asks beside its input. */
export interface AgentGrantsStepOptions {
  /** Where the pi-subagents child marker is read (MGRT-02). */
  readonly env: SubagentChildEnv;
  /** The servers without an entry, by scope and plugin (D-PO5-04). */
  readonly memoryServersOf: (scope: Scope) => MemoryServersLookup;
  /** Tells whether the two scope roots are one folder (ISO-04). */
  readonly relate?: typeof scopeRootsRelation;
}

/** What a run tells the user about the agents of the plugins (D-PO5-04). */
export type AgentGrantsNotice = McpAgentGrantLeftOutNotice | McpAgentNotUpdatedNotice;

/** What the run at the end of a load asks beside its input. */
export interface AgentGrantsAfterLoadOptions extends AgentGrantsStepOptions {
  /** The notices of the run at `session_start`, which this run shows. */
  readonly earlier?: readonly AgentGrantsNotice[];
  /** Waits between two tries for a held lock; a timer by default. */
  readonly wait?: (ms: number) => Promise<void>;
}

/** Waits for a number of milliseconds. */
type Wait = NonNullable<AgentGrantsAfterLoadOptions["wait"]>;

/** How often the run at the end of a load waits for a held lock before it gives up. */
const LOCK_WAITS = 2;

/** How long each of these waits is. */
const LOCK_WAIT_MS = 100;

/**
 * The option values of each enabled plugin that the scope records, by the row
 * of an agent of the plugin (D-PO2-05).
 */
async function agentOptions(locations: ScopedLocations, cwd: string): Promise<AgentOptionsLookup> {
  const state = await loadState(locations.extensionRoot);
  const saved = await readSavedOptions(locationsFor("user", cwd));
  const records = new Map(
    recordedPlugins<PluginInstallRecord>(state)
      .filter(({ plugin }) => !isRecordedButDisabled(plugin))
      .map((recorded) => [`${recorded.pluginId}@${recorded.marketplace}`, recorded]),
  );
  return ({ plugin, marketplace }) => {
    const recorded = records.get(`${plugin}@${marketplace}`);
    return recorded === undefined
      ? undefined
      : recordedOptionsOf(recorded.plugin, saved.of(optionOwnerOf(plugin, recorded.origin)));
  };
}

const NO_OPTIONS: AgentOptionsLookup = () => undefined;

/**
 * Makes the loader that both passes over one scope call. The locked pass reads
 * the values again, because another process can change them before the lock.
 * After a failed read, every text stays, and there is no second read.
 */
function optionsLoader(locations: ScopedLocations, cwd: string): () => Promise<AgentOptionsLookup> {
  let failed = false;
  return async () => {
    if (failed) {
      return NO_OPTIONS;
    }

    try {
      return await agentOptions(locations, cwd);
    } catch (error: unknown) {
      failed = true;
      // `loadState` throws only errors. The name alone goes into the log,
      // because a message can hold a piece of the file.
      const { name } = error as Error;
      hookDebugLog(
        `agent options of the ${locations.scope} scope left: its state.json can't be read: ${name}`,
        "mcp",
      );
      return NO_OPTIONS;
    }
  };
}

/** What the rewrite of either scope brings the grants in line with. */
interface RewriteFacts extends Pick<AgentGrantsStepOptions, "memoryServersOf"> {
  readonly active: McpImplementationId | undefined;
  /** Set for a run that waits for a held lock and names the agents that stay behind. */
  readonly wait: Wait | undefined;
}

/**
 * Rewrites the files under the scope's state lock alone and returns the notices of
 * the rewrite, or nothing when another process or command holds the lock. The index that the unlocked read
 * found lies in the extension root, so the lock-only primitive, which creates no
 * directory, can take the lock.
 */
async function rewriteUnderLock(
  locations: ScopedLocations,
  input: AgentRewriteInput,
): Promise<readonly AgentGrantsNotice[] | undefined> {
  try {
    return await withExistingScopeLock(locations, (assertLockHeld) =>
      rewriteAgents(locations, input, createRemovalOps(), assertLockHeld),
    );
  } catch (error: unknown) {
    if (error instanceof StateLockHeldError) {
      return undefined;
    }

    throw error;
  }
}

/**
 * Tries the rewrite again after each of `waits` waits, and returns nothing when
 * the lock is still held. Another load holds it only for a moment, and the locked
 * pass reads the files again, so it writes nothing that the other load wrote.
 */
async function rewriteOnceFree(
  locations: ScopedLocations,
  input: AgentRewriteInput,
  wait: Wait,
  waits: number,
): Promise<readonly AgentGrantsNotice[] | undefined> {
  if (waits === 0) {
    return undefined;
  }

  await wait(LOCK_WAIT_MS);
  return (
    (await rewriteUnderLock(locations, input)) ??
    (await rewriteOnceFree(locations, input, wait, waits - 1))
  );
}

/**
 * Brings one scope's agent files in line and returns the notices of the rewrite;
 * never rejects. With `wait`, it tries a held lock again and returns one notice for each agent whose file is still
 * behind then. The files are read again for that, because the holder of the lock
 * can have written them.
 */
async function rewriteScope(
  scope: Scope,
  cwd: string,
  { active, memoryServersOf, wait }: RewriteFacts,
): Promise<readonly AgentGrantsNotice[]> {
  try {
    const locations = locationsFor(scope, cwd);
    const input = {
      active,
      memoryServersOf: memoryServersOf(scope),
      loadOptions: optionsLoader(locations, cwd),
    };
    if (!(await needsAgentRewrite(locations, input))) {
      return [];
    }

    // GEN-02: a scope of another generation keeps its files. Asked only once
    // there is work, so every other session's debug log stays as it is.
    if ((await otherGenerationScopes(cwd, { scopes: [scope] })).length > 0) {
      hookDebugLog(
        `agent grants of the ${scope} scope skipped: its state.json is of another generation`,
        "mcp",
      );
      return [];
    }

    const notices =
      (await rewriteUnderLock(locations, input)) ??
      (wait === undefined ? undefined : await rewriteOnceFree(locations, input, wait, LOCK_WAITS));
    if (notices !== undefined) {
      return notices;
    }

    hookDebugLog(`agent grants of the ${scope} scope skipped: its state lock is held`, "mcp");
    if (wait === undefined) {
      return [];
    }

    const agents = await outdatedAgents(locations, input);
    return agents.map((agent) => ({ kind: "agent-not-updated", scope, ...agent }));
  } catch (error: unknown) {
    hookDebugLog(`agent grants of the ${scope} scope skipped: ${errorMessage(error)}`, "mcp");
    return [];
  }
}

/** One run of the step over both scopes; never rejects. */
async function rewriteScopes(
  input: AgentGrantsStepInput,
  { env, memoryServersOf, relate = scopeRootsRelation }: AgentGrantsStepOptions,
  wait?: Wait,
): Promise<readonly AgentGrantsNotice[]> {
  if (isSubagentChild(env)) {
    return [];
  }

  try {
    const { mcpImplementation } = input.snapshot.softDeps;
    const facts = {
      active: mcpImplementation === "none" ? undefined : mcpImplementation,
      memoryServersOf,
      wait,
    };
    const cwd = input.ctx.cwd;
    if (!(await scopeRootsDistinct(cwd, relate))) {
      hookDebugLog(
        "agent grants skipped: this project's .pi folder is, or may be, the Pi agent folder",
        "mcp",
      );
      return [];
    }

    const user = await rewriteScope("user", cwd, facts);
    return input.ctx.isProjectTrusted()
      ? [...user, ...(await rewriteScope("project", cwd, facts))]
      : user;
  } catch (error: unknown) {
    hookDebugLog(`agent grants skipped: ${errorMessage(error)}`, "mcp");
    return [];
  }
}

/**
 * MGRT-01 / D-MB-03 / D-PO2-05 / D-PO5-04: brings the generated agent files in
 * line with the active MCP implementation, the servers without an entry, and the
 * option values of this load. It shows nothing. It returns the notices on the tools
 * that the files now leave out, for the run at the end of the load that follows.
 */
export async function agentGrantsStep(
  input: AgentGrantsStepInput,
  options: AgentGrantsStepOptions,
): Promise<readonly AgentGrantsNotice[]> {
  return rewriteScopes(input, options);
}

/**
 * D-PO5-04: the same step at the end of a load, after the load settled which
 * servers have an entry. It waits a moment for a held lock and then names each
 * agent whose file is still behind. Without pi-subagents no agent can start from
 * its file, so the run then neither waits nor names such an agent. It shows the
 * notices of both runs of the load.
 */
export async function agentGrantsAfterLoad(
  input: AgentGrantsStepInput,
  { wait = sleep, earlier = [], ...options }: AgentGrantsAfterLoadOptions,
): Promise<void> {
  const { piSubagentsLoaded } = input.snapshot.softDeps;
  const notices = await rewriteScopes(input, options, piSubagentsLoaded ? wait : undefined);
  try {
    notifyMcpConfigNotices(input.ctx, input.snapshot, [...earlier, ...notices]);
  } catch (error: unknown) {
    // NFR-2: the session can be gone, and then the load goes on.
    hookDebugLog(`notices about agents not shown: ${errorMessage(error)}`, "mcp");
  }
}
