// test/integration/mcp-runtime-register-conformance.test.ts
//
// Peer conformance (ITSCOPE-01) of the plugin MCP servers that run in
// pi-mcp-adapter's memory (D-PO5-03). It runs the holder of these servers
// against the cached pi-mcp-adapter in a real Pi. No scenario shows this,
// because the judge of the options still blocks each server whose `command`,
// `args`, or `url` names a secret.

import assert from "node:assert/strict";
import { access, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { MCP_STUB_SERVER, readStubRequests } from "../../features/lib/mcp-stub-server.ts";
import { within } from "../../features/lib/subagent-hook-session.ts";
import { pluginRecord, savedKey, seedState, stateFor } from "../orchestrators/scope-state-seeds.ts";

import { MCP_RUNTIME_REGISTER_PROBE } from "./mcp-runtime-register-probe.ts";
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

test("D-PO5-03: a server with a secret in an argument runs from the adapter's memory and is in no file", async (t) => {
  // arrange
  const sandbox = await createProbeSandbox(t);
  await writeRecord(sandbox, [SRV]);
  await writeSecret(sandbox, SECRET);
  const pi = await sandbox.start({ probe: PROBE, first: "probe" });

  // act
  const report = await reportOf(pi, [{ server: KEY, tool: "echo", text: "ping" }]);

  // assert
  assert.deepStrictEqual(report, {
    keysAtSessionStart: [KEY],
    keys: [KEY],
    answers: [["echo:ping"]],
  });
  assert.deepStrictEqual(await stubStarts(sandbox), [`${SECRET}/${PLUGIN} srv`]);
  await assert.rejects(access(path.join(sandbox.agentDir, "mcp-adapter.json")), {
    code: "ENOENT",
  });
});
