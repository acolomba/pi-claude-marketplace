import assert from "node:assert/strict";
import test from "node:test";

import {
  addCommand,
  addFormOf,
  newAddForm,
  scopeForm,
} from "../../../extensions/pi-claude-marketplace/edge/browser/market-forms.ts";

test("PBM-01: a new form chooses Base of User", () => {
  // act
  const form = newAddForm();

  // assert
  assert.deepStrictEqual(form, { scope: "user", local: false });
});

test("PBO-05: the form of a new attempt has the choices of the first one", () => {
  // act
  const form = addFormOf({
    action: "marketplace add",
    source: "../m",
    scope: "project",
    local: true,
  });

  // assert
  assert.deepStrictEqual(form, { scope: "project", local: true });
});

for (const { text, source } of [
  { text: "owner/repo", source: "owner/repo" },
  { text: "  ../my tools\t", source: "../my tools" },
  { text: "--scope", source: "--scope" },
]) {
  test("PBM-01: a form adds the source " + JSON.stringify(text), () => {
    // act
    const command = addCommand({ scope: "project", local: true }, text);

    // assert
    assert.deepStrictEqual(command, {
      action: "marketplace add",
      source,
      scope: "project",
      local: true,
    });
  });
}

for (const text of ["", " \t"]) {
  test("PBM-01: a form without a source makes no command of " + JSON.stringify(text), () => {
    // act
    const command = addCommand(newAddForm(), text);

    // assert
    assert.equal(command, undefined);
  });
}

test("the scope choices name one scope or both", () => {
  // act
  const commands = (["all", "project", "user"] as const).map(scopeForm);
  // assert
  assert.deepStrictEqual(commands, [
    { action: "marketplace update" },
    { action: "marketplace update", scope: "project" },
    { action: "marketplace update", scope: "user" },
  ]);
});
