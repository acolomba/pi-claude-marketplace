// test/integration/mcp-runtime-register-conformance.test.ts
//
// Peer conformance (ITSCOPE-01) of the plugin MCP servers that run in
// pi-mcp-adapter's memory (D-PO5-03). It runs the holder of these servers
// against the cached pi-mcp-adapter in a real Pi. No scenario shows this,
// because the judge of the options still blocks each server whose `command`,
// `args`, or `url` names a secret.

import assert from "node:assert/strict";
import { once } from "node:events";
import { access, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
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
import type { AddressInfo } from "node:net";
import type { TestContext } from "node:test";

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

/** Writes the record of the plugin, which declares `servers`, into `scope`. */
async function writeRecord(
  sandbox: ProbeSandbox,
  servers: readonly { readonly name: string; readonly config: Readonly<Record<string, unknown>> }[],
  scope: "user" | "project" = "user",
): Promise<void> {
  const source = path.join(sandbox.home, "catalog");
  const pluginRoot = path.join(source, "plugins", PLUGIN);
  await mkdir(pluginRoot, { recursive: true });
  await seedState(
    path.join(
      scope === "user" ? sandbox.agentDir : path.join(sandbox.cwd, ".pi"),
      "pi-claude-marketplace",
    ),
    stateFor(scope, source, {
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

/** The hooks know the server of both, and a limit on `get-it` refuses it through the first. */
const SRV_JUDGED: RegisterProbeReport["judged"] = {
  mcp__plugin_my_demo_srv_: [KEY, "refused"],
  mcp__plugin_my_demo_srv___echo: [KEY, "passes"],
};

/** What the probe sees when `srv` runs and answers one `PING`. */
const SRV_REPORT: RegisterProbeReport = {
  keysAtSessionStart: [KEY],
  keys: [KEY],
  tools: SRV_TOOLS,
  statuses: { [KEY]: "connected" },
  judged: SRV_JUDGED,
  answers: [["echo:ping"]],
};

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
  assert.deepStrictEqual(report, SRV_REPORT);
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
  const firstReport = await reportOf(first, [PING]);
  await first.stop();
  const second = await sandbox.start(launch);
  const secondReport = await reportOf(second, [PING]);

  // assert
  // With no cache yet, the adapter reads its files again at `session_start`.
  assert.deepStrictEqual(
    { ...firstReport, keysAtSessionStart: [] },
    { ...SRV_REPORT, keysAtSessionStart: [] },
  );
  // With its cache, it starts late, and it still has the old entry then.
  assert.deepStrictEqual(secondReport, { ...SRV_REPORT, keysAtSessionStart: [] });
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
    judged: SRV_JUDGED,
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
  assert.deepStrictEqual(report, SRV_REPORT);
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

// A stdio server that lists two tools and answers a call with the tool's name.
const TWO_TOOLS_SERVER = `
import { createInterface } from "node:readline";
const inputSchema = { type: "object", properties: {} };
const results = {
  initialize: ({ protocolVersion }) => ({
    protocolVersion,
    capabilities: { tools: {} },
    serverInfo: { name: "two-tools", version: "1.0.0" },
  }),
  "tools/list": () => ({ tools: ["get-it", "echo"].map((name) => ({ name, inputSchema })) }),
  "tools/call": ({ name }) => ({ content: [{ type: "text", text: name }] }),
};
createInterface({ input: process.stdin })
  .on("line", (line) => {
    const { id, method, params } = JSON.parse(line);
    if (id !== undefined) {
      const result = results[method]?.(params) ?? {};
      process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id, result }) + "\\n");
    }
  })
  .on("close", () => process.exit(0));
`;

/** Starts a server on loopback that answers each request with 500 and its own address. */
async function startBrokenServer(t: TestContext): Promise<string> {
  const server = createServer((request, response) => {
    response.writeHead(500, { "content-type": "text/plain" });
    response.end(`the server at ${String(request.url)} is broken`);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  return `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`;
}

test("D-PO5-04: hooks and tool limits know the server of each tool that Pi lists, and a server that fails logs its key and a code", async (t) => {
  // arrange
  const sandbox = await createProbeSandbox(t);
  const address = await startBrokenServer(t);
  const script = path.join(sandbox.home, "two-tools.mjs");
  await writeFile(script, TWO_TOOLS_SERVER);
  const long = "s".repeat(60);
  await writeRecord(sandbox, [
    {
      name: "srv",
      config: { command: process.execPath, args: [script, "${user_config.token}"] },
    },
    { ...SRV, name: long },
    { name: "web", config: { type: "http", url: `${address}/\${user_config.token}/mcp` } },
  ]);
  await writeSecret(sandbox, SECRET);
  const pi = await sandbox.start({ probe: PROBE, first: "probe", debugLog: true });

  // act
  const report = await reportOf(pi, []);
  const log = await pi.settledStderr(200);

  // assert
  const longKey = `plugin_my-demo_${long}_`;
  const webKey = "plugin_my-demo_web_";
  const servers = Object.values(report.judged).map(([server]) => server);
  const answers = Object.fromEntries(
    Object.entries(report.judged).filter(([, [server]]) => server === KEY),
  );
  assert.deepStrictEqual(new Set(report.keys), new Set([KEY, longKey, webKey]));
  assert.deepStrictEqual(servers.sort(), [longKey, longKey, KEY, KEY, KEY].sort());
  assert.deepStrictEqual(answers, {
    ...SRV_JUDGED,
    mcp__plugin_my_demo_srv___get_it: [KEY, "refused"],
  });
  assert.deepStrictEqual(report.statuses, {
    [KEY]: "connected",
    [longKey]: "connected",
    [webKey]: "failed",
  });
  assert.deepStrictEqual(
    log.split("\n").filter((line) => line.startsWith("[mcp]")),
    [`[mcp] MCP server ${webKey} is not connected after the load: server_backoff`],
  );
  assert.doesNotMatch(log, /dummy-value|127\.0\.0\.1/u);
});

for (const { trust, seen, starts } of [
  { trust: true, seen: SRV_REPORT, starts: [`${SECRET}/${PLUGIN} srv`] },
  {
    trust: false,
    seen: {
      keysAtSessionStart: [],
      keys: [],
      tools: [],
      statuses: {},
      judged: {},
      answers: ["server_not_found"],
    },
    starts: [],
  },
]) {
  test(`T-05-21: ${trust ? "runs" : "does not run"} the server of a project whose trust in Pi is ${String(trust)}`, async (t) => {
    // arrange
    const sandbox = await createProbeSandbox(t);
    await writeRecord(sandbox, [SRV], "project");
    await writeSecret(sandbox, SECRET);
    await writeFile(
      path.join(sandbox.agentDir, "trust.json"),
      JSON.stringify({ [sandbox.cwd]: trust }),
    );
    const pi = await sandbox.start({ probe: PROBE, first: "probe" });

    // act
    const report = await reportOf(pi, [PING]);

    // assert
    assert.deepStrictEqual(report, seen);
    assert.deepStrictEqual(await stubStarts(sandbox), starts);
  });
}

test("D-PO5-03: a server in memory runs in a background child of pi-subagents too", async (t) => {
  // arrange
  const sandbox = await createProbeSandbox(t);
  await writeRecord(sandbox, [SRV]);
  await writeSecret(sandbox, SECRET);
  const pi = await sandbox.start({ probe: PROBE, first: "probe", backgroundChild: true });

  // act
  const report = await reportOf(pi, [PING]);

  // assert
  assert.deepStrictEqual(report, SRV_REPORT);
});
