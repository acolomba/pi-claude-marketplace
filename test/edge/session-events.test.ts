import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import { registerSessionEvents } from "../../extensions/pi-claude-marketplace/edge/session-events.ts";
import { createRuntimeServers } from "../../extensions/pi-claude-marketplace/orchestrators/mcp/runtime-servers.ts";
import { locationsFor } from "../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { pluginRecord, seedState, stateFor } from "../orchestrators/scope-state-seeds.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";
import { makeCtx, makeMockPi } from "../platform/mock-pi.ts";
import { adapterProxyTool } from "../platform/pi-inventory-seed.ts";

test("Only the parent registers event sources and refreshes them across commands until shutdown", async (t) => {
  const { cwd } = await createHermeticEnvironment(t, "session-events-");
  const { ctx } = makeCtx(cwd);
  const { pi, events } = makeMockPi([adapterProxyTool()]);
  pi.getFlag = () => undefined;
  const locations = locationsFor("user", cwd);
  const record = {
    ...pluginRecord(cwd, true),
    mcpServerConfigs: [{ name: "chat", config: { command: "node" } }],
  };
  await seedState(locations.extensionRoot, stateFor("user", cwd, { demo: record }));
  await mkdir(path.join(cwd, ".claude-plugin"));
  await writeFile(
    path.join(cwd, ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "demo", channels: [{ server: "chat" }] }),
  );
  await writeFile(
    locations.baseConfigJsonPath,
    JSON.stringify({ plugins: { "demo@catalog": { allowChannels: true } } }),
  );
  await writeFile(
    locations.mcpAdapterJsonPath,
    JSON.stringify({
      mcpServers: {
        plugin_demo_chat_: {
          command: "node",
          _piClaudeMarketplace: { plugin: "demo", marketplace: "catalog" },
        },
      },
    }),
  );
  const watched: string[] = [];
  const closed: string[] = [];
  pi.events.on("pi-mcp-adapter:protocol:v1", (request) => {
    Object.assign(request as object, {
      result: {
        connect: (server: string) =>
          Promise.resolve({
            signal: new AbortController().signal,
            watchNotifications: () => {
              watched.push(server);
            },
            close: () => {
              closed.push(server);
            },
          }),
        dispose: () => {
          closed.push("registration");
        },
      },
    });
  });
  const runtime = createRuntimeServers({ keys: new Set(), env: {} });
  registerSessionEvents(pi, true, runtime);
  assert.equal(events.size, 0);
  const session = registerSessionEvents(pi, false, runtime);
  assert.deepStrictEqual(
    [...events.keys()],
    ["resources_discover", "before_agent_start", "session_shutdown"],
  );
  const calls: string[] = [];
  const run = session.followAfter((name: string) => {
    calls.push(name);
    return seedState(locations.extensionRoot, stateFor("user", cwd, {}));
  });
  await events.get("resources_discover")?.[0]?.({}, ctx);
  assert.deepStrictEqual(watched, ["plugin_demo_chat_"]);
  assert.deepStrictEqual(closed, []);
  await run("disable");
  assert.deepStrictEqual(closed, ["plugin_demo_chat_", "registration"]);
  await events.get("session_shutdown")?.[0]?.({}, ctx);
  await run("uninstall");
  assert.deepStrictEqual(calls, ["disable", "uninstall"]);
});
