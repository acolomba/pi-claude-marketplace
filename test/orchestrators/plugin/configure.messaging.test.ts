import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  CONFIGURE_CONTEXT,
  configuredRow,
  configureFailedRow,
  partialSaveSentence,
  undeclaredKeysSentence,
  unsyncedRow,
  untrustedSaveSentences,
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
      label: "an option in another letter case",
      undeclared: ["Mode"],
      known: ["mode", "apiToken"],
      sentence: 'This plugin has no option "Mode". Known options: mode, apiToken.',
    },
    {
      label: "each of several options in another letter case",
      undeclared: ["MODE", "apitoken"],
      known: ["mode", "apiToken"],
      sentence: 'This plugin has no options "MODE", "apitoken". Known options: mode, apiToken.',
    },
  ]) {
    test(`names ${label} (D-PO1-07)`, () => {
      // act
      const text = undeclaredKeysSentence(undeclared, known);

      // assert
      assert.strictEqual(text, sentence);
    });
  }

  for (const { label, undeclared, known, sentence } of [
    {
      label: "one key that is no option name",
      undeclared: ["dummy-value-7"],
      known: ["mode", "count"],
      sentence: "This plugin has no option with a name that you typed. Known options: mode, count.",
    },
    {
      label: "a key that only starts as an option name does",
      undeclared: ["mode7"],
      known: ["mode"],
      sentence: "This plugin has no option with a name that you typed. Known options: mode.",
    },
    {
      label: "a key beside an option in another letter case",
      undeclared: ["Mode", "dummy-value-7"],
      known: ["mode"],
      sentence:
        "This plugin has no options with 2 of the names that you typed. Known options: mode.",
    },
    {
      label: "a key of a plugin with no option",
      undeclared: ["dummy-value-7"],
      known: [],
      sentence: "This plugin has no options to set.",
    },
    {
      label: "several keys of a plugin with no option",
      undeclared: ["dummy-value-7", "mode"],
      known: [],
      sentence: "This plugin has no options to set.",
    },
  ]) {
    test(`does not repeat ${label} (D-PO1-09)`, () => {
      // act
      const text = undeclaredKeysSentence(undeclared, known);

      // assert
      assert.strictEqual(text, sentence);
    });
  }
});

describe("untrustedSaveSentences", () => {
  for (const { label, keys, sentences } of [
    { label: "nothing without a key", keys: [], sentences: [] },
    {
      label: "one key",
      keys: ["mode"],
      sentences: [
        "The value of mode is saved in claude-plugins.secrets.json as a secret, because Pi does " +
          "not trust this project.",
      ],
    },
    {
      label: "two keys",
      keys: ["mode", "count"],
      sentences: [
        "The values of mode, count are saved in claude-plugins.secrets.json as secrets, because " +
          "Pi does not trust this project.",
      ],
    },
  ]) {
    test(`gives the reason why a value became a secret for ${label} (D-PO4-02)`, () => {
      // act
      const actual = untrustedSaveSentences(keys);

      // assert
      assert.deepStrictEqual(actual, sentences);
    });
  }
});

describe("partialSaveSentence", () => {
  const RETRY =
    "Make sure that the user's claude-plugins.json is writable, and then run the command again.";
  const NOTHING = { saved: [], unsaved: [], gone: [], remaining: [] };

  for (const { label, save, sentences } of [
    {
      label: "one saved secret",
      save: { ...NOTHING, saved: ["token"] },
      sentences: [
        "The value of token is saved in claude-plugins.secrets.json, but claude-plugins.json " +
          "could not be written.",
      ],
    },
    {
      label: "two saved secrets",
      save: { ...NOTHING, saved: ["token", "key"] },
      sentences: [
        "The values of token, key are saved in claude-plugins.secrets.json, but " +
          "claude-plugins.json could not be written.",
      ],
    },
    {
      label: "one value that is not saved",
      save: { ...NOTHING, unsaved: ["mode"] },
      sentences: ["The value of mode is not saved."],
    },
    {
      label: "two values that are not saved",
      save: { ...NOTHING, unsaved: ["mode", "count"] },
      sentences: ["The values of mode, count are not saved."],
    },
    {
      label: "one value that is not saved and whose old value is gone",
      save: { ...NOTHING, unsaved: ["mode"], gone: ["mode"] },
      sentences: [
        "The value of mode is not saved, and the old value of mode is gone from " +
          "claude-plugins.secrets.json.",
      ],
    },
    {
      label: "two values that are not saved, of which one had an old value",
      save: { ...NOTHING, unsaved: ["mode", "count"], gone: ["mode"] },
      sentences: [
        "The values of mode, count are not saved, and the old value of mode is gone from " +
          "claude-plugins.secrets.json.",
      ],
    },
    {
      label: "two values that are not saved and whose old values are gone",
      save: { ...NOTHING, unsaved: ["mode", "count"], gone: ["mode", "count"] },
      sentences: [
        "The values of mode, count are not saved, and the old values of mode, count are gone " +
          "from claude-plugins.secrets.json.",
      ],
    },
    {
      label: "one old value that is still there",
      save: { ...NOTHING, remaining: ["token"] },
      sentences: ["The old value of token is still in claude-plugins.json."],
    },
    {
      label: "two old values that are still there",
      save: { ...NOTHING, remaining: ["token", "key"] },
      sentences: ["The old values of token, key are still in claude-plugins.json."],
    },
    {
      label: "all of it in order",
      save: { saved: ["token", "key"], unsaved: ["mode"], gone: ["mode"], remaining: ["token"] },
      sentences: [
        "The values of token, key are saved in claude-plugins.secrets.json, but " +
          "claude-plugins.json could not be written.",
        "The value of mode is not saved, and the old value of mode is gone from " +
          "claude-plugins.secrets.json.",
        "The old value of token is still in claude-plugins.json.",
      ],
    },
  ]) {
    test(`names ${label} (D-PO4-03)`, () => {
      // act
      const text = partialSaveSentence(save);

      // assert
      assert.strictEqual(text, [...sentences, RETRY].join(" "));
    });
  }
});
