/** @fileoverview Compare two independent Pi terminals against the same local catalog. */

import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { cp, mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import { listedTools, readStubRequests } from "./mcp-stub-server.ts";
import { REGISTRY_PROBE_COMMAND } from "./pi-registry-probe/snapshot.ts";
import { PiTuiSession } from "./pi-tui.ts";
import {
  callMessageRows,
  modelCallsOf,
  readModelScript,
  writeModelScript,
} from "./scripted-model/script.ts";
import { sendTerminalTurn } from "./scripted-model/terminal-turn.ts";
import { harnessDirectory, readLogLengths } from "./turn-records.ts";

import type { ScenarioWorld } from "../support/world.ts";
import type { McpProfile } from "./mcp-implementation.ts";
import type { RpcSandbox } from "./pi-rpc.ts";

const base = "claude-plugins.json";
const local = "claude-plugins.local.json";
const storage = "pi-claude-marketplace";
type Files = Map<string, string>;

function roots(sandbox: RpcSandbox) {
  return { user: sandbox.agentDir, project: path.join(sandbox.cwd, ".pi") };
}

// Only files managed by plugin commands. Pi settings, sessions and the offline
// completion cache can change on any read.
async function files(root: string): Promise<Files> {
  const result: Files = new Map();
  if (!existsSync(root)) {
    return result;
  }

  const entries = await readdir(root, { recursive: true, withFileTypes: true });
  for (const entry of entries) {
    const file = path.join(entry.parentPath, entry.name);
    const key = path.relative(root, file);
    if (
      ![base, local, "mcp.json", "mcp-adapter.json", storage + "/state.json"].includes(key) &&
      !key.startsWith(storage + "/resources/") &&
      !key.startsWith("agents/") &&
      !key.startsWith("workflows/")
    ) {
      continue;
    }

    if (entry.isDirectory()) {
      continue;
    }

    assert.ok(entry.isFile(), key);
    result.set(key, await readFile(file, "utf8"));
  }

  return result;
}

/** Returns the two physical declarations, records and staged files without normalizing bytes. */
export async function savedFiles(
  sandbox: RpcSandbox,
): Promise<{ user: Map<string, string>; project: Map<string, string> }> {
  const { user, project } = roots(sandbox);
  return { user: await files(user), project: await files(project) };
}

function relocate(data: string, from: RpcSandbox, to: RpcSandbox): string {
  return data
    .replaceAll(from.agentDir, to.agentDir)
    .replaceAll(from.cwd, to.cwd)
    .replaceAll(from.home, to.home);
}

async function counterpart(
  world: ScenarioWorld,
  source: RpcSandbox,
  before: Awaited<ReturnType<typeof savedFiles>>,
): Promise<RpcSandbox> {
  const root = await realpath(await mkdtemp(path.join(path.dirname(source.home), "typed-")));
  world.onRelease(() => rm(root, { recursive: true, force: true }));
  const target = {
    home: path.join(root, "home"),
    agentDir: path.join(root, "agent"),
    cwd: path.join(root, "project"),
  };
  for (const dir of [...Object.values(target), harnessDirectory(target.home)]) {
    await mkdir(dir, { recursive: true });
  }

  await cp(path.join(source.home, "marketplaces"), path.join(target.home, "marketplaces"), {
    recursive: true,
    filter: async (file) => {
      assert.equal(await realpath(file), file);
      return true;
    },
  });
  for (const scope of ["user", "project"] as const) {
    for (const [name, bytes] of before[scope]) {
      const dest = path.join(roots(target)[scope], name);
      await mkdir(path.dirname(dest), { recursive: true });
      await writeFile(dest, relocate(bytes, source, target));
    }
  }

  return target;
}

/** Asks the registry probe of a running Pi whether Pi has a skill. */
export async function checkRegistry(
  tui: PiTuiSession,
  profile: McpProfile,
  skill: string,
  active: boolean,
): Promise<void> {
  await tui.waitForQuiet(250, 20000);
  const mark = tui.markOutput();
  tui.sendLine("/" + REGISTRY_PROBE_COMMAND + " browser " + skill);
  await tui.waitForTextAfter(
    ["Browser registry", profile, skill, active ? "active" : "absent"].join(" "),
    mark,
    12000,
  );
}

/** Calls app's echo tool through the MCP implementation of the running terminal. */
export async function callStub(
  tui: PiTuiSession,
  profile: McpProfile,
  home: string,
): Promise<void> {
  const harness = harnessDirectory(home);
  const deadline = Date.now() + 15000;
  while (!listedTools(await readStubRequests(harness), "app", "stub").includes("echo")) {
    assert.ok(Date.now() < deadline, "The stub never listed echo");
    await delay(50);
  }

  const tool = "mcp__plugin_app_stub__echo";
  const args = { text: "ping" };
  const reply = "Browser call complete.";
  await writeModelScript(harness, [
    ...(profile === "adapter"
      ? [{ tool: "mcp", arguments: { tool, args } }]
      : [
          { tool: "tool_search", arguments: { query: "echo" } },
          { tool, arguments: args },
        ]),
    { reply },
  ]);
  const logs = await sendTerminalTurn(tui, "Call the stub", {
    harness,
    reply,
    lengths: await readLogLengths(harness),
    timeoutMs: 20000,
  });
  assert.ok(
    callMessageRows(modelCallsOf(logs)).some(
      ([, role, text]) => role === "tool result" && text.endsWith("returned: echo:ping"),
    ),
  );
  assert.equal(
    (await readStubRequests(harness)).filter((r) => r.method === "tools/call").length,
    1,
  );
}

/** Checks the live server list after a second reload in the same terminal. */
export async function checkNoServers(world: ScenarioWorld): Promise<void> {
  const tui = world.requireTuiSession();
  if (world.mcpProfile === "builtin") {
    const mark = tui.markOutput();
    tui.sendLine("/" + REGISTRY_PROBE_COMMAND + " servers");
    await tui.waitForTextAfter("Browser MCP servers 0", mark, 12000);
    return;
  }

  const harness = harnessDirectory(world.tokens.home);
  const reply = "Browser server list complete.";
  await writeModelScript(harness, [
    ...(await readModelScript(harness)),
    { tool: "mcp", arguments: {} },
    { reply },
  ]);
  const logs = await sendTerminalTurn(tui, "List the servers", {
    harness,
    reply,
    lengths: await readLogLengths(harness),
    timeoutMs: 20000,
  });
  assert.equal(callMessageRows(modelCallsOf(logs)).at(-1)?.[2], "mcp returned: no servers");
}

function normalized(data: Files, source: RpcSandbox, target: RpcSandbox): Files {
  const result: Files = new Map();
  for (const [file, text] of data) {
    const bytes = relocate(text, source, target);
    result.set(
      file,
      file === storage + "/state.json"
        ? bytes.replaceAll(
            /("(?:installedAt|updatedAt|lastUpdatedAt)":\s*")[^"]+(")/gu,
            "$1<time>$2",
          )
        : bytes,
    );
  }

  return result;
}

/** Seeds and runs the typed install in a disjoint home before the browser writes. */
export async function typedInstallation(
  world: ScenarioWorld,
  id: string,
  scope: string,
  config: string,
  version: string,
  server: boolean,
  enabled: boolean,
): Promise<() => Promise<void>> {
  assert.ok(scope === "user" || scope === "project");
  assert.ok(config === base || config === local);
  const [name = "", market = ""] = id.split("@");
  assert.ok(name && market);
  const { sandbox } = await world.oneShotPiLaunch();
  const before = await savedFiles(sandbox);
  const other = scope === "user" ? "project" : "user";
  const target = await counterpart(world, sandbox, before);
  const typed = await PiTuiSession.start(await world.browserTerminalOptions(target, server));
  world.onRelease(() => typed.stop());
  await typed.waitUntilReady(60000);
  const flags = (scope === "user" ? "" : " --scope project") + (config === local ? " --local" : "");
  const mark = typed.markOutput();
  typed.sendLine("/claude:plugin install " + id + flags);
  await typed.waitForTextAfter(enabled ? "(installed)" : "(disabled)", mark, 15000);
  const expected = await savedFiles(target);
  const file = storage + "/resources/skills/" + name + "-skill/SKILL.md";
  const active = before[other].has(file);
  const profile = world.mcpProfile;
  async function activate(tui: PiTuiSession, home: string) {
    await checkRegistry(tui, profile, name + "-skill", active);
    await tui.reload();
    await checkRegistry(tui, profile, name + "-skill", active || enabled);
    if (server) {
      await callStub(tui, profile, home);
    }
  }

  await activate(typed, target.home);
  await typed.stop();
  return async (): Promise<void> => {
    const after = await savedFiles(sandbox);
    assert.deepStrictEqual(after[other], before[other]);
    const unchanged = config === base ? local : base;
    const siblingBefore = before[scope].get(unchanged);
    const siblingAfter = after[scope].get(unchanged);
    if (siblingBefore !== siblingAfter) {
      assert.ok(siblingBefore !== undefined && siblingAfter !== undefined);
      const withoutTarget = (text: string) => {
        const parsed = JSON.parse(text) as { plugins?: Record<string, unknown> };
        if (parsed.plugins !== undefined) {
          parsed.plugins = Object.fromEntries(
            Object.entries(parsed.plugins).filter(([key]) => key !== id),
          );
        }

        return parsed;
      };

      assert.deepStrictEqual(withoutTarget(siblingAfter), withoutTarget(siblingBefore));
    }

    const declaration = after[scope].get(config);
    assert.ok(declaration?.includes(JSON.stringify(id)), config);
    const directory = version === "2.0.0" && name === "app" ? "project-tools" : market;
    const metadata = {
      names: [name + ":" + name + "-skill", name + "-skill"],
      pluginRoot: path.join(sandbox.home, "marketplaces", directory, "plugins", name),
      pluginData: path.join(roots(sandbox)[scope], storage, "data", market, name),
    };
    const skill = `---\nname: ${name}-skill\ndescription: A skill of ${name} ${version}.\npi-claude-marketplace: ${JSON.stringify(metadata)}\n---\n\nVersion ${version}.\n`;
    assert.equal(after[scope].get(file), enabled ? skill : undefined);
    for (const side of [scope, other] as const) {
      assert.deepStrictEqual(
        normalized(after[side], sandbox, target),
        normalized(expected[side], target, target),
      );
    }

    await activate(world.requireTuiSession(), sandbox.home);
    assert.deepStrictEqual(await savedFiles(sandbox), after);
  };
}
