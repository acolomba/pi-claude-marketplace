import assert from "node:assert/strict";
import { mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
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
      pluginName: "alpha",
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
    namedFiles: [],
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
      pluginName: "alpha",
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
    namedFiles: [],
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
      pluginName: "alpha",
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
    namedFiles: [],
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
      { pluginRoot: PLUGIN_ROOT, pluginName: "alpha", entry: {}, manifest: { hooks } },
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
      namedFiles: [],
    });
  });
}

test("composes no hooks for a plugin with no hooks file and no manifest", async () => {
  // arrange
  const files = fileTree({});

  // act
  const composed = await composeHooks(
    { pluginRoot: PLUGIN_ROOT, pluginName: "alpha", entry: {}, manifest: null },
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
    namedFiles: [],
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
      pluginName: "alpha",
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
    namedFiles: [],
  });
  assert.deepStrictEqual(files.reads, []);
});

const EXTRA_FILE = path.join(PLUGIN_ROOT, "extra.json");

function wrapped(events: Record<string, unknown>): string {
  return JSON.stringify({ hooks: events });
}

for (const raw of ["./extra.json", "extra.json"]) {
  test(`HSRC-02: loads the file that the manifest path ${raw} names after hooks/hooks.json`, async () => {
    // arrange
    const files = fileTree({
      [STANDARD_FILE]: wrapped({ Stop: [commandGroup("echo f")] }),
      [EXTRA_FILE]: wrapped({ Stop: [commandGroup("echo x")] }),
    });

    // act
    const composed = await composeHooks(
      { pluginRoot: PLUGIN_ROOT, pluginName: "alpha", entry: {}, manifest: { hooks: raw } },
      files,
    );

    // assert
    assert.deepStrictEqual(composed, {
      ok: true,
      value: { Stop: [commandGroup("echo f"), commandGroup("echo x")] },
      dropped: [],
      mismatched: [],
      declaredEvents: ["Stop"],
      declaresModule: false,
      namedFiles: ["extra.json"],
    });
    assert.deepStrictEqual(files.reads, [STANDARD_FILE, EXTRA_FILE]);
  });
}

test("HSRC-01: composes hooks/hooks.json, then the files and inline objects of the manifest in manifest order", async () => {
  // arrange
  const files = fileTree({
    [STANDARD_FILE]: wrapped({ PreToolUse: [commandGroup("echo f", "Bash")] }),
    [path.join(PLUGIN_ROOT, "a.json")]: wrapped({ PreToolUse: [commandGroup("echo a", "Read")] }),
    [path.join(PLUGIN_ROOT, "b.json")]: wrapped({ PreToolUse: [commandGroup("echo b", "Grep")] }),
  });

  // act
  const composed = await composeHooks(
    {
      pluginRoot: PLUGIN_ROOT,
      pluginName: "alpha",
      entry: {},
      manifest: {
        hooks: ["./a.json", { PreToolUse: [commandGroup("echo i", "Edit")] }, "./b.json"],
      },
    },
    files,
  );

  // assert
  assert.deepStrictEqual(composed, {
    ok: true,
    value: {
      PreToolUse: [
        commandGroup("echo f", "Bash"),
        commandGroup("echo a", "Read"),
        commandGroup("echo i", "Edit"),
        commandGroup("echo b", "Grep"),
      ],
    },
    dropped: [],
    mismatched: [],
    declaredEvents: ["PreToolUse"],
    declaresModule: false,
    namedFiles: ["a.json", "b.json"],
  });
});

for (const raw of ["/abs.json", "../x.json", "./sub/../../x.json"]) {
  test(`HSRC-02 / NFR-10: refuses the manifest path ${raw} and reads nothing of it`, async () => {
    // arrange
    const files = fileTree({
      "/abs.json": wrapped({ Stop: [commandGroup("echo a")] }),
      "/plugins/x.json": wrapped({ Stop: [commandGroup("echo x")] }),
    });

    // act
    const composed = await composeHooks(
      { pluginRoot: PLUGIN_ROOT, pluginName: "alpha", entry: {}, manifest: { hooks: [raw] } },
      files,
    );

    // assert
    assert.deepStrictEqual(composed, {
      ok: false,
      note: `malformed hooks.json: Path escapes plugin directory: ${raw} (hooks)`,
      refusal: `Path escapes plugin directory: ${raw} (hooks)`,
    });
    assert.deepStrictEqual(files.reads, []);
    assert.deepStrictEqual(files.debugLines, [`Path escapes plugin directory: ${raw} (hooks)`]);
  });
}

test("HSRC-02 / D-14: refuses a manifest path through a symbolic link, even one that stays inside the plugin", async (t) => {
  // arrange
  const pluginRoot = await mkdtemp(path.join(os.tmpdir(), "hooks-composition-link-"));
  t.after(() => rm(pluginRoot, { recursive: true, force: true }));
  await writeFile(path.join(pluginRoot, "real.json"), wrapped({ Stop: [commandGroup("echo r")] }));
  await symlink(path.join(pluginRoot, "real.json"), path.join(pluginRoot, "link.json"));
  const files = fileTree({
    [path.join(pluginRoot, "link.json")]: wrapped({ Stop: [commandGroup("echo r")] }),
  });

  // act
  const composed = await composeHooks(
    { pluginRoot, pluginName: "alpha", entry: {}, manifest: { hooks: "./link.json" } },
    files,
  );

  // assert
  assert.deepStrictEqual(composed, {
    ok: false,
    note: "malformed hooks.json: Path escapes plugin directory: ./link.json (hooks)",
    refusal: "Path escapes plugin directory: ./link.json (hooks)",
  });
  assert.deepStrictEqual(files.reads, []);
});

for (const { description, nodes } of [
  { description: "a missing file", nodes: {} },
  { description: "a directory", nodes: { [EXTRA_FILE]: "dir" } },
]) {
  test(`HSRC-02: refuses a manifest path that names ${description}`, async () => {
    // arrange
    const files = fileTree(nodes);

    // act
    const composed = await composeHooks(
      {
        pluginRoot: PLUGIN_ROOT,
        pluginName: "alpha",
        entry: {},
        manifest: { hooks: "./extra.json" },
      },
      files,
    );

    // assert
    assert.deepStrictEqual(composed, {
      ok: false,
      note: "malformed hooks.json: Path not found: ./extra.json (hooks)",
      refusal: "Path not found: ./extra.json (hooks)",
    });
    assert.deepStrictEqual(files.reads, []);
  });
}

for (const raw of ["./hooks/hooks.json", "hooks/../hooks/hooks.json"]) {
  test(`D-CF5-27: skips the manifest path ${raw}, which names hooks/hooks.json, with a debug line`, async () => {
    // arrange
    const files = fileTree({ [STANDARD_FILE]: wrapped({ Stop: [commandGroup("echo f")] }) });

    // act
    const composed = await composeHooks(
      { pluginRoot: PLUGIN_ROOT, pluginName: "alpha", entry: {}, manifest: { hooks: [raw] } },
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
      namedFiles: [],
    });
    assert.deepStrictEqual(files.reads, [STANDARD_FILE]);
    assert.deepStrictEqual(files.debugLines, [
      `Hooks file ${raw} in the manifest of plugin alpha names the standard hooks/hooks.json, which loads on its own; loaded once`,
    ]);
  });
}

test("HSRC-02: loads a file that the manifest names twice once, with a debug line", async () => {
  // arrange
  const files = fileTree({ [EXTRA_FILE]: wrapped({ Stop: [commandGroup("echo x")] }) });

  // act
  const composed = await composeHooks(
    {
      pluginRoot: PLUGIN_ROOT,
      pluginName: "alpha",
      entry: {},
      manifest: { hooks: ["./extra.json", "extra.json"] },
    },
    files,
  );

  // assert
  assert.deepStrictEqual(composed, {
    ok: true,
    value: { Stop: [commandGroup("echo x")] },
    dropped: [],
    mismatched: [],
    declaredEvents: ["Stop"],
    declaresModule: false,
    namedFiles: ["extra.json"],
  });
  assert.deepStrictEqual(files.reads, [EXTRA_FILE]);
  assert.deepStrictEqual(files.debugLines, [
    `Duplicate hooks file detected: extra.json resolves to already-loaded file ${EXTRA_FILE}; manifest.hooks lists it more than once.`,
  ]);
});

test("HSRC-02: tells two spellings that differ in case apart", async () => {
  // arrange
  const upperFile = path.join(PLUGIN_ROOT, "EXTRA.json");
  const files = fileTree({
    [EXTRA_FILE]: wrapped({ Stop: [commandGroup("echo x")] }),
    [upperFile]: wrapped({ Stop: [commandGroup("echo u")] }),
  });

  // act
  const composed = await composeHooks(
    {
      pluginRoot: PLUGIN_ROOT,
      pluginName: "alpha",
      entry: {},
      manifest: { hooks: ["./extra.json", "./EXTRA.json"] },
    },
    files,
  );

  // assert
  assert.ok(composed.ok);
  assert.deepStrictEqual(composed.namedFiles, ["extra.json", "EXTRA.json"]);
  assert.deepStrictEqual(files.reads, [EXTRA_FILE, upperFile]);
});

for (const { description, text, reason } of [
  { description: "is not valid JSON", text: "not-json", reason: jsonErrorMessage("not-json") },
  {
    description: "is a bare event map",
    text: JSON.stringify({ Stop: [commandGroup("echo x")] }),
    reason:
      "hooks.json must have `hooks` (the hook matchers) or `modules` (hooks modules), or both",
  },
  {
    description: "is an empty object",
    text: "{}",
    reason:
      "hooks.json must have `hooks` (the hook matchers) or `modules` (hooks modules), or both",
  },
  {
    description: "is an array",
    text: "[]",
    reason: "Invalid input: expected object, received array",
  },
  {
    description: "fails the hook schema",
    text: JSON.stringify({ hooks: { Stop: "not-an-array" } }),
    reason: "hooks.json failed schema validation: /Stop: must be array",
  },
]) {
  test(`D-RG2-02: refuses the plugin when a named file ${description}`, async () => {
    // arrange
    const files = fileTree({
      [STANDARD_FILE]: wrapped({ Stop: [commandGroup("echo f")] }),
      [EXTRA_FILE]: text,
    });

    // act
    const composed = await composeHooks(
      {
        pluginRoot: PLUGIN_ROOT,
        pluginName: "alpha",
        entry: {},
        manifest: { hooks: "./extra.json" },
      },
      files,
    );

    // assert
    assert.deepStrictEqual(composed, {
      ok: false,
      note: `malformed hooks.json: ${reason}`,
      refusal: reason,
    });
    assert.deepStrictEqual(files.debugLines, [reason]);
  });
}

test("HSRC-02: a named file of an empty hooks wrapper adds nothing", async () => {
  // arrange
  const files = fileTree({ [EXTRA_FILE]: JSON.stringify({ hooks: {}, description: "d" }) });

  // act
  const composed = await composeHooks(
    {
      pluginRoot: PLUGIN_ROOT,
      pluginName: "alpha",
      entry: {},
      manifest: { hooks: "./extra.json" },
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
    namedFiles: ["extra.json"],
  });
});

test("HSRC-02: reports a hooks module that a named file declares", async () => {
  // arrange
  const files = fileTree({ [EXTRA_FILE]: JSON.stringify({ modules: ["./register.ts"] }) });

  // act
  const composed = await composeHooks(
    {
      pluginRoot: PLUGIN_ROOT,
      pluginName: "alpha",
      entry: {},
      manifest: { hooks: "./extra.json" },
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
    declaresModule: true,
    namedFiles: ["extra.json"],
  });
});

test("propagates a read failure of a named file unchanged", async () => {
  // arrange
  const readError = Object.assign(new Error("denied"), { code: "EACCES" });
  const files = fileTree({ [EXTRA_FILE]: readError });

  // act & assert
  await assert.rejects(
    composeHooks(
      {
        pluginRoot: PLUGIN_ROOT,
        pluginName: "alpha",
        entry: {},
        manifest: { hooks: "./extra.json" },
      },
      files,
    ),
    (error: unknown) => error === readError,
  );
});

test("reads no hooks that the marketplace entry declares", async () => {
  // arrange
  const files = fileTree({});

  // act
  const composed = await composeHooks(
    {
      pluginRoot: PLUGIN_ROOT,
      pluginName: "alpha",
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
    namedFiles: [],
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
      pluginName: "alpha",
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
    namedFiles: [],
  });
});

test("reports a hooks module that hooks/hooks.json declares", async () => {
  // arrange
  const files = fileTree({ [STANDARD_FILE]: JSON.stringify({ modules: ["./register.ts"] }) });

  // act
  const composed = await composeHooks(
    { pluginRoot: PLUGIN_ROOT, pluginName: "alpha", entry: {}, manifest: null },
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
    namedFiles: [],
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
    { pluginRoot: PLUGIN_ROOT, pluginName: "alpha", entry: {}, manifest: { hooks } },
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
    namedFiles: [],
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
      pluginName: "alpha",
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
    namedFiles: [],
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
      pluginName: "alpha",
      entry: {},
      manifest: { hooks: [{ Stop: [commandGroup("echo a1")] }, { SessionStart: "not-an-array" }] },
    },
    files,
  );

  // assert
  assert.deepStrictEqual(composed, {
    ok: false,
    note: "malformed hooks.json: hooks.json failed schema validation: /SessionStart: must be array",
    refusal: "hooks.json failed schema validation: /SessionStart: must be array",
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
      pluginName: "alpha",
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
    { pluginRoot: PLUGIN_ROOT, pluginName: "alpha", entry: {}, manifest: null },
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
    composeHooks(
      { pluginRoot: PLUGIN_ROOT, pluginName: "alpha", entry: {}, manifest: null },
      files,
    ),
    (error: unknown) => error === readError,
  );
});
