import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  hasCommandHook,
  hookSummaryEntriesFromPersisted,
  parseHooksConfig,
  parseHooksValue,
  projectHookSummaryEntries,
  type ResolveHookIfContext,
} from "../../../extensions/pi-claude-marketplace/domain/components/hooks.ts";

const TEST_IF_CTX = {
  homedir: "/home/u",
  cwd: "/projects/p",
  projectRoot: "/projects/p",
} as const satisfies ResolveHookIfContext;

// @ts-expect-error the resolver anchor requires its project root.
void ({ homedir: "/home/u", cwd: "/projects/p" } satisfies ResolveHookIfContext);
// @ts-expect-error resolver anchors are paths, not numeric identifiers.
void ({ ...TEST_IF_CTX, cwd: 1 } satisfies ResolveHookIfContext);

const FIXTURE_DIR = path.dirname(fileURLToPath(import.meta.url));

// The message Node's JSON parser gives `text`, which differs between Node majors.
function jsonErrorMessage(text: string): string {
  try {
    JSON.parse(text);
  } catch (err: unknown) {
    return err instanceof Error ? err.message : String(err);
  }

  throw new Error(`${text} parses as JSON`);
}

test("parseHooksConfig accepts an empty bare configuration", () => {
  // arrange
  const raw = "{}";

  // act
  const result = parseHooksConfig(raw, TEST_IF_CTX, () => null);

  // assert
  assert.deepStrictEqual(result, {
    ok: true,
    value: {},
    dropped: [],
    mismatched: [],
    ifPredicates: new Map(),
    declaresModule: false,
  });
});

test("parseHooksConfig unwraps an empty plugin configuration", () => {
  // arrange
  const raw = JSON.stringify({ description: "empty plugin", hooks: {} });

  // act
  const result = parseHooksConfig(raw, TEST_IF_CTX, () => null);

  // assert
  assert.deepStrictEqual(result, {
    ok: true,
    value: {},
    dropped: [],
    mismatched: [],
    ifPredicates: new Map(),
    declaresModule: false,
  });
});

test("parseHooksConfig reads a modules-only wrapper as no hooks that declares a module", () => {
  // arrange
  const raw = JSON.stringify({ modules: ["./register.ts"] });

  // act
  const result = parseHooksConfig(raw, TEST_IF_CTX, () => null);

  // assert
  assert.deepStrictEqual(result, {
    ok: true,
    value: {},
    dropped: [],
    mismatched: [],
    ifPredicates: new Map(),
    declaresModule: true,
  });
});

test("parseHooksConfig keeps the command hooks beside a declared module", () => {
  // arrange
  const raw = JSON.stringify({
    hooks: {
      PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "echo hi" }] }],
    },
    modules: ["./register.ts"],
  });

  // act
  const result = parseHooksConfig(raw, TEST_IF_CTX, () => null);

  // assert
  assert.deepStrictEqual(result, {
    ok: true,
    value: {
      PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "echo hi" }] }],
    },
    dropped: [],
    mismatched: [],
    ifPredicates: new Map(),
    declaresModule: true,
  });
});

test("parseHooksConfig drops an empty modules array as an unsupported event", () => {
  // arrange
  const raw = JSON.stringify({ modules: [] });

  // act
  const result = parseHooksConfig(raw, TEST_IF_CTX, () => null);

  // assert
  assert.deepStrictEqual(result, {
    ok: true,
    value: {},
    dropped: [{ kind: "event", event: "modules" }],
    mismatched: [],
    ifPredicates: new Map(),
    declaresModule: false,
  });
});

test("parseHooksConfig rejects a modules value that is not an array", () => {
  // arrange
  const raw = JSON.stringify({ modules: "./register.ts" });

  // act
  const result = parseHooksConfig(raw, TEST_IF_CTX, () => null);

  // assert
  assert.deepStrictEqual(result, {
    ok: false,
    reason: "hooks.json failed schema validation: modules: must be array",
  });
});

test("parseHooksConfig rejects a non-object hooks value beside a declared module", () => {
  // arrange
  const raw = JSON.stringify({ hooks: [], modules: ["./register.ts"] });

  // act
  const result = parseHooksConfig(raw, TEST_IF_CTX, () => null);

  // assert
  assert.deepStrictEqual(result, {
    ok: false,
    reason: "hooks.json failed schema validation: <root>: must be object",
  });
});

for (const { description, raw } of [
  { description: "a primitive", raw: "42" },
  { description: "null", raw: "null" },
  { description: "an array", raw: "[]" },
]) {
  test(`parseHooksConfig rejects ${description} instead of treating it as a plugin wrapper`, () => {
    // arrange

    // act
    const result = parseHooksConfig(raw, TEST_IF_CTX, () => null);

    // assert
    assert.deepStrictEqual(result, {
      ok: false,
      reason: "hooks.json failed schema validation: <root>: must be object",
    });
  });
}

test("parseHooksConfig rejects invalid JSON", () => {
  // arrange
  const raw = "not-valid-json";

  // act
  const result = parseHooksConfig(raw, TEST_IF_CTX, () => null);

  // assert
  assert.strictEqual(result.ok, false);
  if (!result.ok) {
    assert.match(result.reason, /^hooks\.json is not valid JSON: /);
  }
});

test("parseHooksConfig rejects a null matcher through schema validation", () => {
  // arrange
  const raw = JSON.stringify({
    PreToolUse: [{ matcher: null, hooks: [{ type: "command", command: "echo x" }] }],
  });

  // act
  const result = parseHooksConfig(raw, TEST_IF_CTX, () => null);

  // assert
  assert.deepStrictEqual(result, {
    ok: false,
    reason: "hooks.json failed schema validation: PreToolUse.0.matcher: must be string",
  });
});

for (const { description, raw, reason } of [
  {
    description: "a non-array handler group",
    raw: '{"PreToolUse":"not-an-array"}',
    reason: "hooks.json failed schema validation: PreToolUse: must be array",
  },
  {
    description: "a command handler without its command",
    raw: '{"PreToolUse":[{"hooks":[{"type":"command"}]}]}',
    reason: 'hooks.json failed schema validation: PreToolUse.0.hooks.0: must match "then" schema',
  },
]) {
  test(`parseHooksConfig rejects ${description}`, () => {
    // arrange

    // act
    const result = parseHooksConfig(raw, TEST_IF_CTX, () => null);

    // assert
    assert.deepStrictEqual(result, { ok: false, reason });
  });
}

const BASH_GROUP = { matcher: "Bash", hooks: [{ type: "command", command: "echo x" }] };

test("parseHooksValue accepts a bare event map in the standard-file form", () => {
  // arrange
  const value = { PreToolUse: [BASH_GROUP] };

  // act
  const parsed = parseHooksValue(value, "standard-file");

  // assert
  assert.deepStrictEqual(parsed, {
    ok: true,
    events: { PreToolUse: [BASH_GROUP] },
    declaresModule: false,
  });
});

test("parseHooksValue unwraps the plugin wrapper in the standard-file form", () => {
  // arrange
  const value = { description: "Guards.", hooks: { PreToolUse: [BASH_GROUP] } };

  // act
  const parsed = parseHooksValue(value, "standard-file");

  // assert
  assert.deepStrictEqual(parsed, {
    ok: true,
    events: { PreToolUse: [BASH_GROUP] },
    declaresModule: false,
  });
});

test("parseHooksValue reports a declared module in the standard-file form", () => {
  // arrange
  const value = { hooks: { PreToolUse: [BASH_GROUP] }, modules: ["./register.ts"] };

  // act
  const parsed = parseHooksValue(value, "standard-file");

  // assert
  assert.deepStrictEqual(parsed, {
    ok: true,
    events: { PreToolUse: [BASH_GROUP] },
    declaresModule: true,
  });
});

test("parseHooksValue rejects a standard-file value that fails the hook schema", () => {
  // arrange
  const value = { PreToolUse: "not-an-array" };

  // act
  const parsed = parseHooksValue(value, "standard-file");

  // assert
  assert.deepStrictEqual(parsed, {
    ok: false,
    reason: "hooks.json failed schema validation: PreToolUse: must be array",
  });
});

for (const { form, handler, reason } of [
  {
    form: "standard-file",
    handler: { type: "http", url: "https://user:secret@[::bad::]/?token=canary" },
    reason: "hooks.json failed schema validation: Stop.1.hooks.1: url must be a valid URL",
  },
  {
    form: "named-file",
    handler: { type: "http", url: 3 },
    reason: "Stop.1.hooks.1: url must be a valid URL",
  },
  {
    form: "inline",
    handler: { type: "http" },
    reason: ".Stop.1.hooks.1: url must be a valid URL",
  },
] as const) {
  test(`parseHooksValue identifies the bad HTTP URL by location in the ${form} form`, () => {
    // arrange
    const events = {
      Stop: [{ hooks: [] }, { hooks: [{ type: "command", command: "true" }, handler] }],
    };

    // act
    const parsed = parseHooksValue(form === "inline" ? events : { hooks: events }, form);

    // assert
    assert.deepStrictEqual(parsed, { ok: false, reason });
  });
}

test("HSRC-01: parseHooksValue reads a hooks key of an inline value as an event", () => {
  // arrange
  const value = { hooks: [], PreToolUse: [BASH_GROUP] };

  // act
  const parsed = parseHooksValue(value, "inline");

  // assert
  assert.deepStrictEqual(parsed, {
    ok: true,
    events: { hooks: [], PreToolUse: [BASH_GROUP] },
    declaresModule: false,
  });
});

for (const { description, value, events, declaresModule } of [
  {
    description: "the events of its hooks key",
    value: { hooks: { PreToolUse: [BASH_GROUP] } },
    events: { PreToolUse: [BASH_GROUP] },
    declaresModule: false,
  },
  {
    description: "no events and a declared module for a modules-only value",
    value: { modules: ["./register.ts"] },
    events: {},
    declaresModule: true,
  },
  {
    description: "no events for an empty hooks key beside a description",
    value: { hooks: {}, description: "d" },
    events: {},
    declaresModule: false,
  },
]) {
  test(`HSRC-02: parseHooksValue gives a named-file value ${description}`, () => {
    // act
    const parsed = parseHooksValue(value, "named-file");

    // assert
    assert.deepStrictEqual(parsed, { ok: true, events, declaresModule });
  });
}

test("HSRC-02: parseHooksValue never unwraps a second level in the named-file form", () => {
  // arrange
  const value = { hooks: { hooks: { PreToolUse: [BASH_GROUP] } } };

  // act
  const parsed = parseHooksValue(value, "named-file");

  // assert
  assert.deepStrictEqual(parsed, {
    ok: false,
    reason: "hooks: must be array",
  });
});

test("HSRC-02: parseHooksValue gives a named-file schema failure its location from the event map, with no source", () => {
  // arrange
  const value = { hooks: { Stop: [BASH_GROUP], PreToolUse: "x" } };

  // act
  const parsed = parseHooksValue(value, "named-file");

  // assert
  assert.deepStrictEqual(parsed, { ok: false, reason: "PreToolUse: must be array" });
});

test("HSRC-02: parseHooksValue gives a named-file schema failure at the event map's root as <root>", () => {
  // arrange
  const value = { hooks: 5 };

  // act
  const parsed = parseHooksValue(value, "named-file");

  // assert
  assert.deepStrictEqual(parsed, { ok: false, reason: "<root>: must be object" });
});

for (const { form, reason } of [
  { form: "standard-file", reason: "hooks.json failed schema validation: a/b~c: must be array" },
  { form: "named-file", reason: "a/b~c: must be array" },
  { form: "inline", reason: ".a/b~c: must be array" },
] as const) {
  test(`HSRC-02: parseHooksValue names an event key that holds / or ~ as written in the ${form} form`, () => {
    // arrange
    const events = { "a/b~c": "x" };

    // act
    const parsed = parseHooksValue(form === "inline" ? events : { hooks: events }, form);

    // assert
    assert.deepStrictEqual(parsed, { ok: false, reason });
  });
}

for (const { description, value, reason } of [
  {
    description: "an object with neither hooks nor modules",
    value: {},
    reason:
      "hooks.json must have `hooks` (the hook matchers) or `modules` (hooks modules), or both",
  },
  {
    description: "a bare event map",
    value: { PreToolUse: [BASH_GROUP] },
    reason:
      "hooks.json must have `hooks` (the hook matchers) or `modules` (hooks modules), or both",
  },
  { description: "an array", value: [], reason: "Invalid input: expected object, received array" },
  { description: "null", value: null, reason: "Invalid input: expected object, received null" },
  {
    description: "a string",
    value: "hooks",
    reason: "Invalid input: expected object, received string",
  },
  { description: "a number", value: 1, reason: "Invalid input: expected object, received number" },
  {
    description: "a boolean",
    value: true,
    reason: "Invalid input: expected object, received boolean",
  },
]) {
  test(`HSRC-02: parseHooksValue refuses a named-file value that is ${description}`, () => {
    // act
    const parsed = parseHooksValue(value, "named-file");

    // assert
    assert.deepStrictEqual(parsed, { ok: false, reason });
  });
}

for (const key of ["Foo\nBar", "Foo\rBar", "Foo\u2028Bar", "Foo\u2029Bar"]) {
  test(`HSRC-01: parseHooksValue checks the groups of an event key that holds ${JSON.stringify(key)}`, () => {
    // act
    const parsed = parseHooksValue({ [key]: 5 }, "inline");

    // assert
    assert.deepStrictEqual(parsed, { ok: false, reason: `.${key}: must be array` });
  });
}

test("HSRC-01: parseHooksValue never unwraps a wrapper in the inline form", () => {
  // arrange
  const value = { hooks: { PreToolUse: [BASH_GROUP] } };

  // act
  const parsed = parseHooksValue(value, "inline");

  // assert
  assert.deepStrictEqual(parsed, { ok: false, reason: ".hooks: must be array" });
});

test("HSRC-02: parseHooksValue words an inline failure at the root with no location", () => {
  // arrange
  const value: unknown = [];

  // act
  const parsed = parseHooksValue(value, "inline");

  // assert
  assert.deepStrictEqual(parsed, { ok: false, reason: ": must be object" });
});

test("parseHooksConfig writes the reason of each refusal as a debug line", (t) => {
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

  // act
  parseHooksConfig("{", TEST_IF_CTX, () => null);
  parseHooksConfig('{"PreToolUse":"not-an-array"}', TEST_IF_CTX, () => null);

  // assert
  assert.deepStrictEqual(debugLines, [
    `[hooks] hooks.json is not valid JSON: ${jsonErrorMessage("{")}`,
    "[hooks] hooks.json failed schema validation: PreToolUse: must be array",
  ]);
});

test("parseHooksConfig keeps supported handlers, drops rejected groups and handlers, and compiles if fields", () => {
  // arrange
  const raw = JSON.stringify({
    PostToolUse: [
      {
        matcher: "Edit",
        hooks: [
          { type: "command", command: "/bin/edit", if: "tool == 'Edit'" },
          { type: "future-handler", if: "never compile" },
          { type: "command", command: "/bin/always" },
        ],
      },
      {
        matcher: "[",
        hooks: [{ type: "command", command: "/bin/regex", if: "never compile" }],
      },
      {
        hooks: [{ type: "future-handler" }],
      },
    ],
  });

  // act
  const result = parseHooksConfig(raw, TEST_IF_CTX, (rawIf, event, ctx) => ({
    rawIf,
    event,
    cwd: ctx.cwd,
  }));

  // assert
  assert.deepStrictEqual(result, {
    ok: true,
    value: {
      PostToolUse: [
        {
          matcher: "Edit",
          hooks: [
            { type: "command", command: "/bin/edit", if: "tool == 'Edit'" },
            { type: "command", command: "/bin/always" },
          ],
        },
      ],
    },
    dropped: [
      {
        kind: "handler",
        event: "PostToolUse",
        matcher: "Edit",
        handlerType: "future-handler",
      },
      { kind: "group", event: "PostToolUse", matcher: "[", cond: "regex" },
      {
        kind: "handler",
        event: "PostToolUse",
        matcher: "",
        handlerType: "future-handler",
      },
    ],
    mismatched: [],
    ifPredicates: new Map([
      ["PostToolUse|0|0", { rawIf: "tool == 'Edit'", event: "PostToolUse", cwd: "/projects/p" }],
    ]),
    declaresModule: false,
  });
});

test("parseHooksConfig skips if compilation when the caller requests only the verdict", () => {
  // arrange
  const raw = JSON.stringify({
    PreToolUse: [
      {
        matcher: "Edit",
        hooks: [{ type: "command", command: "/bin/edit", if: "tool == 'Edit'" }],
      },
    ],
  });

  // act
  const result = parseHooksConfig(
    raw,
    TEST_IF_CTX,
    () => {
      throw new Error("compileIf must not be called");
    },
    { skipIfMap: true },
  );

  // assert
  assert.deepStrictEqual(result, {
    ok: true,
    value: {
      PreToolUse: [
        {
          matcher: "Edit",
          hooks: [{ type: "command", command: "/bin/edit", if: "tool == 'Edit'" }],
        },
      ],
    },
    dropped: [],
    mismatched: [],
    ifPredicates: new Map(),
    declaresModule: false,
  });
});

test("D-RG3-02: parseHooksConfig keeps a PostModelSwitch hook in the value and tests no plugin pattern", () => {
  // arrange
  const group = { matcher: "(.*.*)*X", hooks: [{ type: "command", command: "echo switch" }] };
  const raw = JSON.stringify({ hooks: { PostModelSwitch: [group] } });

  // act
  const result = parseHooksConfig(raw, TEST_IF_CTX, () => null);

  // assert
  assert.deepStrictEqual(result, {
    ok: true,
    value: { PostModelSwitch: [group] },
    dropped: [],
    mismatched: [],
    ifPredicates: new Map(),
    declaresModule: false,
  });
});

test("HTYP-01: parseHooksConfig returns a prompt hook on SessionStart as mismatched and leaves it out of the value", () => {
  // arrange
  const raw = JSON.stringify({
    hooks: {
      SessionStart: [
        { matcher: "startup", hooks: [{ type: "prompt", prompt: "Check the session." }] },
      ],
    },
  });

  // act
  const result = parseHooksConfig(raw, TEST_IF_CTX, () => null);

  // assert
  assert.deepStrictEqual(result, {
    ok: true,
    value: {},
    dropped: [],
    mismatched: [{ event: "SessionStart", matcher: "startup", handlerType: "prompt" }],
    ifPredicates: new Map(),
    declaresModule: false,
  });
});

describe("hasCommandHook", () => {
  for (const { label, handlers, expected } of [
    { label: "only a prompt", handlers: [{ type: "prompt", prompt: "Check." }], expected: false },
    {
      label: "a command after a prompt",
      handlers: [
        { type: "prompt", prompt: "Check." },
        { type: "command", command: "true" },
      ],
      expected: true,
    },
  ]) {
    test(`reports ${expected} for ${label}`, () => {
      // arrange
      const hooks = { Stop: [{ hooks: handlers }] };

      // act
      const present = hasCommandHook(hooks);

      // assert
      assert.strictEqual(present, expected);
    });
  }
});

test("projectHookSummaryEntries projects tool and non-tool groups with matcher defaults", () => {
  // arrange
  const parsed = {
    PreToolUse: [
      { matcher: "Edit", hooks: [{ type: "command", command: "/bin/edit" }] },
      { hooks: [{ type: "command", command: "/bin/all" }] },
    ],
    Stop: [{ matcher: "ignored", hooks: [{ type: "command", command: "/bin/stop" }] }],
  };

  // act
  const entries = projectHookSummaryEntries(parsed);

  // assert
  assert.deepStrictEqual(entries, [
    { event: "PreToolUse", matcher: "Edit" },
    { event: "PreToolUse", matcher: "" },
    { event: "Stop" },
  ]);
});

test("hookSummaryEntriesFromPersisted narrows tool and non-tool entries with matcher defaults", () => {
  // arrange
  const persisted = [
    { event: "PostToolUse", matcher: "Write" },
    { event: "PostToolUseFailure" },
    { event: "SessionStart", matcher: "ignored" },
  ];

  // act
  const entries = hookSummaryEntriesFromPersisted(persisted);

  // assert
  assert.deepStrictEqual(entries, [
    { event: "PostToolUse", matcher: "Write" },
    { event: "PostToolUseFailure", matcher: "" },
    { event: "SessionStart" },
  ]);
});

test("parseHooksConfig accepts the upstream hookify plugin wrapper", async () => {
  // arrange
  const raw = await readFile(
    path.resolve(FIXTURE_DIR, "../../fixtures/hookify-hooks.json"),
    "utf8",
  );

  // act
  const result = parseHooksConfig(raw, TEST_IF_CTX, () => null, { skipIfMap: true });

  // assert
  assert.deepStrictEqual(result, {
    ok: true,
    value: {
      PreToolUse: [
        {
          hooks: [
            {
              type: "command",
              command: 'python3 "${CLAUDE_PLUGIN_ROOT}/hooks/pretooluse.py"',
              timeout: 10,
            },
          ],
        },
      ],
      PostToolUse: [
        {
          hooks: [
            {
              type: "command",
              command: 'python3 "${CLAUDE_PLUGIN_ROOT}/hooks/posttooluse.py"',
              timeout: 10,
            },
          ],
        },
      ],
      Stop: [
        {
          hooks: [
            {
              type: "command",
              command: 'python3 "${CLAUDE_PLUGIN_ROOT}/hooks/stop.py"',
              timeout: 10,
            },
          ],
        },
      ],
      UserPromptSubmit: [
        {
          hooks: [
            {
              type: "command",
              command: 'python3 "${CLAUDE_PLUGIN_ROOT}/hooks/userpromptsubmit.py"',
              timeout: 10,
            },
          ],
        },
      ],
    },
    dropped: [],
    mismatched: [],
    ifPredicates: new Map(),
    declaresModule: false,
  });
});

test("parseHooksConfig drops an unsupported event from the plugin wrapper", async () => {
  // arrange
  const raw = await readFile(
    path.resolve(FIXTURE_DIR, "../../fixtures/hooks-permission-request-only.json"),
    "utf8",
  );

  // act
  const result = parseHooksConfig(raw, TEST_IF_CTX, () => null, { skipIfMap: true });

  // assert
  assert.deepStrictEqual(result, {
    ok: true,
    value: {},
    dropped: [{ kind: "event", event: "PermissionRequest" }],
    mismatched: [],
    ifPredicates: new Map(),
    declaresModule: false,
  });
});

test("parseHooksConfig keeps a supported event while dropping an unsupported sibling", async () => {
  // arrange
  const raw = await readFile(
    path.resolve(FIXTURE_DIR, "../../fixtures/hooks-posttooluse-and-permission-request.json"),
    "utf8",
  );

  // act
  const result = parseHooksConfig(raw, TEST_IF_CTX, () => null, { skipIfMap: true });

  // assert
  assert.deepStrictEqual(result, {
    ok: true,
    value: {
      PostToolUse: [
        {
          matcher: "Edit",
          hooks: [{ type: "command", command: "echo posttooluse" }],
        },
      ],
    },
    dropped: [{ kind: "event", event: "PermissionRequest" }],
    mismatched: [],
    ifPredicates: new Map(),
    declaresModule: false,
  });
});

test("D-PG6-21: parseHooksConfig keeps a UserPromptExpansion group as supported", () => {
  // arrange
  const raw = JSON.stringify({
    hooks: {
      UserPromptExpansion: [
        {
          matcher: "^claude-security:claude-security$",
          hooks: [{ type: "command", command: "echo guard" }],
        },
      ],
    },
  });

  // act
  const result = parseHooksConfig(raw, TEST_IF_CTX, () => null, { skipIfMap: true });

  // assert
  assert.deepStrictEqual(result, {
    ok: true,
    value: {
      UserPromptExpansion: [
        {
          matcher: "^claude-security:claude-security$",
          hooks: [{ type: "command", command: "echo guard" }],
        },
      ],
    },
    dropped: [],
    mismatched: [],
    ifPredicates: new Map(),
    declaresModule: false,
  });
});

test("parseHooksConfig keeps a clean matcher group while dropping an invalid regex group", async () => {
  // arrange
  const raw = await readFile(
    path.resolve(FIXTURE_DIR, "../../fixtures/hooks-pretooluse-matcher-mix.json"),
    "utf8",
  );

  // act
  const result = parseHooksConfig(raw, TEST_IF_CTX, () => null, { skipIfMap: true });

  // assert
  assert.deepStrictEqual(result, {
    ok: true,
    value: {
      PreToolUse: [
        {
          matcher: "Edit",
          hooks: [{ type: "command", command: "echo edit" }],
        },
      ],
    },
    dropped: [{ kind: "group", event: "PreToolUse", matcher: "[", cond: "regex" }],
    mismatched: [],
    ifPredicates: new Map(),
    declaresModule: false,
  });
});

test("parseHooksConfig admits valid regex groups and drops malformed siblings", () => {
  // arrange
  const raw = JSON.stringify({
    PreToolUse: [
      { matcher: "^Ba.*", hooks: [{ type: "command", command: "echo bash" }] },
      { matcher: "[", hooks: [{ type: "command", command: "echo invalid" }] },
      { matcher: "(Read|Write)", hooks: [{ type: "command", command: "echo files" }] },
    ],
  });

  // act
  const result = parseHooksConfig(raw, TEST_IF_CTX, () => null, { skipIfMap: true });

  // assert
  assert.deepStrictEqual(result, {
    ok: true,
    value: {
      PreToolUse: [
        { matcher: "^Ba.*", hooks: [{ type: "command", command: "echo bash" }] },
        { matcher: "(Read|Write)", hooks: [{ type: "command", command: "echo files" }] },
      ],
    },
    dropped: [{ kind: "group", event: "PreToolUse", matcher: "[", cond: "regex" }],
    mismatched: [],
    ifPredicates: new Map(),
    declaresModule: false,
  });
});
