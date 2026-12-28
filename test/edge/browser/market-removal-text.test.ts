import assert from "node:assert/strict";
import test from "node:test";

import {
  marketRemovalQuestion,
  retentionReason,
} from "../../../extensions/pi-claude-marketplace/edge/browser/market-removal-text.ts";

const command = {
  action: "marketplace remove",
  scope: "user",
  marketplace: "tools",
  local: false,
} as const;
const known = {
  kind: "known",
  sourceKey: "tools",
  declarations: [],
  layerOnly: false,
  removed: [],
  held: [],
  kept: [],
  unused: [],
} as const;

test("the question names every uninstalled key, saved data and reload", () => {
  const removed = ["app@tools", "lib@tools"];
  const result = marketRemovalQuestion({ ...known, removed, unused: ["lib@tools"] }, command);
  assert.deepEqual(result, {
    canRun: true,
    lines: [
      "User / Base · tools",
      "Applies to all projects using this User installation. Project installations are unchanged.",
      "Remove the final marketplace declaration and its plugin declarations from both Base and Local.",
      "Will uninstall:",
      "  app@tools",
      "  lib@tools (unused dependency)",
      "Delete all marketplace data, including plugin data kept with --keep-data. No Keep data option.",
      "Reload after removal to update the active session.",
    ],
  });
});
test("a final record without installations still warns about retained data", () => {
  const result = marketRemovalQuestion(known, { ...command, scope: "project", local: true });
  assert.deepEqual(result.lines, [
    "Project / Local · tools",
    "Applies to this repository. User installations are unchanged.",
    "No plugin of this marketplace is installed in this scope.",
    "Delete all marketplace data, including plugin data kept with --keep-data. No Keep data option.",
  ]);
});
for (const local of [true, false]) {
  test("retention names the other declaration and holders for local = " + String(local), () => {
    const kept = [
      { key: "app@tools", neededBy: [], declaredInOther: true as const },
      { key: "neither@tools", neededBy: [] },
      { key: "orphan@tools", neededBy: [], dependency: true as const },
      { key: "lib@tools", neededBy: ["one@spare"] },
    ];
    const result = marketRemovalQuestion(
      { ...known, kept, layerOnly: true },
      { ...command, local },
    );
    assert.deepEqual(result.lines.slice(2), [
      "Remove this marketplace declaration and its plugin declarations from the selected configuration. The other configuration retains the marketplace.",
      "Will retain:",
      local ? "  app@tools (declared in Base)" : "  app@tools (declared in Local)",
      "  neither@tools (not declared in either configuration)",
      "  orphan@tools (dependency outside this removal)",
      "  lib@tools (needed by one@spare)",
    ]);
  });
}

test("one refusal per plugin names the enabled dependents", () => {
  const held = [
    { plugin: "a", dependents: ["one@spare"] },
    { plugin: "b", dependents: ["x@tools", "y@tools"] },
  ];
  const result = marketRemovalQuestion({ ...known, held }, command);
  assert.equal(result.canRun, false);
  assert.deepEqual(result.lines.slice(2), [
    { inspection: "⊘ one@spare needs a@tools. Uninstall one@spare first." },
    { inspection: "⊘ x@tools and y@tools need b@tools. Uninstall them first." },
  ]);
});
test("unknown is a refusal and catalog names cannot draw another row", () => {
  const result = marketRemovalQuestion(
    { kind: "blocked", declarer: "a\nb\u001b@tools" },
    { ...command, marketplace: "tools\u001b\n" },
  );
  assert.equal(result.canRun, false);
  assert.doesNotMatch(JSON.stringify(result.lines), /\\n|\\u001b/u);
  assert.match(JSON.stringify(result.lines), /the dependencies of .* cannot be read/u);
  assert.deepEqual(marketRemovalQuestion({ kind: "blocked" }, command).lines.at(-1), {
    inspection: "⊘ Cannot find out which plugins need them.",
  });
});

test("the question marks disabled holders and warns only about enabled ones", () => {
  // arrange
  const removed = ["lib@tools"];
  const needers = [{ key: "off@spare", enabled: false }];

  // act
  const disabled = marketRemovalQuestion({ ...known, removed, needers }, command);
  const enabled = marketRemovalQuestion(
    { ...known, removed, needers: [...needers, { key: "one@spare", enabled: true }] },
    command,
  );

  // assert
  assert.deepStrictEqual(disabled.lines.slice(5), [
    "Still needed by:",
    "  off@spare (disabled)",
    "Delete all marketplace data, including plugin data kept with --keep-data. No Keep data option.",
    "Reload after removal to update the active session.",
  ]);
  assert.deepStrictEqual(enabled.lines.slice(5), [
    "Still needed by:",
    "  off@spare (disabled)",
    "  one@spare",
    "Delete all marketplace data, including plugin data kept with --keep-data. No Keep data option.",
    "Plugins that still need them keep loading. The next /claude:plugin apply disables them while tools is missing.",
    "Reload after removal to update the active session.",
  ]);
});

test("the question names each unapplied declaration in the layer that loses it", () => {
  // arrange
  const declarations = [
    { layer: "Local", sourceKey: undefined, plugins: ["extra@tools", "app@tools", "lib@tools"] },
  ] as const;
  const preview = {
    ...known,
    declarations,
    removed: ["app@tools"],
    kept: [{ key: "lib@tools", neededBy: ["top@spare"] }],
  };

  // act
  const question = marketRemovalQuestion(preview, command);

  // assert
  assert.deepEqual(
    question.lines.filter(
      (line) => typeof line === "string" && line.startsWith("Remove plugin declaration"),
    ),
    ["Remove plugin declaration from Local: extra@tools."],
  );
});

test("a record without a declaration can still have an installation or be empty", () => {
  // arrange
  const preview = { ...known, undeclared: true } as const;

  // act
  const empty = marketRemovalQuestion(preview, command);
  const installed = marketRemovalQuestion({ ...preview, removed: ["app@tools"] }, command);

  // assert
  assert.equal(empty.canRun, true);
  assert.deepEqual(empty.lines.slice(2), [
    "No configuration declares this marketplace. This removes what is left of it.",
    "No plugin of this marketplace is installed in this scope.",
    "Delete all marketplace data, including plugin data kept with --keep-data. No Keep data option.",
  ]);
  assert.equal(installed.canRun, true);
  assert.deepEqual(installed.lines.slice(2, 5), [
    "No configuration declares this marketplace. This removes what is left of it.",
    "Will uninstall:",
    "  app@tools",
  ]);
});

test("only Cancel remains when all dependencies still have holders", () => {
  // arrange
  const kept = [
    { key: "lib@tools", neededBy: ["a@x", "b@y"] },
    { key: "top@tools", neededBy: ["a@x"] },
  ];

  // act
  const question = marketRemovalQuestion({ ...known, undeclared: true, kept }, command);

  // assert
  assert.equal(question.canRun, false);
  assert.deepEqual(question.lines.slice(2), [
    "No configuration declares this marketplace. This removes what is left of it.",
    { inspection: "⊘ Nothing to remove: a@x and b@y still need lib@tools and top@tools." },
  ]);
});

test("the saved reason limits long lists and uses a singular verb for one holder", () => {
  // arrange
  const kept = ["a", "b", "c", "d"].map((name) => ({
    key: name + "@tools",
    neededBy: ["one@spare"],
  }));

  // act
  const reason = retentionReason(kept, false);

  // assert
  assert.equal(reason, "one@spare needs a@tools, b@tools, c@tools and 1 more.");
});

for (const [unsure, warning] of [
  [{ kind: "unknown" }, "⚠ Cannot find out whether other plugins need them."],
  [
    { kind: "unknown", declarer: "one@spare" },
    "⚠ Cannot find out whether other plugins need them: the dependencies of one@spare cannot be read.",
  ],
] as const) {
  test("an optional read leaves Remove available with " + warning, () => {
    // arrange
    const preview = { ...known, removed: ["app@tools"], unsure };

    // act
    const question = marketRemovalQuestion(preview, command);

    // assert
    assert.equal(question.canRun, true);
    assert.deepEqual(question.lines[5], { inspection: warning });
  });
}

test("removal of a single declaration only deletes the removed plugin's data", () => {
  // arrange
  const preview = { ...known, layerOnly: true, removed: ["app@tools"] };

  // act
  const question = marketRemovalQuestion(preview, command);

  // assert
  assert.deepEqual(question.lines.slice(-2), [
    "Delete saved data for uninstalled plugins. Marketplace removal has no Keep data option.",
    "Reload after removal to update the active session.",
  ]);
});
