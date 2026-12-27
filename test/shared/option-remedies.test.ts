import assert from "node:assert/strict";
import { test } from "node:test";

import {
  correctSavedOptions,
  OPTION_STORE_FILES,
  optionRemedies,
  sensitiveOptionSentence,
  type UnusableOptions,
} from "../../extensions/pi-claude-marketplace/shared/option-remedies.ts";

// @ts-expect-error The sentences name the plugin with its marketplace.
void ({ keys: [], savedRefused: [], sensitive: [], undeclared: [] } satisfies UnusableOptions);

const CONFIGURE =
  "Run /claude:plugin configure demo@mp KEY=VALUE to save a new value, and then run /reload.";

test("names the config file before the secrets file (D-PO4-02)", () => {
  // act
  const files = OPTION_STORE_FILES;

  // assert
  assert.deepStrictEqual(files, ["claude-plugins.json", "claude-plugins.secrets.json"]);
});

for (const { file, sentence } of [
  {
    file: "claude-plugins.json",
    sentence: "Correct the user's claude-plugins.json, and then run /reload.",
  },
  {
    file: "claude-plugins.secrets.json",
    sentence: "Correct the user's claude-plugins.secrets.json, and then run /reload.",
  },
] as const) {
  test(`tells the user to correct ${file} when it cannot be read (D-PO1-07, D-PO4-02)`, () => {
    // act
    const remedy = correctSavedOptions(file);

    // assert
    assert.strictEqual(remedy, sentence);
  });
}

test("says why a sensitive option takes no value (D-PO1-02)", () => {
  // act
  const sentence = sensitiveOptionSentence("token");

  // assert
  assert.strictEqual(
    sentence,
    "token is sensitive, and claude-plugins.json cannot hold its value.",
  );
});

for (const { label, options, sentences } of [
  { label: "no key", options: { keys: [] }, sentences: [] },
  {
    label: "keys that configure can save",
    options: { keys: ["count", "mode"], savedRefused: ["count"] },
    sentences: [CONFIGURE],
  },
  {
    label: "sensitive keys whose value the file holds",
    options: { keys: ["a", "b"], savedRefused: ["a", "b"], sensitive: ["a", "b", "other"] },
    sentences: [
      'Remove a, b from the entry of demo@mp in "pluginConfigs" in the user\'s claude-plugins.json, and then run /reload.',
    ],
  },
  {
    label: "a sensitive key with no saved value",
    options: { keys: ["token"], sensitive: ["token"] },
    sentences: ["token is sensitive, and claude-plugins.json cannot hold its value."],
  },
  {
    label: "keys that the plugin does not declare, with and without a saved value",
    options: { keys: ["x", "y"], savedRefused: ["y"], undeclared: ["x", "y"] },
    sentences: [
      '/claude:plugin configure cannot save x, because the plugin does not declare it. You can write or correct the value by hand in the entry of demo@mp in "pluginConfigs" in the user\'s claude-plugins.json, and then run /reload.',
      '/claude:plugin configure cannot save y, because the plugin does not declare it. Change or remove the value by hand in the entry of demo@mp in "pluginConfigs" in the user\'s claude-plugins.json, and then run /reload.',
    ],
  },
  {
    label: "undeclared keys with a name that no option can have",
    options: { keys: ["a-b", "1x"], undeclared: ["a-b", "1x"] },
    sentences: [
      "The plugin does not declare a-b, and no saved option can have this name.",
      "The plugin does not declare 1x, and no saved option can have this name.",
    ],
  },
  {
    label: "one key of each kind",
    options: {
      keys: ["x", "token", "secret", "count"],
      savedRefused: ["secret", "count"],
      sensitive: ["secret", "token"],
      undeclared: ["x"],
    },
    sentences: [
      CONFIGURE,
      'Remove secret from the entry of demo@mp in "pluginConfigs" in the user\'s claude-plugins.json, and then run /reload.',
      "token is sensitive, and claude-plugins.json cannot hold its value.",
      '/claude:plugin configure cannot save x, because the plugin does not declare it. You can write or correct the value by hand in the entry of demo@mp in "pluginConfigs" in the user\'s claude-plugins.json, and then run /reload.',
    ],
  },
] satisfies ReadonlyArray<{
  readonly label: string;
  readonly options: Partial<UnusableOptions> & Pick<UnusableOptions, "keys">;
  readonly sentences: readonly string[];
}>) {
  test(`gives the remedies for ${label} (D-PO1-05, D-PO1-08)`, () => {
    // act
    const remedies = optionRemedies({
      id: "demo@mp",
      savedRefused: [],
      sensitive: [],
      undeclared: [],
      ...options,
    });

    // assert
    assert.deepStrictEqual(remedies, sentences);
  });
}
