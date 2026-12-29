import assert from "node:assert/strict";
import { mkdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, test } from "node:test";
import { setImmediate } from "node:timers/promises";

import { createEventBus } from "@earendil-works/pi-coding-agent";
import { mock, verify } from "strong-mock";

import { CLAUDE_MARKETPLACE_MARKER_KEY } from "../../../extensions/pi-claude-marketplace/bridges/mcp/marker.ts";
import {
  commitPreparedMcp,
  prepareStageMcpServers,
} from "../../../extensions/pi-claude-marketplace/bridges/mcp/stage.ts";
import { ownedOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import { createRuntimeServers } from "../../../extensions/pi-claude-marketplace/orchestrators/mcp/runtime-servers.ts";
import { syncOptionServers } from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/option-withhold.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { optionOwnerOf } from "../../../extensions/pi-claude-marketplace/persistence/option-owner.ts";
import { readSavedOptions } from "../../../extensions/pi-claude-marketplace/persistence/saved-options.ts";
import {
  loadState,
  recordedOptionsOf,
} from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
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

import type {
  RuntimeServerInput,
  RuntimeServers,
} from "../../../extensions/pi-claude-marketplace/orchestrators/mcp/runtime-servers.ts";
import type { PluginInstallRecord } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type {
  ExtensionContext,
  PiEventBus,
} from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { ScopeName, Session } from "./session-records.ts";
import type { TestContext } from "node:test";

const REGISTER_CHANNEL = "pi-mcp-adapter:runtime-register:v1";
const CALL_CHANNEL = "pi-mcp-adapter:runtime-tool-call:v1";
const SECRET = "dummy-value-7";
const KEY = "plugin_demo_srv_";

// A case that mocks the timers must not stop the limit of `until`.
const { setTimeout: startTimer, clearTimeout: stopTimer } = globalThis;
const REACH_LIMIT_MS = 10_000;

type Definition = Readonly<Record<string, unknown>>;

/** One tool call that the adapter got. */
interface ToolCall {
  readonly server: string;
  readonly tool: string;
  readonly args: unknown;
}

/** pi-mcp-adapter's side of the bus: the servers in its memory, by name. */
interface MemoryAdapter {
  readonly events: PiEventBus;
  readonly servers: Map<string, Definition>;
  /** What the adapter was asked and what ended, in order. */
  readonly steps: string[];
  readonly calls: readonly ToolCall[];
  /**
   * Settles once `reached` holds, at the end or the call that makes it hold. When
   * it does not hold in time, the error names `awaited` and the steps so far.
   */
  readonly until: (awaited: string, reached: () => boolean) => Promise<void>;
}

/** How an adapter answers. */
interface AdapterAnswers {
  /** The error text of each name that the adapter refuses, asked at each request. */
  readonly refusals?: ReadonlyMap<string, string>;
  /** What a tool call settles with, `tool_not_found` unless a case names another. */
  readonly callAnswer?: (call: ToolCall) => Promise<unknown>;
  /** What the end of a registration waits for. */
  readonly ending?: Promise<unknown>;
}

function callError(code: string): Promise<unknown> {
  return Promise.resolve({ ok: false, error: new Error(`MCP tool call failed: ${code}`) });
}

function createMemoryAdapter({
  refusals = new Map(),
  callAnswer = () => callError("tool_not_found"),
  ending = Promise.resolve(undefined),
}: AdapterAnswers = {}): MemoryAdapter {
  const events = createEventBus();
  const servers = new Map<string, Definition>();
  const steps: string[] = [];
  const calls: ToolCall[] = [];
  const watchers: (() => void)[] = [];
  const tellWatchers = (): void => {
    for (const watcher of watchers) {
      watcher();
    }
  };

  events.on(REGISTER_CHANNEL, (sent) => {
    const request = sent as { name: string; definition: Definition; result?: unknown };
    const { name, definition } = request;
    steps.push(`register ${name}`);
    const refusal = refusals.get(name);
    if (refusal !== undefined) {
      request.result = { ok: false, error: new Error(refusal) };
      return;
    }

    servers.set(name, structuredClone(definition));
    const dispose = async (): Promise<void> => {
      servers.delete(name);
      tellWatchers();
      await ending;
      steps.push(`ended ${name}`);
    };

    request.result = { ok: true, registration: { dispose } };
  });
  events.on(CALL_CHANNEL, (sent) => {
    const request = sent as ToolCall & { result?: unknown };
    const { server, tool, args } = request;
    calls.push({ server, tool, args });
    steps.push(`call ${server}`);
    request.result = callAnswer({ server, tool, args });
    tellWatchers();
  });
  const until = (awaited: string, reached: () => boolean): Promise<void> =>
    new Promise((resolve, reject) => {
      const limit = startTimer(() => {
        const seen = steps.length === 0 ? "nothing" : steps.join(", ");
        reject(new Error(`pi-mcp-adapter did not reach: ${awaited}. It did: ${seen}`));
      }, REACH_LIMIT_MS);
      const settleOnceReached = (): void => {
        if (reached()) {
          stopTimer(limit);
          resolve();
        }
      };

      watchers.push(settleOnceReached);
      settleOnceReached();
    });
  return { events, servers, steps, calls, until };
}

function takenText(name: string): string {
  return `MCP server "${name}" is already registered`;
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

function secretsFile(fixture: Session): string {
  return path.join(fixture.environment.agentDir, "claude-plugins.secrets.json");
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
  secret: unknown,
  plugins: readonly string[] = ["demo"],
): Promise<void> {
  await writeJson(secretsFile(fixture), {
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

/** One place of a server in which a secret can stand, and its form once the secret is saved. */
interface SecretPlace {
  readonly place: string;
  readonly config: Readonly<Record<string, unknown>>;
  readonly saved: "registration" | "enabled entry";
}

const SECRET_PLACES: readonly SecretPlace[] = [
  { place: "command", config: { command: "${user_config.token}" }, saved: "registration" },
  { place: "an argument", config: TOKEN_SERVER, saved: "registration" },
  {
    place: "env",
    config: { command: "node", env: { TOKEN: "${user_config.token}" } },
    saved: "enabled entry",
  },
  {
    place: "url",
    config: { type: "http", url: "https://mcp.example/?key=${user_config.token}" },
    saved: "registration",
  },
  {
    place: "headers",
    config: {
      type: "http",
      url: "https://mcp.example/",
      headers: { Authorization: "Bearer ${user_config.token}" },
    },
    saved: "enabled entry",
  },
];

/** Seeds `demo` in the user scope with the server `config`, whose `token` is `required` or not. */
async function seedPlace(
  t: TestContext,
  { config }: SecretPlace,
  required: boolean,
): Promise<Session> {
  const fixture = await session(t);
  const token = { type: "string", title: "Token", description: "The token.", sensitive: true };
  await writeState(fixture, "user", {
    demo: {
      ...installRecord(fixture.pluginRoot, [{ name: "srv", config }]),
      userConfig: { token: { ...token, required } },
    },
  });
  return fixture;
}

/** Stages the servers of `demo` in the user scope with the values that the user saved. */
async function stageDemo(fixture: Session): Promise<void> {
  const { cwd } = fixture.environment;
  const locations = locationsFor("user", cwd);
  const { mp } = (await loadState(locations.extensionRoot)).marketplaces;
  const record = mp?.plugins.demo;
  assert.ok(mp !== undefined && record !== undefined);
  const owner = optionOwnerOf("demo", mp);
  const saved = (await readSavedOptions(locations)).of(owner);
  const prepared = await prepareStageMcpServers({
    locations,
    cwd,
    marketplaceName: "mp",
    pluginName: "demo",
    servers: Object.fromEntries(
      (record.mcpServerConfigs ?? []).map(({ name, config }) => [name, config]),
    ),
    pluginRoot: fixture.pluginRoot,
    pluginData: dataDir(fixture, "user"),
    env: {},
    options: ownedOptions(recordedOptionsOf(record, saved), owner),
  });
  await commitPreparedMcp(prepared);
}

/** What `mcp-adapter.json` and pi-mcp-adapter's memory hold for the server of `demo`. */
interface ServerForms {
  readonly entry: Definition | undefined;
  /** The registered definition without its unused tool name, which differs for each holder. */
  readonly definition: Definition | undefined;
}

/** Runs the first pass of a new holder, and gives every form that the server has then. */
async function formsAfterStart(fixture: Session): Promise<ServerForms> {
  const adapter = createMemoryAdapter();
  const runtimeServers = createRuntimeServers({ keys: new Set(), env: {} });
  await runtimeServers.atSessionStart({
    pi: adapter,
    ctx: sessionContext(fixture, false),
    snapshot: runOf("adapter"),
  });
  const registered = adapter.servers.get(KEY);
  const { excludeTools: _, ...definition } = registered ?? {};
  const file = await readFile(adapterFile(fixture, "user"), "utf8").catch(() => "{}");
  const { mcpServers = {} } = JSON.parse(file) as { mcpServers?: Record<string, Definition> };
  return { entry: mcpServers[KEY], definition: registered && definition };
}

/** Names each form, so a server with two of them or with none shows it. */
function formNames({ entry, definition }: ServerForms): string[] {
  return [
    ...(entry === undefined ? [] : [entry.disabled === true ? "held-back entry" : "enabled entry"]),
    ...(definition === undefined ? [] : ["registration"]),
  ];
}

/** What a load shows, and the input that lets it show something. */
interface Recorder {
  readonly shown: { readonly customType: string; readonly payload: unknown }[];
  readonly input: (pi: MemoryAdapter, trusted: boolean) => RuntimeServerInput;
}

/** Records what a load in JSON mode shows, and adds `notice` to the adapter's steps. */
function createRecorder(fixture: Session): Recorder {
  const shown: { readonly customType: string; readonly payload: unknown }[] = [];
  return {
    shown,
    input: (pi, trusted) => ({
      pi,
      ctx: {
        cwd: fixture.environment.cwd,
        isProjectTrusted: () => trusted,
        mode: "json",
      } as ExtensionContext,
      snapshot: {
        ...runOf("adapter"),
        origin: { kind: "load" },
        entrySink: {
          appendEntry: (customType, payload) => {
            shown.push({ customType, payload });
            pi.steps.push("notice");
          },
        },
      },
    }),
  };
}

interface Deferred<T> {
  readonly promise: Promise<T>;
  readonly resolve: (value: T) => void;
}

function createDeferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
}

describe("atSessionStart", () => {
  for (const implementation of ["builtin", "none"] as const) {
    test(`reads nothing while the active MCP implementation is ${implementation}`, async () => {
      // arrange
      const keys = new Set<string>();
      const adapter = createMemoryAdapter();
      const ctx = mock<ExtensionContext>({ exactParams: true, name: "extension context" });
      const runtimeServers = createRuntimeServers({ keys, env: {} });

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
    const runtimeServers = createRuntimeServers({ keys, env: {} });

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
      const runtimeServers = createRuntimeServers({ keys: new Set(), env: {} });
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

  test("D-PO5-03: leaves out a server that the options block, and logs the reason and the option", async (t) => {
    // arrange
    const fixture = await secretSession(t);
    const logged = captureDebugLog(t);
    const args = ["${user_config.token}", "${user_config.missing}"];
    await writeState(fixture, "user", {
      demo: secretRecord(fixture, [{ name: "srv", config: { command: "node", args } }]),
    });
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
      `[mcp] MCP server ${KEY} does not run from memory: unset (missing)`,
    ]);
  });

  test("D-PO5-03: registers a server whose option is no secret and that has no entry in a file", async (t) => {
    // arrange
    const fixture = await session(t);
    const args = ["${user_config.mode}", "${user_config.token}"];
    const record = secretRecord(fixture, [{ name: "srv", config: { command: "node", args } }]);
    const mode = { type: "string", title: "Mode", description: "The mode.", default: "fast" };
    await writeState(fixture, "user", {
      demo: { ...record, userConfig: { ...(record.userConfig as object), mode } },
    });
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
    assert.deepStrictEqual([keys, adapter.servers.get(KEY)?.args], [new Set([KEY]), ["fast", ""]]);
  });

  test("D-PG10-21: leaves out a server of a plugin that declares no option", async (t) => {
    // arrange
    const fixture = await session(t);
    await writeState(fixture, "user", {
      demo: installRecord(fixture.pluginRoot, [{ name: "srv", config: TOKEN_SERVER }]),
    });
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
    const runtimeServers = createRuntimeServers({ keys, env: {} });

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
      const runtimeServers = createRuntimeServers({ keys, env: {} });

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

  for (const { title, userName, projectName, trusted, runs } of [
    {
      title: "the user's server does not run while the options block the project's one",
      userName: "s-rv",
      projectName: "s-rv",
      trusted: true,
      runs: false,
    },
    {
      title: "nor while the blocked one has its name in another spelling (ANAME-03)",
      userName: "s-rv",
      projectName: "s_rv",
      trusted: true,
      runs: false,
    },
    {
      title: "the user's server runs beside a blocked server of the project with another name",
      userName: "s-rv",
      projectName: "other",
      trusted: true,
      runs: true,
    },
    {
      title: "the user's server runs in a project that does not load",
      userName: "s-rv",
      projectName: "s-rv",
      trusted: false,
      runs: true,
    },
  ]) {
    test(`D-PO5-03: ${title}`, async (t) => {
      // arrange
      const fixture = await secretSession(t);
      const logged = captureDebugLog(t);
      const blocked = { command: "node", args: ["${user_config.token}", "${user_config.missing}"] };
      await writeState(fixture, "user", {
        demo: secretRecord(fixture, [{ name: userName, config: TOKEN_SERVER }]),
      });
      await writeState(fixture, "project", {
        demo: secretRecord(fixture, [{ name: projectName, config: blocked }]),
      });
      const keys = new Set<string>();
      const adapter = createMemoryAdapter();
      const runtimeServers = createRuntimeServers({ keys, env: {} });

      // act
      await runtimeServers.atSessionStart({
        pi: adapter,
        ctx: sessionContext(fixture, trusted),
        snapshot: runOf("adapter"),
      });

      // assert
      const userKey = `plugin_demo_${userName}_`;
      const projectKey = `plugin_demo_${projectName}_`;
      assert.deepStrictEqual(
        [keys, [...adapter.servers.keys()]],
        runs ? [new Set([userKey]), [userKey]] : [new Set(), []],
      );
      assert.deepStrictEqual(logged, [
        ...(trusted
          ? [`[mcp] MCP server ${projectKey} does not run from memory: unset (missing)`]
          : []),
        ...(runs
          ? []
          : [
              `[mcp] MCP server ${userKey} of the user scope not registered: the project's server ${projectKey} has its name and cannot start`,
            ]),
      ]);
    });
  }

  test("registers no server of a project that does not load", async (t) => {
    // arrange
    const fixture = await secretSession(t);
    await writeState(fixture, "project", { demo: secretRecord(fixture) });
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
    const runtimeServers = createRuntimeServers({ keys, env: {} });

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
      const runtimeServers = createRuntimeServers({ keys, env: {} });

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
    const runtimeServers = createRuntimeServers({ keys, env: {} });

    // act
    await runtimeServers.atSessionStart({
      pi: adapter,
      ctx: sessionContext(fixture, true),
      snapshot: runOf("adapter"),
    });

    // assert
    assert.deepStrictEqual(keys, new Set(["plugin_other_srv_"]));
  });

  for (const { answer, events, lines } of [
    {
      answer: "taken, which afterLoad asks for again",
      events: createMemoryAdapter({ refusals: new Map([[KEY, takenText(KEY)]]) }).events,
      lines: [],
    },
    {
      answer: "refused",
      events: createMemoryAdapter({ refusals: new Map([[KEY, `node ${SECRET} is no command`]]) })
        .events,
      lines: [`[mcp] MCP server ${KEY} not registered: refused`],
    },
    {
      answer: "unanswered",
      events: createEventBus(),
      lines: [`[mcp] MCP server ${KEY} not registered: unanswered`],
    },
  ]) {
    test(`leaves the set as it is after the answer ${answer}`, async (t) => {
      // arrange
      const fixture = await secretSession(t);
      const logged = captureDebugLog(t);
      await writeState(fixture, "user", { demo: secretRecord(fixture) });
      const keys = new Set<string>();
      const runtimeServers = createRuntimeServers({ keys, env: {} });

      // act
      await runtimeServers.atSessionStart({
        pi: { events },
        ctx: sessionContext(fixture, false),
        snapshot: runOf("adapter"),
      });

      // assert
      assert.deepStrictEqual(keys, new Set());
      assert.deepStrictEqual(logged, lines);
    });
  }

  for (const secretPlace of SECRET_PLACES) {
    const { place, saved } = secretPlace;
    for (const { state, required, prepare, expected } of [
      {
        state: "saved",
        required: true,
        prepare: (fixture: Session) => writeSecret(fixture, SECRET),
        expected: saved,
      },
      {
        state: "optional and not set",
        required: false,
        prepare: () => Promise.resolve(),
        expected: "enabled entry",
      },
      {
        state: "required and not set",
        required: true,
        prepare: () => Promise.resolve(),
        expected: "held-back entry",
      },
      {
        state: "saved with a value that does not fit",
        required: true,
        prepare: (fixture: Session) => writeSecret(fixture, 7),
        expected: "held-back entry",
      },
      {
        state: "in a secrets file that cannot be read",
        required: true,
        prepare: (fixture: Session) => writeFile(secretsFile(fixture), "{"),
        expected: "held-back entry",
      },
    ]) {
      test(`D-PO5-03: a server has exactly one form while the secret in ${place} is ${state}`, async (t) => {
        // arrange
        const fixture = await seedPlace(t, secretPlace, required);
        await prepare(fixture);
        await stageDemo(fixture);

        // act
        const forms = await formsAfterStart(fixture);

        // assert
        assert.deepStrictEqual(formNames(forms), [expected]);
      });
    }

    test(`D-PO5-03: a sync gives the form of a stage once the secret in ${place} is saved`, async (t) => {
      // arrange
      const fixture = await seedPlace(t, secretPlace, false);
      await stageDemo(fixture);
      await writeSecret(fixture, SECRET);
      const { cwd } = fixture.environment;

      // act
      await syncOptionServers({ scope: "user", cwd, notices: [] }, { env: {} });
      const synced = await formsAfterStart(fixture);
      await rm(adapterFile(fixture, "user"));
      await stageDemo(fixture);
      const staged = await formsAfterStart(fixture);

      // assert
      assert.deepStrictEqual(formNames(synced), [saved]);
      assert.deepStrictEqual(synced, staged);
    });
  }

  test("D-PO-06: of two plugins with one name, the project's server registers with its own secret", async (t) => {
    // arrange
    const fixture = await secretSession(t);
    const marketplaceRoot = path.join(fixture.environment.root, "marketplaces", "second");
    const pluginRoot = path.join(marketplaceRoot, "plugins", "demo");
    await mkdir(pluginRoot, { recursive: true });
    await writeState(fixture, "user", { demo: secretRecord(fixture) });
    await writeState(
      fixture,
      "project",
      { demo: { ...secretRecord(fixture), resolvedSource: pluginRoot } },
      { source: { kind: "path", raw: marketplaceRoot }, marketplaceRoot },
    );
    await writeJson(secretsFile(fixture), {
      pluginSecrets: {
        [savedKey("demo@mp", fixture.marketplaceRoot)]: { options: { token: SECRET } },
        [savedKey("demo@mp", marketplaceRoot)]: { options: { token: "dummy-value-8" } },
      },
    });
    const adapter = createMemoryAdapter();
    const runtimeServers = createRuntimeServers({ keys: new Set(), env: {} });

    // act
    await runtimeServers.atSessionStart({
      pi: adapter,
      ctx: sessionContext(fixture, true),
      snapshot: runOf("adapter"),
    });

    // assert
    const registered = [...adapter.servers].map(([key, { args }]) => [key, args]);
    assert.deepStrictEqual(registered, [[KEY, ["dummy-value-8"]]]);
  });
});

describe("afterLoad", () => {
  /** A user session with `demo` registered at its start, in a Pi with `env`. */
  async function startedSession(
    t: TestContext,
    answers: AdapterAnswers = {},
    env: NodeJS.ProcessEnv = {},
  ): Promise<{
    readonly fixture: Session;
    readonly keys: Set<string>;
    readonly adapter: MemoryAdapter;
    readonly runtimeServers: RuntimeServers;
    readonly afterLoad: (trusted?: boolean) => Promise<void>;
  }> {
    const fixture = await secretSession(t, ["demo", "other"]);
    await writeState(fixture, "user", { demo: secretRecord(fixture) });
    const keys = new Set<string>();
    const adapter = createMemoryAdapter(answers);
    const runtimeServers = createRuntimeServers({ keys, env });
    const inputFor = (trusted: boolean): RuntimeServerInput => ({
      pi: adapter,
      ctx: sessionContext(fixture, trusted),
      snapshot: runOf("adapter"),
    });
    await runtimeServers.atSessionStart(inputFor(false));
    return {
      fixture,
      keys,
      adapter,
      runtimeServers,
      afterLoad: (trusted = false) => runtimeServers.afterLoad(inputFor(trusted)),
    };
  }

  test("reads and calls nothing under Pi's built-in MCP", async () => {
    // arrange
    const adapter = createMemoryAdapter();
    const ctx = mock<ExtensionContext>({ exactParams: true, name: "extension context" });
    const runtimeServers = createRuntimeServers({ keys: new Set(), env: {} });

    // act
    await runtimeServers.afterLoad({ pi: adapter, ctx, snapshot: runOf("builtin") });

    // assert
    assert.deepStrictEqual(adapter.steps, []);
    verify(ctx);
  });

  test("D-PO5-03: keeps an unchanged server and wakes it with one call of a tool that no server has", async (t) => {
    // arrange
    const { keys, adapter, afterLoad } = await startedSession(t);
    const logged = captureDebugLog(t);

    // act
    await afterLoad();

    // assert
    const excluded = adapter.servers.get(KEY)?.excludeTools as readonly string[];
    assert.deepStrictEqual(adapter.steps, [`register ${KEY}`, `call ${KEY}`]);
    assert.deepStrictEqual(adapter.calls, [{ server: KEY, tool: excluded[0], args: {} }]);
    assert.deepStrictEqual(keys, new Set([KEY]));
    assert.deepStrictEqual(logged, []);
  });

  test("registers the server of a record that the load added, and ends that of one it removed", async (t) => {
    // arrange
    const { fixture, keys, adapter, afterLoad } = await startedSession(t);
    await writeState(fixture, "user", { other: secretRecord(fixture) });

    // act
    await afterLoad();

    // assert
    assert.deepStrictEqual(adapter.steps, [
      `register ${KEY}`,
      `ended ${KEY}`,
      "register plugin_other_srv_",
      "call plugin_other_srv_",
    ]);
    assert.deepStrictEqual(
      [keys, [...adapter.servers.keys()]],
      [new Set(["plugin_other_srv_"]), ["plugin_other_srv_"]],
    );
  });

  test("T-05-25: registers a changed definition only after the end of the old one", async (t) => {
    // arrange
    const { promise: ending, resolve: end } = createDeferred<undefined>();
    const { fixture, keys, adapter, afterLoad } = await startedSession(t, { ending });
    await writeSecret(fixture, "dummy-value-8");

    // act
    const loaded = afterLoad();
    await adapter.until("no server in memory", () => adapter.servers.size === 0);
    await setImmediate();
    const beforeTheEnd = { steps: [...adapter.steps], keys: new Set(keys) };
    end(undefined);
    await loaded;

    // assert
    assert.deepStrictEqual(beforeTheEnd, { steps: [`register ${KEY}`], keys: new Set() });
    assert.deepStrictEqual(adapter.steps, [
      `register ${KEY}`,
      `ended ${KEY}`,
      `register ${KEY}`,
      `call ${KEY}`,
    ]);
    assert.deepStrictEqual(adapter.servers.get(KEY)?.args, ["dummy-value-8"]);
    assert.deepStrictEqual(keys, new Set([KEY]));
  });

  for (const { what, breakIt } of [
    {
      what: "a scope whose records",
      breakIt: (fixture: Session) =>
        writeFile(
          path.join(fixture.environment.agentDir, "pi-claude-marketplace", "state.json"),
          "{",
        ),
    },
    {
      what: "a scope whose mcp-adapter.json",
      breakIt: (fixture: Session) => writeFile(adapterFile(fixture, "user"), "{"),
    },
  ]) {
    test(`NFR-2: keeps the servers of ${what} cannot be read, and gives no other server their namespace`, async (t) => {
      // arrange
      const { fixture, keys, adapter, afterLoad } = await startedSession(t);
      await breakIt(fixture);
      await writeState(fixture, "project", { demo: secretRecord(fixture) });

      // act
      await afterLoad(true);

      // assert
      assert.deepStrictEqual(adapter.steps, [`register ${KEY}`, `call ${KEY}`]);
      assert.deepStrictEqual(keys, new Set([KEY]));
    });
  }

  test("NFR-2: keeps the server of a record that cannot be read", async (t) => {
    // arrange
    const { fixture, keys, adapter, afterLoad } = await startedSession(t);
    const data = path.dirname(dataDir(fixture, "user"));
    await mkdir(path.dirname(data), { recursive: true });
    await symlink(tmpdir(), data);

    // act
    await afterLoad();

    // assert
    assert.deepStrictEqual(adapter.steps, [`register ${KEY}`, `call ${KEY}`]);
    assert.deepStrictEqual(keys, new Set([KEY]));
  });

  test("asks once more for a taken name after a call that makes the adapter read its files again", async (t) => {
    // arrange
    const refusals = new Map([[KEY, takenText(KEY)]]);
    const { keys, adapter, afterLoad } = await startedSession(t, {
      refusals,
      callAnswer: () => {
        refusals.delete(KEY);
        return callError("server_not_found");
      },
    });
    const logged = captureDebugLog(t);

    // act
    await afterLoad();

    // assert
    const excluded = adapter.servers.get(KEY)?.excludeTools as readonly string[];
    const [unusedTool] = excluded;
    assert.deepStrictEqual(adapter.steps, [
      `register ${KEY}`,
      `register ${KEY}`,
      `call ${String(unusedTool)}`,
      `register ${KEY}`,
      `call ${KEY}`,
    ]);
    assert.deepStrictEqual(adapter.calls[0], { server: unusedTool, tool: unusedTool, args: {} });
    assert.deepStrictEqual(keys, new Set([KEY]));
    assert.deepStrictEqual(logged, [
      `[mcp] MCP server ${KEY} is not connected after the load: server_not_found`,
    ]);
  });

  test("logs a name that stays taken once, and does not call its server", async (t) => {
    // arrange
    const { fixture, keys, adapter, runtimeServers } = await startedSession(t, {
      refusals: new Map([[KEY, takenText(KEY)]]),
    });
    const { input } = createRecorder(fixture);
    const logged = captureDebugLog(t);

    // act
    await runtimeServers.afterLoad(input(adapter, false));

    // assert
    assert.strictEqual(adapter.calls.length, 1);
    assert.deepStrictEqual(keys, new Set());
    assert.deepStrictEqual(logged, [
      `[mcp] MCP server ${KEY} not registered: another server has its name`,
    ]);
  });

  test("calls each server that is not disabled before the first one answers", async (t) => {
    // arrange
    const { promise: answered, resolve: answer } = createDeferred<unknown>();
    const { fixture, keys, adapter, afterLoad } = await startedSession(t, {
      callAnswer: () => answered,
    });
    await writeState(fixture, "user", {
      demo: secretRecord(fixture),
      other: secretRecord(fixture, [
        { name: "srv", config: TOKEN_SERVER },
        { name: "off", config: TOKEN_SERVER },
      ]),
    });
    await writeJson(adapterFile(fixture, "user"), {
      [CLAUDE_MARKETPLACE_MARKER_KEY]: {
        serverChoices: {
          plugin_other_off_: { plugin: "other", marketplace: "mp", fields: { disabled: true } },
        },
      },
    });

    // act
    const loaded = afterLoad();
    await adapter.until("two calls", () => adapter.calls.length === 2);
    const called = adapter.calls.map(({ server }) => server);
    answer({ ok: false, error: new Error("MCP tool call failed: tool_not_found") });
    await loaded;

    // assert
    assert.deepStrictEqual(called, [KEY, "plugin_other_srv_"]);
    assert.deepStrictEqual(keys, new Set([KEY, "plugin_other_srv_", "plugin_other_off_"]));
  });

  for (const { title, answer, code } of [
    { title: "a code", answer: () => callError("server_backoff"), code: "server_backoff" },
    {
      title: "an error text of the server",
      answer: () => Promise.resolve({ ok: false, error: new Error(`node ${SECRET} failed`) }),
      code: "unrecognized_error",
    },
    {
      title: "a result",
      answer: () => Promise.resolve({ ok: true, result: { content: [] } }),
      code: "result",
    },
  ]) {
    test(`T-05-23: logs the key and only a code for ${title}`, async (t) => {
      // arrange
      const { afterLoad } = await startedSession(t, { callAnswer: answer });
      const logged = captureDebugLog(t);

      // act
      await afterLoad();

      // assert
      assert.deepStrictEqual(logged, [
        `[mcp] MCP server ${KEY} is not connected after the load: ${code}`,
      ]);
    });
  }

  test("T-05-24: goes on after 10 seconds with a call that never answers", async (t) => {
    // arrange
    const { adapter, afterLoad } = await startedSession(t, {
      callAnswer: () => new Promise(() => undefined),
    });
    t.mock.timers.enable({ apis: ["setTimeout"] });
    let returned = false;

    // act
    const loaded = afterLoad().then(() => {
      returned = true;
    });
    await adapter.until("one call", () => adapter.calls.length === 1);
    t.mock.timers.tick(9_999);
    await setImmediate();
    const beforeTheLimit = returned;
    t.mock.timers.tick(1);
    await loaded;

    // assert
    assert.deepStrictEqual([beforeTheLimit, returned], [false, true]);
  });

  for (const { point, answersOf, reached } of [
    {
      point: "the end of a server",
      answersOf: (held: Promise<unknown>): AdapterAnswers => ({ ending: held }),
      reached: ({ servers }: MemoryAdapter) => servers.size === 0,
    },
    {
      point: "the call that makes the adapter read its files again",
      answersOf: (held: Promise<unknown>): AdapterAnswers => ({
        refusals: new Map([["plugin_other_srv_", takenText("plugin_other_srv_")]]),
        callAnswer: () => held,
      }),
      reached: ({ calls }: MemoryAdapter) => calls.length === 1,
    },
  ]) {
    test(`T-05-25: a pass that waits for ${point} changes nothing after a newer pass started`, async (t) => {
      // arrange
      const { promise: held, resolve: release } = createDeferred<undefined>();
      const { fixture, adapter, afterLoad } = await startedSession(t, answersOf(held));
      await writeState(fixture, "user", { other: secretRecord(fixture) });

      // act
      const older = afterLoad();
      await adapter.until(point, () => reached(adapter));
      await writeState(fixture, "user", {});
      const newer = afterLoad();
      release(undefined);
      await Promise.all([older, newer]);

      // assert
      const registered = adapter.steps.filter((step) => step === "register plugin_other_srv_");
      assert.deepStrictEqual(adapter.servers, new Map());
      assert.strictEqual(registered.length, answersOf(held).refusals === undefined ? 0 : 1);
    });
  }

  test("T-05-25: of two passes that start together, only the newer one registers", async (t) => {
    // arrange
    const fixture = await secretSession(t);
    await writeState(fixture, "user", { demo: secretRecord(fixture) });
    const adapter = createMemoryAdapter();
    const runtimeServers = createRuntimeServers({ keys: new Set(), env: {} });
    const input = (): RuntimeServerInput => ({
      pi: adapter,
      ctx: sessionContext(fixture, false),
      snapshot: runOf("adapter"),
    });

    // act
    await Promise.all([
      runtimeServers.atSessionStart(input()),
      runtimeServers.afterLoad(input()),
      runtimeServers.afterLoad(input()),
    ]);

    // assert
    assert.deepStrictEqual(adapter.steps, [`register ${KEY}`, `call ${KEY}`]);
  });

  describe("a taken name (D-PO5-03)", () => {
    const OTHER_KEY = "plugin_other_srv_";

    /** The payload of the one message with `notices`. */
    function messageOf(...notices: readonly object[]): unknown {
      return {
        customType: "claude-plugin",
        payload: {
          schemaVersion: 1,
          origin: { kind: "load" },
          kind: "mcp-config-notices",
          severity: "warning",
          needsReload: false,
          notices,
        },
      };
    }

    function noticeOf(plugin: string, server: string, holder: object): object {
      return { kind: "server-name-taken", scope: "user", plugin, server, ...holder };
    }

    test("shows no notice when the adapter gives the name at the second request", async (t) => {
      // arrange
      const refusals = new Map([[KEY, takenText(KEY)]]);
      const { fixture, keys, adapter, runtimeServers } = await startedSession(t, {
        refusals,
        callAnswer: () => {
          refusals.delete(KEY);
          return callError("tool_not_found");
        },
      });
      const { shown, input } = createRecorder(fixture);

      // act
      await runtimeServers.afterLoad(input(adapter, false));

      // assert
      assert.deepStrictEqual([keys, shown], [new Set([KEY]), []]);
    });

    test("shows one message with a notice for each server, in record order, before the wake calls", async (t) => {
      // arrange
      const { fixture, adapter, runtimeServers } = await startedSession(t, {
        refusals: new Map([[OTHER_KEY, takenText(OTHER_KEY)]]),
      });
      await writeState(fixture, "user", {
        first: secretRecord(fixture, [
          { name: "held", config: TOKEN_SERVER },
          { name: "free", config: TOKEN_SERVER },
        ]),
        other: secretRecord(fixture),
        last: secretRecord(fixture, [{ name: "held", config: TOKEN_SERVER }]),
      });
      await writeSecret(fixture, SECRET, ["first", "other", "last"]);
      await writeJson(adapterFile(fixture, "user"), {
        mcpServers: {
          plugin_first_held_: { command: "node" },
          plugin_last_held_: { command: "node" },
        },
      });
      const { shown, input } = createRecorder(fixture);
      adapter.steps.length = 0;

      // act
      await runtimeServers.afterLoad(input(adapter, false));

      // assert
      const inFile = { file: "mcp-adapter.json", holder: "user-file" };
      const [unused] = adapter.servers.get("plugin_first_free_")?.excludeTools as string[];
      assert.deepStrictEqual(shown, [
        messageOf(
          noticeOf("first", "plugin_first_held_", inFile),
          noticeOf("other", OTHER_KEY, { holder: "other" }),
          noticeOf("last", "plugin_last_held_", inFile),
        ),
      ]);
      assert.deepStrictEqual(adapter.steps, [
        `ended ${KEY}`,
        "register plugin_first_free_",
        `register ${OTHER_KEY}`,
        `call ${String(unused)}`,
        `register ${OTHER_KEY}`,
        "notice",
        "call plugin_first_free_",
      ]);
    });

    test("ANAME-03: leaves out and names a server whose name an entry has with another spelling", async (t) => {
      // arrange
      const { fixture, keys, adapter, runtimeServers } = await startedSession(t);
      await writeJson(adapterFile(fixture, "user"), {
        mcpServers: { "plugin-demo-srv-": { command: "node" } },
      });
      const { shown, input } = createRecorder(fixture);

      // act
      await runtimeServers.afterLoad(input(adapter, false));

      // assert
      assert.deepStrictEqual(
        [keys, shown],
        [
          new Set(),
          [messageOf(noticeOf("demo", KEY, { file: "mcp-adapter.json", holder: "user-file" }))],
        ],
      );
    });

    for (const { title, project, holders } of [
      {
        title: "shows no notice for a server that the user turned off",
        project: {},
        holders: [],
      },
      {
        title: "names the user's off entry of a server that the user turned on in the project",
        project: { [KEY]: { disabled: false } },
        holders: [{ file: "mcp-adapter.json", holder: "user-file" }],
      },
    ]) {
      test(title, async (t) => {
        // arrange
        const { fixture, keys, adapter, runtimeServers } = await startedSession(t);
        await writeJson(adapterFile(fixture, "user"), {
          mcpServers: { [KEY]: { disabled: true } },
        });
        await writeJson(adapterFile(fixture, "project"), { mcpServers: project });
        const { shown, input } = createRecorder(fixture);

        // act
        await runtimeServers.afterLoad(input(adapter, true));

        // assert
        assert.deepStrictEqual(
          [keys, shown],
          [new Set(), holders.map((holder) => messageOf(noticeOf("demo", KEY, holder)))],
        );
      });
    }

    for (const { title, user, project, holders } of [
      {
        title:
          "names the user's off entry of a project's server that the user turned on in the project",
        user: { disabled: true },
        project: { disabled: false },
        holders: [{ file: "mcp-adapter.json", holder: "user-file" }],
      },
      {
        title:
          "names the project's entry of a project's server when the user's one is no off entry",
        user: { lifecycle: "lazy" },
        project: { disabled: false },
        holders: [{ file: "mcp-adapter.json", holder: "project-file" }],
      },
      {
        title: "names the project's own definition of a server beside the user's off entry",
        user: { disabled: true },
        project: { command: "node", disabled: false },
        holders: [{ file: "mcp-adapter.json", holder: "project-file" }],
      },
      {
        title: "shows no notice for a project's server that only the user's file turns off",
        user: { disabled: true },
        project: undefined,
        holders: [],
      },
    ]) {
      test(title, async (t) => {
        // arrange
        const { fixture, keys, adapter, runtimeServers } = await startedSession(t);
        await writeState(fixture, "user", {});
        await writeState(fixture, "project", { demo: secretRecord(fixture) });
        await writeJson(adapterFile(fixture, "user"), { mcpServers: { [KEY]: user } });
        await writeJson(adapterFile(fixture, "project"), { mcpServers: { [KEY]: project } });
        const { shown, input } = createRecorder(fixture);

        // act
        await runtimeServers.afterLoad(input(adapter, true));

        // assert
        const expected = holders.map((holder) =>
          messageOf({ ...noticeOf("demo", KEY, holder), scope: "project" }),
        );
        assert.deepStrictEqual([keys, shown], [new Set(), expected]);
      });
    }

    test("ANAME-03: names the second of two servers whose names differ in their spelling", async (t) => {
      // arrange
      const { fixture, keys, adapter, runtimeServers } = await startedSession(t);
      await writeState(fixture, "user", {
        demo: secretRecord(fixture, [{ name: "a-b", config: TOKEN_SERVER }]),
        "demo-a": secretRecord(fixture, [{ name: "b", config: TOKEN_SERVER }]),
      });
      await writeSecret(fixture, SECRET, ["demo", "demo-a"]);
      const { shown, input } = createRecorder(fixture);

      // act
      await runtimeServers.afterLoad(input(adapter, false));

      // assert
      assert.deepStrictEqual(
        [keys, shown],
        [
          new Set(["plugin_demo_a-b_"]),
          [messageOf(noticeOf("demo-a", "plugin_demo-a_b_", { holder: "installation" }))],
        ],
      );
    });

    for (const { title, projectPlugin, projectServer, holders } of [
      {
        title:
          "shows no notice for a user's server that the blocked server of the same plugin in the project keeps off",
        projectPlugin: "demo",
        projectServer: "a-b",
        holders: [],
      },
      {
        title:
          "names a user's server that the blocked server of another plugin in the project keeps off",
        projectPlugin: "demo-a",
        projectServer: "b",
        holders: [{ holder: "installation" }],
      },
    ]) {
      test(title, async (t) => {
        // arrange
        const { fixture, keys, adapter, runtimeServers } = await startedSession(t);
        const blocked = {
          command: "node",
          args: ["${user_config.token}", "${user_config.missing}"],
        };
        await writeState(fixture, "user", {
          demo: secretRecord(fixture, [{ name: "a-b", config: TOKEN_SERVER }]),
        });
        await writeState(fixture, "project", {
          [projectPlugin]: secretRecord(fixture, [{ name: projectServer, config: blocked }]),
        });
        const { shown, input } = createRecorder(fixture);

        // act
        await runtimeServers.afterLoad(input(adapter, true));

        // assert
        assert.deepStrictEqual(
          [keys, shown],
          [
            new Set(),
            holders.map((holder) => messageOf(noticeOf("demo", "plugin_demo_a-b_", holder))),
          ],
        );
      });
    }

    test("shows no notice for a server that runs from its own entry beside a server with the same name in another spelling", async (t) => {
      // arrange
      const { fixture, keys, adapter, runtimeServers } = await startedSession(t);
      const token = { type: "string", title: "Token", description: "The token." };
      await writeState(fixture, "user", {
        demo: secretRecord(fixture, [{ name: "a-b", config: TOKEN_SERVER }]),
        "demo-a": {
          ...secretRecord(fixture, [{ name: "b", config: TOKEN_SERVER }]),
          userConfig: { token },
        },
      });
      await writeJson(adapterFile(fixture, "user"), {
        mcpServers: {
          "plugin_demo-a_b_": {
            command: "node",
            [CLAUDE_MARKETPLACE_MARKER_KEY]: { plugin: "demo-a", marketplace: "mp" },
          },
        },
      });
      const { shown, input } = createRecorder(fixture);

      // act
      await runtimeServers.afterLoad(input(adapter, false));

      // assert
      assert.deepStrictEqual(
        [keys, shown],
        [new Set(), [messageOf(noticeOf("demo", "plugin_demo_a-b_", { holder: "installation" }))]],
      );
    });

    test("names a project's server whose name a server of a scope that cannot be read keeps", async (t) => {
      // arrange
      const { fixture, keys, adapter, runtimeServers } = await startedSession(t);
      await writeFile(adapterFile(fixture, "user"), "{");
      await writeState(fixture, "project", { demo: secretRecord(fixture) });
      const { shown, input } = createRecorder(fixture);

      // act
      await runtimeServers.afterLoad(input(adapter, true));

      // assert
      const notice = { ...noticeOf("demo", KEY, { holder: "installation" }), scope: "project" };
      assert.deepStrictEqual([keys, shown], [new Set([KEY]), [messageOf(notice)]]);
    });

    test("shows nothing at the session start", async (t) => {
      // arrange
      const { fixture, adapter, runtimeServers } = await startedSession(t, {
        refusals: new Map([[KEY, takenText(KEY)]]),
      });
      const { shown, input } = createRecorder(fixture);

      // act
      await runtimeServers.atSessionStart(input(adapter, false));

      // assert
      assert.deepStrictEqual(shown, []);
    });

    test("shows nothing in a pi-subagents background child, and logs the names", async (t) => {
      // arrange
      const refusals = new Map([[KEY, takenText(KEY)]]);
      const { fixture, adapter, runtimeServers } = await startedSession(
        t,
        { refusals },
        { PI_SUBAGENT_CHILD: "1" },
      );
      const { shown, input } = createRecorder(fixture);
      const logged = captureDebugLog(t);

      // act
      await runtimeServers.afterLoad(input(adapter, false));

      // assert
      assert.deepStrictEqual(shown, []);
      assert.deepStrictEqual(logged, [
        `[mcp] MCP server ${KEY} not registered: another server has its name`,
        `[mcp] MCP servers not registered, because their names are taken: ${KEY}`,
      ]);
    });

    test("shows no notice for a server that the adapter refuses for another reason, and logs it", async (t) => {
      // arrange
      const { fixture, adapter, runtimeServers } = await startedSession(t, {
        refusals: new Map([[KEY, `node ${SECRET} is no command`]]),
      });
      const { shown, input } = createRecorder(fixture);
      const logged = captureDebugLog(t);

      // act
      await runtimeServers.afterLoad(input(adapter, false));

      // assert
      assert.deepStrictEqual(shown, []);
      assert.deepStrictEqual(logged, [`[mcp] MCP server ${KEY} not registered: refused`]);
    });

    test("NFR-2: logs a notice that cannot be shown, and wakes the servers", async (t) => {
      // arrange
      const { fixture, adapter, runtimeServers } = await startedSession(t, {
        refusals: new Map([[OTHER_KEY, takenText(OTHER_KEY)]]),
      });
      await writeState(fixture, "user", {
        demo: secretRecord(fixture),
        other: secretRecord(fixture),
      });
      const { input } = createRecorder(fixture);
      const loaded = input(adapter, false);
      const snapshot = {
        ...loaded.snapshot,
        entrySink: {
          appendEntry: () => {
            throw new Error("the session is gone");
          },
        },
      };
      const logged = captureDebugLog(t);

      // act
      await runtimeServers.afterLoad({ ...loaded, snapshot });

      // assert
      assert.strictEqual(adapter.steps.at(-1), `call ${KEY}`);
      assert.deepStrictEqual(logged, [
        `[mcp] MCP server ${OTHER_KEY} not registered: another server has its name`,
        "[mcp] notice about taken MCP server names not shown: the session is gone",
      ]);
    });

    test("names the server again at the next load, and no message or line holds the secret", async (t) => {
      // arrange
      const { fixture, adapter, runtimeServers } = await startedSession(t, {
        refusals: new Map([[KEY, takenText(KEY)]]),
      });
      const { shown, input } = createRecorder(fixture);
      const logged = captureDebugLog(t);

      // act
      await runtimeServers.afterLoad(input(adapter, false));
      await runtimeServers.afterLoad(input(adapter, false));

      // assert
      const message = messageOf(noticeOf("demo", KEY, { holder: "other" }));
      assert.deepStrictEqual(shown, [message, message]);
      assert.strictEqual(JSON.stringify([shown, logged]).includes(SECRET), false);
    });
  });
});

describe("memoryServersOf", () => {
  /** The lookup's answer for each scope, with the key `<plugin>@<marketplace>` of each plugin. */
  type Answers = Partial<Record<ScopeName, Record<string, ReadonlySet<string> | undefined>>>;

  /** Asks a holder for the servers of each plugin that `answers` names. */
  function asked(runtimeServers: RuntimeServers, answers: Answers): Answers {
    return Object.fromEntries(
      Object.entries(answers).map(([scope, plugins]) => [
        scope,
        Object.fromEntries(
          Object.keys(plugins).map((id) => {
            const [plugin = "", marketplace = ""] = id.split("@");
            return [
              id,
              runtimeServers.memoryServersOf(scope as ScopeName)({ plugin, marketplace }),
            ];
          }),
        ),
      ]),
    );
  }

  /** The holder once the first pass of a session in a trusted or untrusted project ended. */
  async function holderAfterStart(fixture: Session, trusted = true): Promise<RuntimeServers> {
    const runtimeServers = createRuntimeServers({ keys: new Set(), env: {} });
    await runtimeServers.atSessionStart({
      pi: createMemoryAdapter(),
      ctx: sessionContext(fixture, trusted),
      snapshot: runOf("adapter"),
    });
    return runtimeServers;
  }

  /** What the scopes hold, and what the lookup answers then. */
  interface AnswerCase {
    readonly label: string;
    readonly seed: (fixture: Session) => Promise<void>;
    readonly answers: Answers;
  }

  for (const { label, seed, answers } of [
    {
      label: "names a server with a secret in an argument",
      seed: (fixture) => writeState(fixture, "user", { demo: secretRecord(fixture) }),
      answers: { user: { "demo@mp": new Set([KEY]) } },
    },
    {
      label: "names a server whose options block it",
      seed: async (fixture) => {
        await writeState(fixture, "user", { demo: secretRecord(fixture) });
        await writeSecret(fixture, 7);
      },
      answers: { user: { "demo@mp": new Set([KEY]) } },
    },
    {
      label: "names a server that the user turned off",
      seed: async (fixture) => {
        await writeState(fixture, "user", { demo: secretRecord(fixture) });
        await writeJson(adapterFile(fixture, "user"), {
          mcpServers: { [KEY]: { disabled: true } },
        });
      },
      answers: { user: { "demo@mp": new Set([KEY]) } },
    },
    {
      label: "leaves out a server with an entry of this extension",
      seed: async (fixture) => {
        await writeState(fixture, "user", { demo: secretRecord(fixture) });
        await writeJson(adapterFile(fixture, "user"), {
          mcpServers: {
            [KEY]: {
              command: "node",
              [CLAUDE_MARKETPLACE_MARKER_KEY]: { plugin: "demo", marketplace: "mp" },
            },
          },
        });
      },
      answers: { user: { "demo@mp": new Set() } },
    },
    {
      label: "leaves out a blocked server with an entry of the user",
      seed: async (fixture) => {
        await writeState(fixture, "user", { demo: secretRecord(fixture) });
        await writeSecret(fixture, 7);
        await writeJson(adapterFile(fixture, "user"), { mcpServers: { [KEY]: { command: "x" } } });
      },
      answers: { user: { "demo@mp": new Set() } },
    },
    {
      label: "leaves out a server whose name an entry has with another spelling",
      seed: async (fixture) => {
        await writeState(fixture, "user", { demo: secretRecord(fixture) });
        await writeJson(adapterFile(fixture, "user"), {
          "mcp-servers": { "plugin-demo-srv-": { command: "node" } },
        });
      },
      answers: { user: { "demo@mp": new Set() } },
    },
    {
      label: "leaves out a server with its secret in env only, blocked or not",
      seed: (fixture) =>
        writeState(fixture, "user", {
          demo: secretRecord(fixture, [
            { name: "srv", config: { command: "node", env: { TOKEN: "${user_config.token}" } } },
            { name: "off", config: { command: "node", env: { TOKEN: "${user_config.none}" } } },
          ]),
        }),
      answers: { user: { "demo@mp": new Set() } },
    },
    {
      label: "gives a name that two plugins fold to one to the first of them",
      seed: async (fixture) => {
        await writeState(fixture, "user", {
          demo: secretRecord(fixture, [{ name: "a-b", config: TOKEN_SERVER }]),
          "demo-a": secretRecord(fixture, [{ name: "b", config: TOKEN_SERVER }]),
        });
        await writeSecret(fixture, SECRET, ["demo", "demo-a"]);
      },
      answers: { user: { "demo@mp": new Set(["plugin_demo_a-b_"]), "demo-a@mp": new Set() } },
    },
    {
      label: "gives such a name to the server that runs, before one that its options block",
      seed: async (fixture) => {
        await writeState(fixture, "user", {
          demo: secretRecord(fixture, [{ name: "a-b", config: TOKEN_SERVER }]),
          "demo-a": secretRecord(fixture, [{ name: "b", config: TOKEN_SERVER }]),
        });
        await writeJson(secretsFile(fixture), {
          pluginSecrets: {
            [savedKey("demo@mp", fixture.marketplaceRoot)]: { options: { token: 7 } },
            [savedKey("demo-a@mp", fixture.marketplaceRoot)]: { options: { token: SECRET } },
          },
        });
      },
      answers: { user: { "demo@mp": new Set(), "demo-a@mp": new Set(["plugin_demo-a_b_"]) } },
    },
    {
      label: "has no answer for a plugin that is off, not installed, or without a server",
      seed: (fixture) =>
        writeState(fixture, "user", {
          demo: { ...secretRecord(fixture), enabled: false },
          bare: secretRecord(fixture, []),
        }),
      answers: { user: { "demo@mp": undefined, "bare@mp": undefined, "none@mp": undefined } },
    },
    {
      label: "has no answer for a scope whose mcp-adapter.json cannot be read",
      seed: async (fixture) => {
        await writeState(fixture, "user", { demo: secretRecord(fixture) });
        await writeState(fixture, "project", { demo: secretRecord(fixture) });
        await writeFile(adapterFile(fixture, "user"), "{");
      },
      answers: { user: { "demo@mp": undefined }, project: { "demo@mp": new Set([KEY]) } },
    },
    {
      label: "has no answer for a scope whose state.json cannot be read",
      seed: async (fixture) => {
        await writeState(fixture, "user", { demo: secretRecord(fixture) });
        await writeState(fixture, "project", { demo: secretRecord(fixture) });
        await writeFile(path.join(fixture.roots.project, "state.json"), "{");
      },
      answers: { user: { "demo@mp": new Set([KEY]) }, project: { "demo@mp": undefined } },
    },
  ] satisfies readonly AnswerCase[]) {
    test(`D-PO5-04: ${label}`, async (t) => {
      // arrange
      const fixture = await secretSession(t);
      await seed(fixture);

      // act
      const runtimeServers = await holderAfterStart(fixture);

      // assert
      assert.deepStrictEqual(asked(runtimeServers, answers), answers);
    });
  }

  test("D-PO5-04: gives a user's plugin the same servers with and without a project that replaces one", async (t) => {
    // arrange
    const fixture = await secretSession(t);
    await writeState(fixture, "user", { demo: secretRecord(fixture) });
    await writeState(fixture, "project", { demo: secretRecord(fixture) });
    await writeJson(adapterFile(fixture, "project"), { mcpServers: { [KEY]: { command: "x" } } });

    // act
    const withProject = await holderAfterStart(fixture);
    const withoutProject = await holderAfterStart(fixture, false);

    // assert
    const ofUser = { user: { "demo@mp": new Set([KEY]) } };
    assert.deepStrictEqual(asked(withProject, ofUser), ofUser);
    assert.deepStrictEqual(asked(withoutProject, ofUser), ofUser);
  });

  test("D-PO5-04: has no answer before the first pass and after a start under another MCP implementation", async (t) => {
    // arrange
    const fixture = await secretSession(t);
    await writeState(fixture, "user", { demo: secretRecord(fixture) });
    const adapter = createMemoryAdapter();
    const runtimeServers = createRuntimeServers({ keys: new Set(), env: {} });
    const inputUnder = (implementation: "adapter" | "builtin"): RuntimeServerInput => ({
      pi: adapter,
      ctx: createRecorder(fixture).input(adapter, false).ctx,
      snapshot: runOf(implementation),
    });
    const answerNow = (): unknown =>
      runtimeServers.memoryServersOf("user")({ plugin: "demo", marketplace: "mp" });

    // act
    const answers = [answerNow()];
    await runtimeServers.atSessionStart(inputUnder("adapter"));
    answers.push(answerNow());
    await runtimeServers.atSessionStart(inputUnder("builtin"));
    answers.push(answerNow());

    // assert
    assert.deepStrictEqual(answers, [undefined, new Set([KEY]), undefined]);
  });

  test("D-PO5-04: a load brings the answer in line with what it left", async (t) => {
    // arrange
    const fixture = await secretSession(t);
    await writeState(fixture, "user", { demo: secretRecord(fixture) });
    const runtimeServers = await holderAfterStart(fixture, false);
    await writeJson(adapterFile(fixture, "user"), { mcpServers: { [KEY]: { command: "x" } } });
    const adapter = createMemoryAdapter();

    // act
    await runtimeServers.afterLoad(createRecorder(fixture).input(adapter, false));

    // assert
    const answers = { user: { "demo@mp": new Set<string>() } };
    assert.deepStrictEqual(asked(runtimeServers, answers), answers);
  });
});
