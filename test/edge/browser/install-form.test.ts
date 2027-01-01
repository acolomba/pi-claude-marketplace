import assert from "node:assert/strict";
import test from "node:test";
import { stripVTControlCharacters } from "node:util";

import {
  afterDownload,
  applyWarning,
  chosenOptions,
  isInstallable,
  needsPartial,
  openingItem,
  partialRequest,
  selectedLabel,
  selectedRows,
} from "../../../extensions/pi-claude-marketplace/edge/browser/install-form.ts";

test("An install warns again only when a different declaration disables a plugin", () => {
  // arrange
  const prior = [{ key: "app@tools", layer: "Base" }] as const;
  const current = [{ key: "app@tools", layer: "Local" }] as const;

  // act
  const changed = applyWarning("user", current, prior);
  const same = applyWarning("user", current, current);
  const enabled = applyWarning("user", [], prior);

  // assert
  assert.deepStrictEqual(changed, [
    "Install will enable these plugins in User scope.",
    "app@tools (Local)",
  ]);
  assert.deepStrictEqual(same, []);
  assert.deepStrictEqual(enabled, []);
});

for (const { status, needs, item } of [
  { status: "available", needs: false, item: 4 },
  { status: "remote", needs: false, item: 4 },
  { status: "partially-available", needs: true, item: 0 },
  { status: "partially-installed", needs: false, item: 4 },
  { status: "unavailable", needs: false, item: 4 },
] as const) {
  test(`PBL-03: the form of a plugin that is ${status} opens on item ${item} of 5`, () => {
    // act
    const actual = { needs: needsPartial(status), item: openingItem(status, 5) };

    // assert
    assert.deepStrictEqual(actual, { needs, item });
  });
}

for (const { options, expected } of [
  { options: { partial: false }, expected: {} },
  { options: { partial: true }, expected: { partial: true } },
]) {
  test(`PBL-01: a selection names the options ${JSON.stringify(expected)}`, () => {
    // act
    const chosen = chosenOptions(options);

    // assert
    assert.deepStrictEqual(chosen, expected);
  });
}

for (const { status, isOffered, found } of [
  { status: "available", isOffered: true, found: undefined },
  { status: "partially-available", isOffered: true, found: "needs-partial" },
  { status: "unavailable", isOffered: false, found: "unavailable" },
  // Another Pi can remove the source again before the browser reads it.
  { status: "remote", isOffered: true, found: undefined },
] as const) {
  const end = found ?? "nothing";
  test(`PBL-03: a download that leaves the plugin ${status} finds ${end}`, () => {
    // act
    const answers = { isOffered: isInstallable(status), found: afterDownload(status) };

    // assert
    assert.deepStrictEqual(answers, { isOffered, found });
  });
}

for (const { partial, request } of [
  { partial: false, request: "fmt needs Force install." },
  { partial: true, request: "Review the omissions before choosing Force install." },
]) {
  test(`PBL-03: asks for a consent with Partial ${partial ? "on" : "off"}`, () => {
    // act
    const text = partialRequest("fmt", partial);

    // assert
    assert.equal(text, request);
  });
}

for (const count of [1, 12]) {
  test(`PBL-05: the row of a form with ${String(count)} plugins names the count`, () => {
    // act
    const label = selectedLabel(count);

    // assert
    assert.equal(label, `Selected plugins (${String(count)})`);
  });
}

const long = "one two three four five six seven eight nine ten eleven twelve";
for (const { title, name, description, expected } of [
  {
    title: "without a description",
    name: "app@tools",
    description: "",
    expected: { first: "app@tools", more: [] },
  },
  {
    title: "with a short description",
    name: "app@tools",
    description: "one two",
    expected: { first: "app@tools", more: ["one two"] },
  },
  {
    title: "with a long description, which ends in a cut",
    name: "app@tools",
    description: long,
    expected: {
      first: "app@tools",
      more: ["one two three four", "five six seven eig\u2026"],
    },
  },
  {
    title: "with a long name, which is never cut",
    name: "a-plugin-with-a-name@of-a-marketplace",
    description: "one",
    expected: { first: "a-plugin-with-a-nam", more: ["e@of-a-marketplace", "one"] },
  },
]) {
  test("PBL-05: the rows of a selected plugin " + title, () => {
    // act
    const { first, more } = selectedRows(name, description, 30);

    // assert
    assert.deepStrictEqual({ first, more: more.map(stripVTControlCharacters) }, expected);
  });
}
