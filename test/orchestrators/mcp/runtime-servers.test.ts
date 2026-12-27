import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";

import { createEventBus } from "@earendil-works/pi-coding-agent";
import { mock, verify } from "strong-mock";

import { createRuntimeServers } from "../../../extensions/pi-claude-marketplace/orchestrators/mcp/runtime-servers.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { savedKey } from "../scope-state-seeds.ts";

import {
  dataDir,
  installRecord,
  runOf,
  session,
  sessionContext,
  writeJson,
  writeState,
} from "./session-records.ts";

import type { PluginInstallRecord } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type {
  ExtensionContext,
  PiEventBus,
} from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { ScopeName, Session } from "./session-records.ts";
import type { TestContext } from "node:test";

const REGISTER_CHANNEL = "pi-mcp-adapter:runtime-register:v1";
const SECRET = "dummy-value-7";
const KEY = "plugin_demo_srv_";

type Definition = Readonly<Record<string, unknown>>;

/** pi-mcp-adapter's side of the bus: the servers in its memory, by name. */
interface MemoryAdapter {
  readonly events: PiEventBus;
  readonly servers: Map<string, Definition>;
}

/** An adapter that registers each server whose name `refusals` does not hold. */
function createMemoryAdapter(refusals: Readonly<Record<string, string>> = {}): MemoryAdapter {
  const events = createEventBus();
  const servers = new Map<string, Definition>();
  events.on(REGISTER_CHANNEL, (sent) => {
    const request = sent as { name: string; definition: Definition; result?: unknown };
    const { name, definition } = request;
    if (Object.hasOwn(refusals, name)) {
      request.result = { ok: false, error: new Error(refusals[name]) };
      return;
    }

    servers.set(name, structuredClone(definition));
    const dispose = (): Promise<void> => {
      servers.delete(name);
      return Promise.resolve();
    };

    request.result = { ok: true, registration: { dispose } };
  });
  return { events, servers };
}

const TOKEN_SERVER = { command: "node", args: ["${user_config.token}"] };

/** The record of a plugin that declares the sensitive option `token` and `servers`. */
function secretRecord(
  fixture: Session,
  servers: PluginInstallRecord["mcpServerConfigs"] = [{ name: "srv", config: TOKEN_SERVER }],
): PluginInstallRecord {
  return {
    ...installRecord(fixture.pluginRoot, servers),
    userConfig: {
      token: { type: "string", title: "Token", description: "The token.", sensitive: true },
    },
  };
}

/** The session, with `secret` saved as the `token` of each plugin of `plugins`. */
async function secretSession(
  t: TestContext,
  plugins: readonly string[] = ["demo"],
): Promise<Session> {
  const fixture = await session(t);
  await writeSecret(fixture, SECRET, plugins);
  return fixture;
}

async function writeSecret(
  fixture: Session,
  secret: string,
  plugins: readonly string[] = ["demo"],
): Promise<void> {
  await writeJson(path.join(fixture.environment.agentDir, "claude-plugins.secrets.json"), {
    pluginSecrets: Object.fromEntries(
      plugins.map((plugin) => [
        savedKey(`${plugin}@mp`, fixture.marketplaceRoot),
        { options: { token: secret } },
      ]),
    ),
  });
}

function adapterFile(fixture: Session, scope: ScopeName): string {
  const { agentDir, cwd } = fixture.environment;
  return path.join(scope === "user" ? agentDir : path.join(cwd, ".pi"), "mcp-adapter.json");
}

/** What each case hands to the holder: no option blocks a server. */
const NOTHING_BLOCKED = { env: {}, blockOf: () => undefined };

describe("atSessionStart", () => {
  for (const implementation of ["builtin", "none"] as const) {
    test(`reads nothing while the active MCP implementation is ${implementation}`, async () => {
      // arrange
      const keys = new Set<string>();
      const adapter = createMemoryAdapter();
      const ctx = mock<ExtensionContext>({ exactParams: true, name: "extension context" });
      const runtimeServers = createRuntimeServers({ keys, ...NOTHING_BLOCKED });

      // act
      await runtimeServers.atSessionStart({ pi: adapter, ctx, snapshot: runOf(implementation) });

      // assert
      assert.deepStrictEqual([keys, adapter.servers], [new Set(), new Map()]);
      verify(ctx);
    });
  }

  test("D-PO5-03: registers a server under its key, and the key comes into the set", async (t) => {
    // arrange
    const fixture = await secretSession(t);
    const logged = captureDebugLog(t);
    await writeState(fixture, "user", { demo: secretRecord(fixture) });
    const keys = new Set<string>();
    const adapter = createMemoryAdapter();
    const ctx = sessionContext(fixture, false);
    const runtimeServers = createRuntimeServers({ keys, ...NOTHING_BLOCKED });

    // act
    await runtimeServers.atSessionStart({ pi: adapter, ctx, snapshot: runOf("adapter") });

    // assert
    const { excludeTools, ...definition } = adapter.servers.get(KEY) ?? {};
    assert.deepStrictEqual(keys, new Set([KEY]));
    assert.deepStrictEqual(definition, {
      command: "node",
      args: [SECRET],
      env: {
        CLAUDE_PLUGIN_ROOT: fixture.pluginRoot,
        CLAUDE_PLUGIN_DATA: dataDir(fixture, "user"),
      },
      directTools: "search",
      toolPrefix: "mcp",
      openUi: false,
      requestTimeoutMs: 1_800_000,
      lifecycle: "lazy-keep-alive",
    });
    assert.match(JSON.stringify(excludeTools), /^\["pcm_[\da-f]{32}"\]$/u);
    assert.deepStrictEqual(logged, []);
    verify(ctx);
  });

  test("gives each load of the extension its own unused tool name", async (t) => {
    // arrange
    const fixture = await secretSession(t);
    await writeState(fixture, "user", { demo: secretRecord(fixture) });
    const excluded: unknown[] = [];

    // act
    for (const adapter of [createMemoryAdapter(), createMemoryAdapter()]) {
      const runtimeServers = createRuntimeServers({ keys: new Set(), ...NOTHING_BLOCKED });
      await runtimeServers.atSessionStart({
        pi: adapter,
        ctx: sessionContext(fixture, false),
        snapshot: runOf("adapter"),
      });
      excluded.push(adapter.servers.get(KEY)?.excludeTools);
    }

    // assert
    assert.notDeepStrictEqual(excluded[0], excluded[1]);
  });

  test("D-PO4-04: leaves out a server that the options block, and logs the reason and the option", async (t) => {
    // arrange
    const fixture = await secretSession(t);
    const logged = captureDebugLog(t);
    await writeState(fixture, "user", { demo: secretRecord(fixture) });
    const keys = new Set<string>();
    const adapter = createMemoryAdapter();
    const runtimeServers = createRuntimeServers({ keys, env: {} });

    // act
    await runtimeServers.atSessionStart({
      pi: adapter,
      ctx: sessionContext(fixture, false),
      snapshot: runOf("adapter"),
    });

    // assert
    assert.deepStrictEqual([keys, adapter.servers], [new Set(), new Map()]);
    assert.deepStrictEqual(logged, [
      `[mcp] MCP server ${KEY} does not run from memory: secret (token)`,
    ]);
  });

  test("leaves out a server that the adapter cannot run and one with its secret only in env", async (t) => {
    // arrange
    const fixture = await secretSession(t);
    await writeState(fixture, "user", {
      demo: secretRecord(fixture, [
        { name: "home", config: { ...TOKEN_SERVER, command: "~/bin/serve" } },
        { name: "env", config: { command: "node", env: { TOKEN: "${user_config.token}" } } },
      ]),
    });
    const keys = new Set<string>();
    const adapter = createMemoryAdapter();
    const runtimeServers = createRuntimeServers({ keys, ...NOTHING_BLOCKED });

    // act
    await runtimeServers.atSessionStart({
      pi: adapter,
      ctx: sessionContext(fixture, false),
      snapshot: runOf("adapter"),
    });

    // assert
    assert.deepStrictEqual([keys, adapter.servers], [new Set(), new Map()]);
  });

  for (const { trusted, projectDir } of [
    { trusted: true, projectDir: "the folder of the project" },
    { trusted: false, projectDir: "the variable of Pi's process" },
  ]) {
    test(`D-MB-09: fills CLAUDE_PROJECT_DIR with ${projectDir} for a key of both scopes when the project's trust is ${String(trusted)}`, async (t) => {
      // arrange
      const fixture = await secretSession(t);
      const record = secretRecord(fixture, [
        {
          name: "srv",
          config: { command: "node", args: ["${user_config.token}", "${CLAUDE_PROJECT_DIR}"] },
        },
      ]);
      await writeState(fixture, "user", { demo: record });
      await writeState(fixture, "project", { demo: record });
      const keys = new Set<string>();
      const adapter = createMemoryAdapter();
      const runtimeServers = createRuntimeServers({ keys, ...NOTHING_BLOCKED });

      // act
      await runtimeServers.atSessionStart({
        pi: adapter,
        ctx: sessionContext(fixture, trusted),
        snapshot: runOf("adapter"),
      });

      // assert
      assert.deepStrictEqual(keys, new Set([KEY]));
      assert.deepStrictEqual(adapter.servers.get(KEY)?.args, [
        SECRET,
        trusted ? fixture.environment.cwd : "${CLAUDE_PROJECT_DIR}",
      ]);
    });
  }

  test("registers no server of a project that does not load", async (t) => {
    // arrange
    const fixture = await secretSession(t);
    await writeState(fixture, "project", { demo: secretRecord(fixture) });
    const keys = new Set<string>();
    const adapter = createMemoryAdapter();
    const runtimeServers = createRuntimeServers({ keys, ...NOTHING_BLOCKED });

    // act
    await runtimeServers.atSessionStart({
      pi: adapter,
      ctx: sessionContext(fixture, false),
      snapshot: runOf("adapter"),
    });

    // assert
    assert.deepStrictEqual([keys, adapter.servers], [new Set(), new Map()]);
  });

  test("D-PO5-04: of two keys with one namespace in Pi, and of two servers with one key, the first one registers", async (t) => {
    // arrange
    const fixture = await secretSession(t);
    const logged = captureDebugLog(t);
    await writeState(fixture, "user", {
      demo: secretRecord(fixture, [
        { name: "my-api", config: TOKEN_SERVER },
        { name: "my_api", config: { ...TOKEN_SERVER, command: "second" } },
        { name: "my.api", config: { ...TOKEN_SERVER, command: "third" } },
      ]),
    });
    const keys = new Set<string>();
    const adapter = createMemoryAdapter();
    const runtimeServers = createRuntimeServers({ keys, ...NOTHING_BLOCKED });

    // act
    await runtimeServers.atSessionStart({
      pi: adapter,
      ctx: sessionContext(fixture, false),
      snapshot: runOf("adapter"),
    });

    // assert
    assert.deepStrictEqual(keys, new Set(["plugin_demo_my-api_"]));
    assert.deepStrictEqual([...adapter.servers.keys()], ["plugin_demo_my-api_"]);
    assert.deepStrictEqual(logged, [
      "[mcp] MCP server plugin_demo_my_api_ not registered: plugin_demo_my-api_ holds its Pi namespace",
    ]);
  });

  for (const { scope, serverKey } of [
    { scope: "user", serverKey: "mcpServers" },
    { scope: "project", serverKey: "mcp-servers" },
  ] as const) {
    test(`leaves out a key that an entry under ${serverKey} of the ${scope}'s file has`, async (t) => {
      // arrange
      const fixture = await secretSession(t, ["demo", "other"]);
      await writeState(fixture, "user", {
        demo: secretRecord(fixture),
        other: secretRecord(fixture),
      });
      await writeJson(adapterFile(fixture, scope), { [serverKey]: { [KEY]: { disabled: true } } });
      const keys = new Set<string>();
      const adapter = createMemoryAdapter();
      const runtimeServers = createRuntimeServers({ keys, ...NOTHING_BLOCKED });

      // act
      await runtimeServers.atSessionStart({
        pi: adapter,
        ctx: sessionContext(fixture, true),
        snapshot: runOf("adapter"),
      });

      // assert
      assert.deepStrictEqual(keys, new Set(["plugin_other_srv_"]));
    });
  }

  test("NFR-2: a scope whose mcp-adapter.json cannot be read registers nothing, and the other scope does", async (t) => {
    // arrange
    const fixture = await secretSession(t, ["demo", "other"]);
    await writeState(fixture, "user", { demo: secretRecord(fixture) });
    await writeState(fixture, "project", { other: secretRecord(fixture) });
    await writeFile(adapterFile(fixture, "user"), "{");
    const keys = new Set<string>();
    const adapter = createMemoryAdapter();
    const runtimeServers = createRuntimeServers({ keys, ...NOTHING_BLOCKED });

    // act
    await runtimeServers.atSessionStart({
      pi: adapter,
      ctx: sessionContext(fixture, true),
      snapshot: runOf("adapter"),
    });

    // assert
    assert.deepStrictEqual(keys, new Set(["plugin_other_srv_"]));
  });

  for (const { answer, events } of [
    {
      answer: "taken",
      events: createMemoryAdapter({ [KEY]: `MCP server "${KEY}" is already registered` }).events,
    },
    {
      answer: "refused",
      events: createMemoryAdapter({ [KEY]: `node ${SECRET} is no command` }).events,
    },
    { answer: "unanswered", events: createEventBus() },
  ]) {
    test(`leaves the set as it is after the answer ${answer}, and logs no text of the adapter`, async (t) => {
      // arrange
      const fixture = await secretSession(t);
      const logged = captureDebugLog(t);
      await writeState(fixture, "user", { demo: secretRecord(fixture) });
      const keys = new Set<string>();
      const runtimeServers = createRuntimeServers({ keys, ...NOTHING_BLOCKED });

      // act
      await runtimeServers.atSessionStart({
        pi: { events },
        ctx: sessionContext(fixture, false),
        snapshot: runOf("adapter"),
      });

      // assert
      assert.deepStrictEqual(keys, new Set());
      assert.deepStrictEqual(logged, [`[mcp] MCP server ${KEY} not registered: ${answer}`]);
    });
  }
});
