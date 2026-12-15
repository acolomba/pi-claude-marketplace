import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";

import { composeHooks } from "../../extensions/pi-claude-marketplace/domain/hooks-composition.ts";

const PLUGIN_ROOT = "/plugins/alpha";
const STANDARD_FILE = path.join(PLUGIN_ROOT, "hooks", "hooks.json");

/**
 * A path-keyed file tree. A string node is file contents, an `Error` node is a
 * file whose read rejects with that error, and `"dir"` is a directory. Every
 * read lands in `reads` and every debug line in `debugLines`.
 */
function fileTree(nodes: Record<string, string | Error>): {
  reads: string[];
  debugLines: string[];
  statKind: (candidate: string) => Promise<"file" | "dir" | null>;
  readFileText: (candidate: string) => Promise<string>;
  debug: (line: string) => void;
} {
  const reads: string[] = [];
  const debugLines: string[] = [];
  return {
    reads,
    debugLines,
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
    debug: (line) => {
      debugLines.push(line);
    },
  };
}

function commandGroup(command: string, matcher?: string) {
  return {
    ...(matcher === undefined ? {} : { matcher }),
    hooks: [{ type: "command", command }],
  };
}

// The message Node's JSON parser gives `text`, which differs between Node majors.
function jsonErrorMessage(text: string): string {
  try {
    JSON.parse(text);
  } catch (err: unknown) {
    return err instanceof Error ? err.message : String(err);
  }

  throw new Error(`${text} parses as JSON`);
}

test("HSRC-01: puts the groups of hooks/hooks.json before the inline groups of the manifest", async () => {
  // arrange
  const files = fileTree({
    [STANDARD_FILE]: JSON.stringify({ hooks: { PreToolUse: [commandGroup("echo g1", "Bash")] } }),
  });

  // act
  const composed = await composeHooks(
    {
      pluginRoot: PLUGIN_ROOT,
      entry: {},
      manifest: {
        hooks: {
          PreToolUse: [commandGroup("echo g2", "Edit")],
          Stop: [commandGroup("echo g3")],
        },
      },
    },
    files,
  );

  // assert
  assert.deepStrictEqual(composed, {
    ok: true,
    value: {
      PreToolUse: [commandGroup("echo g1", "Bash"), commandGroup("echo g2", "Edit")],
      Stop: [commandGroup("echo g3")],
    },
    dropped: [],
    mismatched: [],
    declaredEvents: ["PreToolUse", "Stop"],
    declaresModule: false,
    standardFileRead: true,
  });
  assert.deepStrictEqual(files.reads, [STANDARD_FILE]);
});

test("HSRC-01: composes the inline objects of a manifest array in array order", async () => {
  // arrange
  const files = fileTree({
    [STANDARD_FILE]: JSON.stringify({ SessionStart: [commandGroup("echo f")] }),
  });

  // act
  const composed = await composeHooks(
    {
      pluginRoot: PLUGIN_ROOT,
      entry: {},
      manifest: {
        hooks: [
          { SessionStart: [commandGroup("echo a1")] },
          { UserPromptSubmit: [commandGroup("echo a2")], SessionStart: [commandGroup("echo a3")] },
        ],
      },
    },
    files,
  );

  // assert
  assert.deepStrictEqual(composed, {
    ok: true,
    value: {
      SessionStart: [commandGroup("echo f"), commandGroup("echo a1"), commandGroup("echo a3")],
      UserPromptSubmit: [commandGroup("echo a2")],
    },
    dropped: [],
    mismatched: [],
    declaredEvents: ["SessionStart", "UserPromptSubmit"],
    declaresModule: false,
    standardFileRead: true,
  });
  assert.ok(composed.ok);
  assert.deepStrictEqual(Object.keys(composed.value), ["SessionStart", "UserPromptSubmit"]);
});

test("HSRC-01: keeps two identical groups of two sources side by side", async () => {
  // arrange
  const files = fileTree({
    [STANDARD_FILE]: JSON.stringify({ Stop: [commandGroup("echo same")] }),
  });

  // act
  const composed = await composeHooks(
    {
      pluginRoot: PLUGIN_ROOT,
      entry: {},
      manifest: { hooks: { Stop: [commandGroup("echo same")] } },
    },
    files,
  );

  // assert
  assert.deepStrictEqual(composed, {
    ok: true,
    value: { Stop: [commandGroup("echo same"), commandGroup("echo same")] },
    dropped: [],
    mismatched: [],
    declaredEvents: ["Stop"],
    declaresModule: false,
    standardFileRead: true,
  });
});

for (const hooks of [undefined, null, "", [], [""], {}, [{}], { Stop: [] }]) {
  test(`HSRC-01: a manifest hooks field of ${JSON.stringify(hooks)} adds no hooks`, async () => {
    // arrange
    const files = fileTree({
      [STANDARD_FILE]: JSON.stringify({ Stop: [commandGroup("echo f")] }),
    });

    // act
    const composed = await composeHooks(
      { pluginRoot: PLUGIN_ROOT, entry: {}, manifest: { hooks } },
      files,
    );

    // assert
    assert.deepStrictEqual(composed, {
      ok: true,
      value: { Stop: [commandGroup("echo f")] },
      dropped: [],
      mismatched: [],
      declaredEvents: ["Stop"],
      declaresModule: false,
      standardFileRead: true,
    });
  });
}

test("composes no hooks for a plugin with no hooks file and no manifest", async () => {
  // arrange
  const files = fileTree({});

  // act
  const composed = await composeHooks(
    { pluginRoot: PLUGIN_ROOT, entry: {}, manifest: null },
    files,
  );

  // assert
  assert.deepStrictEqual(composed, {
    ok: true,
    value: {},
    dropped: [],
    mismatched: [],
    declaredEvents: [],
    declaresModule: false,
    standardFileRead: false,
  });
  assert.deepStrictEqual(files.reads, []);
});

test("HSRC-01: composes inline hooks alone when hooks/hooks.json is a directory", async () => {
  // arrange
  const files = fileTree({ [STANDARD_FILE]: "dir" });

  // act
  const composed = await composeHooks(
    {
      pluginRoot: PLUGIN_ROOT,
      entry: {},
      manifest: { hooks: { UserPromptSubmit: [commandGroup("echo inline")] } },
    },
    files,
  );

  // assert
  assert.deepStrictEqual(composed, {
    ok: true,
    value: { UserPromptSubmit: [commandGroup("echo inline")] },
    dropped: [],
    mismatched: [],
    declaredEvents: ["UserPromptSubmit"],
    declaresModule: false,
    standardFileRead: false,
  });
  assert.deepStrictEqual(files.reads, []);
});

test("reads no hooks file that a manifest path names", async () => {
  // arrange
  const extraPath = path.join(PLUGIN_ROOT, "extra.json");
  const files = fileTree({
    [extraPath]: JSON.stringify({ hooks: { Stop: [commandGroup("echo extra")] } }),
  });

  // act
  const composed = await composeHooks(
    { pluginRoot: PLUGIN_ROOT, entry: {}, manifest: { hooks: ["./extra.json"] } },
    files,
  );

  // assert
  assert.deepStrictEqual(composed, {
    ok: true,
    value: {},
    dropped: [],
    mismatched: [],
    declaredEvents: [],
    declaresModule: false,
    standardFileRead: false,
  });
  assert.deepStrictEqual(files.reads, []);
});

test("reads no hooks that the marketplace entry declares", async () => {
  // arrange
  const files = fileTree({});

  // act
  const composed = await composeHooks(
    {
      pluginRoot: PLUGIN_ROOT,
      entry: { hooks: { Stop: [commandGroup("echo entry")] } },
      manifest: null,
    },
    files,
  );

  // assert
  assert.deepStrictEqual(composed, {
    ok: true,
    value: {},
    dropped: [],
    mismatched: [],
    declaredEvents: [],
    declaresModule: false,
    standardFileRead: false,
  });
});

test("partitions the composed map once, so an inline drop and a mismatch are reported", async () => {
  // arrange
  const files = fileTree({
    [STANDARD_FILE]: JSON.stringify({ UserPromptSubmit: [commandGroup("echo f")] }),
  });

  // act
  const composed = await composeHooks(
    {
      pluginRoot: PLUGIN_ROOT,
      entry: {},
      manifest: {
        hooks: {
          Notification: [commandGroup("echo ignored")],
          SessionStart: [{ hooks: [{ type: "prompt", prompt: "Check." }] }],
        },
      },
    },
    files,
  );

  // assert
  assert.deepStrictEqual(composed, {
    ok: true,
    value: { UserPromptSubmit: [commandGroup("echo f")] },
    dropped: [{ kind: "event", event: "Notification" }],
    mismatched: [{ event: "SessionStart", matcher: "", handlerType: "prompt" }],
    declaredEvents: ["UserPromptSubmit", "Notification", "SessionStart"],
    declaresModule: false,
    standardFileRead: true,
  });
});

test("reports a hooks module that hooks/hooks.json declares", async () => {
  // arrange
  const files = fileTree({ [STANDARD_FILE]: JSON.stringify({ modules: ["./register.ts"] }) });

  // act
  const composed = await composeHooks(
    { pluginRoot: PLUGIN_ROOT, entry: {}, manifest: null },
    files,
  );

  // assert
  assert.deepStrictEqual(composed, {
    ok: true,
    value: {},
    dropped: [],
    mismatched: [],
    declaredEvents: [],
    declaresModule: true,
    standardFileRead: true,
  });
});

test("T-02-01: keeps an author __proto__ event an own key that drops as an unknown event", async () => {
  // arrange
  const files = fileTree({});
  const hooks: unknown = JSON.parse(
    '{"__proto__":[{"hooks":[{"type":"command","command":"echo p"}]}],"Stop":[{"hooks":[{"type":"command","command":"echo s"}]}]}',
  );

  // act
  const composed = await composeHooks(
    { pluginRoot: PLUGIN_ROOT, entry: {}, manifest: { hooks } },
    files,
  );

  // assert
  assert.deepStrictEqual(composed, {
    ok: true,
    value: { Stop: [commandGroup("echo s")] },
    dropped: [{ kind: "event", event: "__proto__" }],
    mismatched: [],
    declaredEvents: ["__proto__", "Stop"],
    declaresModule: false,
    standardFileRead: false,
  });
  assert.ok(composed.ok);
  assert.strictEqual(Object.getPrototypeOf(composed.value), Object.prototype);
});

test("HSRC-05: lists the declared events in composed order, without a blank key or an empty group list", async () => {
  // arrange
  const files = fileTree({
    [STANDARD_FILE]: JSON.stringify({ Notification: [commandGroup("echo n")], Stop: [] }),
  });

  // act
  const composed = await composeHooks(
    {
      pluginRoot: PLUGIN_ROOT,
      entry: {},
      manifest: {
        hooks: {
          " ": [commandGroup("echo blank")],
          SessionStart: [{ hooks: [{ type: "prompt", prompt: "Check." }] }],
        },
      },
    },
    files,
  );

  // assert
  assert.deepStrictEqual(composed, {
    ok: true,
    value: {},
    dropped: [
      { kind: "event", event: "Notification" },
      { kind: "event", event: " " },
    ],
    mismatched: [{ event: "SessionStart", matcher: "", handlerType: "prompt" }],
    declaredEvents: ["Notification", "SessionStart"],
    declaresModule: false,
    standardFileRead: true,
  });
});

test("D-RG2-02: refuses the plugin when an inline element fails the hook schema", async () => {
  // arrange
  const files = fileTree({
    [STANDARD_FILE]: JSON.stringify({ Stop: [commandGroup("echo f")] }),
  });

  // act
  const composed = await composeHooks(
    {
      pluginRoot: PLUGIN_ROOT,
      entry: {},
      manifest: { hooks: [{ Stop: [commandGroup("echo a1")] }, { SessionStart: "not-an-array" }] },
    },
    files,
  );

  // assert
  assert.deepStrictEqual(composed, {
    ok: false,
    note: "malformed hooks.json: hooks.json failed schema validation: /SessionStart: must be array",
  });
  assert.deepStrictEqual(files.debugLines, [
    "hooks.json failed schema validation: /SessionStart: must be array",
  ]);
});

test("D-RG2-02: refuses the plugin when hooks/hooks.json is not valid JSON", async () => {
  // arrange
  const files = fileTree({ [STANDARD_FILE]: "not-json" });

  // act
  const composed = await composeHooks(
    {
      pluginRoot: PLUGIN_ROOT,
      entry: {},
      manifest: { hooks: { Stop: [commandGroup("echo inline")] } },
    },
    files,
  );

  // assert
  assert.deepStrictEqual(composed, {
    ok: false,
    note: `malformed hooks.json: hooks.json is not valid JSON: ${jsonErrorMessage("not-json")}`,
  });
  assert.deepStrictEqual(files.debugLines, [
    `hooks.json is not valid JSON: ${jsonErrorMessage("not-json")}`,
  ]);
});

test("D-RG2-02: refuses the plugin when hooks/hooks.json fails the hook schema", async () => {
  // arrange
  const files = fileTree({ [STANDARD_FILE]: JSON.stringify({ Stop: "not-an-array" }) });

  // act
  const composed = await composeHooks(
    { pluginRoot: PLUGIN_ROOT, entry: {}, manifest: null },
    files,
  );

  // assert
  assert.deepStrictEqual(composed, {
    ok: false,
    note: "malformed hooks.json: hooks.json failed schema validation: /Stop: must be array",
  });
  assert.deepStrictEqual(files.debugLines, [
    "hooks.json failed schema validation: /Stop: must be array",
  ]);
});

test("propagates a read failure of hooks/hooks.json unchanged", async () => {
  // arrange
  const readError = Object.assign(new Error("denied"), { code: "EACCES" });
  const files = fileTree({ [STANDARD_FILE]: readError });

  // act & assert
  await assert.rejects(
    composeHooks({ pluginRoot: PLUGIN_ROOT, entry: {}, manifest: null }, files),
    (error: unknown) => error === readError,
  );
});
