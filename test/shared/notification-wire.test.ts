import assert from "node:assert/strict";
import test from "node:test";

import { Compile } from "typebox/compile";

import { NOTIFICATION_PAYLOAD_SCHEMA } from "../../extensions/pi-claude-marketplace/shared/notification-wire.ts";

function internalErrorPayload(): Record<string, unknown> {
  return {
    schemaVersion: 1,
    kind: "internal-error",
    origin: { kind: "command", commandId: "plugin update", invocationId: "run-a" },
    severity: "error",
    needsReload: false,
    summary: "Command failed unexpectedly.",
    cause: { causeChain: ["failed"], truncated: false },
  };
}

test("accepts a complete command internal-error payload", () => {
  // arrange
  const validator = Compile(NOTIFICATION_PAYLOAD_SCHEMA);

  // act
  const valid = validator.Check(internalErrorPayload());

  // assert
  assert.strictEqual(valid, true);
});

for (const { title, fields } of [
  { title: "load origin", fields: { origin: { kind: "load" } } },
  { title: "hook origin", fields: { origin: { kind: "hook" } } },
  { title: "wrong severity", fields: { severity: "warning" } },
  { title: "null cause", fields: { cause: null } },
  { title: "live stack", fields: { stack: "private" } },
  { title: "nonboolean reload", fields: { needsReload: "false" } },
]) {
  test(`rejects internal-error with ${title}`, () => {
    // arrange
    const validator = Compile(NOTIFICATION_PAYLOAD_SCHEMA);
    const payload = { ...internalErrorPayload(), ...fields };

    // act
    const valid = validator.Check(payload);

    // assert
    assert.strictEqual(valid, false);
  });
}

for (const field of ["cause", "summary", "needsReload", "severity", "origin"]) {
  test(`rejects internal-error without ${field}`, () => {
    // arrange
    const validator = Compile(NOTIFICATION_PAYLOAD_SCHEMA);
    const { [field]: _omitted, ...payload } = internalErrorPayload();

    // act
    const valid = validator.Check(payload);

    // assert
    assert.strictEqual(valid, false);
  });
}

/** A valid failed row carrying every optional row field once. */
function failedRow(): Record<string, unknown> {
  return {
    status: "failed",
    name: "alpha",
    id: "alpha@mp",
    reasons: ["lock held", "requires pi-subagents"],
    version: "1.0.0",
    scope: "project",
    displayName: "Alpha",
    description: "Alpha.",
    partial: true,
    hint: "partial-install",
    cause: { causeChain: ["boom"], truncated: false },
    leaks: ["leak"],
    rollbackPartial: [{ phase: "skills", cause: { causeChain: ["undo"], truncated: true } }],
    clone: {
      note: "via-ssh",
      url: "git@github.com:acme/ghp.git",
      retries: ["https://github.com/acme/ghp.git"],
    },
  };
}

/** A valid cascade payload whose first row is `row`, exercising every optional field. */
function cascadePayloadWith(row: Record<string, unknown>): Record<string, unknown> {
  return {
    schemaVersion: 1,
    origin: { kind: "command", commandId: "plugin", invocationId: "test-run" },
    kind: "cascade",
    severity: "error",
    summary: "A plugin operation has failed.",
    needsReload: true,
    tally: { label: "Plugin install", failures: 1, warnings: 0, success: { count: 2, verb: "ok" } },
    noOp: true,
    needsApply: true,
    marketplaces: [
      {
        name: "mp",
        scope: "user",
        status: "failed",
        details: { autoupdate: true, lastUpdatedAt: "2026-10-03T00:00:00.000Z" },
        reasons: ["lock held"],
        clone: { note: "ssh-not-configured", url: "https://github.com/acme/mp.git" },
        plugins: [
          row,
          {
            status: "updated",
            name: "bravo",
            id: "bravo@mp",
            reasons: [],
            from: "1.0.0",
            to: "2.0.0",
          },
        ],
      },
    ],
    advisories: ["advice"],
    retainedWorkflows: [{ name: "wf", envelopeCount: 0 }],
    unsetOptions: { count: 2, required: 1 },
  };
}

const [CASCADE_MEMBER, RECONCILE_APPLIED_MEMBER] = NOTIFICATION_PAYLOAD_SCHEMA.anyOf;

/**
 * The keyword and location of each leaf error of one union member. The union
 * reports every member's errors, so each case reads the member its kind names.
 */
function leafErrors(
  member: (typeof NOTIFICATION_PAYLOAD_SCHEMA.anyOf)[number],
  payload: unknown,
): { keyword: string; instancePath: string }[] {
  const validator = Compile(member);
  return [...validator.Errors(payload)]
    .filter((error) => error.keyword !== "anyOf")
    .map((error) => ({ keyword: error.keyword, instancePath: error.instancePath }));
}

test("accepts a cascade payload that carries every optional field", () => {
  // arrange
  const validator = Compile(NOTIFICATION_PAYLOAD_SCHEMA);
  const payload = cascadePayloadWith(failedRow());

  // act
  const valid = validator.Check(payload);

  // assert
  assert.strictEqual(valid, true, JSON.stringify([...validator.Errors(payload)]));
});

for (const fields of [
  { leftOutEntries: 0 },
  { owner: { email: "a@example.org" } },
  { owner: { name: "Team", email: "a@example.org", url: "https://example.org/", extra: true } },
]) {
  test("rejects marketplace info with " + JSON.stringify(fields), () => {
    // arrange
    const validator = Compile(NOTIFICATION_PAYLOAD_SCHEMA);
    const payload = {
      schemaVersion: 1,
      origin: { kind: "command", commandId: "marketplace info", invocationId: "run-a" },
      kind: "marketplace-info",
      severity: "info",
      needsReload: false,
      name: "tools",
      scope: "user",
      details: { autoupdate: false },
      source: { sourceKind: "path", absPath: "/tools" },
      owner: { name: "Team" },
      leftOutEntries: 1,
    };

    // act
    const valid = validator.Check({ ...payload, ...fields });

    // assert
    assert.equal(validator.Check(payload), true);
    assert.equal(valid, false);
  });
}

for (const { title, unsetOptions, errors } of [
  {
    title: "a third member",
    unsetOptions: { count: 2, required: 1, optional: 1 },
    errors: [
      { keyword: "boolean", instancePath: "/unsetOptions/optional" },
      { keyword: "additionalProperties", instancePath: "/unsetOptions" },
    ],
  },
  {
    title: "a negative number",
    unsetOptions: { count: 2, required: -1 },
    errors: [{ keyword: "minimum", instancePath: "/unsetOptions/required" }],
  },
  {
    title: "one number only",
    unsetOptions: { count: 2 },
    errors: [{ keyword: "required", instancePath: "/unsetOptions" }],
  },
]) {
  test(`D-PO3-02: rejects a count of unset options with ${title}`, () => {
    // arrange
    const payload = { ...cascadePayloadWith(failedRow()), unsetOptions };

    // act
    const found = leafErrors(CASCADE_MEMBER, payload);

    // assert
    assert.deepStrictEqual(found, errors);
  });
}

for (const { note, url } of [
  { note: "via-ssh", url: "git@github.com:acme/ghp.git" },
  { note: "via-https", url: "https://github.com/acme/ghp.git" },
  { note: "via-http", url: "http://github.com/acme/ghp.git" },
  { note: "ssh-not-configured", url: "https://github.com/acme/ghp.git" },
]) {
  test(`D-SG-22, IN-A-02: accepts a clone note of kind ${note}, with or without the plugin it names`, () => {
    // arrange
    const payload = cascadePayloadWith({ ...failedRow(), clone: { note, url } });
    const labelled = cascadePayloadWith({ ...failedRow(), clone: { note, url, plugin: "dep@mp" } });

    // act
    const errors = leafErrors(CASCADE_MEMBER, payload);
    const labelledErrors = leafErrors(CASCADE_MEMBER, labelled);

    // assert
    assert.deepStrictEqual(errors, []);
    assert.deepStrictEqual(labelledErrors, []);
  });
}

const ROW = "/marketplaces/0/plugins/0";

for (const { title, mutate, expectedErrors } of [
  {
    title: "rejects a component move without a destination",
    mutate: (row: Record<string, unknown>): void => {
      row.componentNames = { from: "old" };
    },
    expectedErrors: [{ keyword: "required", instancePath: `${ROW}/componentNames` }],
  },
  {
    title: "rejects an unknown plugin status",
    mutate: (row: Record<string, unknown>, _payload: Record<string, unknown>): void => {
      row.status = "nope";
    },
    expectedErrors: [{ keyword: "enum", instancePath: `${ROW}/status` }],
  },
  {
    title: "rejects an unknown reason token",
    mutate: (row: Record<string, unknown>, _payload: Record<string, unknown>): void => {
      row.reasons = ["lock held", "nope"];
    },
    expectedErrors: [{ keyword: "enum", instancePath: `${ROW}/reasons/1` }],
  },
  {
    title: "rejects a null scope",
    mutate: (row: Record<string, unknown>, _payload: Record<string, unknown>): void => {
      row.scope = null;
    },
    expectedErrors: [{ keyword: "enum", instancePath: `${ROW}/scope` }],
  },
  {
    title: "rejects a row property the schema does not declare",
    mutate: (row: Record<string, unknown>, _payload: Record<string, unknown>): void => {
      row.missingPolicy = true;
    },
    expectedErrors: [
      { keyword: "boolean", instancePath: `${ROW}/missingPolicy` },
      { keyword: "additionalProperties", instancePath: ROW },
    ],
  },
  {
    title: "rejects a row without reasons",
    mutate: (row: Record<string, unknown>, _payload: Record<string, unknown>): void => {
      delete row.reasons;
    },
    expectedErrors: [{ keyword: "required", instancePath: ROW }],
  },
  {
    title: "D-SG-22: rejects a clone note kind outside the closed set",
    mutate: (row: Record<string, unknown>, _payload: Record<string, unknown>): void => {
      row.clone = { note: "via-git", url: "https://github.com/acme/ghp.git" };
    },
    expectedErrors: [{ keyword: "enum", instancePath: `${ROW}/clone/note` }],
  },
  {
    title: "D-SG-22: rejects a clone retry that is not a URL string",
    mutate: (row: Record<string, unknown>, _payload: Record<string, unknown>): void => {
      row.clone = { note: "via-https", url: "https://github.com/acme/ghp.git", retries: [1] };
    },
    expectedErrors: [{ keyword: "type", instancePath: `${ROW}/clone/retries/0` }],
  },
  {
    title: "D-SG-22: rejects a clone note whose plugin is not a string",
    mutate: (row: Record<string, unknown>, _payload: Record<string, unknown>): void => {
      row.clone = { note: "via-https", url: "https://github.com/acme/dep.git", plugin: 1 };
    },
    expectedErrors: [{ keyword: "type", instancePath: `${ROW}/clone/plugin` }],
  },
  {
    title: "D-SG-22: rejects a clone note without its URL",
    mutate: (row: Record<string, unknown>, _payload: Record<string, unknown>): void => {
      row.clone = { note: "via-ssh" };
    },
    expectedErrors: [{ keyword: "required", instancePath: `${ROW}/clone` }],
  },
  {
    title: "D-SG-22: rejects a clone property the schema does not declare",
    mutate: (_row: Record<string, unknown>, payload: Record<string, unknown>): void => {
      payload.marketplaces = [
        {
          name: "mp",
          scope: "user",
          plugins: [],
          clone: { note: "via-ssh", url: "git@github.com:acme/mp.git", transport: "ssh" },
        },
      ];
    },
    expectedErrors: [
      { keyword: "boolean", instancePath: "/marketplaces/0/clone/transport" },
      { keyword: "additionalProperties", instancePath: "/marketplaces/0/clone" },
    ],
  },
  {
    title: "rejects schemaVersion 2",
    mutate: (_row: Record<string, unknown>, payload: Record<string, unknown>): void => {
      payload.schemaVersion = 2;
    },
    expectedErrors: [{ keyword: "const", instancePath: "/schemaVersion" }],
  },
  {
    title: "rejects a fractional failure count",
    mutate: (_row: Record<string, unknown>, payload: Record<string, unknown>): void => {
      payload.tally = { label: "Plugin install", failures: 1.5, warnings: 0 };
    },
    expectedErrors: [{ keyword: "type", instancePath: "/tally/failures" }],
  },
  {
    title: "rejects noOp false",
    mutate: (_row: Record<string, unknown>, payload: Record<string, unknown>): void => {
      payload.noOp = false;
    },
    expectedErrors: [{ keyword: "const", instancePath: "/noOp" }],
  },
]) {
  test(title, () => {
    // arrange
    const row = failedRow();
    const payload = cascadePayloadWith(row);
    mutate(row, payload);

    // act
    const errors = leafErrors(CASCADE_MEMBER, payload);
    const valid = Compile(NOTIFICATION_PAYLOAD_SCHEMA).Check(payload);

    // assert
    assert.deepStrictEqual(errors, expectedErrors);
    assert.strictEqual(valid, false);
  });
}

/** A valid reconcile-applied payload carrying every field its member declares. */
function reconcileAppliedPayload(): Record<string, unknown> {
  return {
    schemaVersion: 1,
    origin: { kind: "command", commandId: "plugin", invocationId: "test-run" },
    kind: "reconcile-applied-cascade",
    severity: "warning",
    summary: "Heads up.",
    needsReload: false,
    tally: { label: "Reconcile", failures: 0, warnings: 1 },
    marketplaces: [{ name: "mp", scope: "user", plugins: [failedRow()] }],
  };
}

test("accepts a reconcile-applied payload that carries every field its member declares", () => {
  // arrange
  const validator = Compile(NOTIFICATION_PAYLOAD_SCHEMA);
  const payload = reconcileAppliedPayload();

  // act
  const valid = validator.Check(payload);

  // assert
  assert.strictEqual(valid, true, JSON.stringify([...validator.Errors(payload)]));
});

/** A valid plugin-search payload with one match and one failed catalog. */
function pluginSearchPayload(row: Record<string, unknown>): Record<string, unknown> {
  return {
    schemaVersion: 1,
    origin: { kind: "command", commandId: "plugin search", invocationId: "test-run" },
    kind: "plugin-search",
    severity: "error",
    summary: "A marketplace operation has failed.",
    needsReload: false,
    tally: {
      label: "Plugin search",
      failures: 1,
      warnings: 0,
      success: { count: 1, verb: "matched" },
    },
    plugins: [row],
    marketplaces: [{ name: "broken", scope: "user", status: "failed", plugins: [] }],
  };
}

const SEARCH_ROW_FIELDS = {
  status: "available",
  name: "alpha",
  id: "alpha@official",
  reasons: [],
  description: "Alpha tools",
  marketplace: "official",
  scope: "project",
};

for (const { title, row, expectedValid } of [
  {
    title: "accepts a plugin-search payload with a full search row",
    row: SEARCH_ROW_FIELDS,
    expectedValid: true,
  },
  {
    title: "SROW-04: rejects a search row without scope",
    row: Object.fromEntries(Object.entries(SEARCH_ROW_FIELDS).filter(([key]) => key !== "scope")),
    expectedValid: false,
  },
  {
    title: "SROW-04: rejects a search row without marketplace",
    row: Object.fromEntries(
      Object.entries(SEARCH_ROW_FIELDS).filter(([key]) => key !== "marketplace"),
    ),
    expectedValid: false,
  },
  {
    title: "SROW-04: rejects a search row with a field the schema does not declare",
    row: { ...SEARCH_ROW_FIELDS, rank: 1 },
    expectedValid: false,
  },
]) {
  test(title, () => {
    // arrange
    const validator = Compile(NOTIFICATION_PAYLOAD_SCHEMA);

    // act
    const valid = validator.Check(pluginSearchPayload(row));

    // assert
    assert.strictEqual(valid, expectedValid);
  });
}

for (const { title, omitted, expectedValid } of [
  {
    title: "SRCH-09: accepts a plugin-search payload with an omitted count",
    omitted: 37,
    expectedValid: true,
  },
  { title: "SRCH-09: rejects an omitted count of 0", omitted: 0, expectedValid: false },
  {
    title: "SRCH-09: rejects an omitted count that is not whole",
    omitted: 1.5,
    expectedValid: false,
  },
  {
    title: "SRCH-09: rejects an omitted count written as a string",
    omitted: "3",
    expectedValid: false,
  },
]) {
  test(title, () => {
    // arrange
    const payload = { ...pluginSearchPayload(SEARCH_ROW_FIELDS), omitted };

    // act
    const valid = Compile(NOTIFICATION_PAYLOAD_SCHEMA).Check(payload);

    // assert
    assert.strictEqual(valid, expectedValid);
  });
}

test("rejects a plugin-search payload with a field the schema does not declare", () => {
  // arrange
  const payload = { ...pluginSearchPayload(SEARCH_ROW_FIELDS), noOp: true };

  // act
  const valid = Compile(NOTIFICATION_PAYLOAD_SCHEMA).Check(payload);

  // assert
  assert.strictEqual(valid, false);
});

test("rejects noOp on a reconcile-applied payload", () => {
  // arrange
  const payload = { ...reconcileAppliedPayload(), noOp: true };

  // act
  const errors = leafErrors(RECONCILE_APPLIED_MEMBER, payload);
  const valid = Compile(NOTIFICATION_PAYLOAD_SCHEMA).Check(payload);

  // assert
  assert.deepStrictEqual(errors, [
    { keyword: "boolean", instancePath: "/noOp" },
    { keyword: "additionalProperties", instancePath: "" },
  ]);
  assert.strictEqual(valid, false);
});

test("APL-04 / D-14: rejects needsApply false on a cascade payload", () => {
  // arrange
  const payload = { ...cascadePayloadWith(failedRow()), needsApply: false };

  // act
  const errors = leafErrors(CASCADE_MEMBER, payload);
  const valid = Compile(NOTIFICATION_PAYLOAD_SCHEMA).Check(payload);

  // assert
  assert.deepStrictEqual(errors, [{ keyword: "const", instancePath: "/needsApply" }]);
  assert.strictEqual(valid, false);
});

test("APL-04 / D-14: rejects needsApply on a reconcile-applied payload", () => {
  // arrange
  const payload = { ...reconcileAppliedPayload(), needsApply: true };

  // act
  const errors = leafErrors(RECONCILE_APPLIED_MEMBER, payload);
  const valid = Compile(NOTIFICATION_PAYLOAD_SCHEMA).Check(payload);

  // assert
  assert.deepStrictEqual(errors, [
    { keyword: "boolean", instancePath: "/needsApply" },
    { keyword: "additionalProperties", instancePath: "" },
  ]);
  assert.strictEqual(valid, false);
});

const ASYNC_REWAKE_SUMMARY_MEMBER = NOTIFICATION_PAYLOAD_SCHEMA.anyOf[16];

function diagnosticPayload(): Record<string, unknown> {
  return {
    schemaVersion: 1,
    origin: { kind: "command", commandId: "plugin", invocationId: "test-run" },
    kind: "diagnostic",
    severity: "warning",
    needsReload: false,
    header: "Plugin diagnostics",
    lines: ["official:formatter: hooks.json is not valid JSON"],
  };
}

for (const origin of [
  { kind: "command", commandId: "plugin list", invocationId: "run-a" },
  { kind: "load" },
  { kind: "hook" },
]) {
  test(`accepts exact ${origin.kind} origin on raw and structured payloads`, () => {
    // arrange
    const validator = Compile(NOTIFICATION_PAYLOAD_SCHEMA);

    // act
    const accepted = [
      validator.Check({ ...cascadePayloadWith(failedRow()), origin }),
      validator.Check({ ...diagnosticPayload(), origin }),
    ];

    // assert
    assert.deepStrictEqual(accepted, [true, true]);
  });
}

for (const { title, origin } of [
  { title: "null origin", origin: null },
  { title: "absent command ID", origin: { kind: "command", invocationId: "run-a" } },
  { title: "absent invocation ID", origin: { kind: "command", commandId: "plugin list" } },
  { title: "empty command ID", origin: { kind: "command", commandId: "", invocationId: "run-a" } },
  {
    title: "empty invocation ID",
    origin: { kind: "command", commandId: "plugin list", invocationId: "" },
  },
  { title: "null command ID", origin: { kind: "command", commandId: null, invocationId: "run-a" } },
  {
    title: "null invocation ID",
    origin: { kind: "command", commandId: "plugin list", invocationId: null },
  },
  {
    title: "alias",
    origin: { kind: "command", commandId: "plugin list", invocationId: "run-a", alias: "ls" },
  },
  {
    title: "load command fields",
    origin: { kind: "load", commandId: "plugin list", invocationId: "run-a" },
  },
  {
    title: "hook command fields",
    origin: { kind: "hook", commandId: "plugin list", invocationId: "run-a" },
  },
  { title: "unknown root", origin: { kind: "tool" } },
]) {
  test(`rejects ${title} on raw and structured payloads`, () => {
    // arrange
    const validator = Compile(NOTIFICATION_PAYLOAD_SCHEMA);

    // act
    const accepted = [
      validator.Check({ ...cascadePayloadWith(failedRow()), origin }),
      validator.Check({ ...diagnosticPayload(), origin }),
    ];

    // assert
    assert.deepStrictEqual(accepted, [false, false]);
  });
}

test("rejects missing origin on raw and structured payloads", () => {
  // arrange
  const validator = Compile(NOTIFICATION_PAYLOAD_SCHEMA);
  const { origin: _cascadeOrigin, ...cascade } = cascadePayloadWith(failedRow());
  const { origin: _rawOrigin, ...raw } = diagnosticPayload();

  // act
  const accepted = [validator.Check(cascade), validator.Check(raw)];

  // assert
  assert.deepStrictEqual(accepted, [false, false]);
});

test("rejects an async-rewake-summary payload that carries summary", () => {
  // arrange
  const payload = {
    schemaVersion: 1,
    origin: { kind: "command", commandId: "plugin", invocationId: "test-run" },
    kind: "async-rewake-summary",
    severity: "info",
    needsReload: false,
    text: "rewoke",
    summary: "rewoke",
  };

  // act
  const errors = leafErrors(ASYNC_REWAKE_SUMMARY_MEMBER, payload);
  const valid = Compile(NOTIFICATION_PAYLOAD_SCHEMA).Check(payload);

  // assert
  assert.deepStrictEqual(errors, [
    { keyword: "boolean", instancePath: "/summary" },
    { keyword: "additionalProperties", instancePath: "" },
  ]);
  assert.strictEqual(valid, false);
});

const HOOK_NOTICE_MEMBER = NOTIFICATION_PAYLOAD_SCHEMA.anyOf[22];

function hookNoticePayload(): Record<string, unknown> {
  return {
    schemaVersion: 1,
    origin: { kind: "hook" },
    kind: "hook-notice",
    severity: "info",
    needsReload: false,
    text: "UserPromptSubmit says: remember the tests",
  };
}

test("D-CF5-14: accepts a hook-origin hook-notice payload", () => {
  // arrange
  const payload = hookNoticePayload();

  // act
  const errors = leafErrors(HOOK_NOTICE_MEMBER, payload);
  const valid = Compile(NOTIFICATION_PAYLOAD_SCHEMA).Check(payload);

  // assert
  assert.deepStrictEqual(errors, []);
  assert.strictEqual(valid, true);
});

test("D-CF5-14: rejects a hook-notice payload that carries summary in place of text", () => {
  // arrange
  const { text, ...rest } = hookNoticePayload();
  const payload = { ...rest, summary: text };

  // act
  const errors = leafErrors(HOOK_NOTICE_MEMBER, payload);
  const valid = Compile(NOTIFICATION_PAYLOAD_SCHEMA).Check(payload);

  // assert
  assert.deepStrictEqual(errors, [
    { keyword: "required", instancePath: "" },
    { keyword: "boolean", instancePath: "/summary" },
    { keyword: "additionalProperties", instancePath: "" },
  ]);
  assert.strictEqual(valid, false);
});

const RELOAD_STARTED_MEMBER = NOTIFICATION_PAYLOAD_SCHEMA.anyOf[23];

function reloadStartedPayload(): Record<string, unknown> {
  return {
    schemaVersion: 1,
    origin: { kind: "command", commandId: "plugin reload", invocationId: "reload-run" },
    kind: "reload-started",
    severity: "info",
    needsReload: false,
  };
}

test("RELOADCMD-D1: accepts a command-origin reload-started payload", () => {
  // arrange
  const payload = reloadStartedPayload();

  // act
  const errors = leafErrors(RELOAD_STARTED_MEMBER, payload);
  const valid = Compile(NOTIFICATION_PAYLOAD_SCHEMA).Check(payload);

  // assert
  assert.deepStrictEqual(errors, []);
  assert.strictEqual(valid, true);
});

test("RELOADCMD-D1: rejects a reload-started payload that carries a field beyond the envelope", () => {
  // arrange
  const payload = { ...reloadStartedPayload(), plugins: 1 };

  // act
  const errors = leafErrors(RELOAD_STARTED_MEMBER, payload);
  const valid = Compile(NOTIFICATION_PAYLOAD_SCHEMA).Check(payload);

  // assert
  assert.deepStrictEqual(errors, [
    { keyword: "boolean", instancePath: "/plugins" },
    { keyword: "additionalProperties", instancePath: "" },
  ]);
  assert.strictEqual(valid, false);
});

const STATE_GENERATION_SKIPPED_MEMBER = NOTIFICATION_PAYLOAD_SCHEMA.anyOf[24];

function stateGenerationSkippedPayload(): Record<string, unknown> {
  return {
    schemaVersion: 1,
    origin: { kind: "load" },
    kind: "state-generation-skipped",
    severity: "warning",
    needsReload: false,
    scope: "project",
    found: "3",
  };
}

test("GEN-02: accepts a load-origin state-generation-skipped payload", () => {
  // arrange
  const payload = stateGenerationSkippedPayload();

  // act
  const errors = leafErrors(STATE_GENERATION_SKIPPED_MEMBER, payload);
  const valid = Compile(NOTIFICATION_PAYLOAD_SCHEMA).Check(payload);

  // assert
  assert.deepStrictEqual(errors, []);
  assert.strictEqual(valid, true);
});

test("GEN-02: rejects a state-generation-skipped payload with an empty found value", () => {
  // arrange
  const payload = { ...stateGenerationSkippedPayload(), found: "" };

  // act
  const errors = leafErrors(STATE_GENERATION_SKIPPED_MEMBER, payload);
  const valid = Compile(NOTIFICATION_PAYLOAD_SCHEMA).Check(payload);

  // assert
  assert.deepStrictEqual(errors, [{ keyword: "minLength", instancePath: "/found" }]);
  assert.strictEqual(valid, false);
});

const STATE_GENERATION_REFUSED_MEMBER = NOTIFICATION_PAYLOAD_SCHEMA.anyOf[25];

function stateGenerationRefusedPayload(): Record<string, unknown> {
  return {
    schemaVersion: 1,
    origin: { kind: "command", commandId: "plugin install", invocationId: "install-run" },
    kind: "state-generation-refused",
    severity: "error",
    needsReload: false,
    scope: "user",
    found: "none",
  };
}

test("GEN-03: accepts a command-origin state-generation-refused payload", () => {
  // arrange
  const payload = stateGenerationRefusedPayload();

  // act
  const errors = leafErrors(STATE_GENERATION_REFUSED_MEMBER, payload);
  const valid = Compile(NOTIFICATION_PAYLOAD_SCHEMA).Check(payload);

  // assert
  assert.deepStrictEqual(errors, []);
  assert.strictEqual(valid, true);
});

test("GEN-03: rejects a state-generation-refused payload that carries a reason", () => {
  // arrange
  const payload = { ...stateGenerationRefusedPayload(), reason: "unreadable" };

  // act
  const errors = leafErrors(STATE_GENERATION_REFUSED_MEMBER, payload);
  const valid = Compile(NOTIFICATION_PAYLOAD_SCHEMA).Check(payload);

  // assert
  assert.deepStrictEqual(errors, [
    { keyword: "boolean", instancePath: "/reason" },
    { keyword: "additionalProperties", instancePath: "" },
  ]);
  assert.strictEqual(valid, false);
});

const FORK_RESULT_MEMBER = NOTIFICATION_PAYLOAD_SCHEMA.anyOf[26];

function forkResultPayload(): Record<string, unknown> {
  return {
    schemaVersion: 1,
    origin: { kind: "command", commandId: "skill", invocationId: "skill-run" },
    kind: "fork-result",
    severity: "info",
    needsReload: false,
    name: "/skill:demo-fork",
    text: "Done.",
  };
}

test("FMRUN-04: accepts a command-origin fork-result payload", () => {
  // arrange
  const payload = forkResultPayload();

  // act
  const errors = leafErrors(FORK_RESULT_MEMBER, payload);
  const valid = Compile(NOTIFICATION_PAYLOAD_SCHEMA).Check(payload);

  // assert
  assert.deepStrictEqual(errors, []);
  assert.strictEqual(valid, true);
});

test("FMRUN-04: rejects a fork-result payload without the typed token", () => {
  // arrange
  const { name: _name, ...payload } = forkResultPayload();

  // act
  const errors = leafErrors(FORK_RESULT_MEMBER, payload);
  const valid = Compile(NOTIFICATION_PAYLOAD_SCHEMA).Check(payload);

  // assert
  assert.deepStrictEqual(errors, [{ keyword: "required", instancePath: "" }]);
  assert.strictEqual(valid, false);
});

const SCOPE_ROOTS_REFUSED_MEMBER = NOTIFICATION_PAYLOAD_SCHEMA.anyOf[27];

function scopeRootsRefusedPayload(): Record<string, unknown> {
  return {
    schemaVersion: 1,
    origin: { kind: "command", commandId: "plugin install", invocationId: "install-run" },
    kind: "scope-roots-refused",
    severity: "error",
    needsReload: false,
    relation: "shared",
  };
}

for (const relation of ["shared", "uncertain"]) {
  test(`ISO-03: accepts a command-origin scope-roots-refused payload with relation ${relation}`, () => {
    // arrange
    const payload = { ...scopeRootsRefusedPayload(), relation };

    // act
    const errors = leafErrors(SCOPE_ROOTS_REFUSED_MEMBER, payload);
    const valid = Compile(NOTIFICATION_PAYLOAD_SCHEMA).Check(payload);

    // assert
    assert.deepStrictEqual(errors, []);
    assert.strictEqual(valid, true);
  });
}

test("ISO-03: rejects a scope-roots-refused payload with a third relation", () => {
  // arrange
  const payload = { ...scopeRootsRefusedPayload(), relation: "distinct" };

  // act
  const valid = Compile(NOTIFICATION_PAYLOAD_SCHEMA).Check(payload);

  // assert
  assert.strictEqual(valid, false);
});

test("ISO-03 / D-SI-01: rejects a scope-roots-refused payload that carries a path", () => {
  // arrange
  const payload = { ...scopeRootsRefusedPayload(), path: "/home/user/project/.pi" };

  // act
  const errors = leafErrors(SCOPE_ROOTS_REFUSED_MEMBER, payload);
  const valid = Compile(NOTIFICATION_PAYLOAD_SCHEMA).Check(payload);

  // assert
  assert.deepStrictEqual(errors, [
    { keyword: "boolean", instancePath: "/path" },
    { keyword: "additionalProperties", instancePath: "" },
  ]);
  assert.strictEqual(valid, false);
});

const SCOPE_ROOTS_SHARED_MEMBER = NOTIFICATION_PAYLOAD_SCHEMA.anyOf[28];

function scopeRootsSharedPayload(): Record<string, unknown> {
  return {
    schemaVersion: 1,
    origin: { kind: "load" },
    kind: "scope-roots-shared",
    severity: "warning",
    needsReload: false,
    relation: "uncertain",
  };
}

test("ISO-01: accepts a load-origin scope-roots-shared payload", () => {
  // arrange
  const payload = scopeRootsSharedPayload();

  // act
  const errors = leafErrors(SCOPE_ROOTS_SHARED_MEMBER, payload);
  const valid = Compile(NOTIFICATION_PAYLOAD_SCHEMA).Check(payload);

  // assert
  assert.deepStrictEqual(errors, []);
  assert.strictEqual(valid, true);
});

test("ISO-01: rejects a scope-roots-shared payload without a relation", () => {
  // arrange
  const { relation: _relation, ...payload } = scopeRootsSharedPayload();

  // act
  const valid = Compile(NOTIFICATION_PAYLOAD_SCHEMA).Check(payload);

  // assert
  assert.strictEqual(valid, false);
});

const WORKFLOW_FOLDER_SHARED_MEMBER = NOTIFICATION_PAYLOAD_SCHEMA.anyOf[29];

function workflowFolderSharedPayload(): Record<string, unknown> {
  return {
    schemaVersion: 1,
    origin: { kind: "load" },
    kind: "workflow-folder-shared",
    severity: "warning",
    needsReload: false,
    relation: "shared",
    plugins: ["a@m", "b@m"],
  };
}

test("WISO-05: accepts a load-origin workflow-folder-shared payload", () => {
  // arrange
  const payload = workflowFolderSharedPayload();

  // act
  const errors = leafErrors(WORKFLOW_FOLDER_SHARED_MEMBER, payload);
  const valid = Compile(NOTIFICATION_PAYLOAD_SCHEMA).Check(payload);

  // assert
  assert.deepStrictEqual(errors, []);
  assert.strictEqual(valid, true);
});

for (const { title, payload } of [
  {
    title: "without plugins",
    payload: (({ plugins: _plugins, ...rest }) => rest)(workflowFolderSharedPayload()),
  },
  {
    title: "with a third relation",
    payload: { ...workflowFolderSharedPayload(), relation: "distinct" },
  },
  {
    title: "with a path",
    payload: { ...workflowFolderSharedPayload(), path: "/home/user/.pi/workflows" },
  },
]) {
  test(`WISO-05 / D-SI-02: rejects a workflow-folder-shared payload ${title}`, () => {
    // act
    const valid = Compile(NOTIFICATION_PAYLOAD_SCHEMA).Check(payload);

    // assert
    assert.strictEqual(valid, false);
  });
}

function mcpConfigNoticesPayload(notices: readonly unknown[]): Record<string, unknown> {
  return {
    schemaVersion: 1,
    origin: { kind: "load" },
    kind: "mcp-config-notices",
    severity: "warning",
    needsReload: false,
    notices,
  };
}

for (const { title, notices, expectedValid } of [
  {
    title: "accepts an mcp-config-notices payload with one notice",
    notices: [{ kind: "left-unchanged", scope: "user", file: "mcp.json" }],
    expectedValid: true,
  },
  {
    title: "rejects an mcp-config-notices payload with no notice",
    notices: [],
    expectedValid: false,
  },
  {
    title: "accepts an option-blocked notice with its keys and reason (D-PG10-21)",
    notices: [
      {
        kind: "option-blocked",
        scope: "user",
        file: "mcp-adapter.json",
        plugin: "p",
        server: "s",
        marketplace: "mp",
        names: ["token"],
        reason: "unset",
      },
    ],
    expectedValid: true,
  },
  {
    title:
      "accepts an option-blocked notice with the keys that the plugin does not declare (D-PO1-07)",
    notices: [
      {
        kind: "option-blocked",
        scope: "user",
        file: "mcp-adapter.json",
        plugin: "p",
        server: "s",
        marketplace: "mp",
        names: ["token", "extra"],
        reason: "unset",
        undeclared: ["extra"],
      },
    ],
    expectedValid: true,
  },
  {
    title: "rejects an option-blocked notice with a reason that no server has (D-PO5-01)",
    notices: [
      {
        kind: "option-blocked",
        scope: "user",
        file: "mcp-adapter.json",
        plugin: "p",
        server: "s",
        marketplace: "mp",
        names: ["token"],
        reason: "secret",
      },
    ],
    expectedValid: false,
  },
  {
    title: "rejects an option-blocked notice with a member that tells sensitive keys (D-PO4-04)",
    notices: [
      {
        kind: "option-blocked",
        scope: "user",
        file: "mcp-adapter.json",
        plugin: "p",
        server: "s",
        marketplace: "mp",
        names: ["token"],
        reason: "unset",
        sensitive: ["token"],
      },
    ],
    expectedValid: false,
  },
  {
    title: "accepts an option-blocked notice with the unreadable reason (D-PO1-05)",
    notices: [
      {
        kind: "option-blocked",
        scope: "user",
        file: "mcp-adapter.json",
        plugin: "p",
        server: "s",
        marketplace: "mp",
        names: ["count"],
        reason: "unreadable",
      },
    ],
    expectedValid: true,
  },
  {
    title: "accepts an option-blocked notice with the refused reason (D-PO1-05)",
    notices: [
      {
        kind: "option-blocked",
        scope: "user",
        file: "mcp-adapter.json",
        plugin: "p",
        server: "s",
        marketplace: "mp",
        names: ["count"],
        reason: "refused",
      },
    ],
    expectedValid: true,
  },
  {
    title: "accepts an option-blocked notice with the too-long reason (D-PO1-05)",
    notices: [
      {
        kind: "option-blocked",
        scope: "user",
        file: "mcp-adapter.json",
        plugin: "p",
        server: "s",
        marketplace: "mp",
        names: ["note"],
        reason: "too-long",
      },
    ],
    expectedValid: true,
  },
  {
    title: "accepts an option-blocked notice with the home-path reason (D-PG10-11)",
    notices: [
      {
        kind: "option-blocked",
        scope: "user",
        file: "mcp-adapter.json",
        plugin: "p",
        server: "s",
        marketplace: "mp",
        names: ["tool"],
        reason: "home-path",
      },
    ],
    expectedValid: true,
  },
  {
    title: "rejects an option-blocked notice with a reason outside its closed set (D-PG10-21)",
    notices: [
      {
        kind: "option-blocked",
        scope: "user",
        file: "mcp-adapter.json",
        plugin: "p",
        server: "s",
        marketplace: "mp",
        names: ["token"],
        reason: "not-https",
      },
    ],
    expectedValid: false,
  },
  {
    title: "rejects an option-blocked notice with no keys (D-PG10-21)",
    notices: [
      {
        kind: "option-blocked",
        scope: "user",
        file: "mcp-adapter.json",
        plugin: "p",
        server: "s",
        marketplace: "mp",
        reason: "unset",
      },
    ],
    expectedValid: false,
  },
  {
    title: "accepts an entry-fields-dropped notice (D-PO5-03)",
    notices: [
      {
        kind: "entry-fields-dropped",
        scope: "user",
        plugin: "p",
        server: "s",
        file: "mcp-adapter.json",
        fields: ["caFile"],
      },
    ],
    expectedValid: true,
  },
  {
    title: "rejects an entry-fields-dropped notice with the value of a field (D-PO5-03)",
    notices: [
      {
        kind: "entry-fields-dropped",
        scope: "user",
        plugin: "p",
        server: "s",
        file: "mcp-adapter.json",
        fields: ["caFile"],
        value: "x",
      },
    ],
    expectedValid: false,
  },
  {
    title: "accepts a server-name-taken notice with the holder installation (D-PO5-03)",
    notices: [
      {
        kind: "server-name-taken",
        scope: "user",
        plugin: "p",
        server: "s",
        holder: "installation",
      },
    ],
    expectedValid: true,
  },
  {
    title: "accepts a server-name-taken notice with the holder user-file (D-PO5-03)",
    notices: [
      {
        kind: "server-name-taken",
        scope: "user",
        plugin: "p",
        server: "s",
        file: "mcp-adapter.json",
        holder: "user-file",
      },
    ],
    expectedValid: true,
  },
  {
    title: "accepts a server-name-taken notice with the holder project-file (D-PO5-03)",
    notices: [
      {
        kind: "server-name-taken",
        scope: "user",
        plugin: "p",
        server: "s",
        file: "mcp-adapter.json",
        holder: "project-file",
      },
    ],
    expectedValid: true,
  },
  {
    title: "accepts a server-name-taken notice with the holder other (D-PO5-03)",
    notices: [
      {
        kind: "server-name-taken",
        scope: "user",
        plugin: "p",
        server: "s",
        holder: "other",
      },
    ],
    expectedValid: true,
  },
  {
    title: "rejects a server-name-taken notice with a holder outside its closed set (D-PO5-03)",
    notices: [
      {
        kind: "server-name-taken",
        scope: "user",
        plugin: "p",
        server: "s",
        file: "mcp-adapter.json",
        holder: "mcp.json",
      },
    ],
    expectedValid: false,
  },
  {
    title: "rejects a server-name-taken notice with no holder (D-PO5-03)",
    notices: [
      {
        kind: "server-name-taken",
        scope: "user",
        plugin: "p",
        server: "s",
        file: "mcp-adapter.json",
      },
    ],
    expectedValid: false,
  },
  {
    title: "rejects a server-name-taken notice with a further member (D-PO5-03)",
    notices: [
      {
        kind: "server-name-taken",
        scope: "user",
        plugin: "p",
        server: "s",
        holder: "other",
        url: "https://h",
      },
    ],
    expectedValid: false,
  },
  {
    title: "accepts an agent-grant-left-out notice (D-PO5-04)",
    notices: [
      {
        kind: "agent-grant-left-out",
        scope: "user",
        plugin: "p",
        server: "s",
        agent: "p:a",
        serverTool: "mcp__s",
        tools: ["echo"],
        starts: true,
      },
    ],
    expectedValid: true,
  },
  {
    title: "rejects an agent-grant-left-out notice with a file (D-PO5-04)",
    notices: [
      {
        kind: "agent-grant-left-out",
        scope: "user",
        plugin: "p",
        server: "s",
        agent: "p:a",
        serverTool: "mcp__s",
        tools: ["echo"],
        starts: true,
        file: "mcp-adapter.json",
      },
    ],
    expectedValid: false,
  },
  {
    title:
      "rejects an agent-grant-left-out notice that does not say if the agent starts (D-PO5-04)",
    notices: [
      {
        kind: "agent-grant-left-out",
        scope: "user",
        plugin: "p",
        server: "s",
        agent: "p:a",
        serverTool: "mcp__s",
        tools: ["echo"],
      },
    ],
    expectedValid: false,
  },
  {
    title: "rejects an agent-grant-left-out notice with a further member (D-PO5-04)",
    notices: [
      {
        kind: "agent-grant-left-out",
        scope: "user",
        plugin: "p",
        server: "s",
        agent: "p:a",
        serverTool: "mcp__s",
        tools: ["echo"],
        starts: true,
        reason: "secret",
      },
    ],
    expectedValid: false,
  },
  {
    title: "accepts an agent-not-updated notice (D-PO5-04)",
    notices: [{ kind: "agent-not-updated", scope: "user", plugin: "p", agent: "p:a" }],
    expectedValid: true,
  },
  {
    title: "rejects an agent-not-updated notice without the agent (D-PO5-04)",
    notices: [{ kind: "agent-not-updated", scope: "user", plugin: "p" }],
    expectedValid: false,
  },
  {
    title: "rejects an agent-not-updated notice with a server (D-PO5-04)",
    notices: [{ kind: "agent-not-updated", scope: "user", plugin: "p", agent: "p:a", server: "s" }],
    expectedValid: false,
  },
  {
    title: "accepts a variables-missing notice with a file",
    notices: [
      {
        kind: "variables-missing",
        scope: "user",
        plugin: "p",
        server: "s",
        file: "mcp-adapter.json",
        names: ["A"],
      },
    ],
    expectedValid: true,
  },
  {
    title:
      "accepts a variables-missing notice with no file, for a server that has no entry (D-PO5-03)",
    notices: [
      {
        kind: "variables-missing",
        scope: "user",
        plugin: "p",
        server: "s",
        names: ["A"],
      },
    ],
    expectedValid: true,
  },
  {
    title: "accepts a credentials-blanked notice with a file",
    notices: [
      {
        kind: "credentials-blanked",
        scope: "user",
        plugin: "p",
        server: "s",
        file: "mcp-adapter.json",
        names: ["A"],
      },
    ],
    expectedValid: true,
  },
  {
    title:
      "accepts a credentials-blanked notice with no file, for a server that has no entry (D-PO5-03)",
    notices: [
      {
        kind: "credentials-blanked",
        scope: "user",
        plugin: "p",
        server: "s",
        names: ["A"],
      },
    ],
    expectedValid: true,
  },
  {
    title: "accepts a tool-rules-unenforced notice with a file",
    notices: [
      {
        kind: "tool-rules-unenforced",
        scope: "user",
        plugin: "p",
        server: "s",
        file: "mcp-adapter.json",
        fields: ["toolPermissions"],
      },
    ],
    expectedValid: true,
  },
  {
    title:
      "accepts a tool-rules-unenforced notice with no file, for a server that has no entry (D-PO5-03)",
    notices: [
      {
        kind: "tool-rules-unenforced",
        scope: "user",
        plugin: "p",
        server: "s",
        fields: ["toolPermissions"],
      },
    ],
    expectedValid: true,
  },
  {
    title:
      "accepts an option-blocked notice with no file, for a server that has no entry (D-PO5-03)",
    notices: [
      {
        kind: "option-blocked",
        scope: "user",
        plugin: "p",
        server: "s",
        marketplace: "mp",
        names: ["token"],
        reason: "unset",
      },
    ],
    expectedValid: true,
  },
  {
    title: "rejects an override-kept notice with no file",
    notices: [
      {
        kind: "override-kept",
        scope: "user",
        plugin: "p",
        server: "s",
        fields: ["env"],
      },
    ],
    expectedValid: false,
  },
  {
    title: "rejects a ca-file-removed notice with no file",
    notices: [
      {
        kind: "ca-file-removed",
        scope: "user",
        plugin: "p",
        server: "s",
        reason: "not-https",
      },
    ],
    expectedValid: false,
  },
  {
    title: "rejects an override-kept notice that names mcp.json",
    notices: [
      {
        kind: "override-kept",
        scope: "user",
        file: "mcp.json",
        plugin: "p",
        server: "s",
        fields: ["env"],
      },
    ],
    expectedValid: false,
  },
]) {
  test(`AFILE-04: ${title}`, () => {
    // act
    const valid = Compile(NOTIFICATION_PAYLOAD_SCHEMA).Check(mcpConfigNoticesPayload(notices));

    // assert
    assert.strictEqual(valid, expectedValid);
  });
}

for (const { title, needsReload, plugins, expectedValid } of [
  {
    title: "accepts a load-origin payload whose row omits its from version",
    needsReload: true,
    plugins: [{ name: "alpha", marketplace: "tools", scope: "user", toVersion: "1.1.0" }],
    expectedValid: true,
  },
  {
    title: "rejects a payload with no plugin row",
    needsReload: true,
    plugins: [],
    expectedValid: false,
  },
  {
    title: "rejects a payload that needs no reload",
    needsReload: false,
    plugins: [{ name: "alpha", marketplace: "tools", scope: "user", toVersion: "1.1.0" }],
    expectedValid: false,
  },
]) {
  test(`AUP-03: ${title}`, () => {
    // arrange
    const payload = {
      schemaVersion: 1,
      origin: { kind: "load" },
      kind: "background-update",
      severity: "info",
      needsReload,
      plugins,
    };

    // act
    const valid = Compile(NOTIFICATION_PAYLOAD_SCHEMA).Check(payload);

    // assert
    assert.strictEqual(valid, expectedValid);
  });
}

for (const { title, status, expectedValid } of [
  {
    title: "accepts an MCP server with a closed-set status",
    status: "pending approval",
    expectedValid: true,
  },
  {
    title: "accepts an MCP server a same-named mcp.json entry replaces",
    status: "overridden by mcp.json",
    expectedValid: true,
  },
  {
    title: "accepts an MCP server of a project Pi does not trust",
    status: "project not trusted",
    expectedValid: true,
  },
  {
    title: "rejects an MCP server whose status is outside its closed set",
    status: "online",
    expectedValid: false,
  },
]) {
  test(`ASTAT-01: ${title}`, () => {
    // arrange
    const payload = {
      schemaVersion: 1,
      origin: { kind: "load" },
      kind: "plugin-info",
      severity: "info",
      needsReload: false,
      marketplaceName: "mp",
      marketplaceScope: "user",
      marketplaceDetails: { autoupdate: false },
      plugin: {
        status: "installed",
        name: "p",
        id: "p@mp",
        reasons: [],
        componentsResolved: true,
        displayName: "Alpha",
        author: { name: "Ann" },
        homepage: "https://example.org/",
        repository: "https://example.org/src",
        license: "MIT",
        keywords: ["lint"],
        category: "tools",
        tags: ["beta"],
        componentPrefix: "kit",
        components: { mcp: [{ name: "plugin:p:s", status }] },
        requires: [{ companion: "pi-mcp-adapter", missing: false }],
      },
    };

    // act
    const valid = Compile(NOTIFICATION_PAYLOAD_SCHEMA).Check(payload);

    // assert
    assert.strictEqual(valid, expectedValid);
  });
}

for (const { title, registeredName, expectedValid } of [
  {
    title: "accepts an MCP server with its registered name",
    registeredName: "plugin_p_s_",
    expectedValid: true,
  },
  {
    title: "rejects an MCP server whose registered name is not a string",
    registeredName: 1,
    expectedValid: false,
  },
]) {
  test(`D-MSN-01: ${title}`, () => {
    // arrange
    const payload = {
      schemaVersion: 1,
      origin: { kind: "load" },
      kind: "plugin-info",
      severity: "info",
      needsReload: false,
      marketplaceName: "mp",
      marketplaceScope: "user",
      marketplaceDetails: { autoupdate: false },
      plugin: {
        status: "installed",
        name: "p",
        id: "p@mp",
        reasons: [],
        componentsResolved: true,
        components: { mcp: [{ name: "plugin:p:s", registeredName }] },
        requires: [{ companion: "pi-mcp-adapter", missing: false }],
      },
    };

    // act
    const valid = Compile(NOTIFICATION_PAYLOAD_SCHEMA).Check(payload);

    // assert
    assert.strictEqual(valid, expectedValid);
  });
}

for (const companion of ["mcp", "builtin mcp"]) {
  test(`D-MB-07: accepts the ${companion} companion on a requires entry`, () => {
    // arrange
    const payload = {
      schemaVersion: 1,
      origin: { kind: "load" },
      kind: "plugin-info",
      severity: "info",
      needsReload: false,
      marketplaceName: "mp",
      marketplaceScope: "user",
      marketplaceDetails: { autoupdate: false },
      plugin: {
        status: "installed",
        name: "p",
        id: "p@mp",
        reasons: [],
        componentsResolved: true,
        components: {},
        requires: [{ companion, missing: true }],
      },
    };
    const validator = Compile(NOTIFICATION_PAYLOAD_SCHEMA);

    // act
    const valid = validator.Check(payload);

    // assert
    assert.strictEqual(valid, true, JSON.stringify([...validator.Errors(payload)]));
  });
}

for (const reason of ["requires mcp", "requires builtin mcp"]) {
  test(`D-MB-07: accepts the ${reason} soft-dependency reason`, () => {
    // arrange
    const payload = cascadePayloadWith({ ...failedRow(), reasons: [reason] });
    const validator = Compile(NOTIFICATION_PAYLOAD_SCHEMA);

    // act
    const valid = validator.Check(payload);

    // assert
    assert.strictEqual(valid, true, JSON.stringify([...validator.Errors(payload)]));
  });
}

test("D-PO1-07: accepts a configured row", () => {
  // arrange
  const payload = cascadePayloadWith({ ...failedRow(), status: "configured" });
  const validator = Compile(NOTIFICATION_PAYLOAD_SCHEMA);

  // act
  const valid = validator.Check(payload);

  // assert
  assert.strictEqual(valid, true, JSON.stringify([...validator.Errors(payload)]));
});

test("D-PO1-08: accepts the invalid options reason on an installed and on a failed row", () => {
  // arrange
  const installed = cascadePayloadWith({
    ...failedRow(),
    status: "installed",
    reasons: ["invalid options"],
  });
  const failed = cascadePayloadWith({ ...failedRow(), reasons: ["invalid options"] });
  const validator = Compile(NOTIFICATION_PAYLOAD_SCHEMA);

  // act
  const valid = [installed, failed].map((payload) => validator.Check(payload));

  // assert
  assert.deepStrictEqual(valid, [true, true]);
});

test("D-RG1-02: accepts the hook type mismatch reason on an installed row", () => {
  // arrange
  const payload = cascadePayloadWith({
    ...failedRow(),
    status: "installed",
    reasons: ["hook type mismatch"],
  });
  const validator = Compile(NOTIFICATION_PAYLOAD_SCHEMA);

  // act
  const valid = validator.Check(payload);

  // assert
  assert.strictEqual(valid, true, JSON.stringify([...validator.Errors(payload)]));
});

test("D-RG3-02: accepts the hook matcher mismatch reason on an installed row", () => {
  // arrange
  const payload = cascadePayloadWith({
    ...failedRow(),
    status: "installed",
    reasons: ["hook matcher mismatch"],
  });
  const validator = Compile(NOTIFICATION_PAYLOAD_SCHEMA);

  // act
  const valid = validator.Check(payload);

  // assert
  assert.strictEqual(valid, true, JSON.stringify([...validator.Errors(payload)]));
});

for (const reason of ["workflow folder shared", "workflow name taken", "workflow kept"]) {
  test(`D-SI-02: accepts the ${reason} reason`, () => {
    // arrange
    const payload = cascadePayloadWith({ ...failedRow(), reasons: [reason] });
    const validator = Compile(NOTIFICATION_PAYLOAD_SCHEMA);

    // act
    const valid = validator.Check(payload);

    // assert
    assert.strictEqual(valid, true, JSON.stringify([...validator.Errors(payload)]));
  });
}

for (const status of ["will add", "will remove"]) {
  test(`D-20: accepts a pending cascade whose marketplace status is ${status}`, () => {
    // arrange
    const payload = {
      schemaVersion: 1,
      origin: { kind: "command", commandId: "plugin pending", invocationId: "test-run" },
      kind: "cascade",
      severity: "info",
      needsReload: false,
      needsApply: true,
      marketplaces: [{ name: "mp", scope: "project", status, plugins: [] }],
    };
    const validator = Compile(NOTIFICATION_PAYLOAD_SCHEMA);

    // act
    const valid = validator.Check(payload);

    // assert
    assert.strictEqual(valid, true, JSON.stringify([...validator.Errors(payload)]));
  });
}

test("D-24: accepts a pending decline row carrying the catalog partial-update hint", () => {
  // arrange
  const payload = cascadePayloadWith({
    ...failedRow(),
    status: "partially-upgradable",
    reasons: ["unsupported component"],
    hint: "catalog-partial-update",
  });
  const validator = Compile(NOTIFICATION_PAYLOAD_SCHEMA);

  // act
  const valid = validator.Check(payload);

  // assert
  assert.strictEqual(valid, true, JSON.stringify([...validator.Errors(payload)]));
});

/** A valid option list with one option, which has `fields` besides the required ones. */
function optionListPayload(fields: Record<string, unknown>): Record<string, unknown> {
  return {
    schemaVersion: 1,
    origin: { kind: "command", commandId: "plugin configure", invocationId: "test-run" },
    kind: "plugin-options",
    severity: "info",
    needsReload: false,
    plugin: "demo@tools",
    lists: [
      {
        scopes: ["project", "user"],
        options: [
          { key: "url", title: "", required: true, sensitive: false, state: "set", ...fields },
        ],
      },
    ],
  };
}

/** A valid info row with one option, which has `fields` besides the required ones. */
function infoOptionPayload(fields: Record<string, unknown>): Record<string, unknown> {
  return {
    schemaVersion: 1,
    origin: { kind: "command", commandId: "plugin info", invocationId: "test-run" },
    kind: "plugin-info",
    severity: "info",
    needsReload: false,
    marketplaceName: "tools",
    marketplaceScope: "user",
    marketplaceDetails: { autoupdate: false },
    plugin: {
      status: "installed",
      name: "demo",
      id: "demo@tools",
      reasons: [],
      options: [
        { key: "url", title: "", required: true, sensitive: false, state: "set", ...fields },
      ],
      componentsResolved: true,
      components: {},
    },
  };
}

for (const { title, fields, expected } of [
  { title: "accepts an option without a reason", fields: {}, expected: true },
  {
    title: "accepts an option with a reason",
    fields: { state: "unreadable", reason: "claude-plugins.json cannot be read" },
    expected: true,
  },
  { title: "rejects an unknown state", fields: { state: "not set" }, expected: false },
  { title: "rejects a member for the value", fields: { value: "marked" }, expected: false },
  { title: "rejects a member for the default", fields: { default: "marked" }, expected: false },
  { title: "accepts an option that is not set", fields: { state: "not-set" }, expected: true },
  {
    title: "accepts an option whose value does not fit",
    fields: { state: "not-usable", reason: "url must be one of: a, b" },
    expected: true,
  },
]) {
  test(`D-PO3-05: ${title}`, () => {
    // arrange
    const validator = Compile(NOTIFICATION_PAYLOAD_SCHEMA);

    // act
    const valid = validator.Check(optionListPayload(fields));

    // assert
    assert.strictEqual(valid, expected);
  });

  test(`D-PO7-01: an option overview ${title}`, () => {
    // arrange
    const validator = Compile(NOTIFICATION_PAYLOAD_SCHEMA);
    const { plugin, lists, ...envelope } = optionListPayload(fields);

    // act
    const valid = validator.Check({ ...envelope, plugins: [{ plugin, lists }] });

    // assert
    assert.strictEqual(valid, expected);
  });

  test(`D-PO3-06: an info row ${title}`, () => {
    // arrange
    const validator = Compile(NOTIFICATION_PAYLOAD_SCHEMA);

    // act
    const valid = validator.Check(infoOptionPayload(fields));

    // assert
    assert.strictEqual(valid, expected);
  });
}
