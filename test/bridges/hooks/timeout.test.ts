// test/bridges/hooks/timeout.test.ts
//
// Unit tests for bridges/hooks/timeout.ts -- where a hook handler's `timeout`
// is resolved against its lane and event.
//
// This file pins what THIS module decides: seconds in, seconds out; the
// per-event defaults Claude Code documents for a turn-blocking handler; the
// default of each handler type, which a background handler keeps on every
// event (HTYP-02); and degradation to the default for a value the schema
// admits but this module cannot use.
//
// It deliberately does NOT pin the surrounding chain.
// `test/bridges/hooks/exec-timer.test.ts` pins the net conversion factor at the
// one site that owns it: a resolved 1 s timeout arms the SIGTERM/SIGKILL pair at
// 1_000 / 6_000 ms. That is what would catch a second `* 1000` creeping in,
// though nothing greps for one. `test/domain/components/hooks.test.ts` pins
// that a handler carrying a quoted number survives schema validation and the
// drop partition, which is what makes this module's non-number arms reachable.

import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";

import { resolveTimeoutSeconds } from "../../../extensions/pi-claude-marketplace/bridges/hooks/timeout.ts";
import { BUCKET_A_EVENTS } from "../../../extensions/pi-claude-marketplace/domain/components/hook-events.ts";

import type { BucketAEvent } from "../../../extensions/pi-claude-marketplace/domain/components/hook-events.ts";
import type { ClaudeHandlerType } from "../../../extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts";

test("preserves a positive integer timeout", () => {
  // arrange
  const options = {
    raw: 75,
    event: "PreToolUse",
    pluginId: "integer-plugin",
    lane: "blocking",
    handlerType: "command",
  } as const;

  // act
  const timeoutSeconds = resolveTimeoutSeconds(options);

  // assert
  assert.strictEqual(timeoutSeconds, 75);
});

test("preserves a positive fractional timeout", () => {
  // arrange
  const options = {
    raw: 0.25,
    event: "SessionEnd",
    pluginId: "fractional-plugin",
    lane: "blocking",
    handlerType: "command",
  } as const;

  // act
  const timeoutSeconds = resolveTimeoutSeconds(options);

  // assert
  assert.strictEqual(timeoutSeconds, 0.25);
});

for (const event of ["UserPromptSubmit", "PreModelSwitch"] as const) {
  test(`defaults a blocking ${event} timeout to 30 seconds`, () => {
    // arrange
    const options = {
      raw: undefined,
      event,
      pluginId: "prompt-plugin",
      lane: "blocking",
      handlerType: "command",
    } as const;

    // act
    const timeoutSeconds = resolveTimeoutSeconds(options);

    // assert
    assert.strictEqual(timeoutSeconds, 30);
  });
}

test("defaults a blocking SessionEnd timeout to 1.5 seconds", () => {
  // arrange
  const options = {
    raw: undefined,
    event: "SessionEnd",
    pluginId: "session-plugin",
    lane: "blocking",
    handlerType: "command",
  } as const;

  // act
  const timeoutSeconds = resolveTimeoutSeconds(options);

  // assert
  assert.strictEqual(timeoutSeconds, 1.5);
});

test("defaults another blocking event timeout to 600 seconds", () => {
  // arrange
  const options = {
    raw: undefined,
    event: "PostToolUse",
    pluginId: "tool-plugin",
    lane: "blocking",
    handlerType: "command",
  } as const;

  // act
  const timeoutSeconds = resolveTimeoutSeconds(options);

  // assert
  assert.strictEqual(timeoutSeconds, 600);
});

test("defaults a blocking UserPromptExpansion timeout to 600 seconds (D-PG6-18)", () => {
  // arrange
  const options = {
    raw: undefined,
    event: "UserPromptExpansion",
    pluginId: "expansion-plugin",
    lane: "blocking",
    handlerType: "command",
  } as const;

  // act
  const timeoutSeconds = resolveTimeoutSeconds(options);

  // assert
  assert.strictEqual(timeoutSeconds, 600);
});

test("HEVT-05, HEVT-06: defaults a blocking subagent event timeout to 600 seconds", () => {
  // arrange
  const events = ["SubagentStart", "SubagentStop"] as const;

  // act
  const timeouts = events.map((event) =>
    resolveTimeoutSeconds({
      raw: undefined,
      event,
      pluginId: "subagent-plugin",
      lane: "blocking",
      handlerType: "command",
    }),
  );

  // assert
  assert.deepStrictEqual(timeouts, [600, 600]);
});

test("D-RG9-02: defaults a blocking Notification command hook timeout to the handler type's 600 seconds", () => {
  // arrange
  const options = {
    raw: undefined,
    event: "Notification",
    pluginId: "idle-plugin",
    lane: "blocking",
    handlerType: "command",
  } as const;

  // act
  const timeoutSeconds = resolveTimeoutSeconds(options);

  // assert
  assert.strictEqual(timeoutSeconds, 600);
});

for (const event of ["FileChanged", "InstructionsLoaded", "PreSkillShellCommand"] as const) {
  test(`uses the default command timeout of 600 seconds for ${event}`, () => {
    // arrange
    const options = {
      raw: undefined,
      event,
      pluginId: "watch",
      lane: "blocking",
      handlerType: "command",
    } as const;

    // act
    const timeoutSeconds = resolveTimeoutSeconds(options);

    // assert
    assert.strictEqual(timeoutSeconds, 600);
  });
}

test("defaults a background event timeout to 600 seconds", () => {
  // arrange
  const options = {
    raw: undefined,
    event: "SessionEnd",
    pluginId: "background-plugin",
    lane: "background",
    handlerType: "command",
  } as const;

  // act
  const timeoutSeconds = resolveTimeoutSeconds(options);

  // assert
  assert.strictEqual(timeoutSeconds, 600);
});

test("defaults a declared zero timeout and reports the unusable value", (t) => {
  // arrange
  const hadDebug = Object.hasOwn(process.env, "PI_CLAUDE_MARKETPLACE_DEBUG");
  const previousDebug = process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
  t.after(() => {
    if (hadDebug) {
      process.env.PI_CLAUDE_MARKETPLACE_DEBUG = previousDebug;
    } else {
      delete process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
    }
  });
  process.env.PI_CLAUDE_MARKETPLACE_DEBUG = "1";
  const diagnosticLines: string[] = [];
  t.mock.method(console, "error", (...args: unknown[]): void => {
    diagnosticLines.push(args.join(" "));
  });
  const options = {
    raw: 0,
    event: "PreToolUse",
    pluginId: "zero-plugin",
    lane: "blocking",
    handlerType: "command",
  } as const;

  // act
  const timeoutSeconds = resolveTimeoutSeconds(options);

  // assert
  assert.strictEqual(timeoutSeconds, 600);
  assert.strictEqual(diagnosticLines.length, 1);
  assert.match(diagnosticLines[0] ?? "", /^\[hooks\]/);
  assert.match(diagnosticLines[0] ?? "", /unusable timeout 0/);
  assert.match(diagnosticLines[0] ?? "", /zero-plugin\/PreToolUse \(blocking\)/);
  assert.match(diagnosticLines[0] ?? "", /600s default/);
});

test("defaults a declared negative timeout and reports the unusable value", (t) => {
  // arrange
  const hadDebug = Object.hasOwn(process.env, "PI_CLAUDE_MARKETPLACE_DEBUG");
  const previousDebug = process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
  t.after(() => {
    if (hadDebug) {
      process.env.PI_CLAUDE_MARKETPLACE_DEBUG = previousDebug;
    } else {
      delete process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
    }
  });
  process.env.PI_CLAUDE_MARKETPLACE_DEBUG = "1";
  const diagnosticLines: string[] = [];
  t.mock.method(console, "error", (...args: unknown[]): void => {
    diagnosticLines.push(args.join(" "));
  });
  const options = {
    raw: -5,
    event: "UserPromptSubmit",
    pluginId: "negative-plugin",
    lane: "blocking",
    handlerType: "command",
  } as const;

  // act
  const timeoutSeconds = resolveTimeoutSeconds(options);

  // assert
  assert.strictEqual(timeoutSeconds, 30);
  assert.strictEqual(diagnosticLines.length, 1);
  assert.match(diagnosticLines[0] ?? "", /^\[hooks\]/);
  assert.match(diagnosticLines[0] ?? "", /unusable timeout -5/);
  assert.match(diagnosticLines[0] ?? "", /negative-plugin\/UserPromptSubmit \(blocking\)/);
  assert.match(diagnosticLines[0] ?? "", /30s default/);
});

test("defaults a declared string timeout and reports the unusable value", (t) => {
  // arrange
  const hadDebug = Object.hasOwn(process.env, "PI_CLAUDE_MARKETPLACE_DEBUG");
  const previousDebug = process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
  t.after(() => {
    if (hadDebug) {
      process.env.PI_CLAUDE_MARKETPLACE_DEBUG = previousDebug;
    } else {
      delete process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
    }
  });
  process.env.PI_CLAUDE_MARKETPLACE_DEBUG = "1";
  const diagnosticLines: string[] = [];
  t.mock.method(console, "error", (...args: unknown[]): void => {
    diagnosticLines.push(args.join(" "));
  });
  const options = {
    raw: "2",
    event: "SessionEnd",
    pluginId: "string-plugin",
    lane: "blocking",
    handlerType: "command",
  } as const;

  // act
  const timeoutSeconds = resolveTimeoutSeconds(options);

  // assert
  assert.strictEqual(timeoutSeconds, 1.5);
  assert.strictEqual(diagnosticLines.length, 1);
  assert.match(diagnosticLines[0] ?? "", /^\[hooks\]/);
  assert.match(diagnosticLines[0] ?? "", /unusable timeout "2"/);
  assert.match(diagnosticLines[0] ?? "", /string-plugin\/SessionEnd \(blocking\)/);
  assert.match(diagnosticLines[0] ?? "", /1\.5s default/);
});

test("defaults a declared NaN timeout and reports the serialized unusable value", (t) => {
  // arrange
  const hadDebug = Object.hasOwn(process.env, "PI_CLAUDE_MARKETPLACE_DEBUG");
  const previousDebug = process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
  t.after(() => {
    if (hadDebug) {
      process.env.PI_CLAUDE_MARKETPLACE_DEBUG = previousDebug;
    } else {
      delete process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
    }
  });
  process.env.PI_CLAUDE_MARKETPLACE_DEBUG = "1";
  const diagnosticLines: string[] = [];
  t.mock.method(console, "error", (...args: unknown[]): void => {
    diagnosticLines.push(args.join(" "));
  });
  const options = {
    raw: Number.NaN,
    event: "PostToolUse",
    pluginId: "nan-plugin",
    lane: "background",
    handlerType: "command",
  } as const;

  // act
  const timeoutSeconds = resolveTimeoutSeconds(options);

  // assert
  assert.strictEqual(timeoutSeconds, 600);
  assert.strictEqual(diagnosticLines.length, 1);
  assert.match(diagnosticLines[0] ?? "", /^\[hooks\]/);
  assert.match(diagnosticLines[0] ?? "", /unusable timeout null/);
  assert.match(diagnosticLines[0] ?? "", /nan-plugin\/PostToolUse \(background\)/);
  assert.match(diagnosticLines[0] ?? "", /600s default/);
});

test("defaults a declared positive-infinity timeout and reports the serialized value", (t) => {
  // arrange
  const hadDebug = Object.hasOwn(process.env, "PI_CLAUDE_MARKETPLACE_DEBUG");
  const previousDebug = process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
  t.after(() => {
    if (hadDebug) {
      process.env.PI_CLAUDE_MARKETPLACE_DEBUG = previousDebug;
    } else {
      delete process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
    }
  });
  process.env.PI_CLAUDE_MARKETPLACE_DEBUG = "1";
  const diagnosticLines: string[] = [];
  t.mock.method(console, "error", (...args: unknown[]): void => {
    diagnosticLines.push(args.join(" "));
  });
  const options = {
    raw: Number.POSITIVE_INFINITY,
    event: "UserPromptSubmit",
    pluginId: "positive-infinity-plugin",
    lane: "blocking",
    handlerType: "command",
  } as const;

  // act
  const timeoutSeconds = resolveTimeoutSeconds(options);

  // assert
  assert.strictEqual(timeoutSeconds, 30);
  assert.strictEqual(diagnosticLines.length, 1);
  assert.match(diagnosticLines[0] ?? "", /^\[hooks\]/);
  assert.match(diagnosticLines[0] ?? "", /unusable timeout null/);
  assert.match(diagnosticLines[0] ?? "", /positive-infinity-plugin\/UserPromptSubmit \(blocking\)/);
  assert.match(diagnosticLines[0] ?? "", /30s default/);
});

test("defaults a declared negative-infinity timeout and reports the serialized value", (t) => {
  // arrange
  const hadDebug = Object.hasOwn(process.env, "PI_CLAUDE_MARKETPLACE_DEBUG");
  const previousDebug = process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
  t.after(() => {
    if (hadDebug) {
      process.env.PI_CLAUDE_MARKETPLACE_DEBUG = previousDebug;
    } else {
      delete process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
    }
  });
  process.env.PI_CLAUDE_MARKETPLACE_DEBUG = "1";
  const diagnosticLines: string[] = [];
  t.mock.method(console, "error", (...args: unknown[]): void => {
    diagnosticLines.push(args.join(" "));
  });
  const options = {
    raw: Number.NEGATIVE_INFINITY,
    event: "SessionEnd",
    pluginId: "negative-infinity-plugin",
    lane: "blocking",
    handlerType: "command",
  } as const;

  // act
  const timeoutSeconds = resolveTimeoutSeconds(options);

  // assert
  assert.strictEqual(timeoutSeconds, 1.5);
  assert.strictEqual(diagnosticLines.length, 1);
  assert.match(diagnosticLines[0] ?? "", /^\[hooks\]/);
  assert.match(diagnosticLines[0] ?? "", /unusable timeout null/);
  assert.match(diagnosticLines[0] ?? "", /negative-infinity-plugin\/SessionEnd \(blocking\)/);
  assert.match(diagnosticLines[0] ?? "", /1\.5s default/);
});

test("keeps an absent timeout quiet while applying its event default", (t) => {
  // arrange
  const hadDebug = Object.hasOwn(process.env, "PI_CLAUDE_MARKETPLACE_DEBUG");
  const previousDebug = process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
  t.after(() => {
    if (hadDebug) {
      process.env.PI_CLAUDE_MARKETPLACE_DEBUG = previousDebug;
    } else {
      delete process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
    }
  });
  process.env.PI_CLAUDE_MARKETPLACE_DEBUG = "1";
  const diagnosticLines: string[] = [];
  t.mock.method(console, "error", (...args: unknown[]): void => {
    diagnosticLines.push(args.join(" "));
  });
  const options = {
    raw: undefined,
    event: "PreToolUse",
    pluginId: "absent-plugin",
    lane: "blocking",
    handlerType: "command",
  } as const;

  // act
  const timeoutSeconds = resolveTimeoutSeconds(options);

  // assert
  assert.strictEqual(timeoutSeconds, 600);
  assert.deepStrictEqual(diagnosticLines, []);
});

test("preserves a large valid positive timeout without an upper clamp", () => {
  // arrange
  const options = {
    raw: 3_600_000,
    event: "PreToolUse",
    pluginId: "large-timeout-plugin",
    lane: "blocking",
    handlerType: "command",
  } as const;

  // act
  const timeoutSeconds = resolveTimeoutSeconds(options);

  // assert
  assert.strictEqual(timeoutSeconds, 3_600_000);
});

// Turns the hooks debug channel on for one case and collects its lines.
function hookDebugLines(t: TestContext): string[] {
  const previous = process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
  t.after(() => {
    if (previous === undefined) {
      delete process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
    } else {
      process.env.PI_CLAUDE_MARKETPLACE_DEBUG = previous;
    }
  });
  process.env.PI_CLAUDE_MARKETPLACE_DEBUG = "1";
  const lines: string[] = [];
  t.mock.method(console, "error", (...args: unknown[]): void => {
    lines.push(args.join(" "));
  });
  return lines;
}

test("caps a longer declared blocking SessionEnd timeout at the 1.5 second budget (D-BG-604)", (t) => {
  // arrange
  const lines = hookDebugLines(t);
  const options = {
    raw: 60,
    event: "SessionEnd",
    pluginId: "long-end-plugin",
    lane: "blocking",
    handlerType: "command",
  } as const;

  // act
  const timeoutSeconds = resolveTimeoutSeconds(options);

  // assert
  assert.strictEqual(timeoutSeconds, 1.5);
  assert.strictEqual(lines.length, 1);
  assert.match(lines[0] ?? "", /^\[hooks\]/);
  assert.match(lines[0] ?? "", /timeout 60 /);
  assert.match(lines[0] ?? "", /long-end-plugin\/SessionEnd \(blocking\)/);
  assert.match(lines[0] ?? "", /1\.5s SessionEnd budget/);
});

test("keeps a declared blocking SessionEnd timeout equal to the budget", (t) => {
  // arrange
  const lines = hookDebugLines(t);
  const options = {
    raw: 1.5,
    event: "SessionEnd",
    pluginId: "budget-end-plugin",
    lane: "blocking",
    handlerType: "command",
  } as const;

  // act
  const timeoutSeconds = resolveTimeoutSeconds(options);

  // assert
  assert.strictEqual(timeoutSeconds, 1.5);
  assert.deepStrictEqual(lines, []);
});

test("keeps a longer declared background SessionEnd timeout", (t) => {
  // arrange
  const lines = hookDebugLines(t);
  const options = {
    raw: 60,
    event: "SessionEnd",
    pluginId: "background-end-plugin",
    lane: "background",
    handlerType: "command",
  } as const;

  // act
  const timeoutSeconds = resolveTimeoutSeconds(options);

  // assert
  assert.strictEqual(timeoutSeconds, 60);
  assert.deepStrictEqual(lines, []);
});

const TYPE_DEFAULTS = [
  { handlerType: "command", seconds: 600 },
  { handlerType: "http", seconds: 600 },
  { handlerType: "mcp_tool", seconds: 600 },
  { handlerType: "prompt", seconds: 30 },
  { handlerType: "agent", seconds: 60 },
] as const satisfies ReadonlyArray<{ handlerType: ClaudeHandlerType; seconds: number }>;

for (const { handlerType, seconds } of TYPE_DEFAULTS) {
  test(`HTYP-02: defaults a blocking PreToolUse ${handlerType} hook to ${seconds} seconds`, () => {
    // arrange
    const options = {
      raw: undefined,
      event: "PreToolUse",
      pluginId: "typed-plugin",
      lane: "blocking",
      handlerType,
    } as const;

    // act
    const timeoutSeconds = resolveTimeoutSeconds(options);

    // assert
    assert.strictEqual(timeoutSeconds, seconds);
  });

  test(`uses the blocking defaults for ${handlerType} hooks`, () => {
    // arrange
    const events = ["UserPromptSubmit", "SessionEnd", "PostModelSwitch"] as const;

    // act
    const timeouts = events.map((event) =>
      resolveTimeoutSeconds({
        raw: undefined,
        event,
        pluginId: "typed-plugin",
        lane: "blocking",
        handlerType,
      }),
    );

    // assert
    assert.deepStrictEqual(timeouts, handlerType === "agent" ? [60, 1.5, 30] : [30, 1.5, 30]);
  });

  test(`HTYP-02: defaults a background ${handlerType} hook to ${seconds} seconds on every event`, () => {
    // arrange
    const expectedTimeouts = BUCKET_A_EVENTS.map(() => seconds);

    // act
    const timeouts = BUCKET_A_EVENTS.map((event: BucketAEvent) =>
      resolveTimeoutSeconds({
        raw: undefined,
        event,
        pluginId: "typed-plugin",
        lane: "background",
        handlerType,
      }),
    );

    // assert
    assert.deepStrictEqual(timeouts, expectedTimeouts);
  });

  test(`HTYP-02: keeps a declared 5 second timeout of a ${handlerType} hook on every lane and every event but SessionEnd`, () => {
    // arrange
    const lanes = ["blocking", "background"] as const;
    const events = BUCKET_A_EVENTS.filter((event) => event !== "SessionEnd");
    const expectedTimeouts = lanes.flatMap(() => events.map(() => 5));

    // act
    const timeouts = lanes.flatMap((lane) =>
      events.map((event: BucketAEvent) =>
        resolveTimeoutSeconds({ raw: 5, event, pluginId: "typed-plugin", lane, handlerType }),
      ),
    );

    // assert
    assert.deepStrictEqual(timeouts, expectedTimeouts);
  });
}

test("HTYP-02: keeps a declared 600 second timeout of a prompt hook over its 30 second defaults", () => {
  // arrange
  const events = ["PreToolUse", "UserPromptSubmit"] as const;

  // act
  const timeouts = events.map((event) =>
    resolveTimeoutSeconds({
      raw: 600,
      event,
      pluginId: "prompt-plugin",
      lane: "blocking",
      handlerType: "prompt",
    }),
  );

  // assert
  assert.deepStrictEqual(timeouts, [600, 600]);
});

test("HTYP-02: gives a background UserPromptSubmit agent hook its type default, not the event default", () => {
  // arrange
  const options = {
    raw: undefined,
    event: "UserPromptSubmit",
    pluginId: "agent-plugin",
    lane: "background",
    handlerType: "agent",
  } as const;

  // act
  const timeoutSeconds = resolveTimeoutSeconds(options);

  // assert
  assert.strictEqual(timeoutSeconds, 60);
});

for (const { handlerType, raw, seconds } of [
  { handlerType: "prompt", raw: 0.125, seconds: 1 },
  { handlerType: "prompt", raw: 1, seconds: 1 },
  { handlerType: "prompt", raw: 1.25, seconds: 1.25 },
  { handlerType: "agent", raw: 0.001, seconds: 1 },
  { handlerType: "agent", raw: 1.25, seconds: 1.25 },
  { handlerType: "agent", raw: Number.MAX_VALUE, seconds: Number.MAX_VALUE },
  { handlerType: "command", raw: 0.125, seconds: 0.125 },
  { handlerType: "http", raw: 0.125, seconds: 0.125 },
] as const) {
  test(`resolves a ${handlerType} timeout of ${raw}s to ${seconds}s`, () => {
    // arrange
    const options = {
      handlerType,
      raw,
      event: "Stop",
      pluginId: "check",
      lane: "blocking",
    } as const;

    // act
    const timeoutSeconds = resolveTimeoutSeconds(options);

    // assert
    assert.strictEqual(timeoutSeconds, seconds);
  });
}

for (const [label, raw] of [
  ["zero", 0],
  ["negative", -1],
  ["NaN", Number.NaN],
  ["infinite", Number.POSITIVE_INFINITY],
  ["malformed", { rule: "private rule" }],
] as const) {
  test(`uses 60 seconds for agent timeouts marked ${label} without logging the value`, (t) => {
    // arrange
    const lines = hookDebugLines(t);
    const options = {
      handlerType: "agent",
      raw,
      event: "UserPromptSubmit",
      pluginId: "check",
      lane: "blocking",
    } as const;

    // act
    const timeoutSeconds = resolveTimeoutSeconds(options);

    // assert
    assert.strictEqual(timeoutSeconds, 60);
    assert.deepStrictEqual(lines, [
      "[hooks] resolveTimeoutSeconds: unusable agent timeout on check/UserPromptSubmit (blocking); using the 60s default",
    ]);
  });
}

test("caps a prompt timeout at SessionEnd without logging its value", (t) => {
  // arrange
  const lines = hookDebugLines(t);
  const options = {
    handlerType: "prompt",
    raw: 7.125,
    event: "SessionEnd",
    pluginId: "check",
    lane: "blocking",
  } as const;

  // act
  const timeoutSeconds = resolveTimeoutSeconds(options);

  // assert
  assert.strictEqual(timeoutSeconds, 1.5);
  assert.deepStrictEqual(lines, [
    "[hooks] resolveTimeoutSeconds: prompt timeout on check/SessionEnd (blocking) exceeds the 1.5s SessionEnd budget; using the budget",
  ]);
});

for (const { label, raw } of [
  { label: "zero", raw: 0 },
  { label: "negative", raw: -1 },
  { label: "string", raw: "private prompt" },
  { label: "NaN", raw: Number.NaN },
]) {
  test(`HTYP-02: defaults a declared ${label} timeout of a prompt hook to 30 seconds and reports it`, (t) => {
    // arrange
    const lines = hookDebugLines(t);
    const options = {
      raw,
      event: "PreToolUse",
      pluginId: "prompt-plugin",
      lane: "blocking",
      handlerType: "prompt",
    } as const;

    // act
    const timeoutSeconds = resolveTimeoutSeconds(options);

    // assert
    assert.strictEqual(timeoutSeconds, 30);
    assert.deepStrictEqual(lines, [
      "[hooks] resolveTimeoutSeconds: unusable prompt timeout on prompt-plugin/PreToolUse " +
        "(blocking); using the 30s default",
    ]);
  });
}

test("HTYP-02: keeps an absent timeout of an agent hook quiet", (t) => {
  // arrange
  const lines = hookDebugLines(t);
  const options = {
    raw: undefined,
    event: "PostToolUse",
    pluginId: "agent-plugin",
    lane: "blocking",
    handlerType: "agent",
  } as const;

  // act
  const timeoutSeconds = resolveTimeoutSeconds(options);

  // assert
  assert.strictEqual(timeoutSeconds, 60);
  assert.deepStrictEqual(lines, []);
});

test("uses the user's SessionEnd budget for default and declared timeouts", (t) => {
  // arrange
  const previous = process.env.CLAUDE_CODE_SESSIONEND_HOOKS_TIMEOUT_MS;
  t.after(() => {
    if (previous === undefined) {
      delete process.env.CLAUDE_CODE_SESSIONEND_HOOKS_TIMEOUT_MS;
    } else {
      process.env.CLAUDE_CODE_SESSIONEND_HOOKS_TIMEOUT_MS = previous;
    }
  });
  process.env.CLAUDE_CODE_SESSIONEND_HOOKS_TIMEOUT_MS = "3250";
  const options = {
    event: "SessionEnd",
    pluginId: "cleanup",
    lane: "blocking",
    handlerType: "command",
  } as const;

  // act
  const limits = [undefined, 6, 2].map((raw) => resolveTimeoutSeconds({ ...options, raw }));

  // assert
  assert.deepStrictEqual(limits, [3.25, 3.25, 2]);
});
