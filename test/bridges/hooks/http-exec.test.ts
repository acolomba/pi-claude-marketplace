import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { join } from "node:path";
import { Readable } from "node:stream";
import { test } from "node:test";
import { setImmediate as nextTurn } from "node:timers/promises";

import { SessionManager } from "@earendil-works/pi-coding-agent";

import { hookDisplayName } from "../../../extensions/pi-claude-marketplace/bridges/hooks/hook-labels.ts";
import { dispatchHttpHook } from "../../../extensions/pi-claude-marketplace/bridges/hooks/http-exec.ts";
import { MATCH_ALL_IF } from "../../../extensions/pi-claude-marketplace/bridges/hooks/if-field/index.ts";
import { PLUGIN_HOOK_ORIGIN } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import { createHooksRuntime } from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import { asAbsolutePluginRoot } from "../../../extensions/pi-claude-marketplace/domain/plugin-root.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import { requestHttpHook } from "../../../extensions/pi-claude-marketplace/platform/http-hook-request.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { makeCtx } from "../../platform/mock-pi.ts";

import type { HookInvocation } from "../../../extensions/pi-claude-marketplace/bridges/hooks/http-exec.ts";
import type { ExtensionContext } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

const SKILL_ORIGIN = {
  kind: "skill",
  skill: "example",
  start: 1,
  group: 0,
  handler: 0,
} as const satisfies HookInvocation["origin"];

function dispatch(
  url: string,
  request: typeof requestHttpHook,
  signal?: AbortSignal,
  cwd = "/project",
  runtime = createHooksRuntime(),
  settings: Partial<HookInvocation> & {
    env?: NodeJS.ProcessEnv;
    event?: unknown;
    holdContext?: (ctx: ExtensionContext) => void;
  } = {},
) {
  const { env = {}, event: input, holdContext, ...overrides } = settings;
  const entry: HookInvocation = {
    scope: "user",
    marketplace: "example",
    pluginId: "policy",
    resolvedSource: asAbsolutePluginRoot("/plugins/policy"),
    claudeEvent: "PreToolUse",
    matcher: { kind: "match-all" },
    rawMatcher: "",
    handlerDecl: { type: "http", url, async: true },
    declarationIndex: 0,
    origin: PLUGIN_HOOK_ORIGIN,
    ifPredicate: MATCH_ALL_IF,
    options: resolveOptions(undefined),
    ...overrides,
  };
  const ctx: ExtensionContext = {
    ...makeCtx(cwd).ctx,
    sessionManager: SessionManager.inMemory(cwd, { id: "session" }),
    signal,
  };
  holdContext?.(ctx);
  const execute = dispatchHttpHook({
    request,
    proxyEnv: env,
    resolve: () => Promise.resolve([{ address: "127.0.0.1", family: 4 }]),
  });
  const event = {
    type: "tool_call",
    toolName: "bash",
    toolCallId: "example-call",
    input: { command: "date" },
  };
  return execute(entry, input ?? event, ctx, undefined, runtime);
}

test("fills only headers allowed by the hook and the configuration", async () => {
  // arrange
  const url = "http://local.test/";
  const sent: unknown[] = [];
  const handlerDecl = {
    type: "http",
    url,
    headers: { Token: "$A-$B" },
    allowedEnvVars: ["A", "B"],
  };

  // act
  const decision = await dispatch(
    url,
    ({ headers }) => {
      sent.push({ ...headers });
      return Promise.resolve({ status: 200, body: "" });
    },
    undefined,
    "/project",
    createHooksRuntime(),
    {
      handlerDecl,
      env: { A: "alpha", B: "hidden" },
      readHttpLists: () => Promise.resolve({ status: "read", envVars: ["A"] }),
    },
  );

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
  assert.deepStrictEqual(sent, [{ token: "alpha-" }]);
});

test("blocks a request when the user configuration is unreadable", async (t) => {
  // arrange
  const { agentDir } = await createHermeticEnvironment(t, "http-unreadable-");
  await writeFile(join(agentDir, "claude-plugins.local.json"), "{secret");
  const diagnostics = captureDebugLog(t);

  // act
  const decision = await dispatch("http://local.test/", () => assert.fail("unexpected request"));

  // assert
  const error = "HTTP hook blocked: cannot read user claude-plugins.local.json";
  assert.deepStrictEqual(decision, { kind: "noop", failure: { kind: "http", error } });
  assert.deepStrictEqual(diagnostics, [`[hooks] http: ${error}`]);
});

test("checks the project configuration only while Pi trusts this directory", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "http-trust-");
  await mkdir(join(cwd, ".pi"));
  await writeFile(join(cwd, ".pi", "claude-plugins.json"), '{"httpHookAllowedEnvVars":false}');
  const runtime = createHooksRuntime();
  const url = "http://local.test/";

  // act
  const allowed = await dispatch(
    url,
    () => Promise.resolve({ status: 200, body: "{}" }),
    undefined,
    cwd,
    runtime,
  );
  runtime.recordProjectTrust(cwd, true);
  const blocked = await dispatch(
    url,
    () => assert.fail("unexpected request"),
    undefined,
    cwd,
    runtime,
  );

  // assert
  assert.deepStrictEqual(allowed, { kind: "noop" });
  assert.deepStrictEqual(blocked, {
    kind: "noop",
    failure: { kind: "http", error: "HTTP hook blocked: cannot read project claude-plugins.json" },
  });
});

test("blocks every request when the URL list is empty", async (t) => {
  // arrange
  const { agentDir, cwd } = await createHermeticEnvironment(t, "http-denied-");
  await writeFile(join(agentDir, "claude-plugins.json"), '{"allowedHttpHookUrls":[]}');
  await mkdir(join(cwd, ".pi"));
  await writeFile(join(cwd, ".pi", "claude-plugins.json"), '{"allowedHttpHookUrls":["*"]}');
  const diagnostics = captureDebugLog(t);
  const url = "http://alice:pw@local.test/path?api_key=secret#private";

  // act
  const decision = await dispatch(url, () => assert.fail("unexpected request"), undefined, cwd);

  // assert
  const error =
    "HTTP hook blocked: http://local.test/path does not match any pattern in allowedHttpHookUrls";
  assert.deepStrictEqual(decision, { kind: "noop", failure: { kind: "http", error } });
  assert.deepStrictEqual(diagnostics, [`[hooks] http: ${error}`]);
});

test("keeps the allowlist reason after redacting a long URL", async (t) => {
  // arrange
  const url = `http://user:secret@local.test/${"a".repeat(200)}?key=secret#private`;
  const diagnostics = captureDebugLog(t);

  // act
  const decision = await dispatch(
    url,
    () => assert.fail("unexpected request"),
    undefined,
    "/project",
    createHooksRuntime(),
    { readHttpLists: () => Promise.resolve({ status: "read", urls: [] }) },
  );

  // assert
  const error =
    "HTTP hook blocked: http://local.test/… does not match any pattern in allowedHttpHookUrls";
  assert.deepStrictEqual(decision, { kind: "noop", failure: { kind: "http", error } });
  assert.deepStrictEqual(diagnostics, [`[hooks] http: ${error}`]);
});

test("keeps the allowlist reason when even the hostname is too long", async () => {
  // arrange
  const host = `${"a".repeat(60)}.${"b".repeat(60)}.${"c".repeat(60)}.test`;
  const url = `https://${host}/guard`;

  // act
  const decision = await dispatch(
    url,
    () => assert.fail("unexpected request"),
    undefined,
    "/project",
    createHooksRuntime(),
    { readHttpLists: () => Promise.resolve({ status: "read", urls: [] }) },
  );

  // assert
  const error = `HTTP hook blocked: https://${"a".repeat(60)}.${"b".repeat(60)}.… does not match any pattern in allowedHttpHookUrls`;
  assert.deepStrictEqual(decision, { kind: "noop", failure: { kind: "http", error } });
});

const REFUSAL =
  "HTTP hook blocked: http://localhost/path does not match any pattern in allowedHttpHookUrls";
for (const { onFailure, expected } of [
  { onFailure: "continue", expected: { kind: "noop", failure: { kind: "http", error: REFUSAL } } },
  {
    onFailure: "block",
    expected: {
      kind: "block",
      reason: '[http://localhost/path]: failed; blocking because onFailure is "block"\n' + REFUSAL,
      suppressOriginalPrompt: true,
    },
  },
]) {
  test(`hides credentials after an extra slash when a refused hook asks to ${onFailure}`, async (t) => {
    // arrange
    const diagnostics = captureDebugLog(t);
    const url = "http:///alice:pw@localhost/path";
    const handlerDecl = { type: "http", url, onFailure };

    // act
    const decision = await dispatch(
      url,
      () => assert.fail("unexpected request"),
      undefined,
      "/project",
      createHooksRuntime(),
      { handlerDecl, readHttpLists: () => Promise.resolve({ status: "read", urls: [] }) },
    );

    // assert
    assert.deepStrictEqual(decision, expected);
    assert.deepStrictEqual(diagnostics, [`[hooks] http: ${REFUSAL}`]);
  });
}

function pendingPolicy(claudeEvent: HookInvocation["claudeEvent"] = "PreToolUse") {
  const runtime = createHooksRuntime();
  const caller = new AbortController();
  let resolve: ((lists: { status: "read" }) => void) | undefined;
  const promise = new Promise<{ status: "read" }>((done) => {
    resolve = done;
  });
  assert.ok(resolve);
  const settings = { promise, resolve };
  const sent: string[] = [];
  runtime.recordProjectTrust("/project", true);
  const pending = dispatch(
    "http://local.test/",
    ({ url }) => {
      sent.push(url.href);
      return Promise.resolve({ status: 200, body: "" });
    },
    caller.signal,
    "/project",
    runtime,
    { claudeEvent, readHttpLists: () => settings.promise },
  );
  return { pending, runtime, caller, settings, sent };
}

test("ends shutdown after 1500 ms even when the settings read stalls", async (t) => {
  // arrange
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { pending, settings, sent } = pendingPolicy("SessionEnd");

  // act
  t.mock.timers.tick(1500);
  const decision = await Promise.race([pending, nextTurn("still pending")]);
  settings.resolve({ status: "read" });
  await settings.promise;

  // assert
  assert.deepStrictEqual(decision, {
    kind: "noop",
    failure: { kind: "http", error: "Hook cancelled" },
  });
  assert.deepStrictEqual(sent, []);
});

test("uses the remaining shutdown time after reading settings", async (t) => {
  // arrange
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const observed: boolean[] = [];

  // act
  const decision = await dispatch(
    "http://local.test/",
    ({ signal }) => {
      t.mock.timers.tick(499);
      observed.push(signal.aborted);
      t.mock.timers.tick(1);
      observed.push(signal.aborted);
      return Promise.resolve({ status: 200, body: "" });
    },
    undefined,
    "/project",
    createHooksRuntime(),
    {
      claudeEvent: "SessionEnd",
      readHttpLists: () => {
        t.mock.timers.tick(1000);
        return Promise.resolve({ status: "read" });
      },
    },
  );

  // assert
  assert.deepStrictEqual(decision, {
    kind: "noop",
    failure: { kind: "http", error: "Hook cancelled" },
  });
  assert.deepStrictEqual(observed, [false, true]);
});

test("sends one request if the generation and trust stay the same during the read", async () => {
  // arrange
  const { pending, settings, sent } = pendingPolicy();

  // act
  settings.resolve({ status: "read" });
  const decision = await pending;

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
  assert.deepStrictEqual(sent, ["http://local.test/"]);
});

test("skips a request when the hook generation changes during the settings read", async () => {
  // arrange
  const { pending, runtime, settings, sent } = pendingPolicy();

  // act
  runtime.advanceGeneration();
  settings.resolve({ status: "read" });
  const decision = await pending;

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
  assert.deepStrictEqual(sent, []);
});

test("uses the list supplied by the dispatch", async () => {
  // arrange
  const runtime = createHooksRuntime();

  // act
  const decision = await dispatch(
    "http://local.test",
    () => assert.fail("unexpected request"),
    undefined,
    "/project",
    runtime,
    {
      readHttpLists: () => Promise.resolve({ status: "read", urls: ["https://allowed.test/*"] }),
    },
  );

  // assert
  assert.deepStrictEqual(decision, {
    kind: "noop",
    failure: {
      kind: "http",
      error:
        "HTTP hook blocked: http://local.test/ does not match any pattern in allowedHttpHookUrls",
    },
  });
});

test("ignores an untrusted project hook before reading settings", async () => {
  // arrange
  const runtime = createHooksRuntime();

  // act
  const decision = await dispatch(
    "http://local.test/",
    () => assert.fail("unexpected request"),
    undefined,
    "/project",
    runtime,
    {
      scope: "project",
      readHttpLists: () => assert.fail("unexpected read"),
    },
  );

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
});

test("drops a trusted project list if Pi revokes trust during the read", async () => {
  // arrange
  const { pending, runtime, settings, sent } = pendingPolicy();

  // act
  runtime.recordProjectTrust("/project", false);
  settings.resolve({ status: "read" });
  const decision = await pending;

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
  assert.deepStrictEqual(sent, []);
});

test("returns immediately when Pi cancels a stalled settings read", async () => {
  // arrange
  const { pending, settings, sent, caller } = pendingPolicy();

  // act
  caller.abort();
  const decision = await Promise.race([pending, nextTurn("still pending")]);
  settings.resolve({ status: "read" });
  await settings.promise;

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
  assert.deepStrictEqual(sent, []);
});

test("posts one translated tool call with explicit headers and returns the loopback denial", async (t) => {
  // arrange
  const calls: unknown[] = [];
  const server = createServer((incoming, response) => {
    const chunks: Buffer[] = [];
    incoming.on("data", (chunk: Buffer) => {
      chunks.push(chunk);
    });
    incoming.on("end", () => {
      const body = Buffer.concat(chunks);
      calls.push(
        JSON.parse(body.toString()),
        incoming.headers["content-length"] === String(body.length),
        {
          host: incoming.headers.host,
          type: incoming.headers["content-type"],
          agent: incoming.headers["user-agent"],
          auth: incoming.headers.authorization,
          transfer: incoming.headers["transfer-encoding"],
        },
      );
      response.setHeader("content-type", "text/plain");
      response.end(
        '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"restricted"}}',
      );
    });
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(async () => {
    await server[Symbol.asyncDispose]();
  });
  const address = server.address();
  assert.ok(address && typeof address !== "string");

  // act
  const url = `http://u:p@local.test:${address.port}/`;
  const decision = await dispatch(
    url,
    requestHttpHook,
    undefined,
    "/prøject",
    createHooksRuntime(),
    {
      handlerDecl: {
        type: "http",
        url,
        async: true,
        headers: {
          Host: "hook.test",
          "CONTENT-TYPE": "custom",
          "User-Agent": "declared",
          "Content-Length": "1",
          "Transfer-Encoding": "chunked",
        },
      },
    },
  );

  // assert
  assert.deepStrictEqual(decision, { kind: "block", reason: "restricted" });
  assert.deepStrictEqual(calls, [
    {
      hook_event_name: "PreToolUse",
      session_id: "session",
      transcript_path: "",
      cwd: "/prøject",
      tool_name: "Bash",
      tool_input: { command: "date" },
      tool_use_id: "example-call",
    },
    true,
    {
      host: "hook.test",
      type: "custom",
      agent: "declared",
      auth: "Basic dTpw",
      transfer: undefined,
    },
  ]);
});

for (const reply of [
  { status: 204, body: "" },
  { status: 200, body: " \t\n" },
  { status: 200, body: "{}" },
]) {
  test(`returns no decision for ${reply.status} with ${JSON.stringify(reply.body)}`, async () => {
    // arrange
    const url = "http://local.test/";

    // act
    const decision = await dispatch(url, () => Promise.resolve(reply));

    // assert
    assert.deepStrictEqual(decision, { kind: "noop" });
  });
}

for (const body of ["text", "null", "[]", "true", '{"continue":"yes"}']) {
  test(`rejects ${body} as a hook response`, async () => {
    // arrange
    const reply = { status: 200, body };

    // act
    const decision = await dispatch("http://local.test/", () => Promise.resolve(reply));

    // assert
    assert.deepStrictEqual(decision, {
      kind: "noop",
      failure: { kind: "http", error: "Invalid HTTP hook response" },
    });
  });
}

test("discards a denial on HTTP 500", async () => {
  // arrange
  const reply = { status: 500, body: '{"decision":"block"}' };

  // act
  const decision = await dispatch("http://local.test/", () => Promise.resolve(reply));

  // assert
  assert.deepStrictEqual(decision, {
    kind: "noop",
    failure: { kind: "http", error: "HTTP 500 from http://local.test/" },
  });
});

test("reports an unsupported protocol without sending a request", async () => {
  // arrange
  const url = "ftp://127.0.0.1/";

  // act
  const decision = await dispatch(url, requestHttpHook);

  // assert
  assert.deepStrictEqual(decision, {
    kind: "noop",
    failure: { kind: "http", error: "Unsupported HTTP hook protocol" },
  });
});

test("passes the address guard to the sender", async () => {
  // arrange
  const url = "http://169.254.169.254/";

  // act
  const decision = await dispatch(url, (input) => {
    const refusal = input.destination(input.url).refusal;
    return Promise.reject(new Error(refusal));
  });

  // assert
  assert.deepStrictEqual(decision, {
    kind: "noop",
    failure: {
      kind: "http",
      error:
        "HTTP hook blocked: 169.254.169.254 is a link-local, cloud metadata or reserved address. Use 127.0.0.1 or ::1 for a local server.",
    },
  });
});

test("redacts a connection error in the result and debug log", async (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const url = "http://user:password@local.test/path?api_key=secret";

  // act
  const decision = await dispatch(
    url,
    ({ headers }) => Promise.reject(new Error(`Connection refused at ${url} ${headers["token"]}`)),
    new AbortController().signal,
    "/project",
    createHooksRuntime(),
    { handlerDecl: { type: "http", url, headers: { token: "reflected" } } },
  );

  // assert
  assert.deepStrictEqual(decision, {
    kind: "noop",
    failure: { kind: "http", error: "HTTP hook request failed" },
  });
  assert.deepStrictEqual(diagnostics, ["[hooks] http: HTTP hook request failed (Error)"]);
});

for (const { name, thrown, detail } of [
  { name: "an exception of our own code", thrown: new TypeError("secret"), detail: "TypeError" },
  {
    name: "a code that is not an error code",
    thrown: Object.assign(new Error("secret"), { code: "secret at http://local.test/" }),
    detail: "Error",
  },
  { name: "a code that is not text", thrown: { code: 7 }, detail: "object" },
]) {
  test(`logs only the class of ${name}`, async (t) => {
    // arrange
    const diagnostics = captureDebugLog(t);

    // act
    const decision = await dispatch("http://local.test/", () =>
      // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- a port can reject with any value
      Promise.reject(thrown),
    );

    // assert
    assert.deepStrictEqual(decision, {
      kind: "noop",
      failure: { kind: "http", error: "HTTP hook request failed" },
    });
    assert.deepStrictEqual(diagnostics, [`[hooks] http: HTTP hook request failed (${detail})`]);
  });
}

for (const { name, reply } of [
  { name: "a reply", reply: () => Promise.resolve({ status: 200, body: '{"decision":"block"}' }) },
  { name: "a failure", reply: () => Promise.reject(new Error("secret")) },
]) {
  test(`decides nothing for ${name} that arrives after Pi ended the context`, async (t) => {
    // arrange
    const diagnostics = captureDebugLog(t);
    const held: ExtensionContext[] = [];

    // act
    const decision = await dispatch(
      "http://local.test/",
      () => {
        for (const key of ["cwd", "signal", "sessionManager"]) {
          Object.defineProperty(held[0], key, {
            get: () => {
              throw new Error("the context is stale");
            },
          });
        }

        return reply();
      },
      undefined,
      "/project",
      createHooksRuntime(),
      { holdContext: (ctx) => held.push(ctx) },
    );

    // assert
    assert.deepStrictEqual(decision, { kind: "noop" });
    assert.deepStrictEqual(diagnostics, []);
  });
}

test("sends nothing for a context that Pi has ended", async () => {
  // arrange
  const url = "http://local.test/";

  // act
  const decision = await dispatch(
    url,
    () => assert.fail("unexpected request"),
    undefined,
    "/project",
    createHooksRuntime(),
    {
      holdContext: (ctx) => {
        Object.defineProperty(ctx, "signal", {
          get: () => {
            throw new Error("the context is stale");
          },
        });
      },
    },
  );

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
});

for (const scheme of ["http", "https"]) {
  test(`refuses ${scheme} port zero before reading header variables`, async () => {
    // arrange
    const url = `${scheme}://localhost:0/`;
    const handlerDecl = { type: "http", url, headers: { X: "$A" }, allowedEnvVars: ["A"] };
    const actions: string[] = [];

    // act
    const decision = await dispatch(
      url,
      (input) => {
        actions.push(input.url.href);
        return Promise.resolve({ status: 200, body: "" });
      },
      undefined,
      "/project",
      createHooksRuntime(),
      {
        handlerDecl,
        env: {
          get A(): string {
            actions.push("read A");
            return "value";
          },
        },
        readHttpLists: () => Promise.resolve({ status: "read", urls: [url] }),
      },
    );

    // assert
    assert.deepStrictEqual(decision, {
      kind: "noop",
      failure: { kind: "http", error: "HTTP hook blocked: port 0 is not a valid destination" },
    });
    assert.deepStrictEqual(actions, []);
  });
}

test("rejects an unmatched URL before reading header variables", async () => {
  // arrange
  const url = "http://local.test/";
  const handlerDecl = { type: "http", url, headers: { X: "$A" }, allowedEnvVars: ["A"] };

  // act
  const decision = await dispatch(
    url,
    () => assert.fail("unexpected request"),
    undefined,
    "/project",
    createHooksRuntime(),
    {
      handlerDecl,
      env: {
        get A(): string {
          return assert.fail("unexpected read");
        },
      },
      readHttpLists: () => Promise.resolve({ status: "read", urls: [] }),
    },
  );

  // assert
  assert.deepStrictEqual(decision, {
    kind: "noop",
    failure: {
      kind: "http",
      error:
        "HTTP hook blocked: http://local.test/ does not match any pattern in allowedHttpHookUrls",
    },
  });
});

for (const { url, headers, error } of [
  {
    url: "http://local.test/",
    headers: { X: null },
    error: "Invalid HTTP hook headers or allowedEnvVars",
  },
  { url: "http://user:secret@", headers: {}, error: "Invalid HTTP hook URL" },
  { url: null, headers: {}, error: "Invalid HTTP hook URL" },
]) {
  test(`does not send malformed declarations for ${url}`, async (t) => {
    // arrange
    const diagnostics = captureDebugLog(t);

    // act
    const decision = await dispatch(
      "http://local.test/",
      () => assert.fail("unexpected request"),
      undefined,
      "/project",
      createHooksRuntime(),
      { handlerDecl: { type: "http", url, headers } },
    );

    // assert
    assert.deepStrictEqual(decision, { kind: "noop", failure: { kind: "http", error } });
    assert.deepStrictEqual(diagnostics, [`[hooks] http: ${error}`]);
  });
}

for (const error of [
  "Invalid HTTP hook proxy configuration",
  "HTTP hook proxy tunnel failed",
  "HTTP hook response exceeded the text limit",
  "socket hang up",
]) {
  test(`reports the transport failure "${error}"`, async () => {
    // arrange
    const url = "http://local.test/";

    // act
    const decision = await dispatch(url, () => Promise.reject(new Error(error)));

    // assert
    assert.deepStrictEqual(decision, {
      kind: "noop",
      failure: { kind: "http", error },
    });
  });
}

test("keeps the refused address and DNS explanation for a long hostname", async () => {
  // arrange
  const host = `${"a".repeat(60)}.${"b".repeat(60)}.${"c".repeat(60)}.test`;
  const url = `https://${host}/guard`;

  // act
  const decision = await dispatch(url, ({ refusal }) =>
    Promise.reject(new Error(refusal(host, "10.1.2.3"))),
  );

  // assert
  const error = `HTTP hook blocked: ${"a".repeat(60)}.${"b".repeat(16)}… resolves to 10.1.2.3 (private/link-local address). Loopback (127.0.0.1, ::1) is allowed for local dev.`;
  assert.deepStrictEqual(decision, { kind: "noop", failure: { kind: "http", error } });
});

test("reports the checked DNS refusal", async () => {
  // arrange
  const url = "https://local.test/";

  // act
  const decision = await dispatch(url, ({ refusal }) =>
    Promise.reject(new Error(refusal("local.test", "10.1.2.3"))),
  );

  // assert
  assert.deepStrictEqual(decision, {
    kind: "noop",
    failure: {
      kind: "http",
      error:
        "HTTP hook blocked: local.test resolves to 10.1.2.3 (private/link-local address). Loopback (127.0.0.1, ::1) is allowed for local dev.",
    },
  });
});

test("ignores a denial that arrives after Pi cancels the request", async () => {
  // arrange
  const controller = new AbortController();

  // act
  const decision = await dispatch(
    "http://local.test/",
    () => {
      controller.abort();
      return Promise.resolve({ status: 200, body: '{"decision":"block","reason":"late"}' });
    },
    controller.signal,
  );

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
});

for (const { claudeEvent, timeout, milliseconds } of [
  { claudeEvent: "PreToolUse", timeout: undefined, milliseconds: 600000 },
  { claudeEvent: "PostModelSwitch", timeout: undefined, milliseconds: 30000 },
  { claudeEvent: "UserPromptSubmit", timeout: undefined, milliseconds: 30000 },
  { claudeEvent: "SessionEnd", timeout: 30, milliseconds: 1500 },
  { claudeEvent: "PreToolUse", timeout: 0.012, milliseconds: 12 },
] as const) {
  test(`expires a stalled ${claudeEvent} request after ${milliseconds} ms`, async (t) => {
    // arrange
    const url = "http://local.test/";
    const observed: boolean[] = [];
    t.mock.timers.enable({ apis: ["setTimeout"] });

    // act
    const decision = await dispatch(
      url,
      ({ signal }) => {
        t.mock.timers.tick(milliseconds - 1);
        observed.push(signal.aborted);
        t.mock.timers.tick(1);
        observed.push(signal.aborted);
        return new Promise<never>(() => {});
      },
      undefined,
      "/project",
      createHooksRuntime(),
      { claudeEvent, handlerDecl: { type: "http", url, timeout } },
    );

    // assert
    assert.deepStrictEqual(decision, {
      kind: "noop",
      failure: { kind: "http", error: "Hook cancelled" },
    });
    assert.deepStrictEqual(observed, [false, true]);
  });
}

test("aborts a loopback response while the body is incomplete", async (t) => {
  // arrange
  const caller = new AbortController();
  const server = createServer((_incoming, response) => {
    response.write('{"decision":"block"');
    response.on("close", () => server.close());
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const closed = once(server, "close");

  // act
  const decision = await dispatch(
    `http://local.test:${address.port}/`,
    (input) =>
      requestHttpHook({
        ...input,
        collect: (stream, onError, bound) => {
          stream.once("data", () => {
            caller.abort();
          });
          return input.collect(stream, onError, bound);
        },
      }),
    caller.signal,
  );
  await closed;

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
});

test("blocks a failed HTTP guard with a safe URL and no response text", async (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const url = "http://alice:password@local.test/rule?token=canary#private";
  const handlerDecl = { type: "http", url, onFailure: "block", async: true };
  const reply = { status: 500, body: '{"decision":"block","reason":"hidden"}' };

  // act
  const decision = await dispatch(
    url,
    () => Promise.resolve(reply),
    undefined,
    "/project",
    createHooksRuntime(),
    { handlerDecl },
  );

  // assert
  assert.deepStrictEqual(decision, {
    kind: "block",
    reason:
      '[http://local.test/rule]: failed; blocking because onFailure is "block"\nHTTP 500 from http://local.test/rule',
    suppressOriginalPrompt: true,
  });
  assert.deepStrictEqual(diagnostics, ["[hooks] http: HTTP 500 from http://local.test/rule"]);
});

for (const { claudeEvent, event } of [
  { claudeEvent: "SubagentStart", event: { agent_type: "editor", agent_id: "child" } },
  { claudeEvent: "PostModelSwitch", event: { to_model: "model", source: "manual" } },
  { claudeEvent: "Stop", event: { stop_hook_active: false } },
  {
    claudeEvent: "SubagentStop",
    event: { agent_type: "editor", agent_id: "child", stop_hook_active: false },
  },
  { claudeEvent: "StopFailure", event: { error: "server_error" } },
  { claudeEvent: "SessionEnd", event: { reason: "other" } },
  { claudeEvent: "Notification", event: { message: "hello", notification_type: "idle_prompt" } },
  { claudeEvent: "FileChanged", event: { file_path: "/work/.env", event: "change" } },
  {
    claudeEvent: "InstructionsLoaded",
    event: { file_path: "/work/AGENTS.md", memory_type: "Project", load_reason: "compact" },
  },
] as const) {
  test(`reports a failed guard without blocking ${claudeEvent}`, async () => {
    // arrange
    const url = "http://local.test/";
    const handlerDecl = { type: "http", url, onFailure: "block" };

    // act
    const decision = await dispatch(
      url,
      () => Promise.resolve({ status: 404, body: "" }),
      undefined,
      "/project",
      createHooksRuntime(),
      { claudeEvent, event, handlerDecl },
    );

    // assert
    assert.deepStrictEqual(decision, {
      kind: "noop",
      failure: { kind: "http", error: "HTTP 404 from http://local.test/" },
    });
  });
}

for (const { claudeEvent, event } of [
  { claudeEvent: "UserPromptExpansion", event: { command_name: "hello", command_args: "there" } },
  { claudeEvent: "UserPromptSubmit", event: { text: "hello" } },
  {
    claudeEvent: "PostToolUse",
    event: { toolName: "bash", input: { command: "date" }, toolCallId: "call", content: [] },
  },
  {
    claudeEvent: "PostToolUseFailure",
    event: { toolName: "bash", input: { command: "date" }, toolCallId: "call", content: [] },
  },
  { claudeEvent: "PreCompact", event: { reason: "manual" } },
] as const) {
  test(`applies onFailure to an invalid ${claudeEvent} response`, async () => {
    // arrange
    const url = "http://local.test/";
    const handlerDecl = { type: "http", url, onFailure: "block" };
    const reply = { status: 200, body: '{"continue":"yes","decision":"block","reason":"ignore"}' };

    // act
    const decision = await dispatch(
      url,
      () => Promise.resolve(reply),
      undefined,
      "/project",
      createHooksRuntime(),
      { claudeEvent, event, handlerDecl },
    );

    // assert
    assert.deepStrictEqual(decision, {
      kind: "block",
      reason:
        '[http://local.test/]: failed; blocking because onFailure is "block"\nInvalid HTTP hook response',
      suppressOriginalPrompt: true,
    });
  });
}

for (const { body, expected } of [
  { body: { decision: "block", reason: "guard" }, expected: { kind: "block", reason: "guard" } },
  { body: { continue: false, stopReason: "stop" }, expected: { kind: "stop", stopReason: "stop" } },
  {
    body: { systemMessage: "hello" },
    expected: { kind: "noop", systemMessage: "hello", succeeded: true },
  },
  {
    body: {
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "allow",
        updatedInput: { command: "pwd" },
      },
    },
    expected: {
      kind: "mutate",
      permissionDecision: "allow",
      updatedInput: { command: "pwd" },
      succeeded: true,
    },
  },
  {
    body: {
      continue: true,
      hookSpecificOutput: { hookEventName: "PreToolUse", additionalContext: "hello" },
    },
    expected: { kind: "mutate", additionalContext: "hello", succeeded: true },
  },
]) {
  test(`reads ${JSON.stringify(body)} for a skill's once hook`, async () => {
    // arrange
    const url = "http://local.test/";
    const handlerDecl = { type: "http", url, asyncRewake: true, once: true, onFailure: "block" };

    // act
    const decision = await dispatch(
      url,
      () => Promise.resolve({ status: 200, body: JSON.stringify(body) }),
      undefined,
      "/project",
      createHooksRuntime(),
      { handlerDecl, origin: SKILL_ORIGIN },
    );

    // assert
    assert.deepStrictEqual(decision, expected);
  });
}

test("blocks a failed HTTP guard that answers with a redirect and no body", async () => {
  // arrange
  const url = "http://local.test/";
  const handlerDecl = { type: "http", url, onFailure: "block" };

  // act
  const decision = await dispatch(
    url,
    () => Promise.resolve({ status: 302, body: "" }),
    undefined,
    "/project",
    createHooksRuntime(),
    { handlerDecl },
  );

  // assert
  assert.deepStrictEqual(decision, {
    kind: "block",
    reason:
      '[http://local.test/]: failed; blocking because onFailure is "block"\nHTTP 302 from http://local.test/',
    suppressOriginalPrompt: true,
  });
});

const PRIVATE_URL = "http://alice:password@local.test/rule?token=canary#private";
const COMPACTION = { reason: "manual", compactionEntry: { summary: "short" } };

for (const { name, onFailure, reply, expected } of [
  {
    name: "a notice for the user",
    onFailure: "continue",
    reply: { status: 200, body: '{"systemMessage":"SM"}' },
    expected: {
      kind: "noop",
      systemMessage: "SM",
      postCompactRun: { succeeded: true, output: '{"systemMessage":"SM"}' },
    },
  },
  {
    name: "an empty reply",
    onFailure: "continue",
    reply: { status: 200, body: "" },
    expected: { kind: "noop", postCompactRun: { succeeded: true, output: "" } },
  },
  {
    name: "a block",
    onFailure: "continue",
    reply: { status: 200, body: '{"decision":"block","reason":"BLOCKED"}' },
    expected: {
      kind: "block",
      reason: "BLOCKED",
      postCompactRun: { succeeded: true, output: "BLOCKED" },
    },
  },
  {
    name: "a failed status",
    onFailure: "continue",
    reply: { status: 500, body: "hidden" },
    expected: {
      kind: "noop",
      failure: { kind: "http", error: "HTTP 500 from http://local.test/rule" },
      postCompactRun: { succeeded: false, output: "HTTP 500 from http://local.test/rule" },
    },
  },
  {
    name: "a failed status that must block",
    onFailure: "block",
    reply: { status: 500, body: "hidden" },
    expected: {
      kind: "block",
      reason:
        '[http://local.test/rule]: failed; blocking because onFailure is "block"\nHTTP 500 from http://local.test/rule',
      suppressOriginalPrompt: true,
      postCompactRun: {
        succeeded: false,
        output:
          'failed; blocking because onFailure is "block"\nHTTP 500 from http://local.test/rule',
      },
    },
  },
  {
    name: "plain text",
    onFailure: "continue",
    reply: { status: 200, body: "hidden" },
    expected: {
      kind: "noop",
      failure: { kind: "http", error: "Invalid HTTP hook response" },
      postCompactRun: { succeeded: false, output: "Invalid HTTP hook response" },
    },
  },
]) {
  test(`reports how a PostCompact hook ended after ${name}, with its private address redacted`, async () => {
    // arrange
    const handlerDecl = { type: "http", url: PRIVATE_URL, onFailure };

    // act
    const decision = await dispatch(
      PRIVATE_URL,
      () => Promise.resolve(reply),
      undefined,
      "/project",
      createHooksRuntime(),
      { claudeEvent: "PostCompact", event: COMPACTION, handlerDecl },
    );

    // assert
    assert.deepStrictEqual(decision, expected);
    assert.strictEqual(hookDisplayName(handlerDecl), "http://local.test/rule");
  });
}

test("reports a PostCompact hook that its timeout stopped as cancelled", async (t) => {
  // arrange
  const url = "http://local.test/";
  t.mock.timers.enable({ apis: ["setTimeout"] });

  // act
  const decision = await dispatch(
    url,
    () => {
      t.mock.timers.tick(1000);
      return Promise.resolve({ status: 200, body: "" });
    },
    undefined,
    "/project",
    createHooksRuntime(),
    {
      claudeEvent: "PostCompact",
      event: COMPACTION,
      handlerDecl: { type: "http", url, timeout: 1 },
    },
  );

  // assert
  assert.deepStrictEqual(decision, {
    kind: "noop",
    failure: { kind: "http", error: "Hook cancelled" },
    postCompactRun: { succeeded: false, output: "Hook cancelled" },
  });
});

test("spends a skill's hook on an event that it only observes", async () => {
  // arrange
  const url = "http://local.test/";
  const reply = { status: 200, body: '{"decision":"block","reason":"ignore"}' };

  // act
  const decision = await dispatch(
    url,
    () => Promise.resolve(reply),
    undefined,
    "/project",
    createHooksRuntime(),
    { claudeEvent: "StopFailure", event: { error: "server_error" }, origin: SKILL_ORIGIN },
  );

  // assert
  assert.deepStrictEqual(decision, { kind: "noop", succeeded: true });
});

for (const { name, request, error } of [
  {
    name: "a failed status",
    request: () => Promise.resolve({ status: 500, body: "" }),
    error: "HTTP 500 from http://local.test/",
  },
  {
    name: "a reply that is not a JSON object",
    request: () => Promise.resolve({ status: 200, body: "text" }),
    error: "Invalid HTTP hook response",
  },
  {
    name: "a transport error",
    request: () => Promise.reject(new Error("socket hang up")),
    error: "socket hang up",
  },
]) {
  test(`keeps a skill's hook after ${name}`, async () => {
    // arrange
    const url = "http://local.test/";

    // act
    const decision = await dispatch(url, request, undefined, "/project", createHooksRuntime(), {
      origin: SKILL_ORIGIN,
    });

    // assert
    assert.deepStrictEqual(decision, { kind: "noop", failure: { kind: "http", error } });
  });
}

test("keeps a skill's hook after a timeout", async (t) => {
  // arrange
  const url = "http://local.test/";
  t.mock.timers.enable({ apis: ["setTimeout"] });

  // act
  const decision = await dispatch(
    url,
    () => {
      t.mock.timers.tick(1000);
      return Promise.resolve({ status: 200, body: "" });
    },
    undefined,
    "/project",
    createHooksRuntime(),
    { handlerDecl: { type: "http", url, timeout: 1 }, origin: SKILL_ORIGIN },
  );

  // assert
  assert.deepStrictEqual(decision, {
    kind: "noop",
    failure: { kind: "http", error: "Hook cancelled" },
  });
});

test("keeps a skill's hook when Pi cancels its request", async () => {
  // arrange
  const caller = new AbortController();

  // act
  const decision = await dispatch(
    "http://local.test/",
    () => {
      caller.abort();
      return Promise.resolve({ status: 200, body: "" });
    },
    caller.signal,
    "/project",
    createHooksRuntime(),
    { origin: SKILL_ORIGIN },
  );

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
});

test("uses the timeout reason without a transport error", async (t) => {
  // arrange
  const url = "http://local.test/";
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const handlerDecl = { type: "http", url, timeout: 1, onFailure: "block" };

  // act
  const decision = await dispatch(
    url,
    () => {
      t.mock.timers.tick(1000);
      return Promise.reject(new Error("late"));
    },
    undefined,
    "/project",
    createHooksRuntime(),
    { handlerDecl },
  );

  // assert
  assert.deepStrictEqual(decision, {
    kind: "block",
    reason: '[http://local.test/]: timed out; blocking because onFailure is "block"',
    suppressOriginalPrompt: true,
  });
});

test("ignores a block from a notification hook", async () => {
  // arrange
  const url = "http://local.test/";
  const event = { message: "hello", notification_type: "idle_prompt" };

  // act
  const decision = await dispatch(
    url,
    () => Promise.resolve({ status: 200, body: '{"decision":"block","reason":"ignore"}' }),
    undefined,
    "/project",
    createHooksRuntime(),
    { claudeEvent: "Notification", event },
  );

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
});

test("ignores a block and a message from an instruction hook", async () => {
  // arrange
  const url = "http://local.test/";
  const event = { file_path: "/project/AGENTS.md", memory_type: "Project", load_reason: "compact" };
  const reply = { status: 200, body: '{"decision":"block","systemMessage":"ignore"}' };

  // act
  const decision = await dispatch(
    url,
    () => Promise.resolve(reply),
    undefined,
    "/project",
    createHooksRuntime(),
    { claudeEvent: "InstructionsLoaded", event },
  );

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
});

test("keeps the new paths from a FileChanged hook", async () => {
  // arrange
  const url = "http://local.test/";
  const event = { file_path: "/project/.env", event: "change" };
  const reply = {
    status: 200,
    body: '{"hookSpecificOutput":{"hookEventName":"FileChanged","watchPaths":["/project/.local"]}}',
  };

  // act
  const decision = await dispatch(
    url,
    () => Promise.resolve(reply),
    undefined,
    "/project",
    createHooksRuntime(),
    { claudeEvent: "FileChanged", event },
  );

  // assert
  assert.deepStrictEqual(decision, { kind: "noop", watchPaths: ["/project/.local"] });
});

test("posts the child identity and omits oversized tool input", async () => {
  // arrange
  const runtime = createHooksRuntime();
  const child = {
    ...runtime,
    childIdentityFor: (sessionId: string) => ({
      kind: "known" as const,
      agentType: "editor",
      childId: sessionId,
    }),
  };
  const sent: unknown[] = [];
  const event = {
    toolName: "bash",
    toolCallId: "call",
    input: { command: "a".repeat(256 * 1024) },
  };

  // act
  const decision = await dispatch(
    "http://local.test/",
    ({ body }) => {
      sent.push(JSON.parse(body));
      return Promise.resolve({ status: 200, body: "{}" });
    },
    undefined,
    "/project",
    child,
    { event },
  );

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
  assert.deepStrictEqual(sent, [
    {
      hook_event_name: "PreToolUse",
      session_id: "session",
      transcript_path: "",
      cwd: "/project",
      tool_name: "Bash",
      tool_use_id: "call",
      agent_type: "editor",
      agent_id: "session",
      _truncated: true,
    },
  ]);
});

test("saves the whole project context and returns its preview", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "http-context-");
  const runtime = createHooksRuntime();
  runtime.recordProjectTrust(cwd, true);
  const directory = join(cwd, ".pi", "pi-claude-marketplace", "data", "_shared", "hook-output");
  const additionalContext = "x".repeat(12 * 1024 * 1024);
  const body = JSON.stringify({
    hookSpecificOutput: { hookEventName: "PreToolUse", additionalContext },
  });

  // act
  const decision = await dispatch(
    "http://local.test/",
    () => Promise.resolve({ status: 201, body }),
    undefined,
    cwd,
    runtime,
    { scope: "project" },
  );

  // assert
  const [name, ...other] = await readdir(directory);
  assert.deepStrictEqual(other, []);
  assert.ok(name);
  assert.match(name, /^hook-[a-f0-9-]+-additionalContext\.txt$/u);
  const path = join(directory, name);
  assert.deepStrictEqual(decision, {
    kind: "mutate",
    additionalContext: [
      "<persisted-output>",
      `Output too large (12MB). Full output saved to: ${path}`,
      "",
      "Preview (first 2KB):",
      "x".repeat(2000),
      "...",
      "</persisted-output>",
    ].join("\n"),
  });
  assert.deepStrictEqual(await readFile(path), Buffer.from(additionalContext));
});

test("keeps truncated context without the private path when saving fails", async (t) => {
  // arrange
  const { agentDir, cwd } = await createHermeticEnvironment(t, "http-private-path-canary-");
  const diagnostics = captureDebugLog(t);
  const shared = join(agentDir, "pi-claude-marketplace", "data", "_shared");
  await mkdir(shared, { recursive: true });
  await writeFile(join(shared, "hook-output"), "existing");
  const body = JSON.stringify({
    hookSpecificOutput: { hookEventName: "PreToolUse", additionalContext: "x".repeat(12000) },
  });

  // act
  const decision = await dispatch(
    "http://local.test/",
    () => Promise.resolve({ status: 200, body }),
    undefined,
    cwd,
  );

  // assert
  const marker =
    "\n\n[Hook additionalContext truncated at 10000 chars \u2014 persist-to-disk failed: Cannot save HTTP hook output]";
  assert.deepStrictEqual(decision, {
    kind: "mutate",
    additionalContext: "x".repeat(10000 - marker.length) + marker,
  });
  assert.deepStrictEqual(diagnostics, []);
  assert.strictEqual(await readFile(join(shared, "hook-output"), "utf8"), "existing");
});

test("does not send a session start", async () => {
  // arrange
  const url = "http://local.test/";

  // act
  const decision = await dispatch(
    url,
    () => assert.fail("unexpected request"),
    undefined,
    "/project",
    createHooksRuntime(),
    { claudeEvent: "SessionStart" },
  );

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
});

test("ignores an error from a previous generation", async () => {
  // arrange
  const runtime = createHooksRuntime();

  // act
  const decision = await dispatch(
    "http://local.test/",
    () => {
      runtime.advanceGeneration();
      return Promise.reject(new Error("late"));
    },
    undefined,
    "/project",
    runtime,
  );

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
});

test("discards context when Pi cancels a pending save", async (t) => {
  // arrange
  await createHermeticEnvironment(t, "http-late-");
  const caller = new AbortController();
  const body = JSON.stringify({
    hookSpecificOutput: { hookEventName: "PreToolUse", additionalContext: "x".repeat(12000) },
  });

  // act
  const decision = await dispatch(
    "http://local.test/",
    () => {
      setImmediate(() => {
        caller.abort();
      });
      return Promise.resolve({ status: 200, body });
    },
    caller.signal,
  );

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
});

test("preserves a split UTF-8 character in the hook decision", async () => {
  // arrange
  const prefix = Buffer.from('{"decision":"block","reason":"');
  const text = Buffer.from("é");
  const stream = Readable.from([prefix, text.subarray(0, 1), text.subarray(1), Buffer.from('"}')]);

  // act
  const decision = await dispatch("http://local.test/", async ({ collect, limit }) => {
    const reader = collect(stream, assert.fail, {
      limit,
      onLimit: () => assert.fail("unexpected overflow"),
    });
    await once(stream, "end");
    return { status: 200, body: reader.text() };
  });

  // assert
  assert.deepStrictEqual(decision, { kind: "block", reason: "é" });
});

test("rejects an oversized reply even when its prefix is a complete denial", async (t) => {
  // arrange
  const prefix = '{"decision":"block","reason":"prefix"}';
  const server = createServer((_request, response) => {
    response.end(prefix + " ");
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(async () => {
    await server[Symbol.asyncDispose]();
  });
  const address = server.address();
  assert.ok(address && typeof address !== "string");

  // act
  const decision = await dispatch(`http://local.test:${address.port}/`, (input) =>
    requestHttpHook({ ...input, limit: prefix.length }),
  );

  // assert
  assert.deepStrictEqual(decision, {
    kind: "noop",
    failure: { kind: "http", error: "HTTP hook response exceeded the text limit" },
  });
});

for (const code of ["ECONNREFUSED", "ECONNRESET", "ENOTFOUND", "CERT_HAS_EXPIRED"]) {
  test(`blocks ${code} without exposing the peer's text`, async () => {
    // arrange
    const url = "https://local.test/";
    const handlerDecl = { type: "http", url, onFailure: "block" };
    const error = Object.assign(new Error("untrusted"), { code });

    // act
    const decision = await dispatch(
      url,
      () => Promise.reject(error),
      undefined,
      "/project",
      createHooksRuntime(),
      { handlerDecl },
    );

    // assert
    assert.deepStrictEqual(decision, {
      kind: "block",
      reason: `[https://local.test/]: failed; blocking because onFailure is "block"\nHTTP hook request failed (${code})`,
      suppressOriginalPrompt: true,
    });
  });
}

test("serializes only the child stop payload and ignores model callbacks and history", async () => {
  // arrange
  const bodies: string[] = [];
  const event = {
    agent_id: "child",
    agent_type: "editor",
    stop_hook_active: true,
    last_assistant_message: "ready",
    agent_transcript_path: "/session/child.jsonl",
  };

  // act
  const result = await dispatch(
    "http://local.test/",
    (request) => {
      bodies.push(request.body);
      return Promise.resolve({ status: 200, body: "" });
    },
    undefined,
    "/project",
    createHooksRuntime(),
    {
      claudeEvent: "SubagentStop",
      event,
      promptHistory: [{ role: "user", content: "private preview", timestamp: 0 }],
      isCurrentRegistration: () => assert.fail("HTTP checked an agent registration"),
      trackPrompt: () => assert.fail("HTTP requested a model slot"),
    },
  );

  // assert
  assert.deepStrictEqual(result, { kind: "noop" });
  assert.deepStrictEqual(
    bodies.map((body) => JSON.parse(body) as unknown),
    [
      {
        ...event,
        hook_event_name: "SubagentStop",
        session_id: "session",
        transcript_path: "",
        cwd: "/project",
      },
    ],
  );
});

// D-FCH-02: the hooks runtime of a foreground child of a main session at
// `projectFolder`, which Pi does or does not trust.
function foregroundRuntime(projectFolder: string, trusted: boolean) {
  const runtime = createHooksRuntime({
    foreground: {
      root: { sessionId: "main-session", transcriptPath: "/sessions/main.jsonl" },
      projectFolder,
      claudeAgent: () => "Explore",
      host: () => undefined,
      isOpen: () => true,
      marks: { started: false, ended: false },
      ended: new AbortController().signal,
    },
  });
  runtime.recordProjectTrust(projectFolder, trusted);
  return runtime;
}

for (const { title, trusted, headers } of [
  {
    title: "the user's lists and those of the main session's trusted project",
    trusted: true,
    headers: [{ token: "user-main-" }],
  },
  {
    title: "only the user's lists when Pi does not trust the main session's project",
    trusted: false,
    headers: [{ token: "user--" }],
  },
]) {
  test(`D-FCH-02: an HTTP hook of a foreground child in another folder reads ${title}`, async (t) => {
    // arrange
    const { root, agentDir, cwd } = await createHermeticEnvironment(t, "http-foreground-");
    const childFolder = join(root, "elsewhere");
    await Promise.all([
      mkdir(join(cwd, ".pi")),
      mkdir(join(childFolder, ".pi"), { recursive: true }),
    ]);
    await Promise.all([
      writeFile(
        join(agentDir, "claude-plugins.json"),
        JSON.stringify({ schemaVersion: 1, httpHookAllowedEnvVars: ["USER"] }),
      ),
      writeFile(
        join(cwd, ".pi", "claude-plugins.json"),
        JSON.stringify({ schemaVersion: 1, httpHookAllowedEnvVars: ["MAIN"] }),
      ),
      writeFile(
        join(childFolder, ".pi", "claude-plugins.json"),
        JSON.stringify({ schemaVersion: 1, httpHookAllowedEnvVars: ["CHILD"] }),
      ),
    ]);
    const url = "http://local.test/";
    const sent: unknown[] = [];

    // act
    const decision = await dispatch(
      url,
      (request) => {
        sent.push({ ...request.headers });
        return Promise.resolve({ status: 200, body: "{}" });
      },
      undefined,
      childFolder,
      foregroundRuntime(cwd, trusted),
      {
        handlerDecl: {
          type: "http",
          url,
          headers: { Token: "$USER-$MAIN-$CHILD" },
          allowedEnvVars: ["USER", "MAIN", "CHILD"],
        },
        env: { USER: "user", MAIN: "main", CHILD: "child" },
      },
    );

    // assert
    assert.deepStrictEqual(decision, { kind: "noop" });
    assert.deepStrictEqual(sent, headers);
  });
}

test("D-FCH-02: a foreground child's project HTTP hook saves its long context in the main session's project", async (t) => {
  // arrange
  const { root, cwd } = await createHermeticEnvironment(t, "http-foreground-context-");
  const childFolder = join(root, "elsewhere");
  await mkdir(childFolder);
  const additionalContext = "x".repeat(12_000);
  const body = JSON.stringify({
    hookSpecificOutput: { hookEventName: "PreToolUse", additionalContext },
  });

  // act
  await dispatch(
    "http://local.test/",
    () => Promise.resolve({ status: 200, body }),
    undefined,
    childFolder,
    foregroundRuntime(cwd, true),
    { scope: "project" },
  );

  // assert
  const saved = await readdir(
    join(cwd, ".pi", "pi-claude-marketplace", "data", "_shared", "hook-output"),
  );
  assert.strictEqual(saved.length, 1);
  assert.deepStrictEqual(await readdir(childFolder), []);
});

test("a retired file subscription cannot send a pending HTTP request", async () => {
  // arrange
  const request = () => assert.fail("retired hook sent a request");

  // act
  const decision = await dispatch(
    "http://local.test/",
    request,
    undefined,
    "/project",
    createHooksRuntime(),
    {
      claudeEvent: "FileChanged",
      isCurrentFileEvent: () => false,
    },
  );

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
});

test("an HTTP guard sees the embedded command and can deny it", async () => {
  // arrange
  const claudeEvent = "PreSkillShellCommand";
  const event = {
    toolName: "bash",
    toolCallId: "call:preamble-1",
    commandName: "demo:status",
    input: { command: "date" },
    invokedBy: "claude",
  };
  const sent: unknown[] = [];
  const response = {
    hookSpecificOutput: {
      hookEventName: claudeEvent,
      permissionDecision: "deny",
      permissionDecisionReason: "no date",
    },
  };

  // act
  const decision = await dispatch(
    "http://local.test/",
    ({ body }) => {
      const request = JSON.parse(body) as Record<string, unknown>;
      sent.push(request.hook_event_name, request.command_name, request.tool_input);
      return Promise.resolve({ status: 200, body: JSON.stringify(response) });
    },
    undefined,
    "/project",
    createHooksRuntime(),
    { claudeEvent, event },
  );

  // assert
  assert.deepStrictEqual(decision, { kind: "block", reason: "no date" });
  assert.deepStrictEqual(sent, [claudeEvent, "demo:status", { command: "date" }]);
});
