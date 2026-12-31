import assert from "node:assert/strict";
import test from "node:test";

import {
  chosenRemoval,
  removalQuestion,
} from "../../../extensions/pi-claude-marketplace/edge/browser/removal-text.ts";

import type { InstalledDependents } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/removal-preview.ts";
import type { RemovalExpectation } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts";

const expected = {
  plugin: "app",
  marketplace: "tools",
  scope: "project",
  local: false,
  declared: true,
  retainedBy: null,
  keepData: false,
  prune: true,
  pruned: [],
} as const satisfies RemovalExpectation;

/** What a read of a plugin gives that nobody needs. */
const nobody = { kind: "known", plugins: [], pruned: [], needers: [] } as const;

const head = [
  "Project / Base \u00b7 app",
  "Applies to this repository. User installations are unchanged.",
];
const tail = [
  "Prune unused dependency installations throughout this scope. Their disabled declarations may be removed from both Base and Local.",
  "Reload after removal to update the active session.",
];

for (const { title, preview, chosen } of [
  { title: "Prune by default", preview: expected, chosen: { prune: true } },
  {
    title: "Keep data",
    preview: { ...expected, keepData: true, prune: false },
    chosen: { keepData: true },
  },
  {
    title: "no option while the other configuration keeps the plugin",
    preview: { ...expected, retainedBy: "local", keepData: true },
    chosen: {},
  },
] as const) {
  test("PBL-08: a removal names " + title, () => {
    // act
    const options = chosenRemoval(preview);

    // assert
    assert.deepStrictEqual(options, chosen);
  });
}

for (const [title, dependents] of [
  ["that nobody needs", nobody],
  ["that its scope does not have any more", undefined],
] as const) {
  test("PBL-08: the question about a plugin " + title + " says what goes", () => {
    // act
    const question = removalQuestion(expected, dependents);

    // assert
    assert.deepStrictEqual(question, {
      lines: [...head, "Delete saved plugin data.", "Will uninstall:", "  app@tools", ...tail],
      canRun: true,
    });
  });
}

test("PBL-08: the question says what the removal keeps", () => {
  // act
  const question = removalQuestion(
    { ...expected, scope: "user", keepData: true, prune: false },
    nobody,
  );

  // assert
  assert.deepStrictEqual(question, {
    lines: [
      "User / Base \u00b7 app",
      "Applies to all projects using this User installation. Project installations are unchanged.",
      "Keep saved plugin data.",
      "Will uninstall:",
      "  app@tools",
      "Leave unused dependency installations in place.",
      "Reload after removal to update the active session.",
    ],
    canRun: true,
  });
});

for (const [keepData, data] of [
  [false, "Delete saved plugin data, also of the unused dependencies."],
  [true, "Keep saved plugin data, also of the unused dependencies."],
] as const) {
  test(`PBL-08: the question names what Prune takes when Keep data is ${keepData}`, () => {
    // arrange
    const pruned = ["old@tools", "core@more"];

    // act
    const question = removalQuestion({ ...expected, keepData, pruned }, { ...nobody, pruned });

    // assert
    assert.deepStrictEqual(question, {
      lines: [
        ...head,
        data,
        "Will uninstall:",
        "  app@tools",
        "  core@more (unused dependency)",
        "  old@tools (unused dependency)",
        ...tail,
      ],
      canRun: true,
    });
  });
}

const off = { key: "off@tools", enabled: false };
const top = { key: "top@tools", enabled: true };
for (const { title, plugins, pruned, lines } of [
  {
    title: "enabled ones",
    plugins: [{ key: "a@tools", enabled: true }, top],
    lines: [
      "Still needed by:",
      "  a@tools",
      "  top@tools",
      "The next /claude:plugin apply installs app again for them. If it cannot, it disables them.",
    ],
  },
  {
    title: "disabled ones",
    plugins: [off],
    lines: [
      "Still needed by:",
      "  off@tools (disabled)",
      "Enabling a disabled one fails until app is installed again.",
    ],
  },
  {
    title: "both kinds",
    plugins: [off, top],
    lines: [
      "Still needed by:",
      "  off@tools (disabled)",
      "  top@tools",
      "The next /claude:plugin apply installs app again for the enabled ones. If it cannot, it disables them.",
      "Enabling a disabled one fails until app is installed again.",
    ],
  },
  {
    title: "none but one that Prune takes",
    plugins: [top],
    pruned: ["top@tools"],
    lines: [],
  },
] as const satisfies readonly {
  title: string;
  plugins: readonly { key: string; enabled: boolean }[];
  pruned?: readonly string[];
  lines: readonly string[];
}[]) {
  test("PBL-08: the question names the plugins that still need the one that goes: " + title, () => {
    // arrange
    const dependents: InstalledDependents = { ...nobody, plugins };

    // act
    const question = removalQuestion({ ...expected, pruned: pruned ?? [] }, dependents);

    // assert
    const from = question.lines.indexOf("  app@tools") + 1 + (pruned?.length ?? 0);
    assert.deepStrictEqual(question.lines.slice(from), [...lines, ...tail]);
    assert.equal(question.canRun, true);
  });
}

for (const { title, dependents, line } of [
  {
    title: "one plugin that needs a dependency",
    dependents: { ...nobody, needers: ["top@tools"] },
    line: "\u2298 top@tools needs this plugin. Uninstall top@tools first.",
  },
  {
    title: "two plugins that need a dependency",
    dependents: { ...nobody, needers: ["old@tools", "top@tools"] },
    line: "\u2298 old@tools and top@tools need this plugin. Uninstall them first.",
  },
  {
    title: "three plugins that need a dependency",
    dependents: { ...nobody, needers: ["a@tools", "old@tools", "top@tools"] },
    line: "\u2298 a@tools, old@tools and top@tools need this plugin. Uninstall them first.",
  },
  {
    title: "the plugin that cannot be read",
    dependents: { kind: "unknown", declarer: "other@spare" },
    line: "\u2298 Cannot find out which plugins need app@tools: the dependencies of other@spare cannot be read.",
  },
  {
    title: "no plugin when the whole read failed",
    dependents: { kind: "unknown" },
    line: "\u2298 Cannot find out which plugins need app@tools.",
  },
] as const) {
  test("PBL-08: a removal that cannot run names " + title, () => {
    // act
    const question = removalQuestion(expected, dependents);

    // assert
    assert.deepStrictEqual(question, {
      lines: [...head, { inspection: line }],
      canRun: false,
    });
  });
}

for (const dependents of [{ ...nobody, plugins: [top] }, { kind: "unknown" }] as const) {
  test(`PBL-08: the removal of one declaration names what stays when the needs are ${dependents.kind}`, () => {
    // act
    const question = removalQuestion(
      { ...expected, local: true, retainedBy: "base", keepData: true, prune: false },
      dependents,
    );

    // assert
    assert.deepStrictEqual(question, {
      lines: [
        "Project / Local \u00b7 app",
        "Applies to this repository. User installations are unchanged.",
        "Remove only this declaration. The other configuration still declares this plugin\u003b its installation and saved data remain. Pruning is skipped.",
        "Will retain:",
        "  app@tools",
      ],
      canRun: true,
    });
  });
}
