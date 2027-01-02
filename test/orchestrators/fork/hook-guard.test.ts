import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { verify } from "strong-mock";

import {
  deleteForkLaunch,
  forkLaunchLoaded,
  markForkLaunchLoaded,
  readForkLaunch,
  setForkLaunch,
} from "../../../extensions/pi-claude-marketplace/orchestrators/fork/fork-launch.ts";
import { createAgentGuard } from "../../../extensions/pi-claude-marketplace/orchestrators/fork/hook-guard.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { projectContext, quietContext } from "../run-settings/tool-call-doubles.ts";

const NAME = "pcm-judge-1";
const MARKS = Symbol.for("pi-claude-marketplace.fork-launch-loaded.v1");
const LAUNCHES = Symbol.for("pi-claude-marketplace.fork-launch.v1");

for (const { rules, tools, excludeTools } of [
  { rules: [], tools: ["read", "grep", "find", "ls"], excludeTools: [] },
  { rules: ["Write"], tools: ["read", "grep", "find", "ls"], excludeTools: [] },
  { rules: ["Read", "LS"], tools: ["grep", "find"], excludeTools: ["read", "ls"] },
  { rules: ["Grep", "Glob", "LS"], tools: ["read"], excludeTools: ["grep", "find", "ls"] },
  {
    rules: ["Read", "Grep", "Glob", "LS"],
    tools: [],
    excludeTools: ["read", "grep", "find", "ls"],
  },
  { rules: ["*"], tools: [], excludeTools: ["read", "grep", "find", "ls"] },
]) {
  test(`a child without a loaded entry receives only the tools allowed by ${JSON.stringify(rules)}`, () => {
    // arrange
    const ctx = quietContext();
    const acquire = createAgentGuard(() => rules, { slot: {} });

    // act
    const guard = acquire(NAME, ctx);

    // assert
    assert.deepStrictEqual(guard?.tools, tools);
    assert.deepStrictEqual(guard?.excludeTools, excludeTools);
    assert.strictEqual(guard?.loaded(), false);
    verify(ctx);
  });
}

test("a check in a fork respects both the open run and the fork's limits", () => {
  // arrange
  const rules = ["Grep"];
  const acquire = createAgentGuard(() => ["Read"], { slot: {}, extraLimits: () => rules });

  // act
  const guard = acquire(NAME, quietContext());
  rules.push("Glob");

  // assert
  assert.deepStrictEqual(guard?.tools, ["find", "ls"]);
  assert.strictEqual(guard?.current(), false);
});

test("a hook guard snapshots the active rules when the child launches", () => {
  // arrange
  const slot = {};
  const limits: string[] = [];
  const acquire = createAgentGuard(() => limits, { slot });
  limits.push("Read");

  // act
  const guard = acquire(NAME, quietContext());
  const current = guard?.current();
  limits[0] = "Grep";

  // assert
  assert.ok(guard);
  assert.deepStrictEqual(guard.tools, ["grep", "find", "ls"]);
  assert.deepStrictEqual(guard.excludeTools, ["read"]);
  assert.deepStrictEqual(guard.subagentOnlyExtensions, [
    fileURLToPath(
      new URL("../../../extensions/pi-claude-marketplace/fork-child.ts", import.meta.url),
    ),
  ]);
  assert.strictEqual(current, true);
  assert.strictEqual(guard.current(), false);
  assert.deepStrictEqual(readForkLaunch(NAME, slot), {
    kind: "launch",
    launch: { rules: ["Read", "Agent", "Workflow"] },
  });
  assert.strictEqual(guard.loaded(), false);
});

test("D-RG17-06: the launch of a check under the rule * holds the rules that it stands for", () => {
  // arrange
  const slot = {};
  const limits = ["*"];
  const guard = createAgentGuard(() => limits, { slot })(NAME, quietContext());

  // act
  const registered = readForkLaunch(NAME, slot);
  const current = guard?.current();
  limits.push("Read");

  // assert
  assert.deepStrictEqual(registered, {
    kind: "launch",
    launch: {
      rules: [
        "Bash",
        "PowerShell",
        "Read",
        "Edit",
        "Write",
        "Grep",
        "Glob",
        "LS",
        "Agent",
        "Skill",
        "Workflow",
        "mcp__*",
      ],
    },
  });
  assert.strictEqual(current, true);
  assert.strictEqual(guard?.current(), false);
});

// The child that checks an agent hook's condition calls tools. With a
// permission for hooks in its launch, such a call could run the same agent
// hook, whose check starts the next child, and so on without an end.
for (const { limits, rules } of [
  { limits: [], rules: ["Agent", "Workflow"] },
  { limits: ["Read"], rules: ["Read", "Agent", "Workflow"] },
]) {
  test(`D-FCH-05: under the limits ${JSON.stringify(limits)} the launch of an agent hook's child permits no hooks, and it is gone after the check`, () => {
    // arrange
    const slot = {};
    const guard = createAgentGuard(() => limits, { slot })(NAME, quietContext());

    // act
    const during = readForkLaunch(NAME, slot);
    guard?.release();
    const after = readForkLaunch(NAME, slot);

    // assert
    assert.deepStrictEqual(during, { kind: "launch", launch: { rules } });
    assert.deepStrictEqual(after, { kind: "missing" });
  });
}

test("a path-specific Read rule excludes every inspection tool before the guard loads", () => {
  // arrange
  const slot = {};
  const acquire = createAgentGuard(() => ["Read(private/**)"], { slot });
  const ctx = projectContext();

  // act
  const guard = acquire(NAME, ctx);

  // assert
  assert.deepStrictEqual(guard?.tools, []);
  assert.deepStrictEqual(guard?.excludeTools, ["read", "grep", "find", "ls"]);
  assert.strictEqual(guard?.loaded(), false);
  verify(ctx);
});

test("a missing child entry prevents registration", (t) => {
  // arrange
  const lines = captureDebugLog(t);
  const slot = {};
  const acquire = createAgentGuard(() => [], { slot, entryExists: () => false });

  // act
  const guard = acquire(NAME, quietContext());

  // assert
  assert.strictEqual(guard, undefined);
  assert.deepStrictEqual(slot, {});
  assert.deepStrictEqual(lines, ["[hooks] agent guard refused: the child entry is missing"]);
});

test("a duplicate hook launch cannot displace the first or claim its confirmation", (t) => {
  // arrange
  const lines = captureDebugLog(t);
  const slot = {};
  const acquire = createAgentGuard(() => [], { slot });
  const first = acquire(NAME, quietContext());

  // act
  const duplicate = acquire(NAME, quietContext());
  markForkLaunchLoaded(NAME, slot);
  const marked = acquire(NAME, quietContext());
  const loaded = first?.loaded();
  first?.release();
  const next = acquire(NAME, quietContext());
  first?.release();

  // assert
  assert.strictEqual(duplicate, undefined);
  assert.strictEqual(marked, undefined);
  assert.strictEqual(loaded, true);
  assert.strictEqual(first?.current(), false);
  assert.strictEqual(first?.loaded(), false);
  assert.strictEqual(next?.current(), true);
  assert.strictEqual(forkLaunchLoaded(NAME, slot), false);
  assert.deepStrictEqual(lines, [
    "[hooks] agent guard refused: the launch could not be set",
    "[hooks] agent guard refused: the loaded marks cannot be trusted",
  ]);
});

test("a replaced registration invalidates the old guard without losing the replacement", () => {
  // arrange
  const slot = {};
  const guard = createAgentGuard(() => [], { slot })(NAME, quietContext());
  deleteForkLaunch(NAME, slot);
  setForkLaunch(NAME, { rules: ["Read"] }, slot);
  markForkLaunchLoaded(NAME, slot);

  // act
  const loaded = guard?.loaded();
  guard?.release();

  // assert
  assert.strictEqual(loaded, false);
  assert.deepStrictEqual(readForkLaunch(NAME, slot), {
    kind: "launch",
    launch: { rules: ["Read"] },
  });
  assert.strictEqual(forkLaunchLoaded(NAME, slot), true);
});

test("a guard stops trusting an unreadable run", () => {
  // arrange
  const rules = ["Grep"];
  const guard = createAgentGuard(() => rules, { slot: {} })(NAME, quietContext());

  // act
  rules.push("");

  // assert
  assert.strictEqual(guard?.current(), false);
});

for (const [label, value] of [
  ["missing", undefined],
  ["non-text", [1]],
  ["blank", [" "]],
] as const) {
  test(`a hook guard refuses a ${label} run limit`, () => {
    // arrange
    const slot = {};
    // Simulate a damaged record across the run settings boundary.
    const acquire = createAgentGuard(() => value as unknown as string[], { slot });

    // act
    const guard = acquire(NAME, quietContext());

    // assert
    assert.strictEqual(guard, undefined);
    assert.deepStrictEqual(slot, {});
  });
}

for (const [label, slot, reason] of [
  ["launch map", { [LAUNCHES]: 1 }, "the launch could not be set"],
  ["mark set", { [MARKS]: {} }, "the loaded marks cannot be trusted"],
  [
    "throwing slot",
    new Proxy(
      {},
      {
        get(): never {
          throw new Error("unreadable");
        },
      },
    ),
    "Error",
  ],
  [
    "slot that throws a value that is no error",
    new Proxy(
      {},
      {
        get(): never {
          // eslint-disable-next-line @typescript-eslint/only-throw-error -- the refusal names a thrown value by its type
          throw "unreadable";
        },
      },
    ),
    "string",
  ],
] as const) {
  test(`a hook guard refuses an unreadable registry with a bad ${label}`, (t) => {
    // arrange
    const lines = captureDebugLog(t);
    const acquire = createAgentGuard(() => [], { slot });

    // act
    const guard = acquire(NAME, quietContext());

    // assert
    assert.strictEqual(guard, undefined);
    assert.deepStrictEqual(lines, [`[hooks] agent guard refused: ${reason}`]);
  });
}

test("a failed registration read leaves no launch behind", (t) => {
  // arrange
  const lines = captureDebugLog(t);
  const registry = new Map<string, unknown>();
  const slot = { [LAUNCHES]: registry };
  const acquire = createAgentGuard(() => [], { slot });
  Object.defineProperty(registry, "get", { value: () => undefined });

  // act
  const guard = acquire(NAME, quietContext());

  // assert
  assert.strictEqual(guard, undefined);
  assert.strictEqual(registry.has(NAME), false);
  assert.deepStrictEqual(lines, ["[hooks] agent guard refused: the launch did not read back"]);
});
