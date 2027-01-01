import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  afterInstall,
  afterRefresh,
  hiddenCount,
  isAddable,
  isChecked,
  membersOf,
  toggleCheck,
} from "../../../extensions/pi-claude-marketplace/edge/browser/selection.ts";

import type {
  MarketplaceEntry,
  PluginEntry,
} from "../../../extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts";
import type { Checked } from "../../../extensions/pi-claude-marketplace/edge/browser/selection.ts";

function plugin(name: string, changes: Partial<PluginEntry> = {}): PluginEntry {
  return {
    name,
    displayName: undefined,
    marketplace: "tools",
    version: "1.0.0",
    description: undefined,
    status: "available",
    installed: false,
    scope: "project",
    layer: "none",
    toggleLocal: false,
    isDependency: false,
    fetchable: false,
    ...changes,
  };
}

/** A marketplace whose plugins have its name and its scope. */
function market(
  plugins: readonly PluginEntry[],
  changes: Partial<MarketplaceEntry> = {},
): MarketplaceEntry {
  const { name = "tools", scope = "project" } = changes;
  return {
    name,
    scope,
    source: "/" + name,
    sourceKey: "/" + name,
    layer: "base",
    pluginCount: plugins.length,
    installedCount: 0,
    plugins: plugins.map((p) => ({ ...p, marketplace: name, scope })),
    ...changes,
  };
}

const checkedOf = (...plugins: PluginEntry[]) =>
  plugins.reduce<Checked>(toggleCheck, new Set<string>());
const labels = (plugins: readonly PluginEntry[]) =>
  plugins.map((p) => p.name + "@" + p.marketplace + " " + p.scope);
const app = plugin("app");
const kit = plugin("kit");
const lint = plugin("lint", { marketplace: "extras" });

describe("isAddable", () => {
  for (const [status, isInstalled, expected] of [
    ["available", false, true],
    ["partially-available", false, true],
    ["remote", false, true],
    ["unavailable", false, false],
    ["installed", true, false],
    ["disabled", true, false],
    ["upgradable", true, false],
    ["partially-installed", true, false],
    ["partially-upgradable", true, false],
  ] as const) {
    test("PBL-04: says " + String(expected) + " for a plugin that is " + status, () => {
      // act
      const result = isAddable(plugin("app", { status, installed: isInstalled }));

      // assert
      assert.equal(result, expected);
    });
  }
});

describe("toggleCheck", () => {
  test("TUI-S45: checks a plugin in both scopes at once, and not one of another marketplace", () => {
    // act
    const once = toggleCheck(new Set(), app);
    const twice = toggleCheck(once, plugin("app", { scope: "user" }));

    // assert
    assert.equal(isChecked(once, app), true);
    assert.equal(isChecked(once, plugin("app", { scope: "user" })), true);
    assert.equal(isChecked(once, plugin("app", { marketplace: "extras" })), false);
    assert.deepStrictEqual([...twice], []);
  });
});

describe("membersOf", () => {
  const markets = [
    market([kit, app], { scope: "user" }),
    market([app, plugin("old", { installed: true, status: "installed" })]),
    market([plugin("app"), lint], { name: "extras" }),
  ];
  const checked = checkedOf(
    lint,
    kit,
    app,
    plugin("app", { marketplace: "extras" }),
    plugin("old"),
  );

  test("PBL-05: gives each checked plugin once, in the order of the list", () => {
    // act
    const members = membersOf(markets, checked, undefined);

    // assert
    assert.deepStrictEqual(labels(members), [
      "app@extras project",
      "app@tools project",
      "kit@tools user",
      "lint@extras project",
    ]);
  });

  test("PBL-04: gives only the plugins of one marketplace", () => {
    // act
    const members = membersOf(markets, checked, "extras");

    // assert
    assert.deepStrictEqual(labels(members), ["app@extras project", "lint@extras project"]);
  });

  test("gives nothing without a check", () => {
    // act
    const members = membersOf(markets, new Set(), undefined);

    // assert
    assert.deepStrictEqual(members, []);
  });
});

describe("hiddenCount", () => {
  for (const [title, rows, expected] of [
    ["all of them", [app, kit, plugin("other")], 0],
    ["one of them", [kit], 1],
    ["the row of the other scope", [plugin("app", { scope: "user" }), kit], 0],
    ["a plugin with the same name", [plugin("app", { marketplace: "extras" }), kit], 1],
    ["the installed row of a member", [plugin("app", { installed: true }), kit], 1],
    ["none", [], 2],
  ] as const) {
    test("TUI-S87: counts the members without a box when the list has " + title, () => {
      // act
      const count = hiddenCount([app, kit], rows);

      // assert
      assert.equal(count, expected);
    });
  }
});

describe("afterInstall", () => {
  test("TUI-S45: ends the checks of the installed plugins, whichever scope they went into", () => {
    // act
    const checked = afterInstall(checkedOf(app, kit, lint), [
      plugin("app", { scope: "user" }),
      { name: "lint", marketplace: "tools" },
    ]);

    // assert
    assert.deepStrictEqual(checked, checkedOf(kit, lint));
  });
});

describe("afterRefresh", () => {
  const unread = { pluginCount: undefined };
  const held = plugin("app", { status: "installed", installed: true });
  for (const { title, markets, isKept } of [
    { title: "is still there", markets: [market([app])], isKept: true },
    {
      title: "is unavailable now",
      markets: [market([plugin("app", { status: "unavailable" })])],
      isKept: false,
    },
    {
      title: "is installed in one scope and offered in the other",
      markets: [
        market([plugin("app", { status: "installed", installed: true })]),
        market([app], { scope: "user" }),
      ],
      isKept: true,
    },
    {
      title: "lost one of its two marketplaces",
      markets: [market([app], { scope: "user" })],
      isKept: true,
    },
    { title: "lost its marketplace", markets: [market([app], { name: "extras" })], isKept: false },
    { title: "left its catalog", markets: [market([kit])], isKept: false },
    {
      title: "stands in a catalog that nobody can read",
      markets: [market([], unread)],
      isKept: true,
    },
    {
      title: "left the catalog of a marketplace beside an unread one of the same name",
      markets: [market([kit]), market([], { ...unread, scope: "user" })],
      isKept: true,
    },
    {
      title: "left its catalog beside an unread one of another name",
      markets: [market([kit]), market([], { ...unread, name: "extras" })],
      isKept: false,
    },
  ]) {
    test(
      "TUI-S45: a plugin that " + title + (isKept ? " stays" : " is no longer") + " checked",
      () => {
        // act
        const checked = afterRefresh(checkedOf(app), markets, markets);

        // assert
        assert.equal(isChecked(checked, app), isKept);
      },
    );
  }

  const offered = market([app, lint], { scope: "user" });
  for (const { title, before, after, isKept } of [
    { title: "a fetch left as it was", before: [offered], after: [offered], isKept: true },
    {
      title: "a fetch found partial",
      before: [market([plugin("app", { status: "remote" })])],
      after: [market([plugin("app", { status: "partially-available" })])],
      isKept: true,
    },
    {
      title: "a fetch found unavailable",
      before: [market([plugin("app", { status: "remote" })])],
      after: [market([plugin("app", { status: "unavailable" })])],
      isKept: false,
    },
    {
      title: "came into the scope of its row",
      before: [market([app]), offered],
      after: [market([held]), offered],
      isKept: false,
    },
    {
      title: "came into the other scope with its marketplace",
      before: [offered],
      after: [market([held]), offered],
      isKept: false,
    },
    {
      title: "was installed in the other scope before",
      before: [market([held]), offered],
      after: [market([held]), offered],
      isKept: true,
    },
    {
      title: "shows again as installed with its catalog",
      before: [market([], unread), offered],
      after: [market([held]), offered],
      isKept: true,
    },
    {
      title: "has the name of one that came in from another marketplace",
      before: [offered],
      after: [offered, market([held], { name: "extras" })],
      isKept: true,
    },
    {
      title: "stays on offer while another one came in",
      before: [market([app, kit])],
      after: [market([app, plugin("kit", { status: "installed", installed: true })])],
      isKept: true,
    },
  ]) {
    test(
      "TUI-S45: a plugin that " + title + (isKept ? " stays" : " is no longer") + " checked",
      () => {
        // act
        const checked = afterRefresh(checkedOf(app), before, after);

        // assert
        assert.equal(isChecked(checked, app), isKept);
      },
    );
  }
});
