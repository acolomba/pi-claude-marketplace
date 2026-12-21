import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  readSkillHooks,
  runnableSkillHooks,
  skillHookEventClass,
  skillHookCounts,
  SKILL_HOOK_LIMITS,
} from "../../extensions/pi-claude-marketplace/domain/skill-hooks.ts";

import type { BucketAEvent } from "../../extensions/pi-claude-marketplace/domain/components/hook-events.ts";
import type { ResolveHookIfContext } from "../../extensions/pi-claude-marketplace/domain/components/hooks.ts";

const IF_CTX = {
  homedir: "/home/skill-user",
  cwd: "/work/skill-project",
  projectRoot: "/work/skill-project",
} as const satisfies ResolveHookIfContext;

function noPredicate(): null {
  return null;
}

test("D-RG10-04: keeps a known event and drops a name that Claude Code does not know", () => {
  // arrange
  const value = {
    PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "pre" }] }],
    NotAnEvent: [{ hooks: [{ type: "command", command: "unknown" }] }],
  };

  // act
  const read = readSkillHooks(value, IF_CTX, noPredicate);

  // assert
  assert.deepStrictEqual(read, {
    ok: true,
    value: { PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "pre" }] }] },
    dropped: [],
    mismatched: [],
    ifPredicates: new Map(),
    declaresModule: false,
  });
});

for (const event of ["SessionStart", "SubagentStart", "SubagentStop", "Notification"]) {
  test(`D-RG10-03: keeps no ${event} hook of a skill and keeps its PreToolUse hook`, () => {
    // arrange
    const value = {
      [event]: [{ hooks: [{ type: "command", command: "never-run" }] }],
      PreToolUse: [{ hooks: [{ type: "command", command: "pre" }] }],
    };

    // act
    const read = readSkillHooks(value, IF_CTX, noPredicate);

    // assert
    assert.deepStrictEqual(read, {
      ok: true,
      value: { PreToolUse: [{ hooks: [{ type: "command", command: "pre" }] }] },
      dropped: [],
      mismatched: [],
      ifPredicates: new Map(),
      declaresModule: false,
    });
  });
}

test("D-RG10-03: gives an empty config for a value that holds only the four never-run events", () => {
  // arrange
  const value = {
    SessionStart: [{ hooks: [{ type: "command", command: "session" }] }],
    SubagentStart: [{ hooks: [{ type: "command", command: "subagent-start" }] }],
    SubagentStop: [{ hooks: [{ type: "command", command: "subagent-stop" }] }],
    Notification: [{ hooks: [{ type: "command", command: "notification" }] }],
  };

  // act
  const read = readSkillHooks(value, IF_CTX, noPredicate);

  // assert
  assert.deepStrictEqual(read, {
    ok: true,
    value: {},
    dropped: [],
    mismatched: [],
    ifPredicates: new Map(),
    declaresModule: false,
  });
});

test("D-RG10-05: routes no hook of a Claude Code event that the extension does not admit", () => {
  // arrange
  const value = {
    PermissionRequest: [{ hooks: [{ type: "command", command: "permission" }] }],
  };

  // act
  const read = readSkillHooks(value, IF_CTX, noPredicate);

  // assert
  assert.deepStrictEqual(read, {
    ok: true,
    value: {},
    dropped: [{ kind: "event", event: "PermissionRequest" }],
    mismatched: [],
    ifPredicates: new Map(),
    declaresModule: false,
  });
});

for (const { title, value } of [
  { title: "a list", value: [{ PreToolUse: [] }] },
  { title: "a string", value: "PreToolUse" },
  { title: "null", value: null },
]) {
  test(`D-RG10-04: gives no hooks for ${title}, with the reason of the inline hooks parser`, () => {
    // arrange

    // act
    const read = readSkillHooks(value, IF_CTX, noPredicate);

    // assert
    assert.deepStrictEqual(read, { ok: false, reason: ": must be object" });
  });
}

test("D-RG10-04: gives the reason of the inline hooks parser for a mapping that does not parse", () => {
  // arrange
  const value = { PreToolUse: "not a list" };

  // act
  const read = readSkillHooks(value, IF_CTX, noPredicate);

  // assert
  assert.deepStrictEqual(read, { ok: false, reason: ".PreToolUse: must be array" });
});

test("D-RG10-04: gives an empty config for an empty mapping", () => {
  // arrange

  // act
  const read = readSkillHooks({}, IF_CTX, noPredicate);

  // assert
  assert.deepStrictEqual(read, {
    ok: true,
    value: {},
    dropped: [],
    mismatched: [],
    ifPredicates: new Map(),
    declaresModule: false,
  });
});

test("D-RG10-04: keeps a __proto__ key out of the config and off its prototype", () => {
  // arrange
  const value: unknown = JSON.parse(
    '{"__proto__":[{"hooks":[{"type":"command","command":"proto"}]}],"Stop":[{"hooks":[{"type":"command","command":"stop"}]}]}',
  );

  // act
  const read = readSkillHooks(value, IF_CTX, noPredicate);

  // assert
  assert.deepStrictEqual(read, {
    ok: true,
    value: { Stop: [{ hooks: [{ type: "command", command: "stop" }] }] },
    dropped: [],
    mismatched: [],
    ifPredicates: new Map(),
    declaresModule: false,
  });
  assert.strictEqual(read.ok && Object.getPrototypeOf(read.value), Object.prototype);
});

test("D-RG10-03: compiles a handler's if rule with its event and the context", () => {
  // arrange
  const calls: [string, BucketAEvent, ResolveHookIfContext][] = [];
  const value = {
    PreToolUse: [
      {
        matcher: "Bash",
        hooks: [
          { type: "command", command: "plain" },
          { type: "command", command: "guarded", if: "Bash(git *)" },
        ],
      },
    ],
  };

  // act
  const read = readSkillHooks(value, IF_CTX, (rawIf, claudeEvent, ctx) => {
    calls.push([rawIf, claudeEvent, ctx]);
    return `predicate of ${rawIf}`;
  });

  // assert
  assert.deepStrictEqual(
    read.ok && read.ifPredicates,
    new Map([["PreToolUse|0|1", "predicate of Bash(git *)"]]),
  );
  assert.deepStrictEqual(calls, [["Bash(git *)", "PreToolUse", IF_CTX]]);
});

describe("skillHookCounts", () => {
  test("D-RG10-03: counts a ten-character matcher three times for three hooks", () => {
    // arrange
    const hook = { type: "command", command: "check" };
    const hooks = { PreToolUse: [{ matcher: "Bash|Write", hooks: [hook, hook, hook] }] };

    // act
    const counts = skillHookCounts(hooks);

    // assert
    assert.deepStrictEqual(counts, { hooks: 3, matcherCharacters: 30 });
  });

  test("D-RG10-03: counts each known handler and its matcher even when the event never runs", () => {
    // arrange
    const hook = { type: "command", command: "check" };
    const hooks = {
      PreToolUse: [{ matcher: "Bash", hooks: [hook, hook] }],
      SessionStart: [{ hooks: [hook] }],
      NotAnEvent: [{ matcher: "x", hooks: [hook] }],
      ["__proto__"]: [{ hooks: [hook] }],
    };

    // act
    const counts = skillHookCounts(hooks);

    // assert
    assert.deepStrictEqual(counts, { hooks: 3, matcherCharacters: 8 });
    assert.deepStrictEqual(SKILL_HOOK_LIMITS, { hooks: 1024, matcherCharacters: 16384 });
  });

  test("D-RG10-03: ignores inherited fields and malformed groups", () => {
    // arrange
    const hooks = {
      __proto__: { Stop: [{ hooks: [{}] }] },
      SessionStart: false,
      PreToolUse: [
        null,
        [],
        {},
        { hooks: false },
        { __proto__: { hooks: [{}] } },
        { __proto__: { matcher: "Bash" }, hooks: [{}] },
        { matcher: 1, hooks: [{}] },
      ],
    };

    // act
    const counts = skillHookCounts(hooks);

    // assert
    assert.deepStrictEqual(counts, { hooks: 2, matcherCharacters: 0 });
  });

  test("D-RG10-03: empty maps and non-mappings contribute nothing", () => {
    // arrange
    const inputs = [{}, null, [], "hooks"];

    // act
    const counts = inputs.map(skillHookCounts);

    // assert
    assert.deepStrictEqual(
      counts,
      inputs.map(() => ({ hooks: 0, matcherCharacters: 0 })),
    );
  });
});

for (const [name, expected] of [
  ["PreToolUse", "runs"],
  ["SessionStart", "never-runs"],
  ["SubagentStart", "never-runs"],
  ["SubagentStop", "never-runs"],
  ["Notification", "never-runs"],
  ["FooEvent", "unknown"],
  ["__proto__", "unknown"],
] as const) {
  test("D-RG10-04: classifies " + name + " as " + expected, () => {
    // act
    const eventClass = skillHookEventClass(name);

    // assert
    assert.strictEqual(eventClass, expected);
  });
}

test("D-RG10-04: keeps runnable events in key order with their groups", () => {
  // arrange
  const value = { Stop: [1], Notification: [], ["__proto__"]: [], PreToolUse: [2] };

  // act
  const runnable = runnableSkillHooks(value);

  // assert
  assert.deepStrictEqual(runnable, { Stop: [1], PreToolUse: [2] });
  assert.deepStrictEqual(Object.keys(runnable), ["Stop", "PreToolUse"]);
});

test("D-RG10-04: passes a list unchanged to the parser", () => {
  // arrange
  const value = ["PreToolUse"];

  // act
  const runnable = runnableSkillHooks(value);

  // assert
  assert.strictEqual(runnable, value);
});
