/**
 * @fileoverview Which MCP implementation a Pi runs, which one its launch
 * implies, and the sandbox files that decide it (DUAL-01, DUAL-02).
 *
 * A Pi runs pi-mcp-adapter when it lists the adapter's `/mcp-adapter`
 * command, else Pi's built-in MCP when it lists an `/mcp` command from
 * `builtin:mcp`, else none: the precedence the extension itself applies
 * (MSEL-01), read through the extension's own `softDepStatus` so the harness
 * cannot drift from it. The harness compares that with what the Pi's launch
 * implies (P1-DC-14): the adapter when the launch loads it, else none when Pi
 * starts with `--no-mcp` or the user or project settings hold `-builtin:mcp`,
 * else built-in.
 *
 * pi-mcp-adapter turns Pi's built-in MCP off once per adapter version: at
 * `session_start`, unless `<agent dir>/mcp-onboarding.json` records its
 * version, it adds `-builtin:mcp` to the user settings and then records the
 * version. The write happens after its `session_start` returns. The harness
 * seeds that file so the adapter leaves the sandbox settings alone, and waits
 * for it when a scenario needs the adapter's real write.
 *
 * A profile Pi runs the profile's implementation through what
 * `mcpImplementationLaunch()` loads: pi-mcp-adapter, or the built-in stand-in
 * beside Pi's built-in MCP. The listing wait then reads the stub's log and
 * Pi's registry, which each implementation fills in its own way, so a
 * scenario waits the same way under both profiles.
 *
 * Every settings or onboarding file this module reads or writes lies under
 * the run's root, which `support/pi-process.ts` makes in the temp directory;
 * a location outside it is refused, so no helper touches the user's own Pi
 * settings or the repository (T-01-14).
 */

import assert from "node:assert/strict";
import { readFile, realpath, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { isDeepStrictEqual } from "node:util";

import {
  adapterProxyName,
  profileFor,
} from "../../extensions/pi-claude-marketplace/domain/mcp-implementation.ts";
import { generatedMcpServerKey } from "../../extensions/pi-claude-marketplace/domain/name.ts";
import { softDepStatus } from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";

import { BUILTIN_MCP_STAND_IN_EXTENSION } from "./builtin-mcp-stand-in/servers.ts";
import { listedTools, readStubRequests, stubPidFiles } from "./mcp-stub-server.ts";
import { readRegistrySnapshot, REGISTRY_PROBE_COMMAND } from "./pi-registry-probe/snapshot.ts";
import { isRunning } from "./turn-records.ts";

import type { CompanionName } from "./companions.ts";
import type { PiProcess } from "./pi-process.ts";
import type { RegistrySnapshot } from "./pi-registry-probe/snapshot.ts";
import type { ListedCommand } from "./pi-rpc.ts";

/** A cucumber profile, which names the MCP implementation its shared Pi runs (DUAL-01). */
export type McpProfile = "adapter" | "builtin";

/** The MCP implementation a Pi runs, or none (MSEL-01). */
export type McpImplementation = McpProfile | "none";

/** What a Pi's launch says about its MCP implementation. */
export interface McpLaunch {
  /** Whether the Pi loads pi-mcp-adapter. */
  readonly adapterLoaded: boolean;
  /** Whether the Pi starts with `--no-mcp`. */
  readonly noMcp: boolean;
  /** Whether the user or project settings hold `-builtin:mcp` when the Pi starts. */
  readonly builtinTurnedOff: boolean;
}

// `support/pi-process.ts` makes the run's root with this prefix in the temp directory.
const RUN_ROOT_PREFIX = "pi-cm-features-";

const SETTINGS_FILE = "settings.json";

const ONBOARDING_FILE = "mcp-onboarding.json";

// The `extensions` entry that turns Pi's built-in MCP off, as pi-mcp-adapter and `pi config` write it.
const BUILTIN_OFF_ENTRY = "-builtin:mcp";

const POLL_MS = 50;

// Starting Node on the stub and listing one tool takes well under a second;
// the margin covers a loaded CI runner and stays below the step timeout.
const TOOL_LISTING_TIMEOUT_MS = 15_000;

// pi-mcp-adapter closes its listing connection before it registers the
// listed tools with Pi, and it reports nothing a step can wait on between the
// two. So the probe reads the registry until two reports this far apart
// agree, which outlasts that gap on a loaded runner, and fails at the
// listing deadline.
const REGISTRY_QUIET_MS = 250;

// A new session can start before pi-mcp-adapter saved its listing of a stub.
// The adapter then lists the stub again after the session started, and it
// registers the stub's tools with Pi only after that listing (P3-DC-111). So
// the listing of the tools Pi offers waits this long for them; the margin
// covers a loaded CI runner. When the wait ends, the step keeps its report,
// so the step that compares the tools fails with its own message.
const ADAPTER_TOOLS_WAIT_MS = 10_000;

/**
 * What a profile Pi loads for the MCP implementation of a profile, beside the
 * real extension, the scripted model, and the registry probe.
 */
export interface McpImplementationLaunch {
  readonly companions: readonly CompanionName[];
  readonly extraExtensions: readonly string[];
}

function isMissing(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Returns `value` as a profile, or throws when it names no profile. */
export function parseMcpProfile(value: unknown): McpProfile {
  if (value === "adapter" || value === "builtin") {
    return value;
  }

  throw new Error(
    `the world parameter mcpImplementation is ${JSON.stringify(value)}; expected adapter or builtin`,
  );
}

/**
 * Returns the MCP implementation of a Pi from its `get_commands` listing, by
 * the extension's own rule (DUAL-02): `softDepStatus` over an inventory that
 * lists those commands, with each command's source and `sourceInfo.path`, and
 * no tools. The adapter wins when an extension command is named
 * `mcp-adapter`, else built-in when the extension command `mcp` comes from
 * `builtin:mcp`, else none.
 */
export function classifyMcpImplementation(commands: readonly ListedCommand[]): McpImplementation {
  return softDepStatus({
    getAllTools: () => [],
    getCommands: () =>
      commands.map((command) => ({
        name: command.name,
        source: command.source,
        sourceInfo: { path: command.sourcePath },
      })),
  }).mcpImplementation;
}

/**
 * Returns what a profile Pi loads to run the MCP implementation of `profile`
 * (DUAL-01): pi-mcp-adapter under the adapter profile, and under the builtin
 * profile no companion and the built-in stand-in (P1-DC-05). A step that
 * needs other companions adds them to these; the stand-in stays the last
 * extension, so its `session_start` handler runs after the real extension's.
 */
export function mcpImplementationLaunch(profile: McpProfile): McpImplementationLaunch {
  return profile === "adapter"
    ? { companions: ["pi-mcp-adapter"], extraExtensions: [] }
    : { companions: [], extraExtensions: [BUILTIN_MCP_STAND_IN_EXTENSION] };
}

/** Returns the MCP implementation that `launch` implies (P1-DC-14). */
export function expectedMcpImplementation(launch: McpLaunch): McpImplementation {
  if (launch.adapterLoaded) {
    return "adapter";
  }

  return launch.noMcp || launch.builtinTurnedOff ? "none" : "builtin";
}

// Returns `name` in `directory` after checking that the directory resolves
// under the run's root (T-01-14). The directory must exist.
async function runFile(directory: string, name: string): Promise<string> {
  const temporary = await realpath(tmpdir());
  const resolved = await realpath(directory);
  const [first, ...rest] = path.relative(temporary, resolved).split(path.sep);
  if (first?.startsWith(RUN_ROOT_PREFIX) !== true || rest.length === 0) {
    throw new Error(`${directory} is outside the run's root under ${temporary}`);
  }

  return path.join(resolved, name);
}

// Writes `text` to `file` through a temporary file and a rename, so Pi never
// reads a half-written file.
async function replaceFile(file: string, text: string): Promise<void> {
  const temporary = `${file}.${process.pid}.tmp`;
  await writeFile(temporary, text, { flag: "wx" });
  await rename(temporary, file);
}

// The `extensions` entries of the Pi settings file `file`, none when it is absent.
async function settingsExtensions(file: string): Promise<readonly unknown[]> {
  let text: string;
  try {
    text = await readFile(file, "utf8");
  } catch (error: unknown) {
    if (isMissing(error)) {
      return [];
    }

    throw error;
  }

  const settings: unknown = JSON.parse(text);
  const extensions = isRecord(settings) ? settings.extensions : undefined;
  return Array.isArray(extensions) ? (extensions as unknown[]) : [];
}

/**
 * Returns whether the `extensions` of `<agentDir>/settings.json` or of
 * `<projectDir>/.pi/settings.json` hold `-builtin:mcp`.
 */
export async function readBuiltinTurnedOff(agentDir: string, projectDir: string): Promise<boolean> {
  const files = await Promise.all([
    runFile(agentDir, SETTINGS_FILE),
    runFile(projectDir, path.join(".pi", SETTINGS_FILE)),
  ]);
  const entries = await Promise.all(files.map((file) => settingsExtensions(file)));
  return entries.some((extensions) => extensions.includes(BUILTIN_OFF_ENTRY));
}

// The onboarding file that pi-mcp-adapter `version` writes once it has turned
// Pi's built-in MCP off, so it does not turn it off again.
function adapterOnboardingSeedText(version: string): string {
  return JSON.stringify({
    version: 1,
    sharedConfigHintShown: false,
    setupCompleted: false,
    piBuiltinMcpHandledVersion: version,
  });
}

/**
 * Returns the variables that let pi-mcp-adapter read OAuth credentials in a
 * Pi whose home is a sandbox. Before it connects to a remote server with no
 * `Authorization` header, the adapter reads the server's credentials from the
 * system's credential store. On macOS that store is the user's keychain,
 * which the system finds under the home folder, so the read fails under a
 * sandbox home and the server never connects. There the adapter gets its
 * in-memory store, which holds no credential, as a keychain with no entry for
 * the server does. Every other system reads its own store.
 */
export function adapterCredentialStoreEnvironment(): {
  readonly PI_MCP_ADAPTER_TEST_AUTH_STORE?: "memory";
} {
  return process.platform === "darwin" ? { PI_MCP_ADAPTER_TEST_AUTH_STORE: "memory" } : {};
}

/** Writes the onboarding seed of pi-mcp-adapter `version` to a new `<agentDir>/mcp-onboarding.json`. */
export async function writeAdapterOnboardingSeed(agentDir: string, version: string): Promise<void> {
  const file = await runFile(agentDir, ONBOARDING_FILE);
  const text = adapterOnboardingSeedText(version);
  await writeFile(file, text, { flag: "wx" });
  assert.strictEqual(await readFile(file, "utf8"), text);
}

/**
 * Removes `<agentDir>/mcp-onboarding.json` when it holds exactly the seed of
 * pi-mcp-adapter `version`, so the adapter's next start makes its real
 * first-run write. A file the adapter wrote itself stays.
 */
export async function removeAdapterOnboardingSeed(
  agentDir: string,
  version: string,
): Promise<void> {
  const file = await runFile(agentDir, ONBOARDING_FILE);
  let text: string;
  try {
    text = await readFile(file, "utf8");
  } catch (error: unknown) {
    if (isMissing(error)) {
      return;
    }

    throw error;
  }

  if (text === adapterOnboardingSeedText(version)) {
    await rm(file);
  }
}

// The adapter version that `<agentDir>/mcp-onboarding.json` records, if any.
async function handledVersion(file: string): Promise<unknown> {
  try {
    const state: unknown = JSON.parse(await readFile(file, "utf8"));
    return isRecord(state) ? state.piBuiltinMcpHandledVersion : undefined;
  } catch (error: unknown) {
    // The adapter replaces the file through a rename, so a read sees no file
    // or a whole one.
    if (isMissing(error)) {
      return undefined;
    }

    throw error;
  }
}

/**
 * Waits until `<agentDir>/mcp-onboarding.json` records pi-mcp-adapter
 * `version`, which the adapter writes after its settings edit, and fails
 * after `timeoutMs`.
 */
export async function waitForAdapterOnboarding(
  agentDir: string,
  version: string,
  timeoutMs: number,
): Promise<void> {
  const file = await runFile(agentDir, ONBOARDING_FILE);
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const recorded = await handledVersion(file);
    if (recorded === version) {
      return;
    }

    if (Date.now() >= deadline) {
      assert.fail(
        `pi-mcp-adapter ${version} recorded no onboarding within ${timeoutMs} ms; ${ONBOARDING_FILE} records ${JSON.stringify(recorded)}`,
      );
    }

    await delay(POLL_MS);
  }
}

// Replaces the `extensions` of `<agentDir>/settings.json` with what `change`
// returns for them, keeping every other member, creating the file when it is
// absent, and checking that the file holds the new entries.
async function changeUserExtensions(
  agentDir: string,
  change: (extensions: readonly unknown[]) => readonly unknown[],
): Promise<void> {
  const file = await runFile(agentDir, SETTINGS_FILE);
  let settings: Readonly<Record<string, unknown>> = {};
  try {
    const parsed: unknown = JSON.parse(await readFile(file, "utf8"));
    assert.ok(isRecord(parsed), `${file} holds no settings object`);
    settings = parsed;
  } catch (error: unknown) {
    if (!isMissing(error)) {
      throw error;
    }
  }

  const extensions = Array.isArray(settings.extensions) ? (settings.extensions as unknown[]) : [];
  const changed = change(extensions);
  await replaceFile(file, `${JSON.stringify({ ...settings, extensions: changed }, null, 2)}\n`);
  assert.deepStrictEqual(await settingsExtensions(file), changed);
}

/**
 * Adds `-builtin:mcp` to the `extensions` of `<agentDir>/settings.json`, as
 * pi-mcp-adapter or a user does, and fails when it is already there.
 */
export async function turnOffBuiltinMcp(agentDir: string): Promise<void> {
  await changeUserExtensions(agentDir, (extensions) => {
    assert.ok(!extensions.includes(BUILTIN_OFF_ENTRY), "Pi's built-in MCP is already turned off");
    return [...extensions, BUILTIN_OFF_ENTRY];
  });
}

/**
 * Removes `-builtin:mcp` from the `extensions` of `<agentDir>/settings.json`,
 * as a user does (P1-DC-08), and fails when it is not there.
 */
export async function turnOnBuiltinMcp(agentDir: string): Promise<void> {
  await changeUserExtensions(agentDir, (extensions) => {
    assert.ok(extensions.includes(BUILTIN_OFF_ENTRY), "Pi's built-in MCP is not turned off");
    return extensions.filter((entry) => entry !== BUILTIN_OFF_ENTRY);
  });
}

/**
 * Returns the text of the stub pid file `name` in `harness`, or `undefined`
 * when the file is gone: a stub removes its file when its stdin closes, so a
 * stub that exits between the listing and the read takes its file with it.
 */
async function readStubPidFile(harness: string, name: string): Promise<string | undefined> {
  try {
    return await readFile(path.join(harness, name), "utf8");
  } catch (error: unknown) {
    if (isMissing(error)) {
      return undefined;
    }

    throw error;
  }
}

/**
 * Returns the pids that the pid files of the stub MCP servers in `harness`
 * name, none when the directory is absent. A file that vanishes before it is
 * read belongs to a stub that exited, so it names no pid.
 */
export async function stubPidsIn(harness: string): Promise<readonly number[]> {
  let names: readonly string[];
  try {
    await runFile(harness, ".");
    names = await stubPidFiles(harness);
  } catch (error: unknown) {
    if (isMissing(error)) {
      return [];
    }

    throw error;
  }

  const texts = await Promise.all(names.map((name) => readStubPidFile(harness, name)));
  return names.flatMap((name, index) => {
    const text = texts[index];
    if (text === undefined) {
      return [];
    }

    const pid = Number(text.trim());
    assert.ok(Number.isInteger(pid) && pid > 0, `${name} names no pid: ${text}`);
    return [pid];
  });
}

/** Waits until every process of `pids` has exited, and fails with the live ones after `timeoutMs`. */
export async function waitUntilProcessesExit(
  pids: readonly number[],
  timeoutMs: number,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const running = pids.filter((pid) => isRunning(pid));
    if (running.length === 0) {
      return;
    }

    if (Date.now() >= deadline) {
      assert.fail(`these processes still run after ${timeoutMs} ms: ${running.join(", ")}`);
    }

    await delay(POLL_MS);
  }
}

// D-CF6-05: one probe report of every tool Pi has. Pi runs the probe's
// command to completion before it answers, with no dialog and no error.
async function probedRegistry(pi: PiProcess): Promise<RegistrySnapshot> {
  const { response, entries, extensionErrors, dialogs } = await pi.request({
    type: "prompt",
    message: `/${REGISTRY_PROBE_COMMAND}`,
  });
  assert.deepStrictEqual(
    [response.data, extensionErrors, dialogs],
    [{ disposition: "handled" }, [], []],
  );
  return readRegistrySnapshot(entries);
}

/**
 * Returns the registry probe's report from the profile Pi `pi` once two
 * reports taken a quiet interval apart agree, and fails when the registry
 * does not settle before the listing deadline.
 */
export async function settledRegistry(pi: PiProcess): Promise<RegistrySnapshot> {
  const deadline = Date.now() + TOOL_LISTING_TIMEOUT_MS;
  let previous = await probedRegistry(pi);
  for (;;) {
    await delay(REGISTRY_QUIET_MS);
    const current = await probedRegistry(pi);
    if (isDeepStrictEqual(current, previous)) {
      return current;
    }

    if (Date.now() > deadline) {
      assert.fail(`pi's tool registry did not settle: ${JSON.stringify([previous, current])}`);
    }

    previous = current;
  }
}

// pi-mcp-adapter keeps this many characters of a tool name that is too long.
const ADAPTER_KEPT_NAME_LENGTH = 55;

// The plugin that a stub names when a user configured its server.
const USER_STUB_PLUGIN = "user";

// D-PO5-04: whether pi-mcp-adapter gave `toolName` to a tool of the stub
// `server` of `plugin` that this extension registered in memory, or that a user
// configured under the key `server`. Such a name starts with the name of the
// server's own proxy tool and two underscores, cut like the name itself. The
// proxy tool stands for no listed tool.
function isNamedAfterProxy(toolName: string, plugin: string, server: string): boolean {
  const key = plugin === USER_STUB_PLUGIN ? server : generatedMcpServerKey(plugin, server);
  const proxy = adapterProxyName(key);
  const start = `${proxy}__`.slice(0, ADAPTER_KEPT_NAME_LENGTH);
  return toolName !== proxy && toolName.startsWith(start);
}

// Whether the registry of `snapshot` holds a tool that `implementation` names
// for the stub `server` of `plugin`: one that starts with the server's tool
// prefix, or, when the implementation cannot promise a prefix, the full name
// it gives one of `tools`, the tools the stub logged. Under pi-mcp-adapter, a
// server that runs without an entry, or that a user configured, has another
// prefix, which counts too. A
// stub logs the plugin argument it started with, and the last segment of that
// argument is the plugin's name.
function hasStubTool(
  implementation: McpProfile,
  snapshot: RegistrySnapshot,
  plugin: string,
  server: string,
  tools: readonly string[],
): boolean {
  const profile = profileFor(implementation);
  const name = path.basename(plugin);
  const prefix = profile.toolNamePrefix(name, server);
  const isListed = (toolName: string): boolean =>
    prefix === undefined
      ? tools.some((tool) => profile.toolName(name, server, tool) === toolName)
      : toolName.startsWith(prefix);
  return snapshot.allTools.some(
    (entry) =>
      isListed(entry.name) ||
      (implementation === "adapter" && isNamedAfterProxy(entry.name, name, server)),
  );
}

// Whether `implementation` finished listing the tools of the stub: the stub
// logged a tools/list for the server, and either no stub runs or Pi has a tool
// of the server. pi-mcp-adapter closes the listing connection of a `lazy`
// server, so for it no running stub ends the wait. It keeps the connection of
// a server whose lifecycle keeps it alive (D-PG9-01), and Pi's built-in MCP
// always keeps it, so then the wait ends once the implementation registered a
// tool of the server with Pi. `plugin` is the argument the stub logs: a stub
// started with the plugin root is named by that path.
async function listingDone(
  implementation: McpProfile,
  pi: PiProcess,
  harness: string,
  plugin: string,
  server: string,
): Promise<boolean> {
  const tools = listedTools(await readStubRequests(harness), plugin, server);
  if (tools.length === 0) {
    return false;
  }

  if (implementation === "adapter" && (await stubPidFiles(harness)).length === 0) {
    return true;
  }

  return hasStubTool(implementation, await probedRegistry(pi), plugin, server, tools);
}

/**
 * Waits until the MCP implementation `implementation` of the profile Pi `pi`
 * has listed the tools of the stub `server` started for `plugin`, whose
 * stand-ins log into `harness`, and fails with the stubs' log after the
 * listing deadline.
 */
export async function waitForStubListing(
  implementation: McpProfile,
  pi: PiProcess,
  harness: string,
  plugin: string,
  server: string,
): Promise<void> {
  const deadline = Date.now() + TOOL_LISTING_TIMEOUT_MS;
  for (;;) {
    if (await listingDone(implementation, pi, harness, plugin, server)) {
      return;
    }

    if (Date.now() > deadline) {
      const [requests, running] = await Promise.all([
        readStubRequests(harness),
        stubPidFiles(harness),
      ]);
      assert.fail(
        `the ${implementation} mcp implementation did not finish listing the tools of ${plugin}/${server}: ${JSON.stringify({ requests, running })}`,
      );
    }

    await delay(POLL_MS);
  }
}

/** Waits until the profile Pi `pi` lists the tool `toolName`, and fails after the listing deadline. */
export async function waitForTool(pi: PiProcess, toolName: string): Promise<void> {
  const deadline = Date.now() + TOOL_LISTING_TIMEOUT_MS;
  for (;;) {
    const names = (await probedRegistry(pi)).allTools.map(({ name }) => name);
    if (names.includes(toolName)) {
      return;
    }

    if (Date.now() > deadline) {
      assert.fail(`pi has no tool ${toolName}, only ${names.join(", ")}`);
    }

    await delay(POLL_MS);
  }
}

// The MCP implementation that the Pi of `snapshot` runs, by the extension's
// own rule over the slash commands the probe reported (DUAL-02).
function reportedImplementation(snapshot: RegistrySnapshot): McpImplementation {
  return classifyMcpImplementation(
    snapshot.commands.map(({ name, source, path: sourcePath }) => ({ name, source, sourcePath })),
  );
}

// Whether the Pi of `snapshot` runs pi-mcp-adapter and has no tool of some
// stub server whose tools/list a stub logged in `harness`.
async function adapterToolMissing(snapshot: RegistrySnapshot, harness: string): Promise<boolean> {
  if (reportedImplementation(snapshot) !== "adapter") {
    return false;
  }

  const listings = (await readStubRequests(harness)).filter(
    (request) => request.method === "tools/list",
  );
  return listings.some(
    ({ plugin, server, tool }) => !hasStubTool("adapter", snapshot, plugin, server, [tool]),
  );
}

/**
 * Returns the registry probe's report from the profile Pi `pi`, as
 * `settledRegistry` does. When the Pi runs pi-mcp-adapter, it first reads the
 * registry every `POLL_MS` until Pi has a tool of every stub server whose
 * tools/list a stub logged in `harness`, for at most `ADAPTER_TOOLS_WAIT_MS`.
 * Every pass reads the registry; there is no fixed sleep. The wait itself
 * never fails, so a missing tool fails the step that compares the tools
 * (P3-DC-111).
 */
export async function registryAfterListing(
  pi: PiProcess,
  harness: string,
): Promise<RegistrySnapshot> {
  const deadline = Date.now() + ADAPTER_TOOLS_WAIT_MS;
  for (;;) {
    const missing = await adapterToolMissing(await probedRegistry(pi), harness);
    if (!missing || Date.now() >= deadline) {
      break;
    }

    await delay(POLL_MS);
  }

  return settledRegistry(pi);
}
