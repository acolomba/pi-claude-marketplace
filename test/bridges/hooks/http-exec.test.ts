import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdir, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { join } from "node:path";
import { test } from "node:test";

import { SessionManager } from "@earendil-works/pi-coding-agent";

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

function dispatch(
  url: string,
  request: typeof requestHttpHook,
  signal?: AbortSignal,
  cwd = "/project",
  runtime = createHooksRuntime(),
  settings: Pick<HookInvocation, "readHttpLists"> & { scope?: HookInvocation["scope"] } = {},
) {
  const entry: HookInvocation = {
    scope: "user",
    ...settings,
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
  };
  const ctx: ExtensionContext = {
    ...makeCtx(cwd).ctx,
    sessionManager: SessionManager.inMemory(cwd, { id: "session" }),
    signal,
  };
  const execute = dispatchHttpHook({
    request,
    proxyEnv: {},
    resolve: () => Promise.resolve([{ address: "127.0.0.1", family: 4 }]),
  });
  const event = {
    type: "tool_call",
    toolName: "bash",
    toolCallId: "example-call",
    input: { command: "date" },
  };
  return execute(entry, event, ctx, undefined, runtime);
}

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

test("skips a request when the hook generation changes during the settings read", async () => {
  // arrange
  const runtime = createHooksRuntime();
  const pending = dispatch(
    "http://local.test/",
    () => assert.fail("unexpected request"),
    undefined,
    "/project",
    runtime,
  );

  // act
  runtime.advanceGeneration();
  const decision = await pending;

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
});

test("uses the list supplied by the dispatch", async () => {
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
  const runtime = createHooksRuntime();
  runtime.recordProjectTrust("/project", true);
  const pending = dispatch(
    "http://local.test/",
    () => assert.fail("unexpected request"),
    undefined,
    "/project",
    runtime,
    {
      readHttpLists: () => Promise.resolve({ status: "read", urls: ["*"] }),
    },
  );

  // act
  runtime.recordProjectTrust("/project", false);
  const decision = await pending;

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
});

test("skips a request cancelled while reading settings", async () => {
  // arrange
  const controller = new AbortController();
  const pending = dispatch(
    "http://local.test/",
    () => assert.fail("unexpected request"),
    controller.signal,
  );

  // act
  controller.abort();
  const decision = await pending;

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
});

test("posts one translated tool call and returns the loopback denial", async (t) => {
  // arrange
  const calls: unknown[] = [];
  const server = createServer((incoming, response) => {
    const chunks: Buffer[] = [];
    incoming.on("data", (chunk: Buffer) => {
      chunks.push(chunk);
    });
    incoming.on("end", () => {
      calls.push(JSON.parse(Buffer.concat(chunks).toString()));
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
  const decision = await dispatch(`http://local.test:${address.port}/`, requestHttpHook);

  // assert
  assert.deepStrictEqual(decision, { kind: "block", reason: "restricted" });
  assert.deepStrictEqual(calls, [
    {
      hook_event_name: "PreToolUse",
      session_id: "session",
      transcript_path: "",
      cwd: "/project",
      tool_name: "Bash",
      tool_input: { command: "date" },
      tool_use_id: "example-call",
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
      failure: { kind: "run", error: "Invalid HTTP hook response" },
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
    failure: { kind: "run", error: "HTTP 500 from http://local.test/" },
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
    failure: { kind: "run", error: "Unsupported HTTP hook protocol" },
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
      kind: "run",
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
    () => Promise.reject(new Error(`Connection refused at ${url}`)),
    new AbortController().signal,
  );

  // assert
  assert.strictEqual(decision.kind, "noop");
  assert.strictEqual(decision.failure?.kind, "run");
  assert.match(decision.failure.error, /Connection refused at .*local\.test/);
  assert.doesNotMatch(decision.failure.error, /password|secret/);
  assert.deepStrictEqual(diagnostics, [`[hooks] http: ${decision.failure.error}`]);
});
