import assert from "node:assert/strict";
import { test } from "node:test";

import {
  afterCorrection,
  correctionFirst,
  correctSavedFiles,
  correctSavedOptions,
  OPTION_STORE_FILES,
  optionRemedies,
  type UnusableOptions,
} from "../../extensions/pi-claude-marketplace/shared/option-remedies.ts";

// @ts-expect-error The sentences name the plugin with its marketplace.
void ({ keys: [], savedRefused: [], undeclared: [] } satisfies UnusableOptions);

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

test("names both files in one sentence when neither can be read (D-PO1-08, D-PO4-02)", () => {
  // act
  const remedy = correctSavedFiles(["claude-plugins.json", "claude-plugins.secrets.json"]);

  // assert
  assert.strictEqual(
    remedy,
    "Correct the user's claude-plugins.json and claude-plugins.secrets.json, and then run /reload.",
  );
});

for (const { label, options, sentences } of [
  { label: "no key", options: { keys: [] }, sentences: [] },
  {
    label: "declared keys, with and without a saved value",
    options: { keys: ["count", "mode"], savedRefused: ["count"] },
    sentences: [CONFIGURE],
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
    label: "undeclared keys of which two stand in the secrets file",
    options: {
      keys: ["x", "y", "z"],
      savedRefused: ["y"],
      undeclared: ["x", "y", "z"],
      undeclaredSecrets: ["x", "y"],
    },
    sentences: [
      '/claude:plugin configure cannot save x, because the plugin does not declare it. You can write or correct the value by hand in the entry of demo@mp in "pluginSecrets" in the user\'s claude-plugins.secrets.json, and then run /reload.',
      '/claude:plugin configure cannot save y, because the plugin does not declare it. Change or remove the value by hand in the entry of demo@mp in "pluginSecrets" in the user\'s claude-plugins.secrets.json, and then run /reload.',
      '/claude:plugin configure cannot save z, because the plugin does not declare it. You can write or correct the value by hand in the entry of demo@mp in "pluginConfigs" in the user\'s claude-plugins.json, and then run /reload.',
    ],
  },
  {
    label: "a declared key while a file cannot be read",
    options: { keys: ["count"], unread: ["claude-plugins.secrets.json"] },
    sentences: [
      "Correct the user's claude-plugins.secrets.json first, because its values cannot be read.",
      CONFIGURE,
    ],
  },
  {
    label: "an undeclared key while a file cannot be read",
    options: { keys: ["a-b"], undeclared: ["a-b"], unread: ["claude-plugins.secrets.json"] },
    sentences: ["The plugin does not declare a-b, and no saved option can have this name."],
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
    label: "an undeclared key before a declared one",
    options: { keys: ["x", "count"], savedRefused: ["count"], undeclared: ["x"] },
    sentences: [
      CONFIGURE,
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
      undeclared: [],
      ...options,
    });

    // assert
    assert.deepStrictEqual(remedies, sentences);
  });
}

for (const { label, unread, step, sentences } of [
  { label: "no file", unread: [], step: "run it.", sentences: [] },
  {
    label: "one file",
    unread: ["claude-plugins.secrets.json"],
    step: "correct the user's claude-plugins.secrets.json first, and then run it.",
    sentences: [
      "Correct the user's claude-plugins.secrets.json first, because its values cannot be read.",
    ],
  },
  {
    label: "both files",
    unread: ["claude-plugins.json", "claude-plugins.secrets.json"],
    step:
      "correct the user's claude-plugins.json and claude-plugins.secrets.json first, " +
      "and then run it.",
    sentences: [
      "Correct the user's claude-plugins.json and claude-plugins.secrets.json first, " +
        "because their values cannot be read.",
    ],
  },
] as const) {
  test(`puts the correction of ${label} before a step (D-PO4-02)`, () => {
    // act
    const said = { step: afterCorrection(unread, "run it."), sentences: correctionFirst(unread) };

    // assert
    assert.deepStrictEqual(said, { step, sentences });
  });
}
