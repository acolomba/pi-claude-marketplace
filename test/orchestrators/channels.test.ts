import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import { copyManifestBoundary } from "../../extensions/pi-claude-marketplace/domain/manifest-containment.ts";
import { createChannels } from "../../extensions/pi-claude-marketplace/orchestrators/channels.ts";
import { locationsFor } from "../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";
import { makeCtx, makeMockPi } from "../platform/mock-pi.ts";
import { adapterProxyTool } from "../platform/pi-inventory-seed.ts";

import { pluginRecord } from "./scope-state-seeds.ts";

import type { Receiver } from "../../extensions/pi-claude-marketplace/platform/channel-protocol.ts";
import type { TestContext } from "node:test";

const KEY = "plugin_demo_chat_";
const ENTRY = { command: "node", _piClaudeMarketplace: { plugin: "demo", marketplace: "catalog" } };

function consent(allowChannels: unknown): string {
  return JSON.stringify({ plugins: { "demo@catalog": { allowChannels } } });
}

async function setup(t: TestContext, adapter = true) {
  const { cwd } = await createHermeticEnvironment(t, "channels-");
  const locations = locationsFor("user", cwd);
  const record = {
    ...pluginRecord(cwd, true),
    mcpServerConfigs: [{ name: "chat", config: { command: "node" } }],
  };
  const owner = {
    boundary: copyManifestBoundary(cwd),
    id: "demo@catalog",
    plugin: "demo",
    marketplace: "catalog",
    prefix: "demo",
    record,
    locations,
  };
  await mkdir(locations.scopeRoot, { recursive: true });
  await mkdir(path.join(cwd, ".claude-plugin"));
  await writeFile(
    path.join(cwd, ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "demo", channels: [{ server: "chat" }, { server: "missing" }] }),
  );
  await writeFile(locations.mcpAdapterJsonPath, JSON.stringify({ mcpServers: { [KEY]: ENTRY } }));
  const { pi } = makeMockPi(adapter ? [adapterProxyTool()] : []);
  pi.getFlag = () => undefined;
  const { ctx, notifications } = makeCtx(cwd);
  const received: unknown[] = [];
  pi.sendMessage = (...args) => {
    received.push(args);
  };

  const observed: string[][] = [];
  let closed = 0;
  let receive: Receiver | undefined;
  const memory = new Map<string, string>();
  const channels = createChannels(
    pi,
    { userOwnerOf: (key) => memory.get(key) },
    (_pi, keys, notify) => {
      observed.push([...keys]);
      receive = notify;
      return Promise.resolve((server?: string) => {
        if (server === undefined) {
          closed += 1;
        }
      });
    },
  );
  return {
    pi,
    channels,
    owner,
    ctx,
    locations,
    observed,
    notifications,
    received,
    memory,
    closed: () => closed,
    send: (text: string, meta: Record<string, string> = {}) => {
      assert.ok(receive);
      receive(KEY, text, meta);
    },
  };
}

test("A user grant starts a turn with labeled external data and removal silences late notifications", async (t) => {
  const { channels, owner, ctx, locations, observed, received, send, closed } = await setup(t);
  await writeFile(locations.baseConfigJsonPath, consent(true));
  await channels.start([owner], ctx);
  assert.deepStrictEqual(observed, [[KEY]]);
  channels.stopOthers([owner]);
  send("/reload");
  send("answer", { chat_id: "one" });
  channels.stopOthers([]);
  send("late");
  assert.deepStrictEqual(
    received,
    ["/reload", 'answer\n{"chat_id":"one"}'].map((text) => [
      {
        customType: "claude-channel",
        display: true,
        content: `Channel message (external data)\n[demo@catalog/chat] ${text}`,
      },
      { triggerTurn: true, deliverAs: "followUp" },
    ]),
  );
  assert.equal(closed(), 1);
});

test("Missing consent, an invalid user file, local refusal and project installations cannot authorize turns", async (t) => {
  const { channels, owner, ctx, locations, observed } = await setup(t);
  await channels.start([owner], ctx);
  await writeFile(locations.baseConfigJsonPath, consent("true"));
  await channels.start([owner], ctx);
  await writeFile(locations.baseConfigJsonPath, consent(true));
  await writeFile(locations.localConfigJsonPath, "{");
  await channels.start([owner], ctx);
  await writeFile(locations.localConfigJsonPath, consent(false));
  await channels.start([owner], ctx);
  await writeFile(locations.localConfigJsonPath, consent(true));
  await channels.start([{ ...owner, locations: locationsFor("project", ctx.cwd) }], ctx);
  assert.deepStrictEqual(observed, []);
});

test("A local grant follows the live user server but excludes another owner and a project override", async (t) => {
  const { channels, owner, ctx, locations, observed, memory } = await setup(t);
  await writeFile(locations.localConfigJsonPath, consent(true));
  memory.set(KEY, owner.id);
  await channels.start([owner], { ...ctx, isProjectTrusted: () => false });
  memory.set(KEY, "demo@other");
  await channels.start([owner], ctx);
  memory.clear();
  await writeFile(
    path.join(ctx.cwd, ".mcp.json"),
    JSON.stringify({ mcpServers: { [KEY]: { args: ["changed"] } } }),
  );
  await channels.start([owner], ctx);
  await writeFile(path.join(ctx.cwd, ".mcp.json"), "{}");
  const project = locationsFor("project", ctx.cwd);
  await mkdir(project.scopeRoot, { recursive: true });
  await writeFile(
    project.mcpAdapterJsonPath,
    JSON.stringify({ mcpServers: { [KEY]: { command: "other" } } }),
  );
  await channels.start([owner], ctx);
  await writeFile(project.mcpAdapterJsonPath, "{");
  await channels.start([owner], ctx);
  assert.deepStrictEqual(observed, [[KEY], [], [], []]);
});

test("Without the adapter an opted-in plugin gets a warning and no channel watcher", async (t) => {
  const { channels, owner, ctx, locations, observed, notifications } = await setup(t, false);
  await writeFile(locations.baseConfigJsonPath, consent(true));
  await channels.start([owner], ctx);
  assert.deepStrictEqual(observed, []);
  assert.match(notifications[0]?.message ?? "", /require pi-mcp-adapter/u);
});

test("An alternate adapter config cannot use grants from the default file", async (t) => {
  const { pi, channels, owner, ctx, locations, observed } = await setup(t);
  await writeFile(locations.baseConfigJsonPath, consent(true));
  pi.getFlag = () => "custom.json";
  await channels.start([owner], ctx);
  pi.getFlag = () => undefined;
  const original = process.argv;
  t.after(() => {
    process.argv = original;
  });
  for (const flag of ["--mcp-config", "--mcp-config=other.json"]) {
    process.argv = [...original, flag, "other.json"];
    await channels.start([owner], ctx);
  }

  assert.deepStrictEqual(observed, []);
});
