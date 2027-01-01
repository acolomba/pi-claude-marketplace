/**
 * @fileoverview The per-scenario world.
 *
 * Every scenario gets a fresh world. The world holds what the steps of one
 * scenario share and reaches the worker's one headless Pi and its git host,
 * which `support/pi-process.ts` resets before every scenario. Whatever a step or
 * hook creates registers its release here, and the world runs those releases
 * in reverse order when the scenario ends. A passing scenario also fails
 * there when a row array or an MCP config notice of its last results went
 * uncompared, or when a reload or a new session reported a result whose
 * fields no step stated. The last results are those of the last `When` step: a
 * command, a reload, or a new session.
 *
 * A scenario that needs a model starts a profile Pi of its own (D-CF1-15):
 * the real extension plus the scripted model and the registry probe, in the
 * run's sandbox. It takes the place of the run's Pi until the scenario's
 * release stops it, so the run's shared Pi never gets a model. The world keeps
 * the last model turn, and a second turn fails when no step compared the
 * first. Every profile Pi is checked at start against the MCP implementation
 * its launch implies (DUAL-02), and a restart step replaces it with another
 * in the same sandbox.
 */

// fallow-ignore-file unused-class-member -- cucumber calls each step function with the scenario world as `this`, and fallow does not credit a member use through `this` outside the class body.

import assert from "node:assert/strict";
import {
  lstat,
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  After,
  type ITestCaseHookParameter,
  setDefaultTimeout,
  setWorldConstructor,
  Status,
  World,
} from "@cucumber/cucumber";

import { isInPeerCache, inLoadOrder, resolveCompanion } from "../lib/companions.ts";
import { GITHUB_REDIRECT_EXTENSION } from "../lib/github-redirect/extension.ts";
import { openHookGate, stopHookScripts } from "../lib/hook-files.ts";
import {
  adapterCredentialStoreEnvironment,
  classifyMcpImplementation,
  expectedMcpImplementation,
  parseMcpProfile,
  readBuiltinTurnedOff,
  removeAdapterOnboardingSeed,
  writeAdapterOnboardingSeed,
  turnOffBuiltinMcp,
  turnOnBuiltinMcp,
  waitForAdapterOnboarding,
} from "../lib/mcp-implementation.ts";
import { npmConfigText, NpmRegistry } from "../lib/npm-registry.ts";
import { readSession } from "../lib/pi-commands.ts";
import {
  PI_LAUNCH_ENVIRONMENT_EXTENSION,
  readAppliedLaunchEnvironments,
  writeLaunchEnvironment,
} from "../lib/pi-launch-environment.ts";
import { PiProcess } from "../lib/pi-process.ts";
import { REGISTRY_PROBE_EXTENSION } from "../lib/pi-registry-probe/snapshot.ts";
import { listedCommands } from "../lib/pi-rpc.ts";
import { PiTuiSession } from "../lib/pi-tui.ts";
import { rowArrays } from "../lib/result-rows.ts";
import { latestSessionFile, sessionsFolder } from "../lib/saved-sessions.ts";
import {
  extraModelsPath,
  reasoningModelPath,
  secondProviderPath,
} from "../lib/scripted-model/extension.ts";
import { readModelCalls, readModelScript } from "../lib/scripted-model/script.ts";
import { SILENT_MCP_ADAPTER_EXTENSION } from "../lib/silent-mcp-adapter.ts";
import { assertStandInsStopped, harnessDirectory } from "../lib/turn-records.ts";

import { currentRun, DEFAULT_COMPILE_CACHE } from "./pi-process.ts";

import type { CompanionName } from "../lib/companions.ts";
import type { GitPluginRepository } from "../lib/git-plugin.ts";
import type { HookGate } from "../lib/hook-files.ts";
import type { HttpHookServer } from "../lib/http-hook-server.ts";
import type {
  GitHostRequestHeaders,
  GitHostTraffic,
  HttpsGitHost,
  RequestWindow,
} from "../lib/https-git-host/server.ts";
import type { McpImplementation, McpProfile } from "../lib/mcp-implementation.ts";
import type { NpmRegistryRequest } from "../lib/npm-registry.ts";
import type { NotificationPayload, OfferedSkill, SessionReport } from "../lib/pi-commands.ts";
import type { OneShotOutput } from "../lib/pi-one-shot.ts";
import type { RpcGitEnvironment, RpcRecord, RpcRequest, RpcSandbox } from "../lib/pi-process.ts";
import type { RegistrySnapshot } from "../lib/pi-registry-probe/snapshot.ts";
import type { PiSessionLaunch, RpcProfileEnvironment } from "../lib/pi-rpc.ts";
import type { PiTuiOptions } from "../lib/pi-tui.ts";
import type { PluginCompletion } from "../lib/plugin-completions.ts";
import type { PublicationSites, PublishedMarketplace } from "../lib/published-marketplace.ts";
import type { RealChildSavedOption } from "../lib/real-subagent-child.ts";
import type { RunTokens } from "../lib/run-tokens.ts";
import type { ScriptedExtraModel, SecondProvider } from "../lib/scripted-model/extension.ts";
import type { ScriptStep } from "../lib/scripted-model/script.ts";
import type { SshGitHost } from "../lib/ssh-git-host/host.ts";
import type { SshLaunchRecord } from "../lib/ssh-git-host/launch.ts";

// Starting Pi takes most of a second and a command a tenth of that; the
// margin covers a loaded CI runner.
const STEP_TIMEOUT_MS = 30_000;

setDefaultTimeout(STEP_TIMEOUT_MS);

/**
 * The timeout of a step that starts a profile Pi. Each worker compiles the
 * real extension, the scripted model, the registry probe, and the companions
 * through a cold jiti cache on its first profile Pi: 13 to 20 seconds on an
 * idle machine, and 27 seconds or more when the parallel workers start their
 * profile Pis at once on a loaded runner. A Pi that never answers still fails
 * the step.
 */
export const PROFILE_PI_START_TIMEOUT_MS = 90_000;

// pi-mcp-adapter writes its onboarding file within a second of its
// `session_start`; the margin covers a loaded CI runner.
const ADAPTER_ONBOARDING_TIMEOUT_MS = 10_000;

// The scripted model, which every profile Pi loads right after the real extension.
const SCRIPTED_MODEL_EXTENSION = fileURLToPath(
  new URL("../lib/scripted-model/extension.ts", import.meta.url),
);

// The child entry of this extension, which only a fork's child loads (D-RG6-04).
const FORK_CHILD_ENTRY = path.join(
  fileURLToPath(new URL("../..", import.meta.url)),
  "extensions",
  "pi-claude-marketplace",
  "fork-child.ts",
);

// The profile Pi selects the scripted model over RPC; a terminal Pi selects it
// on its command line.
const SCRIPTED_MODEL_ARGUMENTS = ["--provider", "faux", "--model", "faux-1"];

// D-CF2-12: with the scripted model selected, a terminal Pi never prints its
// default readiness text. Pi lists its loaded resources, ending with
// `[Extensions]`, only after the extensions' `session_start` handlers ran and
// its autocomplete was set up, so a completion exists before the first
// keystroke.
const SCRIPTED_TUI_READY_TEXT = "[Extensions]";

/**
 * How long a terminal Pi with the scripted model gets to become ready. The
 * profile Pi already compiled every extension into the shared jiti cache, so
 * it starts in seconds; a minute covers a slow worker.
 */
export const SCRIPTED_TUI_READY_MS = 60_000;

/** The bytes of a scope's base config and installation record. */
export interface ScopeBytes {
  readonly config: Buffer;
  readonly state: Buffer;
}

/**
 * The bytes of each config a scope can hold, by file name, base config first;
 * `undefined` stands for a file that does not exist.
 */
export type ConfigBytes = readonly (readonly [string, Buffer | undefined])[];

/**
 * Every entry under a scope's root, in path order: a directory as its path and
 * a trailing `/`, a file beside its bytes in base64, a link beside its target.
 */
export type ScopeFiles = readonly (readonly [string, string])[];

/**
 * What a reset must rebuild in a scope, each list sorted (RST-05, RST-06): the
 * marketplace names of `state.json`, each plugin record as `<id> enabled
 * <value>`, the text of `claude-plugins.json` or `undefined` when it does not
 * exist, each entry under the extension's `resources/` and `hooks/` folders as
 * its path (a directory with a trailing `/`) and a file beside its bytes in
 * base64, the file names of the `agents/` folder and of the saved workflows
 * directory, and the server names of `mcp-adapter.json`.
 */
export interface ScopeInventory {
  readonly marketplaces: readonly string[];
  readonly plugins: readonly string[];
  readonly config: string | undefined;
  readonly artifacts: readonly string[];
  readonly agents: readonly string[];
  readonly workflows: readonly string[];
  readonly adapterServers: readonly string[];
}

/**
 * What a scenario's profile Pi loads and trusts (D-CF1-15). It loads
 * `leadingExtensions` in order, then always the real extension, the scripted
 * model, and the registry probe, then `companions` in the fixed order
 * pi-subagents, pi-mcp-adapter, pi-dynamic-workflows (HAR-01), then
 * `extraExtensions` in order. It trusts the sandbox project unless `trust` is
 * `untrusted`, which saves no decision (D-CF1-07), or `refused`, which saves
 * `false` for the project as Pi's "Do not trust" option does (D-PG10-17).
 */
export interface PiProfile {
  readonly companions: readonly CompanionName[];
  readonly extraExtensions?: readonly string[];
  /**
   * Extensions the profile Pi loads before the real extension, so Pi runs
   * their handlers of an event before the extension's. Such an extension
   * stands in for another Pi extension that a user loads first.
   */
  readonly leadingExtensions?: readonly string[];
  readonly trust?: "trusted" | "untrusted" | "refused";
  /**
   * The profile Pi's spawn environment carries `PI_SUBAGENT_CHILD=1`, as
   * pi-subagents' runner sets it before any extension of a background child
   * loads, so the product's child gates and pi-subagents both see a real
   * child (D-BG-10, D-MB-12).
   */
  readonly subagentChild?: true;
  /**
   * The raw value of `PI_CLAUDE_MARKETPLACE_RUN_SETTINGS` in the profile Pi's
   * spawn environment: the tool limits a background child inherits from the
   * run that started it, or a value it cannot read (D-RG5-07).
   */
  readonly runSettingsVariable?: string;
  /**
   * The raw value of `PI_SUBAGENT_EXTENSION_BINDINGS` in the profile Pi's
   * spawn environment: the extension bindings that pi-subagents writes into
   * a child of a launch that carries them (D-RG6-04).
   */
  readonly extensionBindings?: string;
  /**
   * The profile Pi loads this extension's child entry, `fork-child.ts`, in
   * place of the real extension, as a background fork's child does when the
   * user loads the extension only with Pi's `--extension` flag (D-RG6-04).
   */
  readonly forkChildEntryOnly?: true;
  /**
   * The profile Pi starts with the run's git environment minus
   * `PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL`, and a terminal session the
   * scenario starts afterwards gets the same environment and loads the same
   * `extraExtensions` (D-BG-01). `usePiWithProfile()` refuses it when
   * `extraExtensions` lacks the GitHub redirect, or when `httpsProxy` names no
   * CONNECT proxy, because such a Pi or its system git would reach GitHub's
   * real address with nothing to keep its requests on this machine
   * (SG-HRN-01).
   * It also refuses it with `leadingExtensions`, which the terminal
   * session cannot load ahead of the real extension.
   */
  readonly withoutGitHubBaseOverride?: true;
  /**
   * The `https_proxy` of a profile Pi without the GitHub base override and of
   * its terminal session: the harness CONNECT proxy that keeps every system
   * git request of that Pi on this machine (D-BG-01). `usePiWithProfile()`
   * refuses it on a profile that keeps the override.
   */
  readonly httpsProxy?: string;
  /**
   * Upstream's transport variables of a profile Pi without the GitHub base
   * override and of its terminal session (D-SG-24). The run's shared Pi
   * never sets them. `usePiWithProfile()` refuses them on a profile that
   * keeps the override, whose GitHub clones never probe.
   */
  readonly variables?: ProfilePiVariables;
  /**
   * The profile Pi saves its session in the sandbox's sessions folder instead
   * of starting with `--no-session`, so a restart can start a new session or
   * continue, open, or fork a saved one (D-PG6-16). The scenario's release
   * removes that folder.
   */
  readonly session?: "saved";
  /**
   * The scripted model registers its models as ones that reason, so Pi keeps
   * the thinking level a scenario sets. Without it Pi holds the level at
   * `off`, and no existing table gains an `effort` column (D-PG6-24). The
   * profile writes the scripted model's file into the harness directory
   * before Pi starts, and the scenario's release removes it.
   */
  readonly reasoningModel?: true;
  /**
   * The models the scripted model registers after `faux-1`, so a scenario can
   * switch the model to one of them (HEVT-01). A model is an id, an id with a
   * prompt cache and prices (D-RG3-03), or an id with a thinking level map
   * (D-RG5-02). The profile writes the scripted
   * model's file into the harness directory before Pi starts, and the
   * scenario's release removes it.
   */
  readonly models?: readonly ScriptedExtraModel[];
  /**
   * A provider that the scripted model registers beside `faux`, and the
   * models it offers. One with a key plays the same script (D-CPL4-02). The
   * key of one without a key names a variable the sandbox never sets, so Pi
   * lists its models and counts it as a provider without a key (D-RG7-03).
   * The profile writes the scripted model's file into the
   * harness directory before Pi starts, and the scenario's release removes
   * it.
   */
  readonly secondProvider?: SecondProvider;
  /**
   * A directory under the sandbox project that the profile Pi runs in, so its
   * working directory has a name the scenario chooses. It is one path
   * segment, which keeps it inside the sandbox; `usePiWithProfile()` creates
   * it, fails when it already exists, and the scenario's release removes it.
   * The harness directory, the trust decision, and the built-in MCP setting
   * stay those of the sandbox project.
   */
  readonly workingSubdirectory?: string;
  /**
   * The tool names the profile Pi starts with as its tool allowlist, which it
   * passes as `--tools` joined by commas. Pi then lists only those tools
   * (D-RG4-01).
   */
  readonly toolAllowlist?: readonly string[];
  /**
   * The profile Pi's agent folder is this project's `.pi` folder, made when it
   * is missing, so both scope roots are one folder (D-SI-01). The trust
   * decision, the built-in MCP check, and the run tokens use that folder.
   */
  readonly agentFolder?: "this project's .pi folder";
  /**
   * Leaves PI_CODING_AGENT_DIR out of the profile Pi's environment, so Pi
   * derives its agent folder and its workflow folder from the sandbox home
   * (D-SI-02).
   */
  readonly agentDirVariable?: "unset";
}

/**
 * How a restart step changes the launch of the scenario's profile Pi:
 * `without-adapter` removes pi-mcp-adapter from its companions, and
 * `with-adapter` adds it; `builtin-on` removes `-builtin:mcp` from the user's
 * Pi settings and keeps the companions; `no-mcp` removes pi-mcp-adapter and
 * starts Pi with `--no-mcp`; `after-crash` starts the same launch again after
 * `crashPi()` killed the profile Pi (ASYNC-04), and `continue-after-crash`
 * starts it with `--continue` after that kill (FMRUN-03); `new-session` starts it again
 * in a new saved session, `continue-session` with `--continue`, and
 * `open-session` and `fork-session` with `--session` and `--fork` on the
 * newest session file of the sandbox's sessions folder (D-PG6-16);
 * `continue-session-keeping-model` continues as `continue-session` does and
 * keeps the model Pi restored for the session, where every other start
 * selects `faux-1` (D-RG3-04); `continue-after-crash-keeping-model` continues
 * as `continue-after-crash` does and keeps that model too (D-RG7-04).
 */
export type PiRestart =
  | "without-adapter"
  | "with-adapter"
  | "builtin-on"
  | "no-mcp"
  | "after-crash"
  | "continue-after-crash"
  | "continue-after-crash-keeping-model"
  | "new-session"
  | "continue-session"
  | "continue-session-keeping-model"
  | "open-session"
  | "fork-session";

/** What a one-shot Pi in the run's sandbox starts with (D-BG-09). */
export interface OneShotPiLaunch {
  readonly sandbox: RpcSandbox;
  readonly git: RpcGitEnvironment;
  readonly environment: RpcProfileEnvironment;
  /**
   * The GitHub redirect, when the scenario's profile Pi runs without the
   * GitHub base override, so the one-shot Pi keeps its requests on this
   * machine too (D-BG-01); otherwise none.
   */
  readonly extensions: readonly string[];
  /** Remembers the one-shot Pi's process id as one this scenario started. */
  readonly onPiStarted: (pid: number | undefined) => void;
}

// The restarts that follow `crashPi()`.
const CRASH_RESTARTS: ReadonlySet<PiRestart> = new Set([
  "after-crash",
  "continue-after-crash",
  "continue-after-crash-keeping-model",
]);

// The restarts whose new session holds the entries of the stopped Pi's session.
const SESSION_KEEPING_RESTARTS: ReadonlySet<PiRestart> = new Set([
  "continue-session",
  "continue-session-keeping-model",
  "open-session",
  "fork-session",
]);

// The variables a scenario's own Pi may add to the run's git environment, one
// at a time: the background update delay (D-PL8-09), upstream's git timeout
// and keep variables (D-SG-13, D-SG-15), the debug log switch (OBS-01), and
// the user's git transport list (D-SG-38).
type ScenarioPiVariables = Pick<
  RpcGitEnvironment,
  | "PI_CLAUDE_MARKETPLACE_AUTOUPDATE_DELAY_MS"
  | "CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS"
  | "CLAUDE_CODE_PLUGIN_KEEP_MARKETPLACE_ON_FAILURE"
  | "PI_CLAUDE_MARKETPLACE_DEBUG"
  | "GIT_ALLOW_PROTOCOL"
>;

/**
 * The variables a profile Pi without the GitHub base override may add to the
 * run's git environment: upstream's switch to https and its remote-session
 * marker (D-SG-24), the user's ssh command or program (D-SG-18), and the
 * token variables a user's shell may hold, which the product never reads
 * (SG-AUTH-01).
 */
export type ProfilePiVariables = Pick<
  RpcGitEnvironment,
  | "CLAUDE_CODE_PLUGIN_PREFER_HTTPS"
  | "CLAUDE_CODE_REMOTE"
  | "GIT_SSH_COMMAND"
  | "GIT_SSH"
  | "GITHUB_TOKEN"
  | "GH_TOKEN"
>;

/**
 * Where `usePiWithAgentDirectory()` puts the agent folder of the scenario's
 * Pi: this project's `.pi` folder, so both scope roots are one folder
 * (D-SI-01), a symbolic link in the sandbox home to that folder, or that
 * folder under a symbolic link in the sandbox home to the project folder
 * before the folder exists, so they are one folder under two spellings
 * (ISO-02), the run's own agent folder, so they are two again, or a folder
 * in the project folder beside its `.pi` folder, spelled relative to the
 * project folder, where Pi runs, so they are two under a spelling Pi takes
 * as it is (D-SI-01).
 */
export type AgentFolderSpelling =
  | "this project's .pi folder"
  | "a symbolic link to this project's .pi folder"
  | "this project's .pi folder through a linked parent folder"
  | "its own agent folder"
  | "a relative path inside this project, outside its .pi folder";

// The agent folder a spelling gives Pi, and the spelling Pi gets instead of
// the resolved folder, if any.
interface SpelledAgentFolder {
  readonly agentDir: string;
  readonly keptSpelling: string | undefined;
}

// Makes the folders and links of a spelling and returns its agent folder.
// Each link lies in the sandbox home, which the next scenario's reset empties
// (HAR-05).
const AGENT_FOLDERS: Readonly<
  Record<AgentFolderSpelling, (sandbox: RpcSandbox) => Promise<SpelledAgentFolder>>
> = {
  "this project's .pi folder": async (sandbox) => {
    const agentDir = path.join(sandbox.cwd, ".pi");
    await mkdir(agentDir, { recursive: true });
    return { agentDir, keptSpelling: undefined };
  },
  "a symbolic link to this project's .pi folder": async (sandbox) => {
    const target = path.join(sandbox.cwd, ".pi");
    const agentDir = path.join(sandbox.home, "agent-link");
    await mkdir(target, { recursive: true });
    await symlink(target, agentDir);
    assert.strictEqual(await realpath(agentDir), await realpath(target));
    return { agentDir, keptSpelling: agentDir };
  },
  "this project's .pi folder through a linked parent folder": async (sandbox) => {
    const parent = path.join(sandbox.home, "project-link");
    await symlink(sandbox.cwd, parent);
    const agentDir = path.join(parent, ".pi");
    await assert.rejects(lstat(agentDir), { code: "ENOENT" });
    return { agentDir, keptSpelling: agentDir };
  },
  "its own agent folder": async (sandbox) => {
    await mkdir(sandbox.agentDir, { recursive: true });
    return { agentDir: sandbox.agentDir, keptSpelling: undefined };
  },
  "a relative path inside this project, outside its .pi folder": async (sandbox) => {
    const keptSpelling = "pi-agent";
    const agentDir = path.join(sandbox.cwd, keptSpelling);
    await mkdir(agentDir);
    return { agentDir, keptSpelling };
  },
};

// What a profile Pi starts with: its profile, whether it starts with
// `--no-mcp`, its session flags, and whether it keeps the model Pi starts on
// instead of selecting `faux-1`.
interface ProfileLaunch extends Omit<PiProfile, "session"> {
  readonly noMcp?: true;
  readonly session?: PiSessionLaunch;
  readonly keepSessionModel?: true;
}

/**
 * One model turn: the prompt as sent, the disposition Pi reported for it,
 * every record Pi printed from the prompt to `agent_settled`, in Pi's order,
 * and the lines each stand-in log in the harness directory gained during the
 * turn, by file name (HAR-03).
 */
export interface ModelTurn {
  readonly prompt: string;
  readonly disposition: string;
  readonly records: readonly RpcRecord[];
  readonly logs: ReadonlyMap<string, readonly unknown[]>;
}

export class ScenarioWorld extends World {
  results: readonly NotificationPayload[] | undefined = undefined;
  // What produced `results`: a command, or a session source, which is a new
  // session or a reload.
  resultsSource: "command" | "session" | undefined = undefined;
  // The non-empty row arrays of `results` that no step has compared yet, as
  // `<kind> <field>`. The steps that state a result's fields hide them, so a
  // row step must read them and then call `markRowsCompared()`.
  uncomparedRows: readonly string[] = [];
  // The MCP config notice results of `results` that no step has compared yet,
  // by kind. Only `the command reports these results:` states their fields,
  // and it calls `markNoticesCompared()`.
  uncomparedNotices: readonly string[] = [];
  // The results of the last reload or new session whose fields no step has
  // stated yet, by kind. A command is always followed by a field step, a
  // session is not, so a session payload without rows would otherwise pass
  // unseen. The steps that state the fields of every result call
  // `markResultsCompared()`.
  uncomparedSessionResults: readonly string[] = [];
  // The faults that a turn which runs a tool must hold, one record for each.
  // The `Given` that adds the source of a fault states them.
  expectedTurnFaults: readonly string[] = [];
  // A TUI message may produce background notices; its assertion compares the complete set.
  uncomparedTuiNotices = false;
  // Where the TUI output stood when the scenario sent its message, so a notice
  // step reads only what the message caused.
  tuiMessageMark: number | undefined = undefined;
  backgroundForegroundWaitMs: number | undefined = undefined;
  backgroundRequestWindow: RequestWindow | undefined = undefined;
  // The hooks table, header first, that a run of real pi-subagents children adds to its plugin's own.
  readonly limitedAgentCalls = new Map<string, number>();
  limitedForkRecords = "";
  readonly childRequestLimits: string[][] = [];
  nestedChildResults: readonly string[] = [];
  nestedChildTexts: readonly string[] = [];
  realChildExtraHooks: readonly (readonly string[])[] = [];
  // The option, with the user's saved value, that a run of a real fork gives its plugin.
  realChildSavedOption: RealChildSavedOption | undefined = undefined;
  // The scope bytes the config steps remembered, by scope.
  readonly rememberedScopeBytes = new Map<string, ScopeBytes>();
  // The installation record bytes the config steps remembered, by scope.
  readonly rememberedRecordBytes = new Map<string, Buffer>();
  // The bytes of both configs the config steps remembered, by scope, so a
  // command that rewrites the installation record can prove it wrote no config.
  readonly rememberedConfigBytes = new Map<string, ConfigBytes>();
  // The release of each state lock that a stand-in process holds, by scope.
  readonly heldStateLocks = new Map<string, () => Promise<void>>();
  // The entries of each scope tree the scope-state steps remembered, by scope.
  readonly rememberedScopeFiles = new Map<string, ScopeFiles>();
  // The bytes of the files in the project's saved workflows directory, by file.
  rememberedSavedWorkflows: ReadonlyMap<string, Buffer> | undefined = undefined;
  // What each scope held before a reset, which the reset must rebuild, by scope.
  readonly rememberedScopeInventories = new Map<string, ScopeInventory>();
  private readonly completionSets = new Map<string, readonly PluginCompletion[]>();
  private readonly uncomparedCompletionSets = new Set<string>();
  // Cucumber builds the world before any `Before()` hook, so the
  // `{scenario time}` window opens before any setup command runs (D-05).
  readonly startedAt = Date.now();
  skills: readonly OfferedSkill[] | undefined = undefined;
  // The git host's counts when the last `When` step started, so a request
  // step reads only that command's traffic. The `BeforeStep` hook in
  // `support/https-git-host.ts` sets it.
  requestWindow: RequestWindow | undefined = undefined;
  // What the last one-shot Pi in print mode left, which a print-mode `Then` reads.
  printModeRun: OneShotOutput | undefined = undefined;
  httpHookServer: HttpHookServer | undefined = undefined;
  // The npm registry this scenario started, which only a scenario that ships plugin packages needs.
  npmRegistry: NpmRegistry | undefined = undefined;
  // The npm registry's log length when the last `When` step started; `support/npm-registry.ts` sets it.
  npmRequestWindow: number | undefined = undefined;
  // The ssh stand-in's launch count when the last `When` step started; `support/ssh-git-host.ts` sets it.
  sshLaunchWindow: number | undefined = undefined;
  // The length of the stderr of the scenario's own Pi when the last `When`
  // step started, so a debug-log step reads only that command's lines;
  // `support/pi-debug-log.ts` sets it.
  debugLogWindow: number | undefined = undefined;
  // The line count of each log in the profile Pi's harness directory when the
  // last `When` step started; `support/github-redirect.ts` sets it.
  harnessLogWindow: ReadonlyMap<string, number> | undefined = undefined;
  private readonly published = new Map<string, PublishedMarketplace>();
  private readonly gitRepositories = new Map<string, GitPluginRepository>();
  private readonly marketplaceTags: Array<{ marketplace: string; tag: string; commit: string }> =
    [];
  private readonly errorMessages = new Map<string, string>();
  private readonly releases: Array<() => Promise<void> | void> = [];
  // A Pi this scenario started with an environment of its own; while set it
  // takes the place of the run's Pi.
  private scenarioPi: PiProcess | undefined = undefined;
  // The harness directory of this scenario's profile Pi, once one started.
  private profileHarnessDirectory: string | undefined = undefined;
  // The last report of the registry probe that a `When` step read from the
  // profile Pi: its tools and its slash commands (HAR-04).
  registrySnapshot: RegistrySnapshot | undefined = undefined;
  // What this scenario's profile Pi launched with, once one started; a restart
  // changes it.
  private profileLaunch: ProfileLaunch | undefined = undefined;
  // The hook gate of the running profile Pi, which a terminal Pi started
  // beside it shares; a restart opens a new one.
  private profileHookGate: HookGate | undefined = undefined;
  // Whether the scenario carries `@own-implementation`, so it chooses its own
  // MCP implementation; the `Before()` hook in `support/mcp-implementation.ts`
  // sets it.
  ownImplementation = false;
  private lastTurn: ModelTurn | undefined = undefined;
  // Whether a step has compared `lastTurn`; a scenario with no turn has nothing to compare.
  private lastTurnCompared = true;
  private tuiSession: PiTuiSession | undefined = undefined;
  private tuiEnvironment: RpcGitEnvironment | undefined = undefined;
  private readonly tuiVariables: Record<string, string> = {};
  // The extensions the TUI session loads before the scripted model's: the
  // `extraExtensions` of a profile Pi that runs without the GitHub base
  // override, so the terminal session keeps its requests local too (D-BG-01).
  private tuiExtensions: readonly string[] = [];

  /** Loads the worker's verified MCP peer and the public registry probe in a browser terminal. */
  async prepareBrowserTerminal(server: boolean): Promise<void> {
    const { sandbox } = currentRun();
    if (server) {
      await mkdir(harnessDirectory(sandbox.home), { recursive: true });
    }

    const options = await this.browserTerminalOptions(sandbox, server);
    this.tuiExtensions = options.extensions ?? [];
    Object.assign(this.tuiVariables, options.variables);
    this.browserArguments = options.arguments;
  }

  private browserArguments: readonly string[] | undefined;

  /** Builds the same terminal launch for the browser and the isolated typed command. */
  async browserTerminalOptions(sandbox: RpcSandbox, server: boolean): Promise<PiTuiOptions> {
    const run = currentRun();
    for (const entry of run.piProfile?.extensions ?? []) {
      assert.ok(isInPeerCache(entry));
    }

    const tmp = await this.prepareTemporaryDirectory();
    const temporary = path.join(sandbox.home, "tmp");
    if (sandbox.home !== run.sandbox.home) {
      await mkdir(temporary, { recursive: true });
      await symlink(path.join(tmp, "jiti"), path.join(temporary, "jiti"));
      if (run.adapterVersion !== undefined) {
        await writeAdapterOnboardingSeed(sandbox.agentDir, run.adapterVersion);
      }
    }

    return {
      sandbox,
      git: { ...run.piEnvironment, GIT_CONFIG_GLOBAL: path.join(sandbox.home, ".gitconfig") },
      variables: {
        TMPDIR: temporary,
        ...(run.adapterVersion === undefined ? {} : adapterCredentialStoreEnvironment()),
      },
      extensions: [
        REGISTRY_PROBE_EXTENSION,
        ...(run.piProfile?.extensions ?? []),
        ...(server ? [SCRIPTED_MODEL_EXTENSION] : []),
      ],
      ...(server
        ? { arguments: SCRIPTED_MODEL_ARGUMENTS, readyText: SCRIPTED_TUI_READY_TEXT }
        : {}),
    };
  }

  // The harness extensions that a step added to the TUI session, which it
  // loads after `tuiExtensions` and before the scripted model's.
  private readonly addedTuiExtensions: string[] = [];
  // Whether `crashPi()` killed the profile Pi and no restart has replaced it.
  private profilePiCrashed = false;
  private readonly startedPiPids = new Set<number>();
  // The agent folder of the scenario's Pi when `usePiWithAgentDirectory()`,
  // `usePiAtHome()`, `usePiWithAgentDirVariableUnset()`, or a profile's
  // `agentFolder` gave it one other than the run's; while set, it is the user
  // scope root.
  private piAgentDirectory: string | undefined = undefined;
  // The working folder of the scenario's Pi when `usePiAtHome()` or
  // `usePiWithAgentDirVariableUnset()` chose it; while set, its `.pi` folder
  // is the project scope root.
  private piWorkingDirectory: string | undefined = undefined;

  /**
   * The Pi the steps talk to: the one this scenario started with
   * `usePiWithGitHubBaseUrl()`, `usePiWithBackgroundUpdateDelay()`,
   * `usePiWithGitTimeout()`, `usePiWithKeptMarketplaceOnFailure()`,
   * `usePiWithDebugLog()`, `usePiWithGitTransports()`, or
   * `usePiWithProfile()`, or else the run's Pi,
   * which the `Before()` hook has reset for this scenario.
   */
  get pi(): PiProcess {
    return this.scenarioPi ?? currentRun().pi;
  }

  /** Remembers the process id of a Pi that this scenario started. */
  rememberStartedPi(pid: number | undefined): void {
    if (pid !== undefined) {
      this.startedPiPids.add(pid);
    }
  }

  /**
   * The process ids of the Pis this scenario started and of the run's Pi: the
   * values a hook run's `CLAUDE_PID` may hold (HVAR-01).
   */
  startedPis(): ReadonlySet<number> {
    const runPid = currentRun().pi.pid;
    return runPid === undefined ? this.startedPiPids : new Set([...this.startedPiPids, runPid]);
  }

  /**
   * Whether this scenario started a Pi of its own, so a step that reads what
   * only such a Pi can hold, such as the debug log, can refuse the run's Pi.
   */
  get ownPiStarted(): boolean {
    return this.scenarioPi !== undefined;
  }

  /**
   * The MCP implementation that the Pi the steps talk to runs now, read from
   * its command list by the extension's own rule (MSEL-01, DUAL-02).
   */
  async runningMcpImplementation(): Promise<McpImplementation> {
    const { response } = await this.pi.request({ type: "get_commands" });
    return classifyMcpImplementation(listedCommands(response));
  }

  /**
   * The cucumber profile of the run, which names the MCP implementation that
   * its shared Pi runs (DUAL-01). Fails on any other value of the world
   * parameter `mcpImplementation`.
   */
  get mcpProfile(): McpProfile {
    const parameters: unknown = this.parameters;
    const value =
      typeof parameters === "object" && parameters !== null && "mcpImplementation" in parameters
        ? parameters.mcpImplementation
        : undefined;
    return parseMcpProfile(value);
  }

  /** The directory the marketplace steps write local marketplaces into. */
  get marketplacesRoot(): string {
    return currentRun().marketplacesRoot;
  }

  /** The run's https git host, which the `Before()` hook has reset for this scenario. */
  get gitHost(): HttpsGitHost {
    return currentRun().gitHost;
  }

  /** The run's ssh stand-in, first on every Pi's PATH, which the `Before()` hook has reset. */
  get sshHost(): SshGitHost {
    return currentRun().sshHost;
  }

  /** Where the marketplace steps publish marketplaces of every source kind. */
  get publicationSites(): PublicationSites {
    return { marketplacesRoot: this.marketplacesRoot, gitHost: this.gitHost };
  }

  /**
   * Returns the root directory of `scope`, where its configs live:
   * the sandbox agent directory for `user`, and `.pi` under the sandbox
   * project for `project`.
   */
  scopeRoot(scope: string): string {
    const { sandbox } = this;
    switch (scope) {
      case "user":
        return sandbox.agentDir;
      case "project":
        return path.join(sandbox.cwd, ".pi");
      default:
        throw new Error(`unknown scope ${scope}; expected user or project`);
    }
  }

  /** The values the run tokens of this scenario stand for. */
  get tokens(): RunTokens {
    const run = currentRun();
    return {
      home: run.sandbox.home,
      projectDir: this.sandbox.cwd,
      agentDir: this.sandbox.agentDir,
      gitHost: run.gitHost.address,
      scenarioStartedAt: this.startedAt,
      revisions: this.revisionTokens("revision", (sha) => sha.slice(0, 12)),
      commits: this.revisionTokens("commit", (sha) => sha),
      errors: this.errorMessages,
    };
  }

  /**
   * Records `message`, the wording this Node gives a failing file call, as the
   * value of the error token `token`, such as `{mcp-adapter.json read error}`.
   * A step that sets up the failure reads the wording back by making the same
   * call, since Node majors word one errno differently. A second recording
   * must agree with the first.
   */
  recordErrorMessage(token: string, message: string): void {
    const recorded = this.errorMessages.get(token);
    if (recorded !== undefined) {
      assert.strictEqual(message, recorded, `${token} already stands for another message`);
    }

    this.errorMessages.set(token, message);
  }

  /**
   * Records that the marketplace `marketplace` tagged its commit `commit` as
   * `tag`. A result projects a commit to one token only, so a second tag on a
   * tagged commit, or a token that another token already names, is refused.
   */
  recordMarketplaceTag(marketplace: string, tag: string, commit: string): void {
    const token = `{${marketplace} revision ${tag}}`;
    const sharing = this.marketplaceTags.find((recorded) => recorded.commit === commit);
    assert.ok(
      sharing === undefined,
      `${token} would stand for the commit of {${sharing?.marketplace} revision ${sharing?.tag}}`,
    );
    assert.ok(
      !this.revisionTokens("revision", (sha) => sha).has(token),
      `${token} already stands for another commit`,
    );
    this.marketplaceTags.push({ marketplace, tag, commit });
  }

  // One `{<repository> <noun> <n>}` token per published revision, and one
  // `{<marketplace> <noun> <tag>}` token per marketplace tag, standing for
  // `value` of that commit.
  private revisionTokens(noun: string, value: (sha: string) => string): Map<string, string> {
    return new Map([
      ...[...this.gitRepositories.values()].flatMap((repository) =>
        repository.revisions.map((sha, index): [string, string] => [
          `{${repository.name} ${noun} ${index + 1}}`,
          value(sha),
        ]),
      ),
      ...this.marketplaceTags.map(({ marketplace, tag, commit }): [string, string] => [
        `{${marketplace} ${noun} ${tag}}`,
        value(commit),
      ]),
    ]);
  }

  /**
   * Keeps `results` as the last results, from `source`, after asserting that
   * a step compared the rows and MCP config notices of the previous ones, and
   * the fields of a previous session's results.
   */
  recordResults(results: readonly NotificationPayload[], source: "command" | "session"): void {
    assert.deepStrictEqual(
      this.uncomparedRows,
      [],
      "no step compared these rows of the previous results",
    );
    assert.deepStrictEqual(
      this.uncomparedNotices,
      [],
      "no step compared these MCP config notices of the previous results",
    );
    assert.deepStrictEqual(
      this.uncomparedSessionResults,
      [],
      "no step compared the fields of these results of the previous session",
    );
    this.results = results;
    this.resultsSource = source;
    this.uncomparedRows = rowArrays(results);
    this.uncomparedNotices = results
      .map((result) => result.kind)
      .filter((kind) => kind === "mcp-config-notices");
    this.uncomparedSessionResults =
      source === "session" ? results.map((result) => result.kind) : [];
  }

  /**
   * Returns the one result of the last command or session, which a `When`
   * step must have run. Fails when it emitted more or fewer than one payload
   * (DRV-01).
   */
  lastResult(): NotificationPayload {
    if (this.results === undefined) {
      throw new Error("no command or session has run in this scenario");
    }

    const [result, ...others] = this.results;
    if (result === undefined || others.length > 0) {
      assert.fail(`expected exactly one result, got ${JSON.stringify(this.results)}`);
    }

    return result;
  }

  /**
   * Returns every result of the last command or session in emission order,
   * which a `When` step must have run. The driver guarantees a command at
   * least one (DRV-01); a session may report none.
   */
  allResults(): readonly NotificationPayload[] {
    if (this.results === undefined) {
      throw new Error("no command or session has run in this scenario");
    }

    return this.results;
  }

  /** Returns every result of the last `When` step, failing unless it came from `source`. */
  resultsOf(source: "command" | "session"): readonly NotificationPayload[] {
    const results = this.allResults();
    if (this.resultsSource !== source) {
      assert.fail(`the last results came from a ${this.resultsSource}, not a ${source}`);
    }

    return results;
  }

  /**
   * Returns how many lines the harness log `log` held when the last `When`
   * step started, so a step reads only the lines that `When` added.
   */
  harnessLogLinesBeforeLastWhen(log: string): number {
    const window = this.harnessLogWindow;
    if (window === undefined) {
      throw new Error("no When step has run in this scenario");
    }

    return window.get(log) ?? 0;
  }

  /**
   * Returns the requests the git host received and the connections it
   * accepted since the last `When` step started.
   */
  requestsOfLastCommand(): GitHostTraffic {
    const window = this.requestWindow;
    if (window === undefined) {
      throw new Error("no command has run in this scenario");
    }

    return this.gitHost.requestsSince(window);
  }

  /**
   * Returns the path and the headers of each request the git host received
   * since the last `When` step started (SG-AUTH-01).
   */
  requestHeadersOfLastCommand(): readonly GitHostRequestHeaders[] {
    const window = this.requestWindow;
    if (window === undefined) {
      throw new Error("no command has run in this scenario");
    }

    return this.gitHost.requestHeadersSince(window);
  }

  /** Returns the launches of the ssh stand-in since the last `When` step started. */
  async sshLaunchesOfLastCommand(): Promise<SshLaunchRecord[]> {
    const window = this.sshLaunchWindow;
    if (window === undefined) {
      throw new Error("no command has run in this scenario");
    }

    return this.sshHost.launchesSince(window);
  }

  /**
   * Returns the npm registry of this scenario, starting it the first time.
   * Starting it writes the sandbox `.npmrc` that points npm at it, before any
   * plugin ships a package file, so no npm run reaches the public registry.
   * The scenario's releases remove the `.npmrc` and close the registry.
   */
  async useNpmRegistry(): Promise<NpmRegistry> {
    if (this.npmRegistry !== undefined) {
      return this.npmRegistry;
    }

    const registry = await NpmRegistry.start();
    this.onRelease(() => registry.close());
    this.npmRegistry = registry;
    const config = path.join(this.tokens.home, ".npmrc");
    const text = npmConfigText(registry);
    await writeFile(config, text, { flag: "wx" });
    this.onRelease(() => rm(config, { force: true }));
    assert.strictEqual(await readFile(config, "utf8"), text);
    return registry;
  }

  /** Returns the npm registry of this scenario, failing when no step started one. */
  requireNpmRegistry(): NpmRegistry {
    if (this.npmRegistry === undefined) {
      assert.fail("no step started the npm registry in this scenario");
    }

    return this.npmRegistry;
  }

  /** Returns the requests the npm registry received since the last `When` step started. */
  npmRequestsOfLastCommand(): readonly NpmRegistryRequest[] {
    const registry = this.requireNpmRegistry();
    const window = this.npmRequestWindow;
    if (window === undefined) {
      throw new Error("no command has run in this scenario");
    }

    return registry.requestsSince(window);
  }

  /**
   * Records that a row step compared the row arrays of the last results. This
   * is the one write a `Then` step makes to the world.
   */
  markRowsCompared(): void {
    this.uncomparedRows = [];
  }

  /**
   * Records that a step compared the fields of every result of the last
   * command, MCP config notices included.
   */
  markNoticesCompared(): void {
    this.uncomparedNotices = [];
  }

  /** Records that a step compared the fields of every result of the last `When` step. */
  markResultsCompared(): void {
    this.uncomparedSessionResults = [];
  }

  /** Records how this scenario published the marketplace `name`. */
  recordPublished(name: string, published: PublishedMarketplace): void {
    this.published.set(name, published);
  }

  /** Returns how this scenario published the marketplace `name`, if it did. */
  publishedMarketplace(name: string): PublishedMarketplace | undefined {
    return this.published.get(name);
  }

  /** Returns how this scenario published the marketplace `name`, failing when it did not. */
  requirePublished(name: string): PublishedMarketplace {
    const published = this.published.get(name);
    if (published === undefined) {
      assert.fail(`the marketplace ${name} is not published in this scenario`);
    }

    return published;
  }

  /**
   * Records the git plugin repository `repository` under its name, replacing an
   * earlier record. A revision token that a marketplace tag token already
   * names is refused, as `recordMarketplaceTag` refuses the other order.
   */
  recordGitRepository(repository: GitPluginRepository): void {
    const tagged = this.marketplaceTags.find(
      ({ marketplace, tag }) =>
        marketplace === repository.name &&
        repository.revisions.some((_sha, index) => tag === String(index + 1)),
    );
    assert.ok(
      tagged === undefined,
      `{${repository.name} revision ${tagged?.tag}} already stands for another commit`,
    );
    this.gitRepositories.set(repository.name, repository);
  }

  /** Returns the git plugin repository `name` this scenario published, if it did. */
  gitRepository(name: string): GitPluginRepository | undefined {
    return this.gitRepositories.get(name);
  }

  /** Returns the git plugin repository `name` this scenario published, failing when it did not. */
  requireGitRepository(name: string): GitPluginRepository {
    const repository = this.gitRepositories.get(name);
    if (repository === undefined) {
      assert.fail(`the git repository ${name} is not published in this scenario`);
    }

    return repository;
  }

  /**
   * Returns the one git plugin repository this scenario published that holds
   * the plugin `plugin` now, failing when none or more than one does.
   */
  gitRepositoryServing(plugin: string): GitPluginRepository {
    const serving = [...this.gitRepositories.values()].filter((repository) =>
      repository.plugins.some((candidate) => candidate.name === plugin),
    );
    const [repository, ...others] = serving;
    if (repository === undefined || others.length > 0) {
      assert.fail(
        `expected one git repository to hold the plugin ${plugin}, got ${JSON.stringify(serving.map((candidate) => candidate.name))}`,
      );
    }

    return repository;
  }

  /** Returns the skills after the last new session or reload, which a `When` step must have run. */
  sessionSkills(): readonly OfferedSkill[] {
    if (this.skills === undefined) {
      throw new Error("no new session or reload has run in this scenario");
    }

    return this.skills;
  }

  /**
   * Starts a second Pi with the run's HOME and agent directory in a new,
   * empty project directory, and returns what its first session offers and
   * reports. The run's Pi keeps its own working directory for its whole
   * life, so a session in another project needs a process of its own. This
   * one lives only until its session is read.
   */
  async startSessionInAnotherProject(): Promise<SessionReport> {
    const run = currentRun();
    const cwd = await mkdtemp(path.join(run.root, "other-project-"));
    this.onRelease(() => rm(cwd, { recursive: true, force: true }));
    const { home, agentDir } = run.sandbox;
    const pi = await PiProcess.start({ home, agentDir, cwd }, run.piEnvironment);
    this.rememberStartedPi(pi.pid);
    // Stopping a stopped Pi does nothing, so this only matters when reading
    // the session fails.
    this.onRelease(() => pi.stop());
    const report = await readSession(pi);
    await pi.stop();
    return report;
  }

  /**
   * Starts a second Pi with the run's sandbox and git environment, except that
   * the GitHub base override is `value`, and makes it the Pi the steps talk
   * to for the rest of the scenario. The run's Pi reads that variable once,
   * at start, so a scenario that needs another value needs a process of its
   * own. The run's Pi stays idle meanwhile, and the scenario's Pi stops with
   * the scenario.
   */
  async usePiWithGitHubBaseUrl(value: string): Promise<void> {
    await this.usePiWith({
      ...currentRun().piEnvironment,
      PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL: value,
    });
  }

  /**
   * Starts a second Pi as `usePiWithGitHubBaseUrl()` does, except that its
   * PATH is one empty directory that the scenario owns, so the extension finds
   * no git (SG-PRC-06). Pi itself starts from the absolute Node path, so it
   * needs nothing on PATH. The environment keeps its key set; only the value
   * of PATH changes. The scenario's release stops that Pi and then removes
   * the directory.
   */
  async usePiWithoutGit(): Promise<void> {
    const run = currentRun();
    const searchPath = await mkdtemp(path.join(run.root, "no-git-path-"));
    this.onRelease(() => rm(searchPath, { recursive: true, force: true }));
    await this.usePiWith({ ...run.piEnvironment, PATH: searchPath });
  }

  /**
   * Starts a second Pi as `usePiWithoutGit()` does, except that its one PATH
   * directory holds an executable `git`, a `/bin/sh` script that exits with
   * code 1 and prints nothing for every command. So every git command the
   * extension runs fails with no output, the class whose remedy points to the
   * debug log (D-SG-33, D-SG-34). The script runs nothing else. The
   * scenario's release stops that Pi and then removes the directory.
   */
  async usePiWithSilentGit(): Promise<void> {
    const run = currentRun();
    const searchPath = await mkdtemp(path.join(run.root, "silent-git-path-"));
    this.onRelease(() => rm(searchPath, { recursive: true, force: true }));
    await writeFile(path.join(searchPath, "git"), "#!/bin/sh\nexit 1\n", { mode: 0o755 });
    await this.usePiWith({ ...run.piEnvironment, PATH: searchPath });
  }

  /**
   * Starts a second Pi with the run's HOME, project, and git environment, as
   * `usePiWith()` does, whose agent folder is `spelling`, and makes it the Pi
   * the steps talk to. While it runs, that folder is the user scope root, for
   * the scope steps, the run tokens, and a terminal or one-shot Pi the
   * scenario starts later; the terminal environment an earlier step set stays
   * as it was. With `this project's .pi folder`, both scopes have one root
   * (D-SI-01), and Pi itself keeps its files in this project's `.pi` folder,
   * which the method makes when it is missing. With `a symbolic link to this
   * project's .pi folder`, Pi gets the link as its agent folder, unresolved
   * (ISO-02). With `this project's .pi folder through a linked parent
   * folder`, Pi gets that spelling, unresolved, while the folder does not
   * exist yet (ISO-02). With `its own agent folder`,
   * the Pi replaces the scenario's Pi, and the scopes have two roots again.
   * With `a relative path inside this project, outside its .pi folder`, Pi
   * gets a new folder beside that `.pi` folder, spelled relative to the
   * project folder, where it runs (D-SI-01).
   * Pi writes its own files while it starts, so the method reads the new
   * session, which it returns, and a step that remembers the scope's files
   * sees them. With `trust: "trusted"`, the agent folder records that the
   * user trusts the project, in Pi's format.
   */
  async usePiWithAgentDirectory(
    spelling: AgentFolderSpelling,
    options: { readonly trust?: "trusted" } = {},
  ): Promise<SessionReport> {
    const { sandbox, piEnvironment } = currentRun();
    const { agentDir, keptSpelling } = await AGENT_FOLDERS[spelling](sandbox);
    if (options.trust === "trusted") {
      await this.saveTrust(agentDir, true);
    }

    await this.usePiWith(piEnvironment, {
      ...sandbox,
      ...(keptSpelling === undefined
        ? { agentDir }
        : { agentDir: keptSpelling, keepAgentDirSpelling: true }),
    });
    this.piAgentDirectory = agentDir;
    this.piWorkingDirectory = undefined;
    return readSession(this.pi);
  }

  /**
   * Starts a second Pi with the run's HOME and git environment whose working
   * folder is the sandbox home and whose agent folder is Pi's default there,
   * `.pi/agent` under the home, which the method makes, and makes it the Pi
   * the steps talk to. So the project scope root, the home's `.pi` folder,
   * holds the user scope root, as for a user who starts Pi in the home
   * folder, and the two scopes stay distinct (ISO-06). While it runs, the
   * scope steps and the run tokens follow its folders. With `companions`, the
   * Pi is this scenario's profile Pi and loads them. The method returns the
   * new session it reads, so Pi has written its own files when it returns.
   */
  async usePiAtHome(
    options: { readonly companions?: readonly CompanionName[] } = {},
  ): Promise<SessionReport> {
    return this.usePiWithDefaultAgentFolder(currentRun().sandbox.home, options);
  }

  /**
   * Starts a second Pi as `usePiAtHome()` does, in the folder `where` names,
   * except that its environment leaves out PI_CODING_AGENT_DIR. Pi then
   * derives its agent folder, `.pi/agent` under the sandbox home, and its
   * workflow folder, `.pi/workflows` under that home, from HOME, as for a user
   * who never set the variable. At home, the user's saved workflow folder is
   * then the home project's, one folder for both scopes (WISO-01, D-SI-02);
   * in the sandbox project, the two are separate folders. `a second project
   * folder` is a new, empty folder under the sandbox home, which the method
   * makes and the next scenario's reset removes. With `trust: "refused"`, the
   * agent folder records `false` for that folder, as Pi's "Do not trust"
   * option does, so Pi does not trust the project. With `companions`, the Pi
   * is this scenario's profile Pi and loads them. The method returns the new
   * session it reads.
   */
  async usePiWithAgentDirVariableUnset(
    where: "home" | "project" | "a second project folder",
    options: {
      readonly trust?: "refused";
      readonly companions?: readonly CompanionName[];
    } = {},
  ): Promise<SessionReport> {
    const { sandbox } = currentRun();
    const secondProject = path.join(sandbox.home, "second-project");
    if (where === "a second project folder") {
      await mkdir(secondProject);
    }

    const cwd = {
      home: sandbox.home,
      project: sandbox.cwd,
      "a second project folder": secondProject,
    }[where];
    return this.usePiWithDefaultAgentFolder(cwd, { ...options, agentDirVariable: "unset" });
  }

  /**
   * Starts a second Pi as `usePiWithGitHubBaseUrl()` does, except that the
   * maximum delay of the background update is `value` (D-PL8-09) instead of
   * the GitHub base override. A Pi's environment is fixed when it starts, and
   * the run's Pi never sets that variable, so its background update keeps the
   * ten-minute maximum.
   */
  async usePiWithBackgroundUpdateDelay(value: string): Promise<void> {
    await this.usePiWithVariables({ PI_CLAUDE_MARKETPLACE_AUTOUPDATE_DELAY_MS: value });
  }

  /**
   * Starts a second Pi as `usePiWithBackgroundUpdateDelay()` does, except
   * that upstream's `CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS` is `value` (D-SG-13).
   * The run's Pi never sets that variable, so its git commands keep the
   * 120-second default, and no other scenario's Pi sees the value.
   */
  async usePiWithGitTimeout(value: string): Promise<void> {
    await this.usePiWithVariables({ CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS: value });
  }

  /**
   * Starts a second Pi as `usePiWithBackgroundUpdateDelay()` does, except
   * that upstream's `CLAUDE_CODE_PLUGIN_KEEP_MARKETPLACE_ON_FAILURE` is
   * `value` (D-SG-15). The run's Pi never sets that variable, so its update
   * of an unreachable marketplace fails, and no other scenario's Pi sees the
   * value.
   */
  async usePiWithKeptMarketplaceOnFailure(value: string): Promise<void> {
    await this.usePiWithVariables({ CLAUDE_CODE_PLUGIN_KEEP_MARKETPLACE_ON_FAILURE: value });
  }

  /**
   * Starts a second Pi as `usePiWithBackgroundUpdateDelay()` does, except
   * that `PI_CLAUDE_MARKETPLACE_DEBUG` is `value`, so the extension writes its
   * debug log to that Pi's stderr (OBS-01). The run's Pi never sets that
   * variable, so its stderr holds no debug line, and no other scenario's Pi
   * sees the value.
   */
  async usePiWithDebugLog(value: string): Promise<void> {
    await this.usePiWithVariables({ PI_CLAUDE_MARKETPLACE_DEBUG: value });
  }

  /**
   * Starts a second Pi as `usePiWithBackgroundUpdateDelay()` does, except
   * that git's `GIT_ALLOW_PROTOCOL` is `value`, the user's own list of the
   * transports git may use (D-SG-38). The run's Pi never sets that variable,
   * and no other scenario's Pi sees the value.
   */
  async usePiWithGitTransports(value: string): Promise<void> {
    await this.usePiWithVariables({ GIT_ALLOW_PROTOCOL: value });
  }

  /**
   * Starts this scenario's profile Pi (D-CF1-15) and makes it the Pi the
   * steps talk to until the scenario's release stops it with its process
   * group. A scenario that needs a model must not change the run's shared Pi,
   * which every other scenario reuses, so it gets a Pi of its own in the
   * run's sandbox, with the run's git environment. The profile Pi loads
   * `profile.leadingExtensions`, the real extension, the scripted model, the
   * registry probe (HAR-01), the companions the profile names, each from its
   * `pi.extensions` entry in the optional peer cache, and then
   * `profile.extraExtensions`. Its `TMPDIR` and its harness directory lie
   * inside the sandbox home, which the next scenario's `Before()` empties
   * (HAR-05). It trusts the sandbox
   * project through a `trust.json` entry, as Pi records a user's answer to
   * its trust prompt, unless the profile is untrusted (D-CF1-07) or refused
   * (D-PG10-17). It runs the
   * scripted model, with auto retry off, so a call past the script fails at
   * once. The start fails when the Pi does not run the MCP implementation its
   * launch implies (DUAL-02). One scenario starts at most one profile Pi; only
   * `restartPi()` replaces it. The harness directory may already exist, as
   * when a stand-in step wrote its log there before the start.
   */
  async usePiWithProfile(profile: PiProfile): Promise<void> {
    if (this.profileHarnessDirectory !== undefined) {
      throw new Error("a profile Pi already started in this scenario");
    }

    if (profile.withoutGitHubBaseOverride === true) {
      // SG-HRN-01: without the CONNECT proxy, the system git of a Pi
      // that has no base override would reach the real github.com.
      if (profile.httpsProxy === undefined) {
        throw new Error(
          "a profile Pi without the GitHub base override needs the harness CONNECT proxy as its https_proxy",
        );
      }

      this.keepTerminalSessionLocal(profile);
    } else if (profile.httpsProxy !== undefined) {
      throw new Error("only a profile Pi without the GitHub base override takes a proxy");
    } else if (profile.variables !== undefined) {
      throw new Error(
        "only a profile Pi without the GitHub base override takes upstream's transport variables",
      );
    }

    const harness = harnessDirectory(currentRun().sandbox.home);
    await mkdir(harness, { recursive: true });
    await this.prepareTemporaryDirectory();
    if (profile.agentFolder !== undefined) {
      const { agentDir } = await AGENT_FOLDERS[profile.agentFolder](currentRun().sandbox);
      this.piAgentDirectory = agentDir;
    }

    if (profile.trust !== "untrusted") {
      const { agentDir, cwd } = this.sandbox;
      await this.saveTrust(agentDir, profile.trust !== "refused", cwd);
    }

    if (profile.reasoningModel === true) {
      const marker = reasoningModelPath(harness);
      await writeFile(marker, "");
      this.onRelease(() => rm(marker, { force: true }));
    }

    if (profile.models !== undefined) {
      const file = extraModelsPath(harness);
      await writeFile(file, JSON.stringify(profile.models));
      this.onRelease(() => rm(file, { force: true }));
    }

    if (profile.secondProvider !== undefined) {
      const file = secondProviderPath(harness);
      await writeFile(file, JSON.stringify(profile.secondProvider));
      this.onRelease(() => rm(file, { force: true }));
    }

    if (profile.workingSubdirectory !== undefined) {
      await this.createWorkingSubdirectory(profile.workingSubdirectory);
    }

    this.profileHarnessDirectory = harness;
    const { session, ...launch } = profile;
    if (session === undefined) {
      await this.startProfilePi(launch);
      return;
    }

    const folder = sessionsFolder(this.tokens);
    this.onRelease(() => rm(folder, { recursive: true, force: true }));
    await this.startProfilePi({ ...launch, session: { kind: session } });
  }

  /**
   * Starts this scenario's profile Pi as `usePiWithProfile()` does, with no
   * companion and with `variables` in its environment, and asserts that Pi took
   * them. A variable is never set in this worker's own environment. The launch
   * file lies in the sandbox home, which the next scenario's `Before()`
   * empties, so no release removes it.
   */
  async usePiWithLaunchVariables(variables: Readonly<Record<string, string>>): Promise<void> {
    await writeLaunchEnvironment(this.tokens.home, variables);
    await this.usePiWithProfile({
      companions: [],
      extraExtensions: [PI_LAUNCH_ENVIRONMENT_EXTENSION],
    });
    assert.deepStrictEqual(await readAppliedLaunchEnvironments(this.profileHarness()), [variables]);
  }

  /**
   * Prepares `{home}/tmp` with its compile-cache link and returns what a
   * one-shot Pi in the run's sandbox starts with: the run's sandbox, the git
   * environment and the extensions that a terminal session of this scenario
   * gets, and that `TMPDIR` (D-BG-09). So a scenario whose profile Pi runs
   * without the GitHub base override gives its one-shot Pi the GitHub
   * redirect too, which keeps its requests on this machine (D-BG-01). A step
   * that starts a one-shot Pi, such as one in json or print mode, reads it
   * here, so no step module reaches the run's state.
   */
  async oneShotPiLaunch(): Promise<OneShotPiLaunch> {
    const { piEnvironment } = currentRun();
    const temporary = await this.prepareTemporaryDirectory();
    return {
      sandbox: this.sandbox,
      git: this.tuiEnvironment ?? piEnvironment,
      environment: { TMPDIR: temporary },
      extensions: this.tuiExtensions,
      onPiStarted: (pid) => {
        this.rememberStartedPi(pid);
      },
    };
  }

  /**
   * Kills this scenario's profile Pi as a Pi that dies does, leaving the rest
   * of its process group and its hook processes running (ASYNC-04). The
   * crashed Pi stays the Pi the
   * steps talk to until `restartPi("after-crash")` replaces it. Fails when no
   * profile Pi of this scenario is running.
   */
  async crashPi(): Promise<void> {
    if (this.profileLaunch === undefined || this.profilePiCrashed) {
      assert.fail("no profile Pi of this scenario is running");
    }

    await this.pi.crash();
    this.profilePiCrashed = true;
  }

  /**
   * Adds `-builtin:mcp` to the `extensions` of the sandbox user's Pi
   * settings, as pi-mcp-adapter or a user does, before any profile Pi starts,
   * since Pi reads its settings when it starts. Fails once a profile Pi has
   * started.
   */
  async turnOffBuiltinMcpBeforeStart(): Promise<void> {
    if (this.profileHarnessDirectory !== undefined) {
      throw new Error("a profile Pi already started in this scenario");
    }

    const { agentDir } = currentRun().sandbox;
    await turnOffBuiltinMcp(agentDir);
    this.onRelease(() => rm(path.join(agentDir, "settings.json"), { force: true }));
  }

  /**
   * Names the scripted model's `modelId` as the default model in the sandbox
   * user's Pi settings, beside any other setting there, before any profile Pi
   * starts, since Pi reads its settings when it starts (D-RG3-04). The
   * release removes the two settings it wrote, and the file when nothing else
   * is left. Fails once a profile Pi has started.
   */
  async nameDefaultModelBeforeStart(modelId: string): Promise<void> {
    await this.writeSettingsBeforeStart({ defaultProvider: "faux", defaultModel: modelId });
  }

  /**
   * Gives the scripted model's `modelId` the thinking level `level` in the
   * sandbox user's Pi settings, before any profile Pi starts, so Pi sets that
   * level when the session switches to the model (D-RG5-02). The release
   * removes the setting, and the file when nothing else is left. Fails once a
   * profile Pi has started.
   */
  async setModelThinkingLevelBeforeStart(modelId: string, level: string): Promise<void> {
    await this.writeSettingsBeforeStart({ modelThinkingLevels: { [`faux/${modelId}`]: level } });
  }

  // Writes `fields` into the sandbox user's Pi settings beside any other
  // setting there, and registers a release that removes them again.
  private async writeSettingsBeforeStart(fields: Readonly<Record<string, unknown>>): Promise<void> {
    if (this.profileHarnessDirectory !== undefined) {
      throw new Error("a profile Pi already started in this scenario");
    }

    const file = path.join(currentRun().sandbox.agentDir, "settings.json");
    const settings = await readSettingsObject(file);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, `${JSON.stringify({ ...settings, ...fields }, null, 2)}\n`);
    this.onRelease(async () => {
      const rest = Object.fromEntries(
        Object.entries(await readSettingsObject(file)).filter(
          ([key]) => !Object.hasOwn(fields, key),
        ),
      );
      await (Object.keys(rest).length === 0
        ? rm(file, { force: true })
        : writeFile(file, `${JSON.stringify(rest, null, 2)}\n`));
    });
  }

  /**
   * Saves the user's trust in the sandbox project, as Pi's trust prompt does.
   * Pi reads it when it starts, so it counts after the next `restartPi()`.
   * Fails when a decision is saved already.
   */
  async trustProject(): Promise<void> {
    await this.saveTrust(this.sandbox.agentDir, true);
  }

  /**
   * Stops this scenario's profile Pi, asserts that its stand-ins stopped, and
   * starts another with the launch that `restart` changes, in the same
   * sandbox, so the trust entry, the script, and the installed plugins stay.
   * When the stopped Pi loaded pi-mcp-adapter, it first waits until the
   * adapter's onboarding file records its version, so the `-builtin:mcp`
   * entry the adapter writes is on disk, as after a real removal. A
   * `builtin-on` restart removes that entry from the user's Pi settings
   * between the two Pis, as a user does (P1-DC-08). Returns what the new Pi's
   * first session offers and reports. Fails when no profile Pi started, or
   * when the new Pi does not run the MCP implementation its launch implies
   * (DUAL-02). A restart of `CRASH_RESTARTS` fails unless `crashPi()`
   * ran, and it skips the onboarding wait and the stand-in
   * check: the dead Pi's hook processes may outlive it until the new Pi's
   * load stops them, and the first profile Pi's release still checks its
   * stand-ins when the scenario ends (ASYNC-04). A session that a restart
   * continues, opens, or forks still holds the payloads of the stopped Pi's
   * session, so the report keeps only the payloads that follow them
   * (D-PG6-16). The dead Pi of a crash restart that continues the session
   * cannot name its payloads, so that report keeps them all.
   */
  async restartPi(restart: PiRestart): Promise<SessionReport> {
    const launch = this.profileLaunch;
    if (launch === undefined) {
      assert.fail("no profile Pi of this scenario is running");
    }

    // The session file is read before the stop, while it is the newest.
    const restarted = await restartedLaunch(launch, restart, sessionsFolder(this.tokens));
    const earlier = SESSION_KEEPING_RESTARTS.has(restart) ? await savedPayloads(this.pi) : [];
    if (CRASH_RESTARTS.has(restart)) {
      assert.strictEqual(this.profilePiCrashed, true, "no step crashed the profile Pi");
      this.profilePiCrashed = false;
    } else {
      await this.stopProfilePiForRestart(launch, restart);
    }

    await this.startProfilePi(restarted);
    const report = await readSession(this.pi);
    assert.deepStrictEqual(report.payloads.slice(0, earlier.length), earlier);
    return { ...report, payloads: report.payloads.slice(earlier.length) };
  }

  /** Whether a profile Pi started in this scenario, so a step that must precede it can refuse. */
  get profilePiStarted(): boolean {
    return this.profileHarnessDirectory !== undefined;
  }

  /**
   * Returns the harness directory of this scenario's profile Pi, where the
   * scripted model reads its script and the stand-ins keep their logs.
   * Fails when no profile Pi started.
   */
  profileHarness(): string {
    if (this.profileHarnessDirectory === undefined) {
      assert.fail("no step started a profile Pi in this scenario");
    }

    return this.profileHarnessDirectory;
  }

  /** Switches the profile Pi to the scripted model's model `modelId` over RPC. */
  async switchModel(modelId: string): Promise<void> {
    await this.expectSuccess({ type: "set_model", provider: "faux", modelId });
  }

  /** Switches the profile Pi to its next model over RPC. */
  async cycleModel(): Promise<void> {
    await this.expectSuccess({ type: "cycle_model" });
  }

  /**
   * Keeps `turn` as the last model turn, after asserting that a step compared
   * the previous one, so no turn goes unchecked.
   */
  recordTurn(turn: ModelTurn): void {
    assert.strictEqual(this.lastTurnCompared, true, "no step compared the previous model turn");
    this.lastTurn = turn;
    this.lastTurnCompared = false;
  }

  /** Returns the last model turn, failing when no step ran one. */
  requireTurn(): ModelTurn {
    if (this.lastTurn === undefined) {
      assert.fail("no model turn has run in this scenario");
    }

    return this.lastTurn;
  }

  /** Records that a step compared the last model turn. */
  markTurnCompared(): void {
    this.lastTurnCompared = true;
  }

  /** Whether a model turn ran that no step compared. */
  get lastTurnUncompared(): boolean {
    return !this.lastTurnCompared;
  }

  /**
   * Returns the steps of the model script that no model call took, in script
   * order, or none when no profile Pi started (D-CF1-17). A call past the
   * script takes no step.
   */
  async unusedScriptSteps(): Promise<readonly ScriptStep[]> {
    const harness = this.profileHarnessDirectory;
    if (harness === undefined) {
      return [];
    }

    const [script, calls] = await Promise.all([readModelScript(harness), readModelCalls(harness)]);
    return script.slice(calls.filter((call) => !call.overflow).length);
  }

  /**
   * Returns the model calls past the end of the script, by number, or none
   * when no profile Pi started. A turn's own check reads only its window, so
   * this catches a call that came after the last turn settled.
   */
  async callsPastScript(): Promise<readonly string[]> {
    const harness = this.profileHarnessDirectory;
    if (harness === undefined) {
      return [];
    }

    const calls = await readModelCalls(harness);
    return calls.filter((call) => call.overflow).map((call) => `call ${call.index + 1}`);
  }

  /** Adds a variable to the environment of the TUI session this scenario starts. */
  setTuiVariable(name: string, value: string): void {
    if (this.tuiSession !== undefined) {
      throw new Error("the TUI session already started in this scenario");
    }

    this.tuiVariables[name] = value;
  }

  /**
   * Adds a harness Pi extension that the TUI session this scenario starts
   * loads after the real extension, so its handlers run after the real
   * extension's.
   */
  addTuiExtension(file: string): void {
    if (this.tuiSession !== undefined) {
      throw new Error("the TUI session already started in this scenario");
    }

    this.addedTuiExtensions.push(file);
  }

  /**
   * Starts one contained production TUI and registers its release before
   * waiting for readiness. With `model` set to `scripted`, the TUI also loads
   * and selects the scripted model beside this scenario's profile Pi: it plays
   * the profile Pi's script from the same harness directory, and its `TMPDIR`
   * reuses the profile Pi's compile cache. That fails when no profile Pi
   * started. The TUI shares the hook gate of a running profile Pi, whose
   * release runs after the TUI's and so also stops the TUI's hook scripts. A
   * TUI with no profile Pi beside it runs no lifecycle hook script (D-BG-12).
   * With `columns`, the terminal is that wide instead of its default width.
   */
  async startTuiSession(
    model: "none" | "scripted" = "none",
    columns?: number,
  ): Promise<PiTuiSession> {
    if (this.tuiSession !== undefined) {
      throw new Error("a TUI session already started in this scenario");
    }

    const run = currentRun();
    const scripted = model === "scripted" ? this.scriptedModelTuiOptions() : {};
    const tui = await PiTuiSession.start({
      sandbox: this.sandbox,
      git: this.tuiEnvironment ?? run.piEnvironment,
      ...scripted,
      ...(this.browserArguments === undefined
        ? {}
        : { arguments: this.browserArguments, readyText: SCRIPTED_TUI_READY_TEXT }),
      variables: {
        ...(scripted.variables ?? this.tuiVariables),
        ...this.profileHookGate?.environment,
      },
      extensions: [
        ...this.tuiExtensions,
        ...this.addedTuiExtensions,
        ...(scripted.extensions ?? []),
      ],
      ...(columns === undefined ? {} : { columns }),
    });
    this.onRelease(() => tui.stop());
    this.tuiSession = tui;
    await tui.waitUntilReady(
      model === "scripted" || this.browserArguments ? SCRIPTED_TUI_READY_MS : undefined,
    );
    this.rememberStartedPi(tui.piPid);
    return tui;
  }

  /** Returns the contained TUI this scenario started, or nothing when none started. */
  startedTuiSession(): PiTuiSession | undefined {
    return this.tuiSession;
  }

  /** Returns the contained TUI this scenario started. */
  requireTuiSession(): PiTuiSession {
    if (this.tuiSession === undefined) {
      throw new Error("no TUI session started in this scenario");
    }

    return this.tuiSession;
  }

  /** Marks that a TUI message may have produced notices that a Then step must compare. */
  expectTuiNotices(): void {
    assert.strictEqual(this.uncomparedTuiNotices, false, "TUI notices are already uncompared");
    this.uncomparedTuiNotices = true;
  }

  /** Marks the complete TUI notice set compared. */
  markTuiNoticesCompared(): void {
    this.uncomparedTuiNotices = false;
  }

  /** Records the complete registered-provider completion set for `prefix`. */
  recordCompletions(prefix: string, completions: readonly PluginCompletion[]): void {
    assert.strictEqual(
      this.completionSets.has(prefix),
      false,
      `${prefix} completions already exist`,
    );
    this.completionSets.set(prefix, completions);
    this.uncomparedCompletionSets.add(prefix);
  }

  /** Returns the complete completion set recorded for `prefix`. */
  completionsFor(prefix: string): readonly PluginCompletion[] {
    const completions = this.completionSets.get(prefix);
    if (completions === undefined) {
      throw new Error(`no plugin completions were requested for ${prefix}`);
    }

    return completions;
  }

  /** Marks the completion set for `prefix` compared by a Then step. */
  markCompletionsCompared(prefix: string): void {
    assert.strictEqual(
      this.uncomparedCompletionSets.delete(prefix),
      true,
      `${prefix} completions were not awaiting comparison`,
    );
  }

  /** Returns every completion prefix still awaiting a complete-set comparison. */
  completionSetsAwaitingComparison(): readonly string[] {
    return [...this.uncomparedCompletionSets];
  }

  /** Registers `release` to run when the scenario ends, before anything registered earlier. */
  onRelease(release: () => Promise<void> | void): void {
    this.releases.push(release);
  }

  /** Runs every registered release, the most recent first, even when an earlier one fails. */
  async release(): Promise<void> {
    const errors: unknown[] = [];
    for (const release of this.releases.splice(0).reverse()) {
      try {
        await release();
      } catch (error: unknown) {
        errors.push(error);
      }
    }

    if (errors.length > 0) {
      throw new AggregateError(errors, "scenario releases failed");
    }
  }

  // Asserts that `request` succeeded on the Pi the steps talk to.
  private async expectSuccess(request: RpcRequest): Promise<void> {
    const { response } = await this.pi.request(request);
    assert.deepStrictEqual(
      { command: response.command, success: response.success },
      { command: request.type, success: true },
      JSON.stringify(response),
    );
  }

  // Writes the `trust.json` entry Pi saves when a user answers its trust
  // prompt for `project`, the sandbox project unless given, into the agent
  // folder `agentDir`, in Pi's format: sorted keys, two-space JSON, and a
  // trailing newline. Pi keys the entry by the project's realpath (D-CF1-07,
  // D-PG10-17).
  private async saveTrust(
    agentDir: string,
    trusted: boolean,
    project: string = currentRun().sandbox.cwd,
  ): Promise<void> {
    const file = path.join(agentDir, "trust.json");
    const text = `${JSON.stringify({ [await realpath(project)]: trusted }, null, 2)}\n`;
    await writeFile(file, text, { flag: "wx" });
    assert.strictEqual(await readFile(file, "utf8"), text);
  }

  // The run's sandbox, with the agent folder and the working folder of the
  // scenario's Pi when `usePiWithAgentDirectory()`, `usePiAtHome()`, or
  // `usePiWithAgentDirVariableUnset()` gave it others. It never leaves out
  // PI_CODING_AGENT_DIR, so a terminal or one-shot Pi gets the variable.
  private get sandbox(): RpcSandbox {
    const { sandbox } = currentRun();
    return {
      ...sandbox,
      agentDir: this.piAgentDirectory ?? sandbox.agentDir,
      cwd: this.piWorkingDirectory ?? sandbox.cwd,
    };
  }

  // Creates the profile's working subdirectory under the sandbox project. A
  // name of one path segment cannot leave the sandbox, and the non-recursive
  // mkdir fails on a directory an earlier scenario left behind.
  private async createWorkingSubdirectory(name: string): Promise<void> {
    if (name === "" || name === "." || name === ".." || /[/\\]/.test(name)) {
      throw new Error(`the working subdirectory ${JSON.stringify(name)} is not one path segment`);
    }

    const directory = path.join(currentRun().sandbox.cwd, name);
    await mkdir(directory);
    this.onRelease(() => rm(directory, { recursive: true, force: true }));
  }

  // What a TUI adds to run the scripted model: the model's extension, its
  // selection, the readiness text Pi then prints, and the temporary directory
  // of the profile Pi, whose harness the model reads.
  private scriptedModelTuiOptions(): Pick<
    PiTuiOptions,
    "variables" | "extensions" | "arguments" | "readyText"
  > {
    this.profileHarness();
    return {
      variables: { ...this.tuiVariables, TMPDIR: path.join(currentRun().sandbox.home, "tmp") },
      extensions: [SCRIPTED_MODEL_EXTENSION],
      arguments: SCRIPTED_MODEL_ARGUMENTS,
      readyText: SCRIPTED_TUI_READY_TEXT,
    };
  }

  // Gives a later TUI session the environment and extensions of a profile Pi
  // that runs without the GitHub base override, and refuses such a profile
  // when it does not load the GitHub redirect, the extension that keeps its
  // requests local (D-BG-01).
  private keepTerminalSessionLocal(profile: PiProfile): void {
    const extensions = profile.extraExtensions ?? [];
    if (!extensions.includes(GITHUB_REDIRECT_EXTENSION)) {
      throw new Error(
        "a profile Pi without the GitHub base override must load the GitHub redirect",
      );
    }

    // The terminal session loads its extensions after the real one, so it
    // could not load a leading extension where the profile Pi does.
    if (profile.leadingExtensions !== undefined) {
      throw new Error(
        "a profile Pi without the GitHub base override cannot load leading extensions",
      );
    }

    this.tuiEnvironment = profileGitEnvironment(profile);
    this.tuiExtensions = extensions;
  }

  // Creates `{home}/tmp` and its compile-cache link when they are absent, and
  // returns the directory. Pi compiles each TypeScript extension through
  // jiti, which caches the output under `$TMPDIR/jiti`. A cold cache costs ten
  // seconds or more per start, and `Before()` empties the sandbox home, so the
  // cache directory links to the one that the shared Pi has filled. It holds
  // compiled copies of repository and peer sources only, each with its hash.
  private async prepareTemporaryDirectory(): Promise<string> {
    const temporary = path.join(currentRun().sandbox.home, "tmp");
    const link = path.join(temporary, "jiti");
    await mkdir(temporary, { recursive: true });
    await mkdir(DEFAULT_COMPILE_CACHE, { recursive: true });
    const linked = await lstat(link).then(
      () => true,
      () => false,
    );
    if (!linked) {
      await symlink(DEFAULT_COMPILE_CACHE, link);
    }

    return temporary;
  }

  // Waits for pi-mcp-adapter's onboarding write when the profile Pi loaded
  // it, stops the profile Pi and its hook scripts, asserts that its
  // stand-ins stopped, and turns Pi's built-in MCP back on for a
  // `builtin-on` restart (P1-DC-08).
  private async stopProfilePiForRestart(launch: ProfileLaunch, restart: PiRestart): Promise<void> {
    const harness = this.profileHarness();
    const hookGate = this.profileHookGate;
    if (hookGate === undefined) {
      assert.fail("no profile Pi of this scenario opened a hook gate");
    }

    const { agentDir } = this.sandbox;
    if (launch.companions.includes("pi-mcp-adapter")) {
      const { version } = await resolveCompanion("pi-mcp-adapter");
      await waitForAdapterOnboarding(agentDir, version, ADAPTER_ONBOARDING_TIMEOUT_MS);
    }

    await this.pi.stop();
    await stopHookScripts(harness, hookGate, [this.scopeRoot("user"), this.scopeRoot("project")]);
    await assertStandInsStopped(harness);
    if (restart === "builtin-on") {
      await turnOnBuiltinMcp(agentDir);
    }
  }

  // Starts a Pi with the run's git environment plus `variables`, as
  // `usePiWith()` does, and gives a terminal session of the scenario the same
  // environment.
  private async usePiWithVariables(variables: ScenarioPiVariables): Promise<void> {
    const environment = {
      ...currentRun().piEnvironment,
      ...variables,
    } satisfies RpcGitEnvironment;
    this.tuiEnvironment = environment;
    await this.usePiWith(environment);
  }

  // Starts a Pi in `sandbox`, the run's by default, with `environment`, stops
  // it with the scenario, and makes it the Pi the steps talk to.
  private async usePiWith(
    environment: RpcGitEnvironment,
    sandbox: RpcSandbox = currentRun().sandbox,
  ): Promise<void> {
    const pi = await PiProcess.start(sandbox, environment);
    this.onRelease(() => pi.stop());
    this.rememberStartedPi(pi.pid);
    this.scenarioPi = pi;
  }

  // Starts a Pi in `cwd` whose agent folder is Pi's default, `.pi/agent` under
  // the sandbox home, which it makes, and returns the new session. With
  // `companions`, the Pi is a profile Pi that loads them.
  private async usePiWithDefaultAgentFolder(
    cwd: string,
    options: Pick<PiProfile, "agentDirVariable"> & {
      readonly trust?: "refused";
      readonly companions?: readonly CompanionName[];
    },
  ): Promise<SessionReport> {
    const { sandbox, piEnvironment } = currentRun();
    const { companions, ...launch } = options;
    const agentDir = path.join(sandbox.home, ".pi", "agent");
    await mkdir(agentDir, { recursive: true });
    this.piAgentDirectory = agentDir;
    this.piWorkingDirectory = cwd;
    if (companions !== undefined) {
      await this.usePiWithProfile({ ...launch, companions });
      return readSession(this.pi);
    }

    const { trust, ...variable } = launch;
    if (trust === "refused") {
      await this.saveTrust(agentDir, false, cwd);
    }

    await this.usePiWith(piEnvironment, { ...sandbox, agentDir, cwd, ...variable });
    return readSession(this.pi);
  }

  // Starts a profile Pi with `launch` in the sandbox that `usePiWithProfile()`
  // prepared, makes it the Pi the steps talk to, selects the scripted model,
  // and fails unless the Pi runs the MCP implementation that `launch` implies.
  private async startProfilePi(launch: ProfileLaunch): Promise<void> {
    const { sandbox } = this;
    const harness = harnessDirectory(sandbox.home);
    const adapterLoaded = launch.companions.includes("pi-mcp-adapter");
    if (adapterLoaded && this.ownImplementation) {
      // Without the harness seed, the adapter makes its real first-run write.
      const { version } = await resolveCompanion("pi-mcp-adapter");
      await removeAdapterOnboardingSeed(sandbox.agentDir, version);
    }

    const expected = expectedMcpImplementation({
      adapterLoaded: showsAdapter(launch),
      noMcp: launch.noMcp === true,
      builtinTurnedOff: await readBuiltinTurnedOff(sandbox.agentDir, sandbox.cwd),
    });
    const companions = await Promise.all(
      inLoadOrder(launch.companions).map((name) => resolveCompanion(name)),
    );
    const hookGate = await openHookGate(harness);
    const piSandbox = {
      ...sandbox,
      ...(launch.workingSubdirectory === undefined
        ? {}
        : { cwd: path.join(sandbox.cwd, launch.workingSubdirectory) }),
      ...(launch.agentDirVariable === undefined
        ? {}
        : { agentDirVariable: launch.agentDirVariable }),
    };
    const pi = await PiProcess.start(piSandbox, profileGitEnvironment(launch), {
      extensions: [
        SCRIPTED_MODEL_EXTENSION,
        REGISTRY_PROBE_EXTENSION,
        ...companions.map((companion) => companion.entry),
        ...(launch.extraExtensions ?? []),
      ],
      ...(launch.leadingExtensions === undefined
        ? {}
        : { leadingExtensions: launch.leadingExtensions }),
      ...(launch.forkChildEntryOnly === true ? { realExtension: FORK_CHILD_ENTRY } : {}),
      environment: {
        TMPDIR: path.join(sandbox.home, "tmp"),
        ...(launch.subagentChild === true ? { PI_SUBAGENT_CHILD: "1" } : {}),
        ...(launch.runSettingsVariable === undefined
          ? {}
          : { PI_CLAUDE_MARKETPLACE_RUN_SETTINGS: launch.runSettingsVariable }),
        ...(launch.extensionBindings === undefined
          ? {}
          : { PI_SUBAGENT_EXTENSION_BINDINGS: launch.extensionBindings }),
        ...hookGate.environment,
        ...(adapterLoaded ? adapterCredentialStoreEnvironment() : {}),
      },
      ...(launch.noMcp === true ? { noMcp: true } : {}),
      ...(launch.session === undefined ? {} : { session: launch.session }),
      ...(launch.toolAllowlist === undefined ? {} : { tools: launch.toolAllowlist }),
    });
    // HAR-05: the profile Pi stops first, so a stand-in that exits when its
    // stdin closes has exited before its pid file is checked. Pi starts each
    // hook in a process group of its own, which stopping Pi leaves running,
    // so the release stops each registered group and script apart, closing
    // the Pi's hook gate first so that no script of the stopped Pi escapes
    // (D-BG-12).
    this.onRelease(async () => {
      await pi.stop();
      await stopHookScripts(harness, hookGate, [this.scopeRoot("user"), this.scopeRoot("project")]);
      await assertStandInsStopped(harness);
    });
    this.rememberStartedPi(pi.pid);
    this.scenarioPi = pi;
    this.profileLaunch = launch;
    this.profileHookGate = hookGate;
    if (launch.keepSessionModel !== true) {
      await this.expectSuccess({ type: "set_model", provider: "faux", modelId: "faux-1" });
    }

    await this.expectSuccess({ type: "set_auto_retry", enabled: false });
    // Pi answers a request only after its startup, so the listing holds a
    // command that an extension registers late in startup.
    const actual = await this.runningMcpImplementation();
    assert.strictEqual(
      actual,
      expected,
      `the profile Pi runs the MCP implementation ${actual}, but its launch implies ${expected}`,
    );
  }
}

// Whether `launch` loads pi-mcp-adapter or its stand-in that answers no hook.
function showsAdapter({ companions, extraExtensions = [] }: ProfileLaunch): boolean {
  return (
    companions.includes("pi-mcp-adapter") || extraExtensions.includes(SILENT_MCP_ADAPTER_EXTENSION)
  );
}

// The settings object of the Pi settings file `file`, or none when the file
// does not exist.
async function readSettingsObject(file: string): Promise<Readonly<Record<string, unknown>>> {
  let text: string;
  try {
    text = await readFile(file, "utf8");
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return {};
    }

    throw error;
  }

  const settings: unknown = JSON.parse(text);
  assert.ok(
    typeof settings === "object" && settings !== null && !Array.isArray(settings),
    `${file} holds no settings object`,
  );
  return settings as Readonly<Record<string, unknown>>;
}

// The payloads of the session `pi` is in, when Pi saved its file. Pi writes a
// session's file only once it holds a prompt and a reply, so an unsaved
// session leaves nothing that a later start continues.
async function savedPayloads(pi: PiProcess): Promise<readonly NotificationPayload[]> {
  const { response } = await pi.request({ type: "get_state" });
  assert.strictEqual(response.success, true, JSON.stringify(response));
  const { sessionFile } = response.data as { readonly sessionFile?: string };
  const saved =
    sessionFile !== undefined &&
    (await lstat(sessionFile).then(
      () => true,
      () => false,
    ));
  return saved ? (await readSession(pi)).payloads : [];
}

// The run's git environment for a profile Pi, without the GitHub base
// override and with the profile's proxy and upstream variables when the
// profile asks for that (D-BG-01, D-SG-24).
function profileGitEnvironment(
  profile: Pick<PiProfile, "withoutGitHubBaseOverride" | "httpsProxy" | "variables">,
): RpcGitEnvironment {
  const { piEnvironment } = currentRun();
  if (profile.withoutGitHubBaseOverride !== true) {
    return piEnvironment;
  }

  const { PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL: _override, ...base } = piEnvironment;
  const environment = { ...base, ...profile.variables };
  return profile.httpsProxy === undefined
    ? environment
    : { ...environment, https_proxy: profile.httpsProxy, no_proxy: "127.0.0.1" };
}

// The launch of a profile Pi after `restart` changes `launch`. An open or a
// fork reads the newest session file of `sessions`.
async function restartedLaunch(
  launch: ProfileLaunch,
  restart: PiRestart,
  sessions: string,
): Promise<ProfileLaunch> {
  const withoutAdapter = launch.companions.filter((name) => name !== "pi-mcp-adapter");
  switch (restart) {
    case "without-adapter":
      return { ...launch, companions: withoutAdapter };
    case "with-adapter":
      return { ...launch, companions: [...withoutAdapter, "pi-mcp-adapter"] };
    case "builtin-on":
    case "after-crash":
      return launch;
    case "no-mcp":
      return { ...launch, companions: withoutAdapter, noMcp: true };
    case "new-session":
      return { ...launch, session: { kind: "saved" } };
    case "continue-session":
    case "continue-after-crash":
      return { ...launch, session: { kind: "continue" } };
    case "continue-session-keeping-model":
    case "continue-after-crash-keeping-model":
      return { ...launch, session: { kind: "continue" }, keepSessionModel: true };
    case "open-session":
      return { ...launch, session: { kind: "open", file: await latestSessionFile(sessions) } };
    case "fork-session":
      return { ...launch, session: { kind: "fork", file: await latestSessionFile(sessions) } };
  }
}

setWorldConstructor(ScenarioWorld);

After(async function (this: ScenarioWorld, { result }: ITestCaseHookParameter): Promise<void> {
  const uncompared = this.uncomparedRows;
  const uncomparedNotices = this.uncomparedNotices;
  const uncomparedSessionResults = this.uncomparedSessionResults;
  const uncomparedTuiNotices = this.uncomparedTuiNotices;
  const uncomparedCompletionSets = this.completionSetsAwaitingComparison();
  // Read before the releases stop the profile Pi; a scenario with no profile
  // Pi has no script and no turn. The releases run even when the read fails.
  const lastTurnUncompared = this.lastTurnUncompared;
  let unusedScriptSteps: readonly ScriptStep[];
  let callsPastScript: readonly string[];
  try {
    unusedScriptSteps = await this.unusedScriptSteps();
    callsPastScript = await this.callsPastScript();
  } finally {
    await this.release();
  }

  if (result?.status === Status.PASSED) {
    assert.deepStrictEqual(uncompared, [], "no step compared these rows of the last results");
    assert.deepStrictEqual(
      uncomparedNotices,
      [],
      "no step compared these MCP config notices of the last results",
    );
    assert.deepStrictEqual(
      uncomparedSessionResults,
      [],
      "no step compared the fields of these results of the last session",
    );
    assert.strictEqual(uncomparedTuiNotices, false, "no step compared the TUI notice set");
    assert.deepStrictEqual(
      uncomparedCompletionSets,
      [],
      "no step compared these plugin completion sets",
    );
    assert.deepStrictEqual(
      unusedScriptSteps,
      [],
      "no model call used these steps of the model script",
    );
    assert.deepStrictEqual(callsPastScript, [], "the model was called past its script");
    assert.strictEqual(lastTurnUncompared, false, "no step compared the last model turn");
  }
});
