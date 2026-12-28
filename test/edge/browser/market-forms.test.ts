import assert from "node:assert/strict";
import test from "node:test";

import {
  addCommand,
  addFormOf,
  flipForm,
  marketFormCommand,
  flipButtons,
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

for (const [layer, autoupdateIn, local] of [
  ["both", {}, false],
  ["both", { base: true }, false],
  ["both", { base: true, local: false }, true],
  ["local", {}, true],
  ["base", {}, false],
] as const) {
  test(
    "PBM-05: opens on the deciding configuration of " + layer + " " + JSON.stringify(autoupdateIn),
    () => {
      // arrange
      const market = {
        name: "tools",
        scope: "project",
        layer,
        autoupdateIn,
        declarationKeys: { base: "first", local: "second" },
        plugins: [],
        source: "/tools",
        sourceKey: "/tools",
        installedCount: 0,
        pluginCount: 0,
      } as const;

      // act
      const form = flipForm(market);
      const command = marketFormCommand({ ...form, local: !local });
      const remove = marketFormCommand({ ...form, action: "marketplace remove" });

      // assert
      assert.equal(form.local, local);
      assert.deepStrictEqual(remove, {
        action: "marketplace remove",
        marketplace: "tools",
        scope: "project",
        local,
      });
      assert.deepStrictEqual(command, {
        action:
          layer === "both" && !local && "base" in autoupdateIn
            ? "marketplace noautoupdate"
            : "marketplace autoupdate",
        marketplace: "tools",
        scope: "project",
        local: !local,
        sourceKey: market.sourceKey,
        declarationKey: local ? "first" : "second",
      });
    },
  );
}

test("PBM-05: each direction has its count, explanation and command", () => {
  // arrange
  const market = {
    name: "tools",
    scope: "project",
    layer: "both",
    plugins: [],
    source: "/tools",
    sourceKey: "/tools",
    installedCount: 0,
    pluginCount: 0,
  } as const;
  const on = { ...market, name: "beta", autoupdateIn: { local: true } };
  const off = { ...market, name: "spare" };
  const page = { kind: "market-flips", scope: "all", local: false } as const;

  // act
  const all = flipButtons([market, on, off], page);
  const local = flipButtons([on], { ...page, scope: "project", local: true });
  const mixed = [market, on, { ...off, autoupdateIn: { base: true, local: false } }];
  const reverse = flipButtons(mixed, page);
  const localOnly = flipButtons(mixed, { ...page, local: true });
  const empty = flipButtons([], page);
  const none = flipButtons([{ ...market, layer: "none" }], page);
  const base = flipButtons([{ ...market, layer: "base" }], { ...page, local: true });

  // assert
  assert.deepStrictEqual(all.buttons, [
    {
      label: "Enable autoupdate (2)",
      note: "2 off. Also set Base for 1 more.",
      command: { action: "marketplace autoupdate" },
    },
    {
      label: "Disable autoupdate (1)",
      note: "1 marketplace currently on; set it off.",
      command: { action: "marketplace noautoupdate" },
    },
  ]);
  assert.deepStrictEqual(
    local.buttons.map(({ command }) => command),
    [{ action: "marketplace noautoupdate", scope: "project", local: true }],
  );
  assert.equal(reverse.buttons[1]?.note, "1 on. Also set Base for 1 more.");
  assert.ok(localOnly.buttons.every(({ note }) => !note.includes("Base")));
  assert.equal(empty.empty, "No marketplaces in this scope");
  assert.equal(none.empty, "No marketplace declarations in this scope");
  assert.equal(base.empty, "No marketplace declarations in Local configuration");
});
