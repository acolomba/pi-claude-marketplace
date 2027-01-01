import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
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
    matcherMismatched: [],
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
    matcherMismatched: [],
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
    matcherMismatched: [],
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
      matcherMismatched: [],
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
    matcherMismatched: [],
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
    matcherMismatched: [],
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
      matcherMismatched: [],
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
    matcherMismatched: [],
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

test("HSRC-02 / D-14: reads a linked hooks file at its checked target and records the declared path", async (t) => {
  // arrange
  const pluginRoot = await mkdtemp(path.join(os.tmpdir(), "hooks-composition-link-"));
  t.after(() => rm(pluginRoot, { recursive: true, force: true }));
  await writeFile(path.join(pluginRoot, "real.json"), wrapped({ Stop: [commandGroup("echo r")] }));
  await symlink(path.join(pluginRoot, "real.json"), path.join(pluginRoot, "link.json"));
  const files = fileTree({
    [path.join(pluginRoot, "real.json")]: wrapped({ Stop: [commandGroup("echo r")] }),
  });

  // act
  const composed = await composeHooks(
    { pluginRoot, pluginName: "alpha", entry: {}, manifest: { hooks: "./link.json" } },
    files,
  );

  // assert
  assert.deepStrictEqual(composed, {
    ok: true,
    value: { Stop: [commandGroup("echo r")] },
    dropped: [],
    mismatched: [],
    matcherMismatched: [],
    declaredEvents: ["Stop"],
    declaresModule: false,
    namedFiles: ["link.json"],
  });
  assert.deepStrictEqual(files.reads, [path.join(pluginRoot, "real.json")]);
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
      matcherMismatched: [],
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

test("D-CF5-27: skips a manifest path to hooks/hooks.json that is a symbolic link inside the plugin", async (t) => {
  // arrange
  const pluginRoot = await mkdtemp(path.join(os.tmpdir(), "hooks-composition-standard-link-"));
  t.after(() => rm(pluginRoot, { recursive: true, force: true }));
  const standardPath = path.join(pluginRoot, "hooks", "hooks.json");
  await mkdir(path.dirname(standardPath));
  await writeFile(path.join(pluginRoot, "real.json"), "");
  await symlink(path.join(pluginRoot, "real.json"), standardPath);
  const files = fileTree({
    [path.join(pluginRoot, "real.json")]: wrapped({ Stop: [commandGroup("echo f")] }),
  });

  // act
  const composed = await composeHooks(
    { pluginRoot, pluginName: "alpha", entry: {}, manifest: { hooks: "./hooks/hooks.json" } },
    files,
  );

  // assert
  assert.deepStrictEqual(composed, {
    ok: true,
    value: { Stop: [commandGroup("echo f")] },
    dropped: [],
    mismatched: [],
    matcherMismatched: [],
    declaredEvents: ["Stop"],
    declaresModule: false,
    namedFiles: [],
  });
  assert.deepStrictEqual(files.reads, [path.join(pluginRoot, "real.json")]);
});

test("D-CF5-27 / NFR-10: refuses an absolute manifest path even when it names hooks/hooks.json", async () => {
  // arrange
  const files = fileTree({ [STANDARD_FILE]: wrapped({ Stop: [commandGroup("echo f")] }) });

  // act
  const composed = await composeHooks(
    { pluginRoot: PLUGIN_ROOT, pluginName: "alpha", entry: {}, manifest: { hooks: STANDARD_FILE } },
    files,
  );

  // assert
  assert.deepStrictEqual(composed, {
    ok: false,
    note: `malformed hooks.json: Path escapes plugin directory: ${STANDARD_FILE} (hooks)`,
    refusal: `Path escapes plugin directory: ${STANDARD_FILE} (hooks)`,
  });
});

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
    matcherMismatched: [],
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
  {
    description: "is not valid JSON",
    text: "not-json",
    reason: `./extra.json: ${jsonErrorMessage("not-json")}`,
  },
  {
    description: "is a bare event map",
    text: JSON.stringify({ Stop: [commandGroup("echo x")] }),
    reason:
      "./extra.json: hooks.json must have `hooks` (the hook matchers) or `modules` (hooks modules), or both",
  },
  {
    description: "is an empty object",
    text: "{}",
    reason:
      "./extra.json: hooks.json must have `hooks` (the hook matchers) or `modules` (hooks modules), or both",
  },
  {
    description: "is an array",
    text: "[]",
    reason: "./extra.json: Invalid input: expected object, received array",
  },
  {
    description: "fails the hook schema",
    text: JSON.stringify({ hooks: { Stop: "not-an-array" } }),
    reason: "./extra.json: Stop: must be array",
  },
]) {
  test(`D-RG2-02: refuses the plugin when a named file ${description}, with a reason that names the file`, async () => {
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
    matcherMismatched: [],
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
    matcherMismatched: [],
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

function composedOk(value: Record<string, unknown>, extra: Record<string, unknown> = {}) {
  return {
    ok: true,
    value,
    dropped: [],
    mismatched: [],
    matcherMismatched: [],
    declaredEvents: Object.keys(value),
    declaresModule: false,
    namedFiles: [],
    ...extra,
  };
}

test("HSRC-03 / D-RG2-01: the entry's event replaces the groups of hooks/hooks.json and plugin.json, and another event keeps its groups", async () => {
  // arrange
  const files = fileTree({
    [STANDARD_FILE]: JSON.stringify({
      UserPromptSubmit: [commandGroup("echo f")],
      Stop: [commandGroup("echo g")],
    }),
  });

  // act
  const composed = await composeHooks(
    {
      pluginRoot: PLUGIN_ROOT,
      pluginName: "alpha",
      entry: { hooks: { UserPromptSubmit: [commandGroup("echo e")] } },
      manifest: { hooks: { UserPromptSubmit: [commandGroup("echo m")] } },
    },
    files,
  );

  // assert
  assert.deepStrictEqual(
    composed,
    composedOk({
      UserPromptSubmit: [commandGroup("echo e")],
      Stop: [commandGroup("echo g")],
    }),
  );
});

test("HSRC-03: a replaced event keeps its place, and an event no other source names comes last", async () => {
  // arrange
  const files = fileTree({
    [STANDARD_FILE]: JSON.stringify({
      UserPromptSubmit: [commandGroup("echo f")],
      Stop: [commandGroup("echo g")],
    }),
  });

  // act
  const composed = await composeHooks(
    {
      pluginRoot: PLUGIN_ROOT,
      pluginName: "alpha",
      entry: {
        hooks: {
          SessionStart: [commandGroup("echo e1")],
          UserPromptSubmit: [commandGroup("echo e2"), commandGroup("echo e3")],
        },
      },
      manifest: {},
    },
    files,
  );

  // assert
  assert.deepStrictEqual(
    composed,
    composedOk({
      UserPromptSubmit: [commandGroup("echo e2"), commandGroup("echo e3")],
      Stop: [commandGroup("echo g")],
      SessionStart: [commandGroup("echo e1")],
    }),
  );
});

test("HSRC-03: an entry event of [] clears that event", async () => {
  // arrange
  const files = fileTree({
    [STANDARD_FILE]: JSON.stringify({
      UserPromptSubmit: [commandGroup("echo f")],
      Stop: [commandGroup("echo g")],
    }),
  });

  // act
  const composed = await composeHooks(
    { pluginRoot: PLUGIN_ROOT, pluginName: "alpha", entry: { hooks: { Stop: [] } }, manifest: {} },
    files,
  );

  // assert
  assert.deepStrictEqual(composed, composedOk({ UserPromptSubmit: [commandGroup("echo f")] }));
});

for (const hooks of [{}, undefined, null, ""]) {
  test(`HSRC-03: an entry hooks field of ${JSON.stringify(hooks)} changes nothing beside a plugin.json`, async () => {
    // arrange
    const files = fileTree({
      [STANDARD_FILE]: JSON.stringify({ Stop: [commandGroup("echo f")] }),
    });

    // act
    const composed = await composeHooks(
      { pluginRoot: PLUGIN_ROOT, pluginName: "alpha", entry: { hooks }, manifest: {} },
      files,
    );

    // assert
    assert.deepStrictEqual(composed, composedOk({ Stop: [commandGroup("echo f")] }));
  });
}

test("HSRC-04: with no plugin.json, the entry's hooks are the plugin's hooks, and hooks/hooks.json is still read", async () => {
  // arrange
  const files = fileTree({
    [STANDARD_FILE]: JSON.stringify({
      UserPromptSubmit: [commandGroup("echo f")],
      Stop: [commandGroup("echo g")],
    }),
  });

  // act
  const composed = await composeHooks(
    {
      pluginRoot: PLUGIN_ROOT,
      pluginName: "alpha",
      entry: { hooks: { UserPromptSubmit: [commandGroup("echo e")] } },
      manifest: null,
    },
    files,
  );

  // assert
  assert.deepStrictEqual(composed, composedOk({ UserPromptSubmit: [commandGroup("echo e")] }));
  assert.deepStrictEqual(files.reads, [STANDARD_FILE]);
});

test("HSRC-04: with no plugin.json, an entry beside a hooks/hooks.json that is not valid JSON refuses the plugin", async () => {
  // arrange
  const files = fileTree({ [STANDARD_FILE]: "not-json" });

  // act
  const composed = await composeHooks(
    {
      pluginRoot: PLUGIN_ROOT,
      pluginName: "alpha",
      entry: { hooks: { UserPromptSubmit: [commandGroup("echo e")] } },
      manifest: null,
    },
    files,
  );

  // assert
  assert.deepStrictEqual(composed, {
    ok: false,
    note: `malformed hooks.json: hooks.json is not valid JSON: ${jsonErrorMessage("not-json")}`,
    refusal: `hooks.json is not valid JSON: ${jsonErrorMessage("not-json")}`,
  });
});

for (const hooks of [{}, undefined]) {
  test(`HSRC-04: with no plugin.json, an entry hooks field of ${JSON.stringify(hooks)} leaves the hooks of hooks/hooks.json`, async () => {
    // arrange
    const files = fileTree({
      [STANDARD_FILE]: JSON.stringify({ UserPromptSubmit: [commandGroup("echo f")] }),
    });

    // act
    const composed = await composeHooks(
      { pluginRoot: PLUGIN_ROOT, pluginName: "alpha", entry: { hooks }, manifest: null },
      files,
    );

    // assert
    assert.deepStrictEqual(composed, composedOk({ UserPromptSubmit: [commandGroup("echo f")] }));
  });
}

for (const { hooks, manifest } of [
  { hooks: "./extra.json", manifest: {} },
  { hooks: ["./extra.json"], manifest: {} },
  { hooks: [], manifest: {} },
  { hooks: [{ Stop: [commandGroup("echo e")] }], manifest: {} },
  { hooks: "./extra.json", manifest: null },
  { hooks: "/plugins/outside.json", manifest: {} },
  { hooks: "../outside.json", manifest: {} },
  { hooks: "./dir", manifest: {} },
  { hooks: "./missing.json", manifest: {} },
]) {
  test(`D-CF5-20 / T-02-17: refuses the entry hooks form ${JSON.stringify(hooks)} ${manifest === null ? "with no" : "beside a"} plugin.json, reads no file of it, and keeps the other sources`, async () => {
    // arrange
    const files = fileTree({
      [STANDARD_FILE]: JSON.stringify({ Stop: [commandGroup("echo f")] }),
      [EXTRA_FILE]: wrapped({ Stop: [commandGroup("echo x")] }),
      [path.join(PLUGIN_ROOT, "dir")]: "dir",
      "/plugins/outside.json": wrapped({ Stop: [commandGroup("echo o")] }),
    });

    // act
    const composed = await composeHooks(
      { pluginRoot: PLUGIN_ROOT, pluginName: "alpha", entry: { hooks }, manifest },
      files,
    );

    // assert
    assert.deepStrictEqual(
      composed,
      composedOk({ Stop: [commandGroup("echo f")] }, { entryFormRefused: true }),
    );
    assert.deepStrictEqual(files.reads, [STANDARD_FILE]);
  });
}

test("D-RG2-02: refuses the plugin when the entry's inline object fails the hook schema, naming the entry", async () => {
  // arrange
  const files = fileTree({
    [STANDARD_FILE]: JSON.stringify({ Stop: [commandGroup("echo f")] }),
  });

  // act
  const composed = await composeHooks(
    {
      pluginRoot: PLUGIN_ROOT,
      pluginName: "alpha",
      entry: { hooks: { SessionStart: "not-an-array" } },
      manifest: {},
    },
    files,
  );

  // assert
  assert.deepStrictEqual(composed, {
    ok: false,
    note: "malformed hooks.json: marketplace entry hooks.SessionStart: must be array",
    refusal: "marketplace entry hooks.SessionStart: must be array",
  });
});

test("T-02-18: keeps an entry __proto__ event an own key that drops as an unknown event", async () => {
  // arrange
  const files = fileTree({});
  const hooks: unknown = JSON.parse(
    '{"__proto__":[{"hooks":[{"type":"command","command":"echo p"}]}],"Stop":[{"hooks":[{"type":"command","command":"echo s"}]}]}',
  );

  // act
  const composed = await composeHooks(
    { pluginRoot: PLUGIN_ROOT, pluginName: "alpha", entry: { hooks }, manifest: {} },
    files,
  );

  // assert
  assert.deepStrictEqual(composed, {
    ok: true,
    value: { Stop: [commandGroup("echo s")] },
    dropped: [{ kind: "event", event: "__proto__" }],
    mismatched: [],
    matcherMismatched: [],
    declaredEvents: ["__proto__", "Stop"],
    declaresModule: false,
    namedFiles: [],
  });
  assert.ok(composed.ok);
  assert.strictEqual(Object.getPrototypeOf(composed.value), Object.prototype);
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
          PermissionRequest: [commandGroup("echo ignored")],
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
    dropped: [{ kind: "event", event: "PermissionRequest" }],
    mismatched: [{ event: "SessionStart", matcher: "", handlerType: "prompt" }],
    matcherMismatched: [],
    declaredEvents: ["UserPromptSubmit", "PermissionRequest", "SessionStart"],
    declaresModule: false,
    namedFiles: [],
  });
});

test("HEVT-02: lists the matcher mismatches of every hooks source in composed order", async () => {
  // arrange
  const files = fileTree({
    [STANDARD_FILE]: JSON.stringify({ PostModelSwitch: [commandGroup("echo f", "opus")] }),
  });

  // act
  const composed = await composeHooks(
    {
      pluginRoot: PLUGIN_ROOT,
      pluginName: "alpha",
      entry: {},
      manifest: { hooks: { PostModelSwitch: [commandGroup("echo m", "gpt-5.*")] } },
    },
    files,
  );

  // assert
  assert.ok(composed.ok);
  assert.deepStrictEqual(composed.matcherMismatched, [
    { event: "PostModelSwitch", matcher: "opus" },
    { event: "PostModelSwitch", matcher: "gpt-5.*" },
  ]);
});

test("T-03-27: a PostModelSwitch pattern whose test throws composes and gives no matcher mismatch", async () => {
  // arrange
  const tooLarge = `${"a".repeat(50_000)}.`;
  const files = fileTree({
    [STANDARD_FILE]: JSON.stringify({
      PostModelSwitch: [
        commandGroup("echo before", "gpt-5.*"),
        commandGroup("echo large", tooLarge),
        commandGroup("echo after", "gemini-.*"),
      ],
    }),
  });

  // act
  const composed = await composeHooks(
    { pluginRoot: PLUGIN_ROOT, pluginName: "alpha", entry: {}, manifest: null },
    files,
  );

  // assert
  assert.ok(composed.ok);
  assert.deepStrictEqual(composed.matcherMismatched, [
    { event: "PostModelSwitch", matcher: "gpt-5.*" },
    { event: "PostModelSwitch", matcher: "gemini-.*" },
  ]);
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
    matcherMismatched: [],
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
    matcherMismatched: [],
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
    [STANDARD_FILE]: JSON.stringify({ PermissionRequest: [commandGroup("echo n")], Stop: [] }),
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
      { kind: "event", event: "PermissionRequest" },
      { kind: "event", event: " " },
    ],
    mismatched: [{ event: "SessionStart", matcher: "", handlerType: "prompt" }],
    matcherMismatched: [],
    declaredEvents: ["PermissionRequest", "SessionStart"],
    declaresModule: false,
    namedFiles: [],
  });
});

test("D-RG2-02: refuses the plugin when an inline element fails the hook schema, naming the element by its index", async () => {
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
    note: "malformed hooks.json: hooks.1.SessionStart: must be array",
    refusal: "hooks.1.SessionStart: must be array",
  });
  assert.deepStrictEqual(files.debugLines, ["hooks.1.SessionStart: must be array"]);
});

test("D-RG2-02: refuses the plugin when a lone inline manifest object fails the hook schema, naming the field", async () => {
  // arrange
  const files = fileTree({});

  // act
  const composed = await composeHooks(
    {
      pluginRoot: PLUGIN_ROOT,
      pluginName: "alpha",
      entry: {},
      manifest: { hooks: { SessionStart: ["not-a-group"] } },
    },
    files,
  );

  // assert
  assert.deepStrictEqual(composed, {
    ok: false,
    note: "malformed hooks.json: hooks.SessionStart.0: must be object",
    refusal: "hooks.SessionStart.0: must be object",
  });
});

test("D-RG2-02: refuses the plugin when an inline element is not an object, naming the element alone", async () => {
  // arrange
  const files = fileTree({});

  // act
  const composed = await composeHooks(
    { pluginRoot: PLUGIN_ROOT, pluginName: "alpha", entry: {}, manifest: { hooks: [[]] } },
    files,
  );

  // assert
  assert.deepStrictEqual(composed, {
    ok: false,
    note: "malformed hooks.json: hooks.0: must be object",
    refusal: "hooks.0: must be object",
  });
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
    refusal: `hooks.json is not valid JSON: ${jsonErrorMessage("not-json")}`,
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
    note: "malformed hooks.json: hooks.json failed schema validation: Stop: must be array",
    refusal: "hooks.json failed schema validation: Stop: must be array",
  });
  assert.deepStrictEqual(files.debugLines, [
    "hooks.json failed schema validation: Stop: must be array",
  ]);
});

test("D-RG2-02: escapes the escape sequences of an event key in the refusal and keeps them in the debug line", async () => {
  // arrange
  const files = fileTree({
    [STANDARD_FILE]: JSON.stringify({ hooks: { "\u001b[2J\u001b[31mX": 5 } }),
  });

  // act
  const composed = await composeHooks(
    { pluginRoot: PLUGIN_ROOT, pluginName: "alpha", entry: {}, manifest: null },
    files,
  );

  // assert
  const shown = String.raw`hooks.json failed schema validation: \u{1b}[2J\u{1b}[31mX: must be array`;
  assert.deepStrictEqual(composed, {
    ok: false,
    note: `malformed hooks.json: ${shown}`,
    refusal: shown,
  });
  assert.deepStrictEqual(files.debugLines, [
    "hooks.json failed schema validation: \u001b[2J\u001b[31mX: must be array",
  ]);
});

test("D-RG2-02: escapes a line break that the JSON parser quotes from the file in the refusal", async () => {
  // arrange
  const text = '{"hooks": tru\n  ✓ fake-row v9 (installed)';
  const files = fileTree({ [STANDARD_FILE]: text });

  // act
  const composed = await composeHooks(
    { pluginRoot: PLUGIN_ROOT, pluginName: "alpha", entry: {}, manifest: null },
    files,
  );

  // assert
  const message = jsonErrorMessage(text);
  assert.ok(message.includes("\n"), "the parser quotes the line break in this Node version");
  const shown = `hooks.json is not valid JSON: ${message.replaceAll("\n", String.raw`\u{a}`)}`;
  assert.deepStrictEqual(composed, {
    ok: false,
    note: `malformed hooks.json: ${shown}`,
    refusal: shown,
  });
});

test("D-RG2-02: escapes a line break of a manifest path in the refusal", async () => {
  // arrange
  const files = fileTree({});

  // act
  const composed = await composeHooks(
    {
      pluginRoot: PLUGIN_ROOT,
      pluginName: "alpha",
      entry: {},
      manifest: { hooks: "./a\n    note: fake.json" },
    },
    files,
  );

  // assert
  const shown = String.raw`Path not found: ./a\u{a}    note: fake.json (hooks)`;
  assert.deepStrictEqual(composed, {
    ok: false,
    note: `malformed hooks.json: ${shown}`,
    refusal: shown,
  });
});

test("D-RG2-02: refuses an event key that holds a line break when its groups are not a list", async () => {
  // arrange
  const files = fileTree({});

  // act
  const composed = await composeHooks(
    {
      pluginRoot: PLUGIN_ROOT,
      pluginName: "alpha",
      entry: {},
      manifest: { hooks: { "Foo\nBar": 5 } },
    },
    files,
  );

  // assert
  const shown = String.raw`hooks.Foo\u{a}Bar: must be array`;
  assert.deepStrictEqual(composed, {
    ok: false,
    note: `malformed hooks.json: ${shown}`,
    refusal: shown,
  });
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

test("refuses an escaping standard hooks file before reading it", async (t) => {
  // arrange
  const root = await mkdtemp(path.join(os.tmpdir(), "escaping-hook-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const pluginRoot = path.join(root, "demo");
  await mkdir(path.join(pluginRoot, "hooks"), { recursive: true });
  await writeFile(path.join(root, "outside.json"), "{}");
  await symlink("../../outside.json", path.join(pluginRoot, "hooks", "hooks.json"));
  const files = fileTree({});

  // act
  const result = await composeHooks(
    { pluginRoot, pluginName: "demo", manifest: null, entry: {} },
    files,
  );

  // assert
  assert.ok(!result.ok);
  assert.match(result.refusal, /Path escapes plugin directory/);
  assert.deepStrictEqual(files.reads, []);
});

test("loads a named file under a linked hooks folder without a standard file", async (t) => {
  // arrange
  const pluginRoot = await mkdtemp(path.join(os.tmpdir(), "hook-folder-"));
  t.after(() => rm(pluginRoot, { recursive: true, force: true }));
  await mkdir(path.join(pluginRoot, "extra"));
  await symlink("extra", path.join(pluginRoot, "hooks"), "dir");
  const file = path.join(pluginRoot, "extra", "named.json");
  await writeFile(file, "{}");
  const files = fileTree({ [file]: wrapped({ Stop: [commandGroup("echo check")] }) });

  // act
  const result = await composeHooks(
    { pluginRoot, pluginName: "demo", manifest: { hooks: "./hooks/named.json" }, entry: {} },
    files,
  );

  // assert
  assert.ok(result.ok);
  assert.deepStrictEqual(result.value, { Stop: [commandGroup("echo check")] });
  assert.deepStrictEqual(files.reads, [file]);
});
