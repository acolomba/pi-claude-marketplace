import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";

import {
  httpHookHosts,
  resolveHooks,
} from "../../extensions/pi-claude-marketplace/domain/hooks-resolution.ts";

test("HTTP hook hosts omit credentials, paths and default ports across events", () => {
  // arrange
  const hooks = {
    Stop: [
      {
        hooks: [
          { type: "http", url: "https://usr:pass@LOCALHOST:443/private?token=x#secret" },
          { type: "command", command: "true", url: "http://localhost:1234/" },
        ],
      },
      { hooks: [{ type: "http", url: "http://localhost:80/" }] },
    ],
    PreToolUse: [{ hooks: [{ type: "http", url: "http://[::1]:8443/check" }] }],
  };

  // act
  const hosts = httpHookHosts(hooks);

  // assert
  assert.deepStrictEqual(hosts, ["localhost", "[::1]:8443"]);
});

test("HTTP hook hosts redact malformed legacy URLs and omit other protocols", () => {
  // arrange
  const hooks = {
    Stop: [
      {
        hooks: [
          { type: "http", url: "ftp://localhost:2121/private" },
          { type: "http", url: "http://[broken/private" },
          { type: "http", url: 42 },
        ],
      },
    ],
  };

  // act
  const hosts = httpHookHosts(hooks);

  // assert
  assert.deepStrictEqual(hosts, ["[redacted URL]"]);
});

function emptyResolution() {
  return {
    supported: [] as string[],
    unsupported: [] as string[],
    notes: [] as string[],
  };
}

/**
 * A path-keyed file tree. A string node is file contents, an `Error` node is a
 * file whose read rejects with that error, and `"dir"` is a directory. Every
 * read lands in `reads`, and a read of a path that is not a file rejects with
 * ENOENT.
 */
function fileTree(nodes: Record<string, string | Error>): {
  reads: string[];
  statKind: (candidate: string) => Promise<"file" | "dir" | null>;
  readFileText: (candidate: string) => Promise<string>;
} {
  const reads: string[] = [];
  return {
    reads,
    statKind: (candidate) => {
      const node = nodes[candidate];
      if (node === undefined) {
        return Promise.resolve(null);
      }

      return Promise.resolve(node === "dir" ? "dir" : "file");
    },
    readFileText: (candidate) => {
      reads.push(candidate);
      const node = nodes[candidate];
      if (node instanceof Error) {
        return Promise.reject(node);
      }

      if (node === undefined || node === "dir") {
        return Promise.reject(Object.assign(new Error("missing"), { code: "ENOENT" }));
      }

      return Promise.resolve(node);
    },
  };
}

const ALPHA = { name: "alpha" };
const MODULE_HOOKS = JSON.stringify({ modules: ["./register.ts"] });
const DEFAULT_HOOKS_PATH = path.join("/plugins/alpha", "hooks", "hooks.json");

function dependencies(
  contents: string | undefined,
  readError?: Error,
): {
  statKind: (candidate: string) => Promise<"file" | null>;
  readFileText: (candidate: string) => Promise<string>;
} {
  return {
    statKind: () =>
      Promise.resolve(contents === undefined && readError === undefined ? null : "file"),
    readFileText: () =>
      readError === undefined ? Promise.resolve(contents ?? "") : Promise.reject(readError),
  };
}

test("resolves no hooks when the convention file is absent", async () => {
  // arrange
  const resolution = emptyResolution();

  // act
  const dirty = await resolveHooks(
    { pluginRoot: "/plugins/alpha", entry: ALPHA, manifest: null, resolution },
    dependencies(undefined),
  );

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(resolution, { supported: [], unsupported: [], notes: [] });
});

test("records a supported hooks configuration and its relative path", async () => {
  // arrange
  const resolution = emptyResolution();
  const contents = JSON.stringify({
    PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "echo ready" }] }],
  });

  // act
  const dirty = await resolveHooks(
    { pluginRoot: "/plugins/alpha", entry: ALPHA, manifest: null, resolution },
    dependencies(contents),
  );

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(resolution, {
    supported: ["hooks"],
    unsupported: [],
    notes: [],
    hooksValue: {
      PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "echo ready" }] }],
    },
  });
});

test("preserves the rules and model of a prompt-only plugin beside a mismatch", async () => {
  // arrange
  const resolution = emptyResolution();
  const first = {
    type: "prompt",
    prompt: "Check $ARGUMENTS",
    model: "faux/guard",
    if: "Bash(ls)",
    timeout: 3,
    continueOnBlock: true,
  };
  const second = { type: "prompt", prompt: "Check again" };
  const hooks = {
    PreToolUse: [{ matcher: "Bash", hooks: [first, second] }],
    PreCompact: [{ hooks: [second] }],
  };

  // act
  const dirty = await resolveHooks(
    { pluginRoot: "/plugins/alpha", entry: ALPHA, manifest: null, resolution },
    dependencies(JSON.stringify({ hooks })),
  );

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(resolution, {
    supported: ["hooks"],
    unsupported: [],
    notes: [],
    hooksValue: { PreToolUse: [{ matcher: "Bash", hooks: [first, second] }] },
    hookTypeMismatches: [{ event: "PreCompact", matcher: "", handlerType: "prompt" }],
  });
});

test("records an agent-only plugin requirement beside a mismatch", async () => {
  // arrange
  const resolution = emptyResolution();
  const checks = [
    {
      matcher: "Bash",
      hooks: [
        {
          type: "agent",
          prompt: "Check $ARGUMENTS",
          model: "faux/guard",
          if: "Bash(ls)",
          timeout: 3,
          continueOnBlock: true,
        },
      ],
    },
  ];
  const hooks = {
    PreToolUse: checks,
    SessionEnd: [{ hooks: [{ type: "agent", prompt: "Check the exit." }] }],
  };

  // act
  const dirty = await resolveHooks(
    { pluginRoot: "/plugins/alpha", entry: ALPHA, manifest: null, resolution },
    dependencies(JSON.stringify({ hooks })),
  );

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(resolution, {
    supported: ["hooks"],
    unsupported: [],
    notes: [],
    hooksValue: { PreToolUse: checks },
    agentHookFlags: { agentHook: true },
    hookTypeMismatches: [{ event: "SessionEnd", matcher: "", handlerType: "agent" }],
  });
});

test("a mismatched agent beside a supported command adds no companion requirement", async () => {
  // arrange
  const resolution = emptyResolution();
  const supported = { Stop: [{ hooks: [{ type: "command", command: "true" }] }] };
  const hooks = {
    ...supported,
    SessionStart: [{ hooks: [{ type: "agent", prompt: "Check the session." }] }],
  };

  // act
  const dirty = await resolveHooks(
    { pluginRoot: "/plugins/alpha", entry: ALPHA, manifest: null, resolution },
    dependencies(JSON.stringify({ hooks })),
  );

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(resolution, {
    supported: ["hooks"],
    unsupported: [],
    notes: [],
    hooksValue: supported,
    hookTypeMismatches: [{ event: "SessionStart", matcher: "", handlerType: "agent" }],
  });
});

test("D-RG14-04: records an MCP tool hook of the plugin and keeps the plugin whole", async () => {
  // arrange
  const resolution = emptyResolution();
  const hooks = {
    PreToolUse: [
      {
        matcher: "Bash",
        hooks: [{ type: "mcp_tool", server: "plugin:alpha:guard", tool: "echo" }],
      },
    ],
  };

  // act
  const dirty = await resolveHooks(
    { pluginRoot: "/plugins/alpha", entry: ALPHA, manifest: null, resolution },
    dependencies(JSON.stringify({ hooks })),
  );

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(resolution, {
    supported: ["hooks"],
    unsupported: [],
    notes: [],
    hooksValue: hooks,
    mcpToolHookFlags: { mcpToolHook: true },
  });
});

test("D-RG14-04: an MCP tool hook on an event that does not run here records no fact", async () => {
  // arrange
  const resolution = emptyResolution();
  const supported = { Stop: [{ hooks: [{ type: "command", command: "true" }] }] };
  const hooks = {
    ...supported,
    PreSkillShellCommand: [{ hooks: [{ type: "mcp_tool", server: "guard", tool: "echo" }] }],
  };

  // act
  const dirty = await resolveHooks(
    { pluginRoot: "/plugins/alpha", entry: ALPHA, manifest: null, resolution },
    dependencies(JSON.stringify({ hooks })),
  );

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(resolution, {
    supported: ["hooks"],
    unsupported: ["hooks"],
    notes: [],
    hooksValue: supported,
    droppedHooks: [{ kind: "event", event: "PreSkillShellCommand" }],
  });
});

test("resolves an HTTP-only plugin with every handler field intact", async () => {
  // arrange
  const resolution = emptyResolution();
  const handler = {
    type: "http",
    url: "http://127.0.0.1/check?mode=full",
    headers: { "X-Trace": "$TRACE" },
    allowedEnvVars: ["TRACE"],
    if: "Bash(ls)",
    timeout: 9,
    onFailure: "block",
    async: true,
    once: true,
  };
  const hooks = { PreToolUse: [{ matcher: "Bash", hooks: [handler] }] };

  // act
  const dirty = await resolveHooks(
    { pluginRoot: "/plugins/alpha", entry: ALPHA, manifest: null, resolution },
    dependencies(JSON.stringify({ hooks })),
  );

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(resolution, {
    supported: ["hooks"],
    unsupported: [],
    notes: [],
    hooksValue: hooks,
  });
});

test("records a module declared by a modules-only convention file", async () => {
  // arrange
  const resolution = emptyResolution();
  const contents = JSON.stringify({ modules: ["./register.ts"] });

  // act
  const dirty = await resolveHooks(
    { pluginRoot: "/plugins/alpha", entry: ALPHA, manifest: null, resolution },
    dependencies(contents),
  );

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(resolution, {
    supported: [],
    unsupported: [],
    notes: [],
    declaresHookModule: true,
  });
});

test("keeps command hooks supported beside a declared module", async () => {
  // arrange
  const resolution = emptyResolution();
  const contents = JSON.stringify({
    hooks: {
      SessionStart: [{ hooks: [{ type: "command", command: "echo start" }] }],
    },
    modules: ["./register.ts"],
  });

  // act
  const dirty = await resolveHooks(
    { pluginRoot: "/plugins/alpha", entry: ALPHA, manifest: null, resolution },
    dependencies(contents),
  );

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(resolution, {
    supported: ["hooks"],
    unsupported: [],
    notes: [],
    hooksValue: { SessionStart: [{ hooks: [{ type: "command", command: "echo start" }] }] },
    declaresHookModule: true,
  });
});

test("classifies malformed hooks as a structural failure", async () => {
  // arrange
  const resolution = emptyResolution();

  // act
  const dirty = await resolveHooks(
    { pluginRoot: "/plugins/alpha", entry: ALPHA, manifest: null, resolution },
    dependencies("not-json"),
  );

  // assert
  assert.strictEqual(dirty, true);
  assert.deepStrictEqual(resolution, {
    supported: [],
    unsupported: [],
    notes: [
      "malformed hooks.json: hooks.json is not valid JSON: Unexpected token 'o', \"not-json\" is not valid JSON",
    ],
    hooksRefusal:
      "hooks.json is not valid JSON: Unexpected token 'o', \"not-json\" is not valid JSON",
  });
});

test("propagates convention-file read failures unchanged", async () => {
  // arrange
  const resolution = emptyResolution();
  const readError = Object.assign(new Error("denied"), { code: "EACCES" });

  // act & assert
  await assert.rejects(
    resolveHooks(
      { pluginRoot: "/plugins/alpha", entry: ALPHA, manifest: null, resolution },
      dependencies(undefined, readError),
    ),
    (error: unknown) => error === readError,
  );
  assert.deepStrictEqual(resolution, { supported: [], unsupported: [], notes: [] });
});

test("keeps supported handlers and reports dropped groups in source order", async () => {
  // arrange
  const resolution = emptyResolution();
  const contents = JSON.stringify({
    PreToolUse: [
      { matcher: "[", hooks: [{ type: "command", command: "echo first" }] },
      { matcher: "Bash", hooks: [{ type: "command", command: "echo kept" }] },
      { matcher: "(", hooks: [{ type: "command", command: "echo second" }] },
    ],
  });

  // act
  const dirty = await resolveHooks(
    { pluginRoot: "/plugins/alpha", entry: ALPHA, manifest: null, resolution },
    dependencies(contents),
  );

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(resolution, {
    supported: ["hooks"],
    unsupported: ["hooks"],
    notes: [],
    droppedHooks: [
      { kind: "group", event: "PreToolUse", matcher: "[", cond: "regex" },
      { kind: "group", event: "PreToolUse", matcher: "(", cond: "regex" },
    ],
    hooksValue: {
      PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "echo kept" }] }],
    },
  });
});

test("omits materialization when every hook is dropped", async () => {
  // arrange
  const resolution = emptyResolution();
  const contents = JSON.stringify({
    PermissionRequest: [{ hooks: [{ type: "command", command: "echo ignored" }] }],
  });

  // act
  const dirty = await resolveHooks(
    { pluginRoot: "/plugins/alpha", entry: ALPHA, manifest: null, resolution },
    dependencies(contents),
  );

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(resolution, {
    supported: [],
    unsupported: ["hooks"],
    notes: [],
    droppedHooks: [{ kind: "event", event: "PermissionRequest" }],
    hooksDeclaredEvents: ["PermissionRequest"],
  });
});

test("flags orphan rewake fields only in the retained hook subset", async () => {
  // arrange
  const resolution = emptyResolution();
  const contents = JSON.stringify({
    PreToolUse: [
      {
        matcher: "Bash",
        hooks: [
          { type: "command", command: "echo paired", asyncRewake: true, rewakeMessage: "ok" },
          { type: "command", command: "echo orphan", rewakeSummary: "later" },
        ],
      },
      {
        matcher: "[",
        hooks: [{ type: "command", command: "echo dropped", rewakeMessage: "ignored" }],
      },
    ],
  });

  // act
  const dirty = await resolveHooks(
    { pluginRoot: "/plugins/alpha", entry: ALPHA, manifest: null, resolution },
    dependencies(contents),
  );

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(resolution, {
    supported: ["hooks"],
    unsupported: ["hooks"],
    notes: [],
    droppedHooks: [{ kind: "group", event: "PreToolUse", matcher: "[", cond: "regex" }],
    hooksValue: {
      PreToolUse: [
        {
          matcher: "Bash",
          hooks: [
            { type: "command", command: "echo paired", asyncRewake: true, rewakeMessage: "ok" },
            { type: "command", command: "echo orphan", rewakeSummary: "later" },
          ],
        },
      ],
    },
    orphanRewake: true,
  });
});

test("HTYP-01: records a type mismatch without marking hooks unsupported or materializable", async () => {
  // arrange
  const resolution = emptyResolution();
  const contents = JSON.stringify({
    SessionStart: [{ hooks: [{ type: "prompt", prompt: "Check the session." }] }],
  });

  // act
  const dirty = await resolveHooks(
    { pluginRoot: "/plugins/alpha", entry: ALPHA, manifest: null, resolution },
    dependencies(contents),
  );

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(resolution, {
    supported: [],
    unsupported: [],
    notes: [],
    hookTypeMismatches: [{ event: "SessionStart", matcher: "", handlerType: "prompt" }],
    hooksDeclaredEvents: ["SessionStart"],
  });
});

test("D-RG9-02: a prompt hook on Notification records a type mismatch and stays supported", async () => {
  // arrange
  const resolution = emptyResolution();
  const contents = JSON.stringify({
    Notification: [
      { matcher: "idle_prompt", hooks: [{ type: "prompt", prompt: "Check the idle session." }] },
    ],
  });

  // act
  const dirty = await resolveHooks(
    { pluginRoot: "/plugins/alpha", entry: ALPHA, manifest: null, resolution },
    dependencies(contents),
  );

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(resolution, {
    supported: [],
    unsupported: [],
    notes: [],
    hookTypeMismatches: [{ event: "Notification", matcher: "idle_prompt", handlerType: "prompt" }],
    hooksDeclaredEvents: ["Notification"],
  });
});

test("HTYP-01: keeps a command hook supported beside a type mismatch", async () => {
  // arrange
  const resolution = emptyResolution();
  const contents = JSON.stringify({
    SessionStart: [
      { matcher: "startup", hooks: [{ type: "prompt", prompt: "Check the session." }] },
    ],
    UserPromptSubmit: [{ hooks: [{ type: "command", command: "echo guard" }] }],
  });

  // act
  const dirty = await resolveHooks(
    { pluginRoot: "/plugins/alpha", entry: ALPHA, manifest: null, resolution },
    dependencies(contents),
  );

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(resolution, {
    supported: ["hooks"],
    unsupported: [],
    notes: [],
    hookTypeMismatches: [{ event: "SessionStart", matcher: "startup", handlerType: "prompt" }],
    hooksValue: { UserPromptSubmit: [{ hooks: [{ type: "command", command: "echo guard" }] }] },
  });
});

test("reports a dropped hook of an unknown type as unsupported and still records the type mismatch", async () => {
  // arrange
  const resolution = emptyResolution();
  const contents = JSON.stringify({
    SessionStart: [{ hooks: [{ type: "agent", prompt: "Check the session." }] }],
    PreToolUse: [{ matcher: "Bash", hooks: [{ type: "future_type" }] }],
  });

  // act
  const dirty = await resolveHooks(
    { pluginRoot: "/plugins/alpha", entry: ALPHA, manifest: null, resolution },
    dependencies(contents),
  );

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(resolution, {
    supported: [],
    unsupported: ["hooks"],
    notes: [],
    droppedHooks: [
      { kind: "handler", event: "PreToolUse", matcher: "Bash", handlerType: "future_type" },
    ],
    hookTypeMismatches: [{ event: "SessionStart", matcher: "", handlerType: "agent" }],
    hooksDeclaredEvents: ["SessionStart", "PreToolUse"],
  });
});

test("HEVT-02: records a matcher mismatch and keeps its hook supported", async () => {
  // arrange
  const resolution = emptyResolution();
  const groups = [
    { matcher: "opus", hooks: [{ type: "command", command: "echo family" }] },
    { matcher: "claude-opus-4-6", hooks: [{ type: "command", command: "echo named" }] },
  ];
  const contents = JSON.stringify({ PostModelSwitch: groups });

  // act
  const dirty = await resolveHooks(
    { pluginRoot: "/plugins/alpha", entry: ALPHA, manifest: null, resolution },
    dependencies(contents),
  );

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(resolution, {
    supported: ["hooks"],
    unsupported: [],
    notes: [],
    hookMatcherMismatches: [{ event: "PostModelSwitch", matcher: "opus" }],
    hooksValue: { PostModelSwitch: groups },
  });
});

test("HEVT-02: leaves out the matcher mismatches when every PostModelSwitch matcher names a model", async () => {
  // arrange
  const resolution = emptyResolution();
  const groups = [{ matcher: "claude-opus-4-6", hooks: [{ type: "command", command: "echo" }] }];
  const contents = JSON.stringify({ PostModelSwitch: groups });

  // act
  await resolveHooks(
    { pluginRoot: "/plugins/alpha", entry: ALPHA, manifest: null, resolution },
    dependencies(contents),
  );

  // assert
  assert.strictEqual(Object.hasOwn(resolution, "hookMatcherMismatches"), false);
});

test("repeated resolutions are observationally identical", async () => {
  // arrange
  const contents = JSON.stringify({
    PostToolUse: [
      { matcher: "Edit", hooks: [{ type: "command", command: "echo once" }] },
      { matcher: "Write", hooks: [{ type: "notification" }] },
    ],
  });
  const firstResolution = emptyResolution();
  const secondResolution = emptyResolution();

  // act
  const firstDirty = await resolveHooks(
    { pluginRoot: "/plugins/alpha", entry: ALPHA, manifest: null, resolution: firstResolution },
    dependencies(contents),
  );
  const secondDirty = await resolveHooks(
    { pluginRoot: "/plugins/alpha", entry: ALPHA, manifest: null, resolution: secondResolution },
    dependencies(contents),
  );

  // assert
  assert.strictEqual(firstDirty, false);
  assert.strictEqual(secondDirty, false);
  assert.deepStrictEqual(secondResolution, firstResolution);
});

test("parallel resolutions keep independent deterministic state", async () => {
  // arrange
  const supportedResolution = emptyResolution();
  const droppedResolution = emptyResolution();
  const supportedContents = JSON.stringify({
    SessionStart: [{ hooks: [{ type: "command", command: "echo start" }] }],
  });
  const droppedContents = JSON.stringify({
    PermissionRequest: [{ hooks: [{ type: "command", command: "echo ignored" }] }],
  });

  // act
  const [supportedDirty, droppedDirty] = await Promise.all([
    resolveHooks(
      {
        pluginRoot: "/plugins/supported",
        entry: ALPHA,
        manifest: null,
        resolution: supportedResolution,
      },
      dependencies(supportedContents),
    ),
    resolveHooks(
      {
        pluginRoot: "/plugins/dropped",
        entry: ALPHA,
        manifest: null,
        resolution: droppedResolution,
      },
      dependencies(droppedContents),
    ),
  ]);

  // assert
  assert.deepStrictEqual([supportedDirty, droppedDirty], [false, false]);
  assert.deepStrictEqual(supportedResolution, {
    supported: ["hooks"],
    unsupported: [],
    notes: [],
    hooksValue: { SessionStart: [{ hooks: [{ type: "command", command: "echo start" }] }] },
  });
  assert.deepStrictEqual(droppedResolution, {
    supported: [],
    unsupported: ["hooks"],
    notes: [],
    droppedHooks: [{ kind: "event", event: "PermissionRequest" }],
    hooksDeclaredEvents: ["PermissionRequest"],
  });
});

test("HSRC-02: records the module that a hooks file the manifest names declares", async () => {
  // arrange
  const resolution = emptyResolution();
  const extraPath = path.join("/plugins/alpha", "hooks", "extra.json");
  const files = fileTree({ [extraPath]: MODULE_HOOKS });

  // act
  const dirty = await resolveHooks(
    {
      pluginRoot: "/plugins/alpha",
      entry: ALPHA,
      manifest: { hooks: "./hooks/extra.json" },
      resolution,
    },
    files,
  );

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(resolution, {
    supported: [],
    unsupported: [],
    notes: [],
    declaresHookModule: true,
    hooksNamedFiles: [path.join("hooks", "extra.json")],
  });
  assert.deepStrictEqual(files.reads, [extraPath]);
});

const ENTRY_FORM_REFUSED = {
  supported: [],
  unsupported: ["hooks"],
  notes: [],
  hooksEntryFormRefused: true,
};

for (const { description, hooks } of [
  { description: "a path", hooks: "./hooks/extra.json" },
  { description: "an escaping path", hooks: "../outside.json" },
  { description: "an absolute path", hooks: "/plugins/outside.json" },
  {
    description: "an array of an inline object and a path",
    hooks: [{ SessionStart: [] }, "./hooks/extra.json"],
  },
  { description: "an empty array", hooks: [] },
]) {
  test(`D-CF5-20 / T-02-17: marks hooks unsupported for an entry hooks field of ${description} and reads no file it names`, async () => {
    // arrange
    const resolution = emptyResolution();
    const files = fileTree({
      [path.join("/plugins/alpha", "hooks", "extra.json")]: MODULE_HOOKS,
      "/plugins/outside.json": MODULE_HOOKS,
    });

    // act
    const dirty = await resolveHooks(
      { pluginRoot: "/plugins/alpha", entry: { name: "alpha", hooks }, manifest: null, resolution },
      files,
    );

    // assert
    assert.strictEqual(dirty, false);
    assert.deepStrictEqual(resolution, ENTRY_FORM_REFUSED);
    assert.deepStrictEqual(files.reads, []);
  });
}

test("HSRC-02: loads every file of a manifest hooks array and records the module one declares", async () => {
  // arrange
  const resolution = emptyResolution();
  const firstPath = path.join("/plugins/alpha", "hooks", "first.json");
  const secondPath = path.join("/plugins/alpha", "hooks", "second.json");
  const thirdPath = path.join("/plugins/alpha", "hooks", "third.json");
  const files = fileTree({
    [firstPath]: JSON.stringify({ hooks: {} }),
    [secondPath]: JSON.stringify({ modules: [] }),
    [thirdPath]: MODULE_HOOKS,
  });

  // act
  const dirty = await resolveHooks(
    {
      pluginRoot: "/plugins/alpha",
      entry: ALPHA,
      manifest: { hooks: ["./hooks/first.json", "./hooks/second.json", "./hooks/third.json"] },
      resolution,
    },
    files,
  );

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(resolution, {
    supported: [],
    unsupported: [],
    notes: [],
    declaresHookModule: true,
    hooksNamedFiles: [
      path.join("hooks", "first.json"),
      path.join("hooks", "second.json"),
      path.join("hooks", "third.json"),
    ],
  });
  assert.deepStrictEqual(files.reads, [firstPath, secondPath, thirdPath]);
});

test("D-CF5-27: reads the standard file once when the manifest names it, and writes a debug line", async (t) => {
  // arrange
  const previousDebug = process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
  t.after(() => {
    if (previousDebug === undefined) {
      delete process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
    } else {
      process.env.PI_CLAUDE_MARKETPLACE_DEBUG = previousDebug;
    }
  });
  process.env.PI_CLAUDE_MARKETPLACE_DEBUG = "1";
  const debugLines: string[] = [];
  t.mock.method(console, "error", (line: unknown) => {
    debugLines.push(String(line));
  });
  const resolution = emptyResolution();
  const files = fileTree({
    [DEFAULT_HOOKS_PATH]: JSON.stringify({
      SessionStart: [{ hooks: [{ type: "command", command: "echo start" }] }],
    }),
  });

  // act
  const dirty = await resolveHooks(
    {
      pluginRoot: "/plugins/alpha",
      entry: ALPHA,
      manifest: { hooks: "./hooks/hooks.json" },
      resolution,
    },
    files,
  );

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(resolution, {
    supported: ["hooks"],
    unsupported: [],
    notes: [],
    hooksValue: { SessionStart: [{ hooks: [{ type: "command", command: "echo start" }] }] },
  });
  assert.deepStrictEqual(files.reads, [DEFAULT_HOOKS_PATH]);
  assert.deepStrictEqual(debugLines, [
    "[hooks] Hooks file ./hooks/hooks.json in the manifest of plugin alpha names the standard hooks/hooks.json, which loads on its own; loaded once",
  ]);
});

test("D-CF5-20: reads the file the manifest names once and never the one the entry names", async () => {
  // arrange
  const resolution = emptyResolution();
  const extraPath = path.join("/plugins/alpha", "extra.json");
  const files = fileTree({ [extraPath]: JSON.stringify({ hooks: {} }) });

  // act
  const dirty = await resolveHooks(
    {
      pluginRoot: "/plugins/alpha",
      entry: { name: "alpha", hooks: "./extra.json" },
      manifest: { hooks: ["extra.json"] },
      resolution,
    },
    files,
  );

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(resolution, {
    supported: [],
    unsupported: ["hooks"],
    notes: [],
    hooksNamedFiles: ["extra.json"],
    hooksEntryFormRefused: true,
  });
  assert.deepStrictEqual(files.reads, [extraPath]);
});

const EXTRA_HOOKS_PATH = path.join("/plugins/alpha", "extra.json");

for (const { description, nodes } of [
  { description: "a missing file", nodes: {} },
  { description: "a directory", nodes: { [EXTRA_HOOKS_PATH]: "dir" } },
  { description: "a file that is not JSON", nodes: { [EXTRA_HOOKS_PATH]: "not-json" } },
]) {
  test(`D-CF5-20 / T-02-17: reads nothing of an entry hooks path that names ${description}`, async () => {
    // arrange
    const resolution = emptyResolution();
    const files = fileTree(nodes);

    // act
    const dirty = await resolveHooks(
      {
        pluginRoot: "/plugins/alpha",
        entry: { name: "alpha", hooks: "./extra.json" },
        manifest: null,
        resolution,
      },
      files,
    );

    // assert
    assert.strictEqual(dirty, false);
    assert.deepStrictEqual(resolution, ENTRY_FORM_REFUSED);
    assert.deepStrictEqual(files.reads, []);
  });
}

test("records the module of hooks/hooks.json and reads no hooks file the entry names", async () => {
  // arrange
  const resolution = emptyResolution();
  const files = fileTree({
    [DEFAULT_HOOKS_PATH]: MODULE_HOOKS,
    [path.join("/plugins/alpha", "extra.json")]: MODULE_HOOKS,
  });

  // act
  const dirty = await resolveHooks(
    {
      pluginRoot: "/plugins/alpha",
      entry: { name: "alpha", hooks: "./extra.json" },
      manifest: null,
      resolution,
    },
    files,
  );

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(resolution, {
    supported: [],
    unsupported: ["hooks"],
    notes: [],
    declaresHookModule: true,
    hooksEntryFormRefused: true,
  });
  assert.deepStrictEqual(files.reads, [DEFAULT_HOOKS_PATH]);
});

test("HSRC-02: loads a hooks file the manifest names even when the standard file declares a module", async () => {
  // arrange
  const resolution = emptyResolution();
  const extraPath = path.join("/plugins/alpha", "extra.json");
  const group = { hooks: [{ type: "command", command: "echo extra" }] };
  const files = fileTree({
    [DEFAULT_HOOKS_PATH]: MODULE_HOOKS,
    [extraPath]: JSON.stringify({ hooks: { UserPromptSubmit: [group] } }),
  });

  // act
  const dirty = await resolveHooks(
    { pluginRoot: "/plugins/alpha", entry: ALPHA, manifest: { hooks: "./extra.json" }, resolution },
    files,
  );

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(resolution, {
    supported: ["hooks"],
    unsupported: [],
    notes: [],
    declaresHookModule: true,
    hooksValue: { UserPromptSubmit: [group] },
    hooksNamedFiles: ["extra.json"],
  });
  assert.deepStrictEqual(files.reads, [DEFAULT_HOOKS_PATH, extraPath]);
});

test("propagates a referenced hooks file read failure unchanged", async () => {
  // arrange
  const resolution = emptyResolution();
  const readError = Object.assign(new Error("denied"), { code: "EACCES" });
  const files = fileTree({ [path.join("/plugins/alpha", "extra.json")]: readError });

  // act & assert
  await assert.rejects(
    resolveHooks(
      {
        pluginRoot: "/plugins/alpha",
        entry: ALPHA,
        manifest: { hooks: "./extra.json" },
        resolution,
      },
      files,
    ),
    (error: unknown) => error === readError,
  );
  assert.deepStrictEqual(resolution, { supported: [], unsupported: [], notes: [] });
});

const CONVENTION_GROUP = { matcher: "Bash", hooks: [{ type: "command", command: "echo kept" }] };
const CONVENTION_PRE_TOOL_USE = JSON.stringify({ PreToolUse: [CONVENTION_GROUP] });

const INLINE_GROUP = { matcher: "Bash", hooks: [{ type: "command", command: "echo x" }] };
const INLINE_HOOKS = { PreToolUse: [INLINE_GROUP] };

const NAMED_GROUP = { matcher: "Read", hooks: [{ type: "command", command: "echo named" }] };
const NAMED_HOOKS_PATH = path.join("/plugins/alpha", "extra", "hooks.json");
const NAMED_HOOKS = JSON.stringify({ hooks: { PreToolUse: [NAMED_GROUP] } });

for (const { form, hooks } of [
  { form: "a path to another file", hooks: "./extra/hooks.json" },
  { form: "a path with no ./ prefix", hooks: "extra/hooks.json" },
  { form: "an array naming another file", hooks: ["./extra/hooks.json"] },
  {
    form: "an array naming the standard file and another file",
    hooks: ["./hooks/hooks.json", "./extra/hooks.json"],
  },
]) {
  test(`HSRC-02: composes the named file after the standard hooks for a manifest hooks field of ${form}`, async () => {
    // arrange
    const resolution = emptyResolution();
    const files = fileTree({
      [DEFAULT_HOOKS_PATH]: CONVENTION_PRE_TOOL_USE,
      [NAMED_HOOKS_PATH]: NAMED_HOOKS,
    });

    // act
    const dirty = await resolveHooks(
      { pluginRoot: "/plugins/alpha", entry: ALPHA, manifest: { hooks }, resolution },
      files,
    );

    // assert
    assert.strictEqual(dirty, false);
    assert.deepStrictEqual(resolution, {
      supported: ["hooks"],
      unsupported: [],
      notes: [],
      hooksValue: { PreToolUse: [CONVENTION_GROUP, NAMED_GROUP] },
      hooksNamedFiles: [path.join("extra", "hooks.json")],
    });
    assert.deepStrictEqual(files.reads, [DEFAULT_HOOKS_PATH, NAMED_HOOKS_PATH]);
  });
}

for (const hooks of ["../outside.json", "/plugins/outside.json"]) {
  test(`HSRC-02 / D-RG2-02: refuses the plugin for the manifest hooks path ${hooks} and reads no file of it`, async () => {
    // arrange
    const resolution = emptyResolution();
    const files = fileTree({
      [DEFAULT_HOOKS_PATH]: CONVENTION_PRE_TOOL_USE,
      "/plugins/outside.json": NAMED_HOOKS,
    });

    // act
    const dirty = await resolveHooks(
      { pluginRoot: "/plugins/alpha", entry: ALPHA, manifest: { hooks }, resolution },
      files,
    );

    // assert
    assert.strictEqual(dirty, true);
    assert.deepStrictEqual(resolution, {
      supported: [],
      unsupported: [],
      notes: [`malformed hooks.json: Path escapes plugin directory: ${hooks} (hooks)`],
      hooksRefusal: `Path escapes plugin directory: ${hooks} (hooks)`,
    });
    assert.deepStrictEqual(files.reads, [DEFAULT_HOOKS_PATH]);
  });
}

test("appends HTTP to the file's commands and separates drops from session start mismatches", async () => {
  // arrange
  const resolution = emptyResolution();
  const handler = { type: "http", url: "http://127.0.0.1/check" };
  const hooks = {
    SessionStart: [{ hooks: [handler] }],
    PreToolUse: [{ matcher: "Bash", hooks: [handler, { type: "future_type" }] }],
  };
  const files = fileTree({ [DEFAULT_HOOKS_PATH]: CONVENTION_PRE_TOOL_USE });

  // act
  const dirty = await resolveHooks(
    { pluginRoot: "/plugins/alpha", entry: ALPHA, manifest: { hooks }, resolution },
    files,
  );

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(resolution, {
    supported: ["hooks"],
    unsupported: ["hooks"],
    notes: [],
    hooksValue: { PreToolUse: [CONVENTION_GROUP, { matcher: "Bash", hooks: [handler] }] },
    droppedHooks: [
      { kind: "handler", event: "PreToolUse", matcher: "Bash", handlerType: "future_type" },
    ],
    hookTypeMismatches: [{ event: "SessionStart", matcher: "", handlerType: "http" }],
  });
});

test("HSRC-01: composes an inline manifest hooks object after the convention hooks and keeps the plugin fully supported", async () => {
  // arrange
  const resolution = emptyResolution();
  const files = fileTree({ [DEFAULT_HOOKS_PATH]: CONVENTION_PRE_TOOL_USE });

  // act
  const dirty = await resolveHooks(
    { pluginRoot: "/plugins/alpha", entry: ALPHA, manifest: { hooks: INLINE_HOOKS }, resolution },
    files,
  );

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(resolution, {
    supported: ["hooks"],
    unsupported: [],
    notes: [],
    hooksValue: { PreToolUse: [CONVENTION_GROUP, INLINE_GROUP] },
  });
  assert.deepStrictEqual(files.reads, [DEFAULT_HOOKS_PATH]);
});

test("HSRC-01: records the hooks of an inline manifest object with no convention file and no convention path", async () => {
  // arrange
  const resolution = emptyResolution();

  // act
  const dirty = await resolveHooks(
    { pluginRoot: "/plugins/alpha", entry: ALPHA, manifest: { hooks: INLINE_HOOKS }, resolution },
    fileTree({}),
  );

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(resolution, {
    supported: ["hooks"],
    unsupported: [],
    notes: [],
    hooksValue: { PreToolUse: [INLINE_GROUP] },
  });
});

test("HSRC-01: composes a named file and an inline object in manifest order", async () => {
  // arrange
  const resolution = emptyResolution();
  const files = fileTree({ [NAMED_HOOKS_PATH]: NAMED_HOOKS });

  // act
  const dirty = await resolveHooks(
    {
      pluginRoot: "/plugins/alpha",
      entry: ALPHA,
      manifest: { hooks: [INLINE_HOOKS, "./extra/hooks.json"] },
      resolution,
    },
    files,
  );

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(resolution, {
    supported: ["hooks"],
    unsupported: [],
    notes: [],
    hooksValue: { PreToolUse: [INLINE_GROUP, NAMED_GROUP] },
    hooksNamedFiles: [path.join("extra", "hooks.json")],
  });
});

test("D-RG2-02: an inline manifest element that fails the hook schema refuses the plugin", async () => {
  // arrange
  const resolution = emptyResolution();
  const files = fileTree({ [DEFAULT_HOOKS_PATH]: CONVENTION_PRE_TOOL_USE });

  // act
  const dirty = await resolveHooks(
    {
      pluginRoot: "/plugins/alpha",
      entry: ALPHA,
      manifest: { hooks: [INLINE_HOOKS, { hooks: INLINE_HOOKS }] },
      resolution,
    },
    files,
  );

  // assert
  assert.strictEqual(dirty, true);
  assert.deepStrictEqual(resolution, {
    supported: [],
    unsupported: [],
    notes: ["malformed hooks.json: hooks.1.hooks: must be array"],
    hooksRefusal: "hooks.1.hooks: must be array",
  });
});

for (const hooks of [
  "./hooks/hooks.json",
  "hooks/hooks.json",
  "./hooks/../hooks/hooks.json",
  ["./hooks/hooks.json"],
]) {
  test(`keeps the plugin fully supported for a manifest hooks field of ${JSON.stringify(hooks)}`, async () => {
    // arrange
    const resolution = emptyResolution();
    const files = fileTree({ [DEFAULT_HOOKS_PATH]: CONVENTION_PRE_TOOL_USE });

    // act
    const dirty = await resolveHooks(
      { pluginRoot: "/plugins/alpha", entry: ALPHA, manifest: { hooks }, resolution },
      files,
    );

    // assert
    assert.strictEqual(dirty, false);
    assert.deepStrictEqual(resolution, {
      supported: ["hooks"],
      unsupported: [],
      notes: [],
      hooksValue: { PreToolUse: [CONVENTION_GROUP] },
    });
  });
}

for (const hooks of ["", null, [], [""]]) {
  test(`declares no hooks for a manifest hooks field of ${JSON.stringify(hooks)}`, async () => {
    // arrange
    const resolution = emptyResolution();

    // act
    const dirty = await resolveHooks(
      { pluginRoot: "/plugins/alpha", entry: ALPHA, manifest: { hooks }, resolution },
      fileTree({}),
    );

    // assert
    assert.strictEqual(dirty, false);
    assert.deepStrictEqual(resolution, { supported: [], unsupported: [], notes: [] });
  });
}

for (const { form, hooks } of [
  { form: "the convention path", hooks: "./hooks/hooks.json" },
  { form: "an array of an inline object", hooks: [INLINE_HOOKS] },
]) {
  test(`D-CF5-20: reports unsupported hooks and keeps hooks/hooks.json for a marketplace entry hooks field of ${form}`, async () => {
    // arrange
    const resolution = emptyResolution();
    const files = fileTree({ [DEFAULT_HOOKS_PATH]: CONVENTION_PRE_TOOL_USE });

    // act
    const dirty = await resolveHooks(
      { pluginRoot: "/plugins/alpha", entry: { name: "alpha", hooks }, manifest: null, resolution },
      files,
    );

    // assert
    assert.strictEqual(dirty, false);
    assert.deepStrictEqual(resolution, {
      supported: ["hooks"],
      unsupported: ["hooks"],
      notes: [],
      hooksValue: { PreToolUse: [CONVENTION_GROUP] },
      hooksEntryFormRefused: true,
    });
  });
}

const ENTRY_GROUP = { matcher: "Edit", hooks: [{ type: "command", command: "echo entry" }] };

for (const manifest of [null, {}]) {
  test(`HSRC-03 / HSRC-04: records the entry's inline event in place of hooks/hooks.json ${manifest === null ? "with no" : "beside a"} plugin.json`, async () => {
    // arrange
    const resolution = emptyResolution();
    const files = fileTree({ [DEFAULT_HOOKS_PATH]: CONVENTION_PRE_TOOL_USE });

    // act
    const dirty = await resolveHooks(
      {
        pluginRoot: "/plugins/alpha",
        entry: { name: "alpha", hooks: { PreToolUse: [ENTRY_GROUP] } },
        manifest,
        resolution,
      },
      files,
    );

    // assert
    assert.strictEqual(dirty, false);
    assert.deepStrictEqual(resolution, {
      supported: ["hooks"],
      unsupported: [],
      notes: [],
      hooksValue: { PreToolUse: [ENTRY_GROUP] },
    });
  });
}

test("D-CF5-20: reports unsupported hooks once for a refused entry form beside a dropped hook", async () => {
  // arrange
  const resolution = emptyResolution();
  const files = fileTree({
    [DEFAULT_HOOKS_PATH]: JSON.stringify({
      PermissionRequest: [{ hooks: [{ type: "command", command: "echo ignored" }] }],
    }),
  });

  // act
  const dirty = await resolveHooks(
    {
      pluginRoot: "/plugins/alpha",
      entry: { name: "alpha", hooks: "./extra.json" },
      manifest: null,
      resolution,
    },
    files,
  );

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(resolution, {
    supported: [],
    unsupported: ["hooks"],
    notes: [],
    droppedHooks: [{ kind: "event", event: "PermissionRequest" }],
    hooksDeclaredEvents: ["PermissionRequest"],
    hooksEntryFormRefused: true,
  });
});

test("reports unsupported hooks once, for the event the standard file drops, beside a named file", async () => {
  // arrange
  const resolution = emptyResolution();
  const files = fileTree({
    [DEFAULT_HOOKS_PATH]: JSON.stringify({
      PermissionRequest: [{ hooks: [{ type: "command", command: "echo ignored" }] }],
    }),
    [NAMED_HOOKS_PATH]: NAMED_HOOKS,
  });

  // act
  const dirty = await resolveHooks(
    {
      pluginRoot: "/plugins/alpha",
      entry: ALPHA,
      manifest: { hooks: "./extra/hooks.json" },
      resolution,
    },
    files,
  );

  // assert
  assert.strictEqual(dirty, false);
  assert.deepStrictEqual(resolution, {
    supported: ["hooks"],
    unsupported: ["hooks"],
    notes: [],
    droppedHooks: [{ kind: "event", event: "PermissionRequest" }],
    hooksValue: { PreToolUse: [NAMED_GROUP] },
    hooksNamedFiles: [path.join("extra", "hooks.json")],
  });
});
