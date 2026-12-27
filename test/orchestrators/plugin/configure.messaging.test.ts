import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  CONFIGURE_CONTEXT,
  configuredRow,
  configureFailedRow,
  goneSecretsSentence,
  undeclaredKeysSentence,
  unsyncedRow,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/configure.messaging.ts";

test("states the label and the reason policy of each configure status", () => {
  // act & assert
  assert.deepStrictEqual(CONFIGURE_CONTEXT, {
    Messaging: { label: "Plugin configure" },
    rowPolicies: {
      configured: { markers: false, contentReasons: true },
      failed: { markers: false, contentReasons: true },
    },
  });
});

describe("configuredRow", () => {
  test("builds the row of a save with the version and the reload mark (D-PO1-07)", () => {
    // act
    const row = configuredRow("demo", "project", "1.0.0");

    // assert
    assert.deepStrictEqual(row, {
      status: "configured",
      severity: "info",
      needsReload: true,
      name: "demo",
      scope: "project",
      version: "1.0.0",
    });
  });

  test("asks for no reload when the plugin needs none (D-PO1-07)", () => {
    // act
    const row = configuredRow("demo", "user", "1.0.0", false);

    // assert
    assert.deepStrictEqual(row, {
      status: "configured",
      severity: "info",
      needsReload: false,
      name: "demo",
      scope: "user",
      version: "1.0.0",
    });
  });
});

describe("unsyncedRow", () => {
  test("keeps the status of a saved row and says what could not follow (D-PO1-07)", () => {
    // arrange
    const failure = new Error("refused");

    // act
    const { cause, ...row } = unsyncedRow(
      configuredRow("demo", "project", "1.0.0"),
      "project",
      "lock held",
      failure,
    );

    // assert
    assert.deepStrictEqual(row, {
      status: "configured",
      severity: "warning",
      needsReload: true,
      name: "demo",
      scope: "project",
      version: "1.0.0",
      reasons: ["lock held"],
    });
    assert.deepStrictEqual(
      cause,
      new Error(
        "The option values are saved, but the project-scope mcp-adapter.json could not be brought up to date. Run /reload to try again.",
        { cause: failure },
      ),
    );
  });
});

describe("configureFailedRow", () => {
  test("builds a failed row with its reason and no cause member", () => {
    // act
    const row = configureFailedRow("demo", "user", "not installed");

    // assert
    assert.deepStrictEqual(row, {
      status: "failed",
      severity: "error",
      needsReload: false,
      name: "demo",
      scope: "user",
      reasons: ["not installed"],
    });
  });

  test("carries the cause that it gets", () => {
    // arrange
    const cause = new Error("count: It takes a number.");

    // act
    const row = configureFailedRow("demo", "user", "invalid options", cause);

    // assert
    assert.strictEqual(row.cause, cause);
  });
});

describe("undeclaredKeysSentence", () => {
  for (const { label, undeclared, known, sentence } of [
    {
      label: "one key and the known keys",
      undeclared: ["nokey"],
      known: ["mode", "count"],
      sentence: 'This plugin has no option "nokey". Known options: mode, count.',
    },
    {
      label: "each of several keys",
      undeclared: ["nokey", "other"],
      known: ["mode"],
      sentence: 'This plugin has no options "nokey", "other". Known options: mode.',
    },
    {
      label: "only the key for a plugin with no option",
      undeclared: ["mode"],
      known: [],
      sentence: 'This plugin has no option "mode".',
    },
    {
      label: "a key with a line end on one line",
      undeclared: ["a\nb"],
      known: [],
      sentence: String.raw`This plugin has no option "a\nb".`,
    },
  ]) {
    test(`names ${label} (D-PO1-07)`, () => {
      // act
      const text = undeclaredKeysSentence(undeclared, known);

      // assert
      assert.strictEqual(text, sentence);
    });
  }
});

describe("goneSecretsSentence", () => {
  for (const { label, keys, gone, sentence } of [
    {
      label: "one key whose old value is gone",
      keys: ["mode"],
      gone: ["mode"],
      sentence:
        "The value of mode is not saved, and the old value of mode is gone from " +
        "claude-plugins.secrets.json. Make sure that the user's claude-plugins.json is writable, " +
        "and then run the command again.",
    },
    {
      label: "two keys, of which one had an old value",
      keys: ["mode", "count"],
      gone: ["mode"],
      sentence:
        "The values of mode, count are not saved, and the old value of mode is gone from " +
        "claude-plugins.secrets.json. Make sure that the user's claude-plugins.json is writable, " +
        "and then run the command again.",
    },
    {
      label: "two keys whose old values are gone",
      keys: ["mode", "count"],
      gone: ["mode", "count"],
      sentence:
        "The values of mode, count are not saved, and the old values of mode, count are gone from " +
        "claude-plugins.secrets.json. Make sure that the user's claude-plugins.json is writable, " +
        "and then run the command again.",
    },
  ]) {
    test(`names ${label} (D-PO4-03)`, () => {
      // act
      const text = goneSecretsSentence(keys, gone);

      // assert
      assert.strictEqual(text, sentence);
    });
  }
});
