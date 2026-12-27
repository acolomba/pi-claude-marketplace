// test/integration/mcp-runtime-register-conformance.test.ts
//
// Peer conformance (ITSCOPE-01) of the plugin MCP servers that run in
// pi-mcp-adapter's memory (D-PO5-03). It runs the holder of these servers
// against the cached pi-mcp-adapter in a real Pi. No scenario shows this,
// because the judge of the options still blocks each server whose `command`,
// `args`, or `url` names a secret.

import assert from "node:assert/strict";
import { access, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { CLAUDE_MARKETPLACE_MARKER_KEY } from "../../extensions/pi-claude-marketplace/bridges/mcp/marker.ts";
import { MCP_STUB_SERVER, readStubRequests } from "../../features/lib/mcp-stub-server.ts";
import { within } from "../../features/lib/subagent-hook-session.ts";
import { pluginRecord, savedKey, seedState, stateFor } from "../orchestrators/scope-state-seeds.ts";

import {
  MCP_RUNTIME_REGISTER_PROBE,
  NEXT_SECRETS_FILE,
  STALE_ENTRY_FILE,
} from "./mcp-runtime-register-probe.ts";
import { createProbeSandbox } from "./probe-pi.ts";

import type { PiProcess } from "../../features/lib/pi-process.ts";
import type { RegisterProbeCall, RegisterProbeReport } from "./mcp-runtime-register-probe.ts";
import type { ProbeSandbox } from "./probe-pi.ts";

// The first answer waits for Pi's start, which compiles both extensions, and
// for the adapter's own wait on its servers.
const ANSWER_TIMEOUT_MS = 180_000;

const PROBE = fileURLToPath(new URL("mcp-runtime-register-probe.ts", import.meta.url));

const SECRET = "dummy-value-7";
const PLUGIN = "my-demo";
const KEY = "plugin_my-demo_srv_";

// The stub writes its second argument into its log, so the log shows what the
// adapter filled in.
const SRV = {
  name: "srv",
  config: {
    command: process.execPath,
    args: [MCP_STUB_SERVER, `\${user_config.token}/${PLUGIN}`, "srv"],
  },
};

/** Writes the user's record of the plugin, which declares `servers`. */
async function writeRecord(
  sandbox: ProbeSandbox,
  servers: readonly { readonly name: string; readonly config: Readonly<Record<string, unknown>> }[],
): Promise<void> {
  const source = path.join(sandbox.home, "catalog");
  const pluginRoot = path.join(source, "plugins", PLUGIN);
  await mkdir(pluginRoot, { recursive: true });
  await seedState(
    path.join(sandbox.agentDir, "pi-claude-marketplace"),
    stateFor("user", source, {
      [PLUGIN]: {
        ...pluginRecord(pluginRoot, true),
        mcpServerConfigs: [...servers],
        userConfig: {
          token: { type: "string", title: "Token", description: "The token.", sensitive: true },
        },
      },
    }),
  );
}

/** Saves `secret` as the plugin's token, for the source of its marketplace (D-PO-06). */
async function writeSecret(sandbox: ProbeSandbox, secret: string): Promise<void> {
  const key = savedKey(`${PLUGIN}@catalog`, path.join(sandbox.home, "catalog"));
  await writeFile(
    path.join(sandbox.agentDir, "claude-plugins.secrets.json"),
    JSON.stringify({ pluginSecrets: { [key]: { options: { token: secret } } } }),
  );
}

/** What the probe saw until its command, which makes `calls`. */
async function reportOf(
  pi: PiProcess,
  calls: readonly RegisterProbeCall[],
): Promise<RegisterProbeReport> {
  const { entries, extensionErrors } = await within(
    pi.request({
      type: "prompt",
      message: `/${MCP_RUNTIME_REGISTER_PROBE} ${JSON.stringify(calls)}`,
    }),
    ANSWER_TIMEOUT_MS,
    "the probe's command",
  );
  assert.deepStrictEqual(extensionErrors, []);
  const report = entries.find(({ customType }) => customType === MCP_RUNTIME_REGISTER_PROBE);
  assert.ok(report !== undefined, "the probe gave no report");
  return report.data as RegisterProbeReport;
}

/** The arguments with which the stub was started, once for each start. */
async function stubStarts(sandbox: ProbeSandbox): Promise<readonly string[]> {
  return (await readStubRequests(sandbox.harness))
    .filter(({ method }) => method === "initialize")
    .map(({ plugin, server }) => `${plugin} ${server}`);
}

/**
 * What Pi lists for the server, where each `-` of the key is a `_`: the
 * adapter's one tool for the whole server, and the stub's tool.
 */
const SRV_TOOLS = ["mcp__plugin_my_demo_srv_", "mcp__plugin_my_demo_srv___echo"];

/** A call that the stub answers with `echo:ping`. */
const PING: RegisterProbeCall = { server: KEY, tool: "echo", text: "ping" };

test("D-PO5-03: a server with a secret in an argument runs from the adapter's memory, its tools are there after the load, and no file has it", async (t) => {
  // arrange
  const sandbox = await createProbeSandbox(t);
  await writeRecord(sandbox, [SRV]);
  await writeSecret(sandbox, SECRET);
  const pi = await sandbox.start({ probe: PROBE, first: "probe" });

  // act
  const report = await reportOf(pi, [PING]);

  // assert
  assert.deepStrictEqual(report, {
    keysAtSessionStart: [KEY],
    keys: [KEY],
    tools: SRV_TOOLS,
    statuses: { [KEY]: "connected" },
    answers: [["echo:ping"]],
  });
  assert.deepStrictEqual(await stubStarts(sandbox), [`${SECRET}/${PLUGIN} srv`]);
  await assert.rejects(access(path.join(sandbox.agentDir, "mcp-adapter.json")), {
    code: "ENOENT",
  });
});

test("D-PO5-03: a server whose entry the adapter read before it went is registered after the load, at each start", async (t) => {
  // arrange
  const sandbox = await createProbeSandbox(t);
  await writeRecord(sandbox, [SRV]);
  await writeSecret(sandbox, SECRET);
  await writeFile(path.join(sandbox.agentDir, STALE_ENTRY_FILE), KEY);
  const launch = {
    probe: PROBE,
    first: "adapter",
    userServers: { [KEY]: { command: process.execPath, args: ["--version"], disabled: true } },
  } as const;

  // act
  const first = await sandbox.start(launch);
  const { keysAtSessionStart: _timing, ...firstReport } = await reportOf(first, [PING]);
  await first.stop();
  const second = await sandbox.start(launch);
  const secondReport = await reportOf(second, [PING]);

  // assert
  const afterLoad: Omit<RegisterProbeReport, "keysAtSessionStart"> = {
    keys: [KEY],
    tools: SRV_TOOLS,
    statuses: { [KEY]: "connected" },
    answers: [["echo:ping"]],
  };
  assert.deepStrictEqual(firstReport, afterLoad);
  // With its cache, the adapter starts late and still has the old entry then.
  assert.deepStrictEqual(secondReport, { keysAtSessionStart: [], ...afterLoad });
});

test("D-08-02: a server that the user disabled is registered and does not start, and the others do", async (t) => {
  // arrange
  const sandbox = await createProbeSandbox(t);
  await writeRecord(sandbox, [SRV, { ...SRV, name: "off" }]);
  await writeSecret(sandbox, SECRET);
  const off = "plugin_my-demo_off_";
  await writeFile(
    path.join(sandbox.agentDir, "mcp-adapter.json"),
    JSON.stringify({
      mcpServers: {},
      [CLAUDE_MARKETPLACE_MARKER_KEY]: {
        serverChoices: {
          [off]: { plugin: PLUGIN, marketplace: "catalog", fields: { disabled: true } },
        },
      },
    }),
  );
  const pi = await sandbox.start({ probe: PROBE, first: "probe" });

  // act
  const report = await reportOf(pi, []);

  // assert
  assert.deepStrictEqual(report, {
    keysAtSessionStart: [KEY, off],
    keys: [KEY, off],
    tools: SRV_TOOLS,
    statuses: { [KEY]: "connected", [off]: "disabled" },
    answers: [],
  });
  assert.deepStrictEqual(await stubStarts(sandbox), [`${SECRET}/${PLUGIN} srv`]);
});

test("T-05-25: a secret that changes before the load ends the old server and starts one with the new secret", async (t) => {
  // arrange
  const sandbox = await createProbeSandbox(t);
  await writeRecord(sandbox, [SRV]);
  await writeSecret(sandbox, "dummy-value-8");
  await rename(
    path.join(sandbox.agentDir, "claude-plugins.secrets.json"),
    path.join(sandbox.agentDir, NEXT_SECRETS_FILE),
  );
  await writeSecret(sandbox, SECRET);
  const pi = await sandbox.start({ probe: PROBE, first: "probe" });

  // act
  const report = await reportOf(pi, [PING]);

  // assert
  assert.deepStrictEqual(report, {
    keysAtSessionStart: [KEY],
    keys: [KEY],
    tools: SRV_TOOLS,
    statuses: { [KEY]: "connected" },
    answers: [["echo:ping"]],
  });
  assert.strictEqual((await stubStarts(sandbox)).at(-1), `dummy-value-8/${PLUGIN} srv`);
});

/** What the adapter's cache file holds: its text, and the hash of the server's definition. */
async function cachedServer(
  sandbox: ProbeSandbox,
): Promise<{ readonly text: string; readonly hash: string | undefined }> {
  const text = await readFile(path.join(sandbox.agentDir, "mcp-cache.json"), "utf8");
  const { servers } = JSON.parse(text) as {
    readonly servers: Readonly<Record<string, { readonly configHash: string }>>;
  };
  return { text, hash: servers[KEY]?.configHash };
}

test("T-05-22: the adapter's cache does not hold the secret, and its hash of the definition is new at each start", async (t) => {
  // arrange
  const sandbox = await createProbeSandbox(t);
  await writeRecord(sandbox, [SRV]);
  await writeSecret(sandbox, SECRET);

  // act
  const first = await sandbox.start({ probe: PROBE, first: "probe" });
  await reportOf(first, [PING]);
  await first.stop();
  const firstCache = await cachedServer(sandbox);
  const second = await sandbox.start({ probe: PROBE, first: "probe" });
  await reportOf(second, [PING]);
  await second.stop();
  const secondCache = await cachedServer(sandbox);

  // assert
  assert.ok(firstCache.hash !== undefined && secondCache.hash !== undefined);
  assert.notStrictEqual(firstCache.hash, secondCache.hash);
  assert.doesNotMatch(firstCache.text + secondCache.text, /dummy-value/u);
});
