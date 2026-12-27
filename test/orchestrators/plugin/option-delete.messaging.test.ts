import assert from "node:assert/strict";
import { test } from "node:test";

import {
  optionDeleteLines,
  removalOptionLines,
  withOptionDeleteReason,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/option-delete.messaging.ts";

import type { OptionDeleteOutcome } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/option-delete.ts";
import type { PluginUninstalledMessage } from "../../../extensions/pi-claude-marketplace/shared/notification-types.ts";

for (const { title, outcome, lines } of [
  {
    title: "names the plugin and the step for another project",
    outcome: { scope: "project", deleted: ["demo@catalog"] },
    lines: [
      "Deleted the saved options of demo@catalog. If another project uses demo@catalog, " +
        "save its options there again with /claude:plugin configure demo@catalog KEY=VALUE.",
    ],
  },
  {
    title: "names several plugins in one sentence",
    outcome: { scope: "project", deleted: ["demo@catalog", "lib@catalog"] },
    lines: [
      "Deleted the saved options of demo@catalog, lib@catalog. If another project uses one of " +
        "these plugins, save its options there again with /claude:plugin configure.",
    ],
  },
  {
    title: "says nothing about a deletion in the user scope",
    outcome: { scope: "user", deleted: ["demo@catalog"] },
    lines: [],
  },
  {
    title: "says nothing when nothing was deleted",
    outcome: { scope: "project", deleted: [] },
    lines: [],
  },
  {
    title: "names the file that kept the options of one plugin, and the entry to remove",
    outcome: {
      scope: "user",
      deleted: [],
      undecided: {
        pluginIds: ["demo@catalog"],
        scope: "project",
        file: "state.json",
        stores: ["options"],
      },
    },
    lines: [
      "The saved options of demo@catalog were kept, because state.json of the project scope " +
        "cannot be read, so it is not known whether demo@catalog is still installed there. " +
        'To delete them, remove the entry "demo@catalog" under "pluginConfigs" in the ' +
        "user's claude-plugins.json.",
    ],
  },
  {
    title: "names the file that kept the options of several plugins, and their entries",
    outcome: {
      scope: "project",
      deleted: [],
      undecided: {
        pluginIds: ["demo@catalog", "lib@catalog"],
        scope: "user",
        file: "claude-plugins.local.json",
        stores: ["options"],
      },
    },
    lines: [
      "The saved options of demo@catalog, lib@catalog were kept, because " +
        "claude-plugins.local.json of the user scope cannot be read, so it is not known " +
        "whether these plugins are still installed there. To delete them, remove the entries " +
        '"demo@catalog", "lib@catalog" under "pluginConfigs" in the user\'s claude-plugins.json.',
    ],
  },
  {
    title: "says that the options of one plugin may still be there, and what to do",
    outcome: {
      scope: "user",
      deleted: [],
      failed: [{ store: "options", pluginIds: ["demo@catalog"], reason: "lock held" }],
    },
    lines: [
      "Saved options for demo@catalog may not have been deleted. To remove them, make sure " +
        "that the user's claude-plugins.json is valid and writable, and then delete the entry " +
        '"demo@catalog" under "pluginConfigs".',
    ],
  },
  {
    title: "names the secrets file alone when it alone holds an entry that stays",
    outcome: {
      scope: "user",
      deleted: [],
      undecided: {
        pluginIds: ["demo@catalog"],
        scope: "project",
        file: "state.json",
        stores: ["secrets"],
      },
    },
    lines: [
      "The saved options of demo@catalog were kept, because state.json of the project scope " +
        "cannot be read, so it is not known whether demo@catalog is still installed there. " +
        'To delete them, remove the entry "demo@catalog" under "pluginSecrets" in the ' +
        "user's claude-plugins.secrets.json.",
    ],
  },
  {
    title: "names both files when both hold entries that stay",
    outcome: {
      scope: "user",
      deleted: [],
      undecided: {
        pluginIds: ["demo@catalog", "lib@catalog"],
        scope: "project",
        file: "state.json",
        stores: ["secrets", "options"],
      },
    },
    lines: [
      "The saved options of demo@catalog, lib@catalog were kept, because state.json of the " +
        "project scope cannot be read, so it is not known whether these plugins are still " +
        'installed there. To delete them, remove the entries "demo@catalog", "lib@catalog" ' +
        'under "pluginConfigs" in the user\'s claude-plugins.json and under "pluginSecrets" in ' +
        "the user's claude-plugins.secrets.json.",
    ],
  },
  {
    title: "says that the secrets of one plugin may still be there, and what to do",
    outcome: {
      scope: "user",
      deleted: ["demo@catalog"],
      failed: [{ store: "secrets", pluginIds: ["demo@catalog"], reason: "unreadable" }],
    },
    lines: [
      "Saved secrets for demo@catalog may not have been deleted. To remove them, make sure " +
        "that the user's claude-plugins.secrets.json is readable and valid JSON, and then " +
        'delete the entry "demo@catalog" under "pluginSecrets". You can also revoke the ' +
        "secrets with their provider.",
    ],
  },
  {
    title: "gives one sentence for each file that failed",
    outcome: {
      scope: "user",
      deleted: [],
      failed: [
        { store: "secrets", pluginIds: ["demo@catalog", "lib@catalog"], reason: "lock held" },
        { store: "options", pluginIds: ["demo@catalog"], reason: "lock held" },
      ],
    },
    lines: [
      "Saved secrets for demo@catalog, lib@catalog may not have been deleted. To remove them, " +
        "make sure that the user's claude-plugins.secrets.json is readable and valid JSON, and " +
        'then delete the entries "demo@catalog", "lib@catalog" under "pluginSecrets". You can ' +
        "also revoke the secrets with their provider.",
      "Saved options for demo@catalog may not have been deleted. To remove them, make sure " +
        "that the user's claude-plugins.json is valid and writable, and then delete the entry " +
        '"demo@catalog" under "pluginConfigs".',
    ],
  },
  {
    title: "says to correct a secrets file that cannot be read before configure (D-PO4-02)",
    outcome: {
      scope: "project",
      deleted: ["one@catalog"],
      failed: [{ store: "secrets", pluginIds: ["one@catalog"], reason: "unreadable" }],
    },
    lines: [
      "Deleted the saved options of one@catalog. If another project uses one@catalog, " +
        "correct the user's claude-plugins.secrets.json first, and then save its options there again with /claude:plugin configure one@catalog KEY=VALUE.",
      "Saved secrets for one@catalog may not have been deleted. To remove them, make sure that " +
        "the user's claude-plugins.secrets.json is readable and valid JSON, and then delete the " +
        'entry "one@catalog" under "pluginSecrets". You can also revoke the secrets with their ' +
        "provider.",
    ],
  },
  {
    title: "names no correction when a lock kept the secrets",
    outcome: {
      scope: "project",
      deleted: ["one@catalog"],
      failed: [{ store: "secrets", pluginIds: ["one@catalog"], reason: "lock held" }],
    },
    lines: [
      "Deleted the saved options of one@catalog. If another project uses one@catalog, " +
        "save its options there again with /claude:plugin configure one@catalog KEY=VALUE.",
      "Saved secrets for one@catalog may not have been deleted. To remove them, make sure that " +
        "the user's claude-plugins.secrets.json is readable and valid JSON, and then delete the " +
        'entry "one@catalog" under "pluginSecrets". You can also revoke the secrets with their ' +
        "provider.",
    ],
  },
  {
    title: "gives the sentences in the order deleted, kept, and failed",
    outcome: {
      scope: "project",
      deleted: ["one@catalog"],
      undecided: {
        pluginIds: ["two@catalog"],
        scope: "user",
        file: "state.json",
        stores: ["options"],
      },
      failed: [
        { store: "options", pluginIds: ["three@catalog", "four@catalog"], reason: "unreadable" },
      ],
    },
    lines: [
      "Deleted the saved options of one@catalog. If another project uses one@catalog, " +
        "correct the user's claude-plugins.json first, and then " +
        "save its options there again with /claude:plugin configure one@catalog KEY=VALUE.",
      "The saved options of two@catalog were kept, because state.json of the user scope " +
        "cannot be read, so it is not known whether two@catalog is still installed there. " +
        'To delete them, remove the entry "two@catalog" under "pluginConfigs" in the ' +
        "user's claude-plugins.json.",
      "Saved options for three@catalog, four@catalog may not have been deleted. To remove " +
        "them, make sure that the user's claude-plugins.json is valid and writable, and then " +
        'delete the entries "three@catalog", "four@catalog" under "pluginConfigs".',
    ],
  },
] satisfies readonly {
  readonly title: string;
  readonly outcome: OptionDeleteOutcome;
  readonly lines: readonly string[];
}[]) {
  test(`D-PO4-06: ${title}`, () => {
    // arrange
    const expectedLines = lines;

    // act
    const said = optionDeleteLines(outcome);

    // assert
    assert.deepStrictEqual(said, expectedLines);
  });
}

for (const { title, outcome, lines } of [
  {
    title: "names the one plugin of a removal in the user scope",
    outcome: { scope: "user", deleted: ["demo@catalog"] },
    lines: ["The removal also deleted the saved options of demo@catalog."],
  },
  {
    title: "names several plugins of a removal in the user scope",
    outcome: { scope: "user", deleted: ["demo@catalog", "lib@catalog"] },
    lines: ["The removal also deleted the saved options of demo@catalog, lib@catalog."],
  },
  {
    title:
      "names the one plugin of a removal in the project scope and the step for another project",
    outcome: { scope: "project", deleted: ["demo@catalog"] },
    lines: [
      "The removal also deleted the saved options of demo@catalog. If another project uses " +
        "demo@catalog, save its options there again with " +
        "/claude:plugin configure demo@catalog KEY=VALUE.",
    ],
  },
  {
    title:
      "names several plugins of a removal in the project scope and the step for another project",
    outcome: { scope: "project", deleted: ["demo@catalog", "lib@catalog"] },
    lines: [
      "The removal also deleted the saved options of demo@catalog, lib@catalog. If another " +
        "project uses one of these plugins, save its options there again with " +
        "/claude:plugin configure.",
    ],
  },
  {
    title: "says nothing about a removal that deleted nothing",
    outcome: { scope: "user", deleted: [] },
    lines: [],
  },
  {
    title:
      "says after a removal to correct a secrets file that cannot be read before configure (D-PO4-02)",
    outcome: {
      scope: "project",
      deleted: ["one@catalog"],
      failed: [{ store: "secrets", pluginIds: ["one@catalog"], reason: "unreadable" }],
    },
    lines: [
      "The removal also deleted the saved options of one@catalog. If another project uses one@catalog, " +
        "correct the user's claude-plugins.secrets.json first, and then save its options there again with /claude:plugin configure one@catalog KEY=VALUE.",
      "Saved secrets for one@catalog may not have been deleted. To remove them, make sure that " +
        "the user's claude-plugins.secrets.json is readable and valid JSON, and then delete the " +
        'entry "one@catalog" under "pluginSecrets". You can also revoke the secrets with their ' +
        "provider.",
    ],
  },
  {
    title: "gives the sentences of a removal in the order deleted, kept, and failed",
    outcome: {
      scope: "user",
      deleted: ["one@catalog"],
      undecided: {
        pluginIds: ["two@catalog"],
        scope: "project",
        file: "state.json",
        stores: ["options"],
      },
      failed: [{ store: "options", pluginIds: ["three@catalog"], reason: "unreadable" }],
    },
    lines: [
      "The removal also deleted the saved options of one@catalog.",
      "The saved options of two@catalog were kept, because state.json of the project scope " +
        "cannot be read, so it is not known whether two@catalog is still installed there. " +
        'To delete them, remove the entry "two@catalog" under "pluginConfigs" in the ' +
        "user's claude-plugins.json.",
      "Saved options for three@catalog may not have been deleted. To remove them, make sure " +
        "that the user's claude-plugins.json is valid and writable, and then delete the entry " +
        '"three@catalog" under "pluginConfigs".',
    ],
  },
] satisfies readonly {
  readonly title: string;
  readonly outcome: OptionDeleteOutcome;
  readonly lines: readonly string[];
}[]) {
  test(`D-PO4-06: ${title}`, () => {
    // arrange
    const expectedLines = lines;

    // act
    const said = removalOptionLines(outcome);

    // assert
    assert.deepStrictEqual(said, expectedLines);
  });
}

const ROW: PluginUninstalledMessage = {
  status: "uninstalled",
  name: "demo",
  version: "1.0.0",
  severity: "info",
  needsReload: true,
};

const UNDECIDED_AND_FAILED: OptionDeleteOutcome = {
  scope: "project",
  deleted: ["gone@catalog"],
  undecided: {
    pluginIds: ["kept@catalog"],
    scope: "user",
    file: "state.json",
    stores: ["options"],
  },
  failed: [{ store: "options", pluginIds: ["failed@catalog"], reason: "lock held" }],
};

for (const { title, pluginId, row, expected } of [
  {
    title: "a plugin whose options were kept gets {unreadable} and becomes a warning",
    pluginId: "kept@catalog",
    row: ROW,
    expected: { ...ROW, reasons: ["unreadable"], severity: "warning" },
  },
  {
    title: "a plugin whose deletion failed gets the reason after its own reasons",
    pluginId: "failed@catalog",
    row: { ...ROW, reasons: ["dependency pruned", "data kept"] },
    expected: {
      ...ROW,
      reasons: ["dependency pruned", "data kept", "lock held"],
      severity: "warning",
    },
  },
  {
    title: "a row that is a warning already stays one",
    pluginId: "failed@catalog",
    row: { ...ROW, reasons: ["stale workflow command"], severity: "warning" },
    expected: { ...ROW, reasons: ["stale workflow command", "lock held"], severity: "warning" },
  },
  {
    title: "a plugin whose options were deleted keeps its row",
    pluginId: "gone@catalog",
    row: ROW,
    expected: ROW,
  },
  {
    title: "a plugin that is in no list keeps its row",
    pluginId: "demo@catalog",
    row: { ...ROW, reasons: ["data kept"] },
    expected: { ...ROW, reasons: ["data kept"] },
  },
] satisfies readonly {
  readonly title: string;
  readonly pluginId: string;
  readonly row: PluginUninstalledMessage;
  readonly expected: PluginUninstalledMessage;
}[]) {
  test(`D-PO4-06: ${title}`, () => {
    // arrange
    const outcome = UNDECIDED_AND_FAILED;

    // act
    const reported = withOptionDeleteReason(row, pluginId, outcome);

    // assert
    assert.deepStrictEqual(reported, expected);
  });
}

for (const { title, reasons, expected } of [
  {
    title: "one reason once when both files failed for it",
    reasons: ["lock held", "lock held"],
    expected: ["lock held"],
  },
  {
    title: "each reason when the files failed for two",
    reasons: ["unreadable", "lock held"],
    expected: ["unreadable", "lock held"],
  },
] as const) {
  test(`D-PO4-06: a row gets ${title}`, () => {
    // arrange
    const pluginIds = ["demo@catalog"];
    const outcome: OptionDeleteOutcome = {
      scope: "user",
      deleted: [],
      failed: [
        { store: "secrets", pluginIds, reason: reasons[0] },
        { store: "options", pluginIds, reason: reasons[1] },
      ],
    };

    // act
    const reported = withOptionDeleteReason(ROW, "demo@catalog", outcome);

    // assert
    assert.deepStrictEqual(reported, { ...ROW, reasons: [...expected], severity: "warning" });
  });
}
