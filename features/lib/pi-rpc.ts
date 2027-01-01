// The reusable real-Pi RPC driver. It spawns the repository's own Pi CLI in
// `--mode rpc` inside a disposable sandbox, always loads the real extension
// with `--extension`, writes one JSONL step at a time, and collects the
// responses, notifies, custom entries, dialogs and extension errors Pi prints
// on stdout. In RPC mode the extension appends each `/claude:plugin` result as
// a `claude-plugin` custom entry instead of calling `ctx.ui.notify`, and Pi
// streams every entry appended, startup included, as an `entry_appended`
// record (JOUT-01). Notifies still carry what other extensions print.
//
// The child environment is an allowlist built from scratch. A prompt that is
// not an extension command falls through to Pi's model path, and inherited
// provider credentials would let it reach a real provider over the network.
// The cucumber run adds a typed git and trust environment, plus, for a
// scenario's own Pi, the background update delay or one of upstream's git
// timeout and keep variables, and nothing else. That environment names the CA
// file for Node and for system git, and the `PATH` Pi runs with, which
// replaces the worker's, so a stand-in can go first on it (SG-HRN-02). A
// scenario's profile Pi (D-CF1-15) also loads the scripted model and the
// companions after the real extension, and gets a typed `TMPDIR` inside the
// sandbox home, so the temporary files of Pi and its companions stay in the
// sandbox (HAR-05), and pi-subagents' background-child marker
// `PI_SUBAGENT_CHILD`, the tool limits a child inherits,
// `PI_CLAUDE_MARKETPLACE_RUN_SETTINGS`, and the extension bindings of its
// launch, `PI_SUBAGENT_EXTENSION_BINDINGS`, when its profile sets them
// (D-BG-10, D-RG5-07, D-RG6-04). The shell's `TMPDIR`, marker, limits, and
// bindings are never inherited.
// `--no-extensions` is never passed, because it also removes `builtin:mcp`.
import { spawn } from "node:child_process";
import { lstat, realpath } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { hostVariables } from "./child-environment.ts";
import { resolvePiRuntime } from "./pi-runtime.ts";

import type { ChildProcess, ChildProcessByStdio } from "node:child_process";
import type { Readable, Writable } from "node:stream";

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

/** The absolute path of the real extension's entry, which every Pi loads. */
export const EXTENSION_ENTRY = path.join(
  REPO_ROOT,
  "extensions",
  "pi-claude-marketplace",
  "index.ts",
);

/** The disposable locations one Pi child runs in. */
export interface RpcSandbox {
  readonly home: string;
  readonly agentDir: string;
  readonly cwd: string;
  /**
   * Passes `agentDir` to Pi as spelled, such as through a symbolic link, so a
   * scenario reaches the scope-roots check with each spelling of one folder
   * (ISO-02). The spelling may name a folder that does not exist yet, and it
   * may be relative to `cwd`, where Pi runs (D-SI-01).
   */
  readonly keepAgentDirSpelling?: true;
  /**
   * Leaves PI_CODING_AGENT_DIR out of Pi's environment, so Pi derives its
   * agent folder and its workflow folder from HOME, the sandbox home, as for
   * a user who never set the variable. At home, the user's saved workflow
   * folder is then the home project's (WISO-01, D-SI-02). `agentDir` names the
   * folder Pi derives, for the scope steps and the run tokens.
   */
  readonly agentDirVariable?: "unset";
}

/**
 * The trust and git settings the cucumber run adds to Pi's allowlist: the CA
 * file of its loopback git host, for Node and for system git, git config that
 * skips the system file and reads a global file under the sandbox HOME, and
 * the `PATH` Pi runs with (DRV-03, HOST-01, SG-HRN-02). The run also points
 * the GitHub base override at its git host, so GitHub sources clone from it
 * (GHB-01, D-MF-01).
 */
export interface RpcGitEnvironment {
  readonly NODE_EXTRA_CA_CERTS: string;
  readonly GIT_CONFIG_NOSYSTEM: "1";
  readonly GIT_CONFIG_GLOBAL: string;
  /**
   * The CA file system git trusts the git host through. System git ignores
   * `NODE_EXTRA_CA_CERTS`, which stays for Node's own requests (SG-HRN-02).
   */
  readonly GIT_SSL_CAINFO: string;
  /** Pi's `PATH`, which the run states, so a stand-in can go first on it. */
  readonly PATH: string;
  /**
   * The GitHub base override, copied only when set. A scenario Pi that
   * reaches GitHub's real address through an in-process redirect starts
   * without it, so it runs GitHub's transport rules and the ssh probe
   * (D-BG-01).
   */
  readonly PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL?: string;
  /**
   * The maximum delay of the background update, set only for a scenario's own
   * Pi (D-PL8-09). The run's shared Pi never sets it, so its background update
   * keeps the ten-minute maximum and a new session cancels it.
   */
  readonly PI_CLAUDE_MARKETPLACE_AUTOUPDATE_DELAY_MS?: string;
  /**
   * The time limit of one git command, upstream's variable, set only for a
   * scenario's own Pi (D-SG-13). The run's shared Pi never sets it, so its
   * git keeps the 120-second default, and the shell's value never reaches a
   * child.
   */
  readonly CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS?: string;
  /**
   * Upstream's switch that keeps a marketplace's checkout when its remote is
   * unreachable, set only for a scenario's own Pi (D-SG-15). The run's shared
   * Pi never sets it, so its update of an unreachable marketplace fails, and
   * the shell's value never reaches a child.
   */
  readonly CLAUDE_CODE_PLUGIN_KEEP_MARKETPLACE_ON_FAILURE?: string;
  /**
   * The switch that turns the extension's debug log on, set only for a
   * scenario's own Pi (OBS-01, D-SG-35). The run's shared Pi never sets it,
   * so its stderr holds no debug line, and the shell's value never reaches a
   * child.
   */
  readonly PI_CLAUDE_MARKETPLACE_DEBUG?: string;
  /**
   * The user's git transport list, set only for a scenario's own Pi, which
   * proves that a list naming `file` lets no submodule read a repository on
   * disk (D-SG-38). The run's shared Pi never sets it, and the shell's value
   * never reaches a child.
   */
  readonly GIT_ALLOW_PROTOCOL?: string;
  /**
   * Upstream's switch that clones every GitHub address over https with no
   * ssh probe, set only for a scenario's own Pi (D-SG-24). The run's shared
   * Pi never sets it, so its GitHub clones keep the probe's order, and the
   * shell's value never reaches a child.
   */
  readonly CLAUDE_CODE_PLUGIN_PREFER_HTTPS?: string;
  /**
   * Upstream's marker of a remote session, set only for a scenario's own Pi.
   * The product does not read it (D-SG-24), and a scenario pins that; the
   * run's shared Pi never sets it, and the shell's value never reaches a
   * child.
   */
  readonly CLAUDE_CODE_REMOTE?: string;
  /**
   * The user's ssh command, set only for a scenario's own Pi, and only to the
   * ssh stand-in's name or the empty string (D-SG-18). The run's shared Pi
   * never sets it, and the shell's value never reaches a child.
   */
  readonly GIT_SSH_COMMAND?: string;
  /** The user's ssh program, under the same rule as `GIT_SSH_COMMAND` (D-SG-18). */
  readonly GIT_SSH?: string;
  /**
   * A GitHub token a user's shell may hold, set only for a scenario's own Pi,
   * which proves that the product reads no token variable (SG-AUTH-01). The
   * run's shared Pi never sets it, and the shell's value never reaches a
   * child.
   */
  readonly GITHUB_TOKEN?: string;
  /** The GitHub CLI's token variable, under the same rule as `GITHUB_TOKEN` (SG-AUTH-01). */
  readonly GH_TOKEN?: string;
  /**
   * The harness CONNECT proxy, set only for the routed profile, which runs
   * without the GitHub base override, so a system git request of that Pi
   * reaches `github.com` through the git host or is refused and logged
   * (D-BG-01). Lowercase, the spelling git and curl
   * read. The shell's own proxy never reaches a child.
   */
  readonly https_proxy?: string;
  /**
   * The hosts the proxy leaves out, set with `https_proxy`. Pi's own `fetch`
   * honors the proxy variables too (undici's `EnvHttpProxyAgent`), and the
   * GitHub redirect sends Pi's `github.com` requests to `127.0.0.1`, which the
   * proxy refuses, so `127.0.0.1` is left out.
   */
  readonly no_proxy?: string;
}

/**
 * The variables a profile Pi adds to the allowlist: its temporary directory
 * (HAR-05), the background-child marker when the profile sets it, and the
 * id of its hook gate when it has one.
 */
export interface RpcProfileEnvironment {
  readonly TMPDIR: string;
  /**
   * The marker pi-subagents' runner sets before any extension of a background
   * child loads, so the profile Pi starts as such a child (D-BG-10).
   */
  readonly PI_SUBAGENT_CHILD?: "1";
  /**
   * The tool limits that a background child inherits from the run that
   * started it, as the scenario states the raw value (D-RG5-07).
   */
  readonly PI_CLAUDE_MARKETPLACE_RUN_SETTINGS?: string;
  /**
   * The extension bindings that pi-subagents writes into each child it
   * launches, as the scenario states the raw value (D-RG6-04).
   */
  readonly PI_SUBAGENT_EXTENSION_BINDINGS?: string;
  /**
   * The id of the hook gate that lets the lifecycle hook scripts of the
   * cucumber harness run; every hook of the Pi inherits it (D-BG-12).
   */
  readonly PI_CM_HOOK_GATE?: string;
  /**
   * The store pi-mcp-adapter keeps OAuth credentials in instead of the
   * system's credential store, for a system whose store a sandbox home
   * cannot reach (`adapterCredentialStoreEnvironment`).
   */
  readonly PI_MCP_ADAPTER_TEST_AUTH_STORE?: "memory";
}

/** The members of `RpcProfileEnvironment` that a child gets only when they are set. */
const OPTIONAL_PROFILE_VARIABLES = [
  "PI_SUBAGENT_CHILD",
  "PI_CLAUDE_MARKETPLACE_RUN_SETTINGS",
  "PI_SUBAGENT_EXTENSION_BINDINGS",
  "PI_CM_HOOK_GATE",
  "PI_MCP_ADAPTER_TEST_AUTH_STORE",
] as const satisfies ReadonlyArray<keyof RpcProfileEnvironment>;

/**
 * What a scenario's profile Pi adds to the run's Pi (D-CF1-15): the
 * extensions it loads after the real one, in load order, and its temporary
 * directory.
 */
export interface RpcProfile {
  /** Absolute paths of the extensions loaded after the real one, in this order. */
  readonly extensions: readonly string[];
  /**
   * Absolute paths of the extensions loaded before the real one, in this
   * order, so Pi runs their handlers of an event first.
   */
  readonly leadingExtensions?: readonly string[];
  /** The absolute path of an extension loaded in place of the real one. */
  readonly realExtension?: string;
  readonly environment: RpcProfileEnvironment;
  /** Starts Pi with `--no-mcp`, which turns its built-in MCP off for this run. */
  readonly noMcp?: true;
  /** Starts Pi with a saved session instead of `--no-session` (D-PG6-16). */
  readonly session?: PiSessionLaunch;
  /** Starts Pi with `--tools` and these names, its tool allowlist. */
  readonly tools?: readonly string[];
}

/**
 * How a Pi with a saved session starts (D-PG6-16): `saved` passes no session
 * flag, so Pi saves a new session in its sessions folder; `continue` passes
 * `--continue`, `open` passes `--session <file>`, which stands for
 * `--resume` because `--resume` opens a picker, and `fork` passes
 * `--fork <file>`.
 */
export type PiSessionLaunch =
  | { readonly kind: "saved" }
  | { readonly kind: "continue" }
  | { readonly kind: "open"; readonly file: string }
  | { readonly kind: "fork"; readonly file: string };

/** Launch options of Pi beyond its extensions. */
export interface PiArgumentOptions {
  /** In a dedicated terminal, load only the browser comparison wrapper. */
  readonly reference?: "browser";
  /** Adds `--no-mcp`, which turns Pi's built-in MCP off and keeps every other extension. */
  readonly noMcp?: boolean;
  /** Extensions loaded before the real one, in this order. */
  readonly leadingExtensions?: readonly string[];
  /** The absolute path of an extension loaded in place of the real one. */
  readonly realExtension?: string;
  /** Replaces `--no-session` with the flags of a saved session (D-PG6-16). */
  readonly session?: PiSessionLaunch;
  /** Adds `--tools` with these names joined by commas, Pi's tool allowlist. */
  readonly tools?: readonly string[];
}

/** One parsed stdout record, read only through narrowing. */
export type RpcResponseRecord = Readonly<Record<string, unknown>>;

function isRecord(value: unknown): value is RpcResponseRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringField(record: RpcResponseRecord, key: string): string | undefined {
  const field = record[key];
  return typeof field === "string" ? field : undefined;
}

function isInside(resolved: string, root: string): boolean {
  return resolved === root || resolved.startsWith(`${root}${path.sep}`);
}

async function resolveLocation(location: string): Promise<string> {
  try {
    return await realpath(location);
  } catch (error: unknown) {
    throw new Error(`runRpcSession: sandbox location ${location} does not exist`, {
      cause: error,
    });
  }
}

// Returns the nearest path at or above `location` that exists, a link
// included, so a spelling of a folder that does not exist yet is checked by
// the folder it would be made in.
async function nearestExistingPath(location: string): Promise<string> {
  let current = location;
  for (;;) {
    try {
      await lstat(current);
      return current;
    } catch (error: unknown) {
      const parent = path.dirname(current);
      if ((error as NodeJS.ErrnoException).code !== "ENOENT" || parent === current) {
        throw new Error(`runRpcSession: sandbox location ${location} does not exist`, {
          cause: error,
        });
      }

      current = parent;
    }
  }
}

// The real HOME, agent dir and project must stay out of the child's reach.
// Pi reads and writes project state under `<cwd>/.pi/`, so `cwd` is checked
// too. Each location is compared by its realpath, so a symlink under the temp
// directory that points elsewhere fails the check. The resolved paths are the
// ones the child receives, so nothing can swap a location after the check.
// Pi asks for project trust in every directory under the repository, and the
// session cancels every dialog, so a location there is refused by name.
// A kept agent-folder spelling (ISO-02) is the one path the child receives
// unresolved: it must be normalized, a relative one names the folder it
// reaches from the child's working folder, as it does for Pi (D-SI-01), and
// the realpath of its nearest existing folder gets the same checks, so it
// still lands inside the temp directory, among the run's own folders.
// `agentDirVariable` passes through, and the checked HOME keeps the folder Pi
// derives without the variable in the temp directory too.
export async function resolveRpcSandbox(sandbox: RpcSandbox): Promise<RpcSandbox> {
  const repoRoot = await realpath(REPO_ROOT);
  const tmpRoot = await realpath(tmpdir());
  const check = (location: string, resolved: string): string => {
    if (isInside(resolved, repoRoot)) {
      throw new Error(
        `runRpcSession: sandbox location ${location} is inside the repository ${repoRoot}, ` +
          "where Pi asks for project trust; point TMPDIR outside the repository",
      );
    }

    if (!resolved.startsWith(`${tmpRoot}${path.sep}`)) {
      throw new Error(`runRpcSession: sandbox location ${location} is outside ${tmpRoot}`);
    }

    return resolved;
  };

  const resolve = async (location: string): Promise<string> =>
    check(location, await resolveLocation(location));
  const home = await resolve(sandbox.home);
  const cwd = await resolve(sandbox.cwd);
  const keepSpelling = async (location: string): Promise<string> => {
    if (path.normalize(location) !== location) {
      throw new Error(`runRpcSession: kept agent folder ${location} is not a normalized path`);
    }

    const reached = path.resolve(cwd, location);
    check(location, await resolveLocation(await nearestExistingPath(reached)));
    return location;
  };

  return {
    home,
    agentDir:
      sandbox.keepAgentDirSpelling === true
        ? await keepSpelling(sandbox.agentDir)
        : await resolve(sandbox.agentDir),
    cwd,
    ...(sandbox.agentDirVariable === undefined
      ? {}
      : { agentDirVariable: sandbox.agentDirVariable }),
  };
}

/** The members of `RpcGitEnvironment` that a child gets only when they are set. */
const OPTIONAL_GIT_VARIABLES = [
  "PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL",
  "PI_CLAUDE_MARKETPLACE_AUTOUPDATE_DELAY_MS",
  "CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS",
  "CLAUDE_CODE_PLUGIN_KEEP_MARKETPLACE_ON_FAILURE",
  "PI_CLAUDE_MARKETPLACE_DEBUG",
  "GIT_ALLOW_PROTOCOL",
  "CLAUDE_CODE_PLUGIN_PREFER_HTTPS",
  "CLAUDE_CODE_REMOTE",
  "GIT_SSH_COMMAND",
  "GIT_SSH",
  "GITHUB_TOKEN",
  "GH_TOKEN",
  "https_proxy",
  "no_proxy",
] as const satisfies ReadonlyArray<keyof RpcGitEnvironment>;

/**
 * Returns the allowlist environment of every Pi child, plus `git` and the
 * profile's `TMPDIR`, background-child marker, hook gate, and adapter
 * credential store when given. The `PATH` of a given `git` replaces the
 * worker's. A sandbox with `agentDirVariable: "unset"` gets no
 * PI_CODING_AGENT_DIR, so the worker's value never reaches Pi either.
 */
export function rpcChildEnvironment(
  sandbox: RpcSandbox,
  git?: RpcGitEnvironment,
  profileEnvironment?: RpcProfileEnvironment,
): NodeJS.ProcessEnv {
  const environment: NodeJS.ProcessEnv = {
    ...hostVariables(["PATH"]),
    HOME: sandbox.home,
    ...(sandbox.agentDirVariable === "unset" ? {} : { PI_CODING_AGENT_DIR: sandbox.agentDir }),
    PI_OFFLINE: "1",
  };
  if (git !== undefined) {
    environment.NODE_EXTRA_CA_CERTS = git.NODE_EXTRA_CA_CERTS;
    environment.GIT_CONFIG_NOSYSTEM = git.GIT_CONFIG_NOSYSTEM;
    environment.GIT_CONFIG_GLOBAL = git.GIT_CONFIG_GLOBAL;
    environment.GIT_SSL_CAINFO = git.GIT_SSL_CAINFO;
    environment.PATH = git.PATH;
    for (const name of OPTIONAL_GIT_VARIABLES) {
      const value = git[name];
      if (value !== undefined) {
        environment[name] = value;
      }
    }
  }

  if (profileEnvironment !== undefined) {
    environment.TMPDIR = profileEnvironment.TMPDIR;
    for (const name of OPTIONAL_PROFILE_VARIABLES) {
      const value = profileEnvironment[name];
      if (value !== undefined) {
        environment[name] = value;
      }
    }
  }

  return environment;
}

function sessionFlags(session: PiSessionLaunch | undefined): string[] {
  switch (session?.kind) {
    case undefined:
      return ["--no-session"];
    case "saved":
      return [];
    case "continue":
      return ["--continue"];
    case "open":
      return ["--session", session.file];
    case "fork":
      return ["--fork", session.file];
  }
}

/** The version of the Pi that the harness starts, as its own package states it. */
export function launchedPiVersion(): string {
  return resolvePiRuntime(REPO_ROOT).version;
}

/**
 * Returns the arguments that start the repository's Pi CLI in `mode` with
 * `options.leadingExtensions`, the real extension or `options.realExtension`
 * in its place, and `extraExtensions`, in that load order, with `--no-mcp` when `options` asks for it, and with
 * `--tools` when `options` names a tool allowlist. In `json`
 * mode Pi prints each session event as one JSON line on stdout (D-BG-09). It
 * never passes `--no-extensions`, which also removes `builtin:mcp`. Pi runs
 * with `--no-session` unless `options.session` names a saved session.
 * A reference terminal replaces the whole extension list with one fixed entry.
 */
export function piArguments(
  mode: "rpc" | "tui" | "json",
  extraExtensions: readonly string[] = [],
  options: PiArgumentOptions = {},
): string[] {
  const leading = options.leadingExtensions ?? [];
  // JavaScript callers can pass values outside PiArgumentOptions.
  const reference: unknown = options.reference;
  if (
    reference !== undefined &&
    (reference !== "browser" || mode !== "tui" || leading.length > 0 || extraExtensions.length > 0)
  ) {
    throw new Error("A browser reference requires a dedicated TUI with no other extensions.");
  }

  const extensions =
    reference === "browser"
      ? [path.join(REPO_ROOT, "scripts", "tui-reference.mjs")]
      : [...leading, options.realExtension ?? EXTENSION_ENTRY, ...extraExtensions];
  return [
    resolvePiRuntime(REPO_ROOT).cliPath,
    ...(mode === "tui" ? [] : ["--mode", mode]),
    "--offline",
    ...sessionFlags(options.session),
    ...(options.noMcp === true ? ["--no-mcp"] : []),
    ...(options.tools === undefined ? [] : ["--tools", options.tools.join(",")]),
    ...extensions.flatMap((extension) => ["--extension", extension]),
  ];
}

// Pi runs in its own process group, so one SIGKILL to the group also reaches
// the children Pi starts in that group. Pi starts each stdio MCP server in a
// group of its own and stops it on shutdown, so the group kill does not reach
// those servers.
export function killProcessGroup(child: ChildProcess): void {
  if (child.pid === undefined) {
    child.kill("SIGKILL");
    return;
  }

  try {
    process.kill(-child.pid, "SIGKILL");
  } catch {
    // The group has already exited.
  }
}

function spawnPi(
  sandbox: RpcSandbox,
  extraExtensions: readonly string[],
  git?: RpcGitEnvironment,
  profileEnvironment?: RpcProfileEnvironment,
  options: PiArgumentOptions = {},
): ChildProcessByStdio<Writable, Readable, Readable> {
  return spawn(process.execPath, piArguments("rpc", extraExtensions, options), {
    cwd: sandbox.cwd,
    // Its own process group, so the stops can kill Pi's children too. A dead
    // parent closes stdin, and Pi exits on that.
    detached: true,
    env: rpcChildEnvironment(sandbox, git, profileEnvironment),
    stdio: ["pipe", "pipe", "pipe"],
  });
}

/**
 * Starts the repository's own Pi CLI in RPC mode in `sandbox` and returns the
 * child, which stays up until its stdin closes. The child also gets `git` on
 * top of the allowlist, and a profile Pi gets the extensions and `TMPDIR` of
 * `profile`, `--no-mcp` when `profile.noMcp` is set, and the flags of
 * `profile.session` in place of `--no-session`. The caller owns the
 * JSONL exchange and the stop. Rejects as `runRpcSession` does for a sandbox
 * location outside the temp directory or inside the repository.
 */
export async function startRpcPi(
  sandbox: RpcSandbox,
  git: RpcGitEnvironment,
  profile?: RpcProfile,
): Promise<ChildProcessByStdio<Writable, Readable, Readable>> {
  return spawnPi(
    await resolveRpcSandbox(sandbox),
    profile?.extensions ?? [],
    git,
    profile?.environment,
    {
      noMcp: profile?.noMcp === true,
      ...(profile?.leadingExtensions === undefined
        ? {}
        : { leadingExtensions: profile.leadingExtensions }),
      ...(profile?.realExtension === undefined ? {} : { realExtension: profile.realExtension }),
      ...(profile?.session === undefined ? {} : { session: profile.session }),
      ...(profile?.tools === undefined ? {} : { tools: profile.tools }),
    },
  );
}

/** Returns `data.disposition` of a successful prompt response. */
export function promptDisposition(response: RpcResponseRecord | undefined): string | undefined {
  if (response?.success !== true || !isRecord(response.data)) {
    return undefined;
  }

  return stringField(response.data, "disposition");
}

/** One `get_commands` entry: the command name, its `source`, and its `sourceInfo.path`. */
export interface ListedCommand {
  readonly name: string;
  readonly source: string | undefined;
  readonly sourcePath: string | undefined;
}

/** Returns every entry of a successful `get_commands` response, in Pi's order. */
export function listedCommands(response: RpcResponseRecord | undefined): readonly ListedCommand[] {
  if (response?.success !== true || !isRecord(response.data)) {
    return [];
  }

  const commands: unknown = response.data.commands;
  if (response.command !== "get_commands" || !Array.isArray(commands)) {
    return [];
  }

  const entries: readonly unknown[] = commands;
  return entries.filter(isRecord).flatMap((command) => {
    const name = stringField(command, "name");
    if (name === undefined) {
      return [];
    }

    const sourcePath = isRecord(command.sourceInfo)
      ? stringField(command.sourceInfo, "path")
      : undefined;
    return [{ name, source: stringField(command, "source"), sourcePath }];
  });
}
