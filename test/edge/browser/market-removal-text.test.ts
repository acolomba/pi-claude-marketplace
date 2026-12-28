import assert from "node:assert/strict";
import test from "node:test";

import { marketRemovalQuestion } from "../../../extensions/pi-claude-marketplace/edge/browser/market-removal-text.ts";

const command = {
  action: "marketplace remove",
  scope: "user",
  marketplace: "tools",
  local: false,
} as const;
const known = {
  kind: "known",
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
      "Delete saved data for uninstalled plugins. Marketplace removal has no Keep data option.",
      "Reload after removal to update the active session.",
    ],
  });
});
test("a marketplace with no installations has no data warning", () => {
  const result = marketRemovalQuestion(known, { ...command, scope: "project", local: true });
  assert.deepEqual(result.lines, [
    "Project / Local · tools",
    "Applies to this repository. User installations are unchanged.",
    "No plugin of this marketplace is installed in this scope.",
  ]);
});
for (const local of [true, false]) {
  test("retention names the other declaration and holders for local = " + String(local), () => {
    const kept = [
      { key: "app@tools", neededBy: [] },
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
    { kind: "unknown", declarer: "a\nb\u001b@tools" },
    { ...command, marketplace: "tools\u001b\n" },
  );
  assert.equal(result.canRun, false);
  assert.doesNotMatch(JSON.stringify(result.lines), /\\n|\\u001b/u);
  assert.match(JSON.stringify(result.lines), /the dependencies of .* cannot be read/u);
  assert.deepEqual(marketRemovalQuestion({ kind: "unknown" }, command).lines.at(-1), {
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
    "Delete saved data for uninstalled plugins. Marketplace removal has no Keep data option.",
    "Reload after removal to update the active session.",
  ]);
  assert.deepStrictEqual(enabled.lines.slice(5), [
    "Still needed by:",
    "  off@spare (disabled)",
    "  one@spare",
    "Delete saved data for uninstalled plugins. Marketplace removal has no Keep data option.",
    "Plugins that still need them keep loading. The next /claude:plugin apply disables them while tools is missing.",
    "Reload after removal to update the active session.",
  ]);
});
