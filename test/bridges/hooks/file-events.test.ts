import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate } from "node:timers/promises";

import { createFileEvents } from "../../../extensions/pi-claude-marketplace/bridges/hooks/file-events.ts";
import { MATCH_ALL_IF } from "../../../extensions/pi-claude-marketplace/bridges/hooks/if-field/index.ts";
import { PLUGIN_HOOK_ORIGIN } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import { createHooksRuntime } from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import { parseNameMatcher } from "../../../extensions/pi-claude-marketplace/domain/components/hooks.ts";
import { asAbsolutePluginRoot } from "../../../extensions/pi-claude-marketplace/domain/plugin-root.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";

import type { HookExecResult } from "../../../extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts";
import type { RoutingEntry } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import type { HookFileChange } from "../../../extensions/pi-claude-marketplace/platform/hook-watcher.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
} from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

function hook(claudeEvent: RoutingEntry["claudeEvent"], rawMatcher: string): RoutingEntry {
  return {
    claudeEvent,
    rawMatcher,
    matcher: parseNameMatcher(rawMatcher),
    pluginId: "demo",
    marketplace: "catalog",
    scope: "user",
    handlerDecl: { type: "command", command: claudeEvent + rawMatcher },
    declarationIndex: 0,
    origin: PLUGIN_HOOK_ORIGIN,
    resolvedSource: asAbsolutePluginRoot("/plugins/demo"),
    options: resolveOptions(undefined),
    ifPredicate: MATCH_ALL_IF,
  };
}

function fixture() {
  const runtime = createHooksRuntime();
  const calls: unknown[] = [];
  const notices: string[] = [];
  const guards: Array<() => boolean> = [];
  const paths: Array<readonly string[]> = [];
  let closed = false;
  let answer: Promise<HookExecResult> = Promise.resolve({ kind: "noop" });
  let fire: (file: string, event: HookFileChange) => void;
  const ctx = {
    cwd: "/project",
    mode: "tui",
    isProjectTrusted: () => false,
    ui: {
      notify: (message: string) => {
        notices.push(message);
      },
    },
  } as ExtensionContext;
  const files = createFileEvents({
    runtime,
    ctx,
    pi: {} as ExtensionAPI,
    agentDir: "/home/user/.pi/agent",
    executor: (entry, event) => {
      assert.ok(entry.isCurrentFileEvent);
      guards.push(entry.isCurrentFileEvent);
      calls.push([entry.rawMatcher, event]);
      return answer;
    },
    watch: (callback) => {
      fire = callback;
      return {
        replace: (targets) => {
          paths.push(targets);
          return Promise.resolve();
        },
        close: () => {
          closed = true;
        },
      };
    },
  });
  return {
    runtime,
    files,
    calls,
    guards,
    notices,
    paths,
    closed: () => closed,
    reply: (result: Promise<HookExecResult>) => {
      answer = result;
    },
    change: (file: string, event: HookFileChange) => {
      fire(file, event);
    },
  };
}

test("keeps literal files when a matching hook replaces the dynamic list", async () => {
  // arrange
  const f = fixture();
  f.runtime.setRoutingBucket("FileChanged", [hook("FileChanged", ""), hook("FileChanged", "a|b")]);
  await f.files.refresh();
  await f.files.update(["relative", "/one", "/one"]);
  f.reply(Promise.resolve({ kind: "noop", watchPaths: ["/two"] }));

  // act
  f.change("/one", "add");
  await setImmediate();
  f.change("/one", "unlink");
  f.reply(Promise.resolve({ kind: "block", fromStderr: true, reason: "failed" }));
  f.change("/project/a", "change");
  await setImmediate();

  // assert
  assert.deepStrictEqual(f.paths, [
    ["/project/a", "/project/b"],
    ["/project/a", "/project/b", "/one"],
    ["/project/a", "/project/b", "/two"],
  ]);
  assert.deepStrictEqual(f.calls, [
    ["", { file_path: "/one", event: "add" }],
    ["", { file_path: "/project/a", event: "change" }],
    ["a|b", { file_path: "/project/a", event: "change" }],
  ]);
  assert.deepStrictEqual(f.notices, ["failed", "failed"]);
});

test("reports only selected files once and replays successful compactions", async () => {
  // arrange
  const f = fixture();
  f.runtime.setRoutingBucket("InstructionsLoaded", [
    hook("InstructionsLoaded", "session_start"),
    hook("InstructionsLoaded", "compact"),
  ]);
  const selected = [
    { path: "/home/user/.pi/agent/AGENTS.md" },
    { path: "/project/AGENTS.md" },
    { path: "/project/AGENTS.md" },
    { path: "relative" },
  ];

  // act
  f.files.compact();
  f.files.instructions(selected);
  f.files.instructions([]);
  f.files.compact();
  f.files.close();
  f.files.compact();
  await setImmediate();

  // assert
  const expected = ["session_start", "compact", "compact"].flatMap((reason) => [
    [
      reason,
      { file_path: "/home/user/.pi/agent/AGENTS.md", memory_type: "User", load_reason: reason },
    ],
    [reason, { file_path: "/project/AGENTS.md", memory_type: "Project", load_reason: reason }],
  ]);
  assert.deepStrictEqual(f.calls, expected);
});

test("ignores late answers and callbacks after the session closes", async () => {
  // arrange
  const f = fixture();
  f.runtime.setRoutingBucket("FileChanged", [hook("FileChanged", "a")]);
  await f.files.refresh();
  f.reply(Promise.resolve({ kind: "noop", watchPaths: ["/later"], systemMessage: "late" }));

  // act
  f.change("/project/a", "change");
  f.files.close();
  f.change("/project/a", "change");
  await f.files.update(["/late-start"]);
  await setImmediate();

  // assert
  assert.strictEqual(f.closed(), true);
  assert.deepStrictEqual(f.paths, [["/project/a"]]);
  assert.deepStrictEqual(f.notices, []);
  assert.deepStrictEqual(f.calls, [["a", { file_path: "/project/a", event: "change" }]]);
});

test("preserves dynamic paths on empty replies and retires disabled routes", async () => {
  // arrange
  const f = fixture();
  await f.files.refresh();
  f.runtime.setRoutingBucket("FileChanged", [
    hook("FileChanged", "*"),
    { ...hook("FileChanged", "private"), scope: "project" },
    hook("FileChanged", "//remote/share | "),
  ]);
  await f.files.update(["/one", "relative", "//unc/remote", "/name\0bad"]);
  await f.files.update([]);
  await f.files.update(["/", "/tmp/name/"]);
  await f.files.refresh();
  f.reply(Promise.resolve({ kind: "noop", systemMessage: "updated" }));

  // act
  f.change("/one", "add");
  await setImmediate();
  f.runtime.setHooksDisabled(true);
  f.change("/one", "change");
  await f.files.refresh();

  // assert
  assert.deepStrictEqual(f.paths, [["/project/*", "/one"], []]);
  assert.deepStrictEqual(f.notices, ["updated"]);
  assert.deepStrictEqual(f.calls, [["*", { file_path: "/one", event: "add" }]]);
});

test("contains failures of both background event handlers", async () => {
  // arrange
  const f = fixture();
  f.runtime.setRoutingBucket("FileChanged", [hook("FileChanged", "a")]);
  f.runtime.setRoutingBucket("InstructionsLoaded", [hook("InstructionsLoaded", "")]);
  await f.files.refresh();
  f.reply(Promise.reject(new Error("hook failed")));

  // act
  f.change("/project/a", "unlink");
  f.files.instructions([{ path: "/project/AGENTS.md" }]);
  await setImmediate();

  // assert
  assert.deepStrictEqual(f.notices, []);
  assert.deepStrictEqual(f.calls, [
    ["a", { file_path: "/project/a", event: "unlink" }],
    ["", { file_path: "/project/AGENTS.md", memory_type: "Project", load_reason: "session_start" }],
  ]);
});

test("ignores a retired hook when a new hook watches the same file", async () => {
  // arrange
  const f = fixture();
  f.runtime.setRoutingBucket("FileChanged", [hook("FileChanged", "a")]);
  await f.files.refresh();
  f.reply(Promise.resolve({ kind: "noop", watchPaths: ["/later"], systemMessage: "late" }));

  // act
  f.change("/project/a", "change");
  f.runtime.setRoutingBucket("FileChanged", [hook("FileChanged", "a")]);
  await f.files.refresh();
  await setImmediate();

  // assert
  assert.deepStrictEqual(f.paths, [["/project/a"]]);
  assert.deepStrictEqual(f.notices, []);
});

test("keeps the stderr of a pending file hook across an unrelated subscription", async () => {
  // arrange
  const f = fixture();
  f.runtime.setRoutingBucket("FileChanged", [hook("FileChanged", "a")]);
  await f.files.refresh();
  f.reply(setImmediate({ kind: "block", fromStderr: true, reason: "warning" } as const));

  // act
  f.change("/project/a", "change");
  await f.files.update(["/extra"]);
  await setImmediate();

  // assert
  assert.deepStrictEqual(f.notices, ["warning"]);
});

test("honors a skill's successful last watch reply and retires its spent target", async () => {
  // arrange
  const f = fixture();
  const entry = hook("FileChanged", "a");
  f.runtime.skillHookShares.set("review", {
    counts: { hooks: 1, matcherCharacters: 1 },
    scope: "user",
    marketplace: "catalog",
    pluginId: "demo",
    resolvedSource: asAbsolutePluginRoot("/plugins/demo"),
    config: {},
    ifPredicates: new Map(),
    options: resolveOptions(undefined),
    skill: "review",
    start: 1,
    spent: new Set(),
  });
  f.runtime.setRoutingBucket("FileChanged", [
    {
      ...entry,
      origin: { kind: "skill", skill: "review", start: 1, group: 0, handler: 0 },
      handlerDecl: { type: "command", command: "check", once: true },
    },
    hook("FileChanged", "b"),
  ]);
  await f.files.refresh();
  f.reply(Promise.resolve({ kind: "noop", succeeded: true, watchPaths: ["/extra"] }));

  // act
  f.change("/project/a", "change");
  await setImmediate();

  // assert
  assert.deepStrictEqual(f.paths, [
    ["/project/a", "/project/b"],
    ["/project/b", "/extra"],
  ]);
});

test("pending launches lose permission when a path, route or session retires", async () => {
  // arrange
  const f = fixture();
  f.runtime.setRoutingBucket("FileChanged", [hook("FileChanged", "")]);
  f.runtime.setRoutingBucket("InstructionsLoaded", [hook("InstructionsLoaded", "")]);
  await f.files.update(["/source"]);
  f.change("/source", "add");
  f.files.instructions([{ path: "/project/AGENTS.md" }]);
  await setImmediate();

  // act
  const authorized = () => f.guards.map((current) => current());
  const first = authorized();
  await f.files.update(["/next"]);
  const retired = authorized();
  f.runtime.setRoutingBucket("InstructionsLoaded", []);
  const disabled = authorized();
  f.files.close();

  // assert
  assert.deepStrictEqual(first, [true, true]);
  assert.deepStrictEqual(retired, [false, true]);
  assert.deepStrictEqual(disabled, [false, false]);
  assert.deepStrictEqual(authorized(), [false, false]);
});
