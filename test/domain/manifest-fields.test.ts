import assert from "node:assert/strict";
import { test } from "node:test";

import { noEffectFieldsNote } from "../../extensions/pi-claude-marketplace/domain/manifest-fields.ts";

const single = "plugin.json has a field that has no effect here: ";
const plural = "plugin.json has fields that have no effect here: ";

for (const name of [
  "name",
  "version",
  "description",
  "defaultEnabled",
  "dependencies",
  "userConfig",
  "skills",
  "commands",
  "agents",
  "workflows",
  "hooks",
  "mcpServers",
  "displayName",
  "author",
  "homepage",
  "repository",
  "license",
  "keywords",
  "engines",
  "optionalDependencies",
  "lspServers",
  "monitors",
  "themes",
  "outputStyles",
  "syntaxHighlighting",
  "channels",
  "experimental",
  "$schema",
  "metadata",
  "network",
  "types",
  "icon",
  "documentationUrl",
  "supportUrl",
  "privacyPolicyUrl",
  "termsOfServiceUrl",
  "bugs",
  "docs",
  "privacyPolicy",
  "screenshots",
  "support",
]) {
  test(`does not name ${name}`, () => {
    // arrange
    const manifest = { [name]: "ignored" };

    // act
    const note = noEffectFieldsNote(manifest, "community");

    // assert
    assert.strictEqual(note, undefined);
  });
}

const longName = "🚀".repeat(40);
for (const { manifest, expected } of [
  { manifest: {}, expected: undefined },
  { manifest: { "": 1 }, expected: undefined },
  { manifest: { "": 1, Author: {}, author: {} }, expected: single + "Author" },
  { manifest: { ["__proto__"]: true }, expected: single + "__proto__" },
  { manifest: { [longName]: 1 }, expected: single + longName },
  { manifest: { [longName + "x"]: 1 }, expected: single + longName },
  { manifest: { "\u001b[31mone\ntwo": 1 }, expected: single + "one two" },
  { manifest: { settings: {} }, expected: single + "settings" },
  { manifest: { settings: { agent: "" } }, expected: undefined },
  {
    manifest: { settings: { subagentStatusLine: { type: "command", command: "show" } } },
    expected: undefined,
  },
  { manifest: { settings: 1 }, expected: undefined },
  { manifest: { settings: null }, expected: undefined },
  { manifest: { settings: [] }, expected: undefined },
  { manifest: { binaries: {} }, expected: single + "binaries" },
]) {
  test(`reports only ineffective fields of ${JSON.stringify(manifest)}`, () => {
    // arrange
    const marketplace = "community";

    // act
    const note = noEffectFieldsNote(manifest, marketplace);

    // assert
    assert.strictEqual(note, expected);
  });
}

for (const marketplace of ["claude-plugins-official", "Claude-Plugins-Official"]) {
  test(`leaves binaries to the unsupported component reason in ${marketplace}`, () => {
    // arrange
    const manifest = { binaries: { tool: {} } };

    // act
    const note = noEffectFieldsNote(manifest, marketplace);

    // assert
    assert.strictEqual(note, undefined);
  });
}

for (const { count, names } of [
  { count: 2, names: "b, a" },
  { count: 10, names: "b, a, c, d, e, f, g, h, i, j" },
  { count: 11, names: "b, a, c, d, e, f, g, h, i, j, and 1 more" },
  { count: 12, names: "b, a, c, d, e, f, g, h, i, j, and 2 more" },
]) {
  test(`shows up to ten names in file order for ${count} fields`, () => {
    // arrange
    const keys = Array.from("bacdefghijkl").slice(0, count);
    const manifest = Object.fromEntries(keys.map((key) => [key, true]));

    // act
    const note = noEffectFieldsNote(manifest, "community");

    // assert
    assert.strictEqual(note, plural + names);
  });
}
