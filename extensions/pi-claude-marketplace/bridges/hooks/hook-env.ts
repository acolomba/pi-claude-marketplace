// bridges/hooks/hook-env.ts
//
// HOOK-05 env construction + D-60-06 `_shared` CLAUDE_ENV_FILE, shared by the
// two dispatch lanes.
//
// WR-01: async-rewake re-dispatches the SAME handler declaration the sync lane
// spawned, so the two lanes' environments must be identical by construction.
// This leaf is the single builder both lanes call, so the agreement is
// structural rather than resting on a comment asking two copies to be kept
// in sync by hand.

import { mkdir } from "node:fs/promises";
import path from "node:path";

import {
  HOOK_VARIABLE_PREFIX,
  hookOptionVariableName,
  hookVariableRefusals,
} from "../../domain/user-config.ts";
import { assertPathInside, PathContainmentError } from "../../shared/path-safety.ts";
import { claudeSessionEnvFor } from "../../shared/session-env.ts";

import { inheritedHookEnv } from "./hook-credentials.ts";

import type { ClaudeEffort } from "../../domain/argument-substitution.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
import type { ClaudePluginVars } from "../../shared/vars.ts";
import type { RoutingEntry } from "./routing-state.ts";
import type { SpawnPlan } from "./spawn-helpers.ts";

const DEFAULT_HOOK_ENV_OPTIONS = Object.freeze({ plan: Object.freeze({}) });

/** The dispatch facts the env contract reads. */
export interface HookEnvContext {
  readonly cwd: string;
  /** The hook-facing session, which the session variables name (D-PG6-01). */
  readonly sessionId: string;
  /** Pi's own session, which names the env file (D-60-06, D-PG6-03). */
  readonly ownSessionId: string;
  /** The session's effort level, absent outside Claude's levels (D-PG6-10). */
  readonly effort?: { readonly level: ClaudeEffort };
}

/**
 * The three path values a hook handler sees: `CLAUDE_PLUGIN_ROOT`,
 * `CLAUDE_PLUGIN_DATA`, and `CLAUDE_PROJECT_DIR`. `prepareHookEnv` exports
 * them, and an exec-form handler gets them substituted into its `command` and
 * `args` (D-CF5-15, FG-19), so the environment and the arguments always agree.
 * It leaves `skillDir` unset, so `${CLAUDE_SKILL_DIR}` stays literal.
 * `CLAUDE_PLUGIN_DATA` is the plugin's one data folder,
 * `<dataRoot>/<marketplace>/<plugin>`, the folder its skills, commands,
 * agents and MCP servers get and uninstall removes (HOOKDATA-01). A skill's
 * hook gets no `CLAUDE_PLUGIN_DATA`, and `planSpawn` refuses one that names
 * it, so its `pluginData` is never used (D-RG10-03).
 */
export function hookPathVars(
  entry: RoutingEntry,
  transCtx: HookEnvContext,
  loc: ScopedLocations,
): ClaudePluginVars {
  return {
    pluginRoot: entry.resolvedSource,
    pluginData: path.join(loc.dataRoot, entry.marketplace, entry.pluginId),
    projectDir: transCtx.cwd,
  };
}

/**
 * Build the environment exported to a spawned hook handler.
 *
 * `CLAUDE_PLUGIN_ROOT` flows from `RoutingEntry.resolvedSource`, hydrated from
 * state.json at install and boot, so the upstream Claude Code
 * `${CLAUDE_PLUGIN_ROOT}/...` interpolation resolves to the real plugin source
 * on disk. For a git-source marketplace that path is inside
 * `<extensionRoot>/sources/...`; for a path source the user pointed at an
 * external directory deliberately, so no containment assertion is meaningful
 * on it. `CLAUDE_PLUGIN_DATA` IS contained, and asserted.
 *
 * HENV-01 / HENV-02 / D-91-02: the session env comes from the shared producer
 * and is spread AFTER the inherited environment, so the authoritative per-dispatch
 * snapshot wins over whatever was last written to the live `process.env`.
 * That ordering is the race-window safety property.
 *
 * D-CPL4-08 / PENF-03: the inherited environment comes without the token and
 * telemetry variables that Claude Code keeps from a hook. The filter reads
 * only `process.env`, so a value that the extension itself adds stays.
 *
 * SessionStart and FileChanged share a file under `_shared/` unless the hook
 * runs in PowerShell. Each child session uses its own ID for the file (D-PG6-03).
 *
 * HOOK-05: `CLAUDE_CODE_REMOTE` is intentionally NOT set. Pi runs locally, and
 * the documented absence is the upstream-parity contract.
 *
 * D-PG10-10: each option value of the entry, a saved value or else the
 * declared default, is exported as `CLAUDE_PLUGIN_OPTION_<KEY>`, after the
 * three path variables and before the lane's additions and the session env, so
 * no option can replace a lane marker or a session var. When two keys name one
 * variable, the saved key that is later in the user's file gives the value
 * (D-PO1-04).
 *
 * D-PO1-04: the variable of an option with no usable value is removed, also
 * when the user's shell exports it or another key with a value gives the same
 * name. A record whose options do not parse gives a hook no option variable at
 * all, whatever the shell exports.
 *
 * `extra` carries per-lane additions -- the async-rewake lane stamps its
 * dispatch marker through it. It is spread BEFORE the session env, so a lane
 * addition can never override a session var (D-91-02).
 *
 * HVAR-01, HVAR-02: every hook gets `CLAUDE_CODE_CHILD_SESSION=1`,
 * `CLAUDE_PID` (the pid of the Pi process that runs it), and `CLAUDE_EFFORT`,
 * as in Claude Code. They are set after the session env, so neither the live
 * environment nor a lane addition overrides them. `CLAUDE_EFFORT` is the
 * stdin `effort.level` with no mapping (D-PG6-10); only the content token maps
 * `off` and `minimal` to `low` (D-CF1-01). With no level, an inherited value
 * is removed. They live only in this object, never in `process.env`.
 *
 * D-RG1-01: `CLAUDE_CODE_SESSION_ATTENDED` is never set or removed here, so an
 * inherited value reaches the hook unchanged.
 *
 * D-RG10-03: a skill's hook gets no `CLAUDE_PLUGIN_DATA`, as in Claude Code:
 * an inherited or lane value is removed, and the data folder is not asked
 * for.
 */
export async function prepareHookEnv(
  entry: RoutingEntry,
  transCtx: HookEnvContext,
  loc: ScopedLocations,
  {
    plan,
    extra,
    platform = process.platform,
  }: {
    readonly plan: Pick<SpawnPlan, "powerShell">;
    readonly extra?: NodeJS.ProcessEnv | undefined;
    readonly platform?: NodeJS.Platform | undefined;
  } = DEFAULT_HOOK_ENV_OPTIONS,
): Promise<NodeJS.ProcessEnv> {
  const vars = hookPathVars(entry, transCtx, loc);
  const pluginData = await pluginDataOf(entry, vars, loc);

  const env: NodeJS.ProcessEnv = {
    ...inheritedHookEnv(process.env, platform),
    CLAUDE_PROJECT_DIR: vars.projectDir,
    CLAUDE_PLUGIN_ROOT: vars.pluginRoot,
    CLAUDE_PLUGIN_DATA: pluginData,
    ...Object.fromEntries(
      Array.from(entry.options.values, ([key, value]) => [hookOptionVariableName(key), value]),
    ),
    ...extra,
    // D-91-02: the session env spreads LAST so the authoritative per-dispatch
    // snapshot wins over both the live `process.env` and any per-lane `extra`.
    ...claudeSessionEnvFor(transCtx.sessionId),
    CLAUDE_CODE_CHILD_SESSION: "1",
    CLAUDE_PID: String(process.pid),
  };

  if (pluginData === undefined) {
    delete env.CLAUDE_PLUGIN_DATA;
  }

  removeUnusableOptions(env, entry);

  if (transCtx.effort === undefined) {
    delete env.CLAUDE_EFFORT;
  } else {
    env.CLAUDE_EFFORT = transCtx.effort.level;
  }

  // On Windows, a different spelling of the same name can win at spawn.
  for (const name of Object.keys(env)) {
    if ((platform === "win32" ? name.toUpperCase() : name) === "CLAUDE_ENV_FILE") {
      Reflect.deleteProperty(env, name);
    }
  }

  if (
    !plan.powerShell &&
    (entry.claudeEvent === "SessionStart" || entry.claudeEvent === "FileChanged")
  ) {
    env.CLAUDE_ENV_FILE = await sessionFile(loc, transCtx.ownSessionId, entry.claudeEvent);
  }

  return env;
}

async function sessionFile(
  loc: ScopedLocations,
  sessionId: string,
  event: "SessionStart" | "FileChanged",
): Promise<string> {
  const directory = path.join(loc.dataRoot, "_shared");
  const file = path.join(directory, `claude-env-${sessionId}.env`);
  if (/[/\\]/.test(sessionId)) {
    throw new PathContainmentError(directory, file, "CLAUDE_ENV_FILE");
  }

  await assertPathInside(loc.scopeRoot, file, "CLAUDE_ENV_FILE");
  // A hook installed after session start can be the first one in this scope.
  if (event === "FileChanged") {
    await mkdir(directory, { recursive: true });
  }

  return file;
}

// A variable of the user's shell must not stand in for an option without a
// usable value (D-PO1-04). A record whose options do not parse does not tell
// its keys, so there every option variable goes.
function removeUnusableOptions(env: NodeJS.ProcessEnv, entry: RoutingEntry): void {
  const names =
    entry.options.unreadable === true
      ? Object.keys(env).filter((name) => name.startsWith(HOOK_VARIABLE_PREFIX))
      : hookVariableRefusals(entry.options).map(hookOptionVariableName);
  for (const name of names) {
    Reflect.deleteProperty(env, name);
  }
}

// The plugin data folder that a plugin's own hook gets; a skill's hook gets
// none (D-RG10-03).
async function pluginDataOf(
  entry: RoutingEntry,
  vars: ClaudePluginVars,
  loc: ScopedLocations,
): Promise<string | undefined> {
  if (entry.origin.kind === "skill") {
    return undefined;
  }

  // The shared builder's name checks and containment guard this path, so a
  // hook can never name a folder outside the scope's data root.
  await loc.pluginDataDir(entry.marketplace, entry.pluginId);
  return vars.pluginData;
}
