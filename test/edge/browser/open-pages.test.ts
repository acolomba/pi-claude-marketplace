import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  renewInspection,
  renewPages,
  withMembers,
  withoutMarket,
} from "../../../extensions/pi-claude-marketplace/edge/browser/open-pages.ts";

import type {
  MarketplaceEntry,
  PluginEntry,
} from "../../../extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts";
import type { PluginInfoRow } from "../../../extensions/pi-claude-marketplace/shared/notification-types.ts";
import type { Scope } from "../../../extensions/pi-claude-marketplace/shared/types.ts";

const info: PluginInfoRow = { name: "app", status: "available", componentsResolved: false };

function plugin(changes: Partial<PluginEntry> = {}): PluginEntry {
  return {
    name: "app",
    displayName: undefined,
    marketplace: "tools",
    version: "1",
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

function market(plugins: PluginEntry[], scope: Scope = "project"): MarketplaceEntry {
  return {
    name: "tools",
    scope,
    source: "/tools",
    sourceKey: "/tools",
    layer: "base",
    pluginCount: plugins.length,
    installedCount: 0,
    plugins,
  };
}

const oldApp = plugin();
const old = market([oldApp]);
const current = plugin({ status: "installed", installed: true, layer: "base" });
const lib = plugin({ name: "lib", status: "installed", installed: true });
const user = market([plugin({ scope: "user" })], "user");
const fresh = market([lib, current]);
const detail = { kind: "detail", plugin: oldApp, info } as const;

const choices = { local: true, partial: true } as const;

function pages() {
  return [
    { page: { kind: "market", market: old, installed: [] }, cursor: 1 },
    { page: { kind: "catalog", market: old, query: "ap" }, cursor: 2 },
    { page: { kind: "change", market: old, ...choices }, cursor: 6 },
    { page: detail, cursor: 3 },
    { page: { kind: "form", operation: "install", detail, ...choices }, cursor: 4 },
    { page: { kind: "remove", operation: "uninstall", detail }, cursor: 5 },
  ] as const;
}

/** The records that the browser has now. */
function records(...markets: MarketplaceEntry[]) {
  const market = (name: string, scope: Scope) =>
    markets.find((entry) => entry.name === name && entry.scope === scope);
  return {
    market,
    plugin: ({ name, marketplace, scope }: PluginEntry) =>
      market(marketplace, scope)?.plugins.find((entry) => entry.name === name),
  };
}

describe("renewPages", () => {
  test("PBM-05: preserves the choice of a marketplace form over a refresh", () => {
    // arrange
    const page = {
      kind: "market-form",
      market: old,
      action: "marketplace autoupdate",
      local: true,
    } as const;
    const position = { page, cursor: 1 };

    // act
    renewPages([position], records(fresh));

    // assert
    assert.deepStrictEqual(position.page, { ...page, market: fresh });
  });

  test("PBO-02: gives each page the record with the same scope, marketplace and name", () => {
    // arrange
    const positions = pages().map((position) => ({ ...position }));

    // act
    renewPages(positions, records(user, fresh));

    // assert
    const renewed = { ...detail, plugin: current };
    assert.deepStrictEqual(positions, [
      { page: { kind: "market", market: fresh, installed: ["app", "lib"] }, cursor: 1 },
      { page: { kind: "catalog", market: fresh, query: "ap" }, cursor: 2 },
      { page: { kind: "change", market: fresh, ...choices }, cursor: 6 },
      { page: renewed, cursor: 3 },
      { page: { kind: "form", operation: "install", detail: renewed, ...choices }, cursor: 4 },
      { page: { kind: "remove", operation: "uninstall", detail: renewed }, cursor: 5 },
    ]);
  });

  for (const [title, markets] of [
    ["marketplace", [user]],
    ["plugin", [market([lib])]],
  ] as const) {
    test("PBO-02: a page keeps the plugin when its " + title + " is gone", () => {
      // arrange
      const positions = pages()
        .slice(3)
        .map((position) => ({ ...position }));

      // act
      renewPages(positions, records(...markets));

      // assert
      assert.deepStrictEqual(positions, pages().slice(3));
    });
  }

  test("PBO-02: renews the Info of a marketplace and leaves that of a plugin", () => {
    // arrange
    const ofPlugin = { kind: "info", of: detail } as const;
    const positions = [
      { page: { kind: "info", of: { kind: "market", market: old, installed: [] } } },
      { page: ofPlugin },
    ] as const;
    const renewed = positions.map((position) => ({ ...position }));

    // act
    renewPages(renewed, records(fresh));

    // assert
    const of = { kind: "market", market: fresh, installed: ["app", "lib"] };
    assert.deepStrictEqual(renewed, [{ page: { kind: "info", of } }, { page: ofPlugin }]);
  });

  test("PBO-02: renews the offer in the form of a checked plugin and leaves a form without one", () => {
    // arrange
    const batch = { kind: "batch", market: undefined, ...choices } as const;
    const several = { page: batch };
    const positions = [{ page: { ...batch, offer: { ...detail, info } } }, several].map(
      (position) => ({ ...position }),
    );

    // act
    renewPages(positions, records(fresh));

    // assert
    assert.deepStrictEqual(positions, [
      { page: { ...batch, offer: { ...detail, plugin: current } } },
      several,
    ]);
  });

  test("PBO-02: the pages of a marketplace that is gone keep it", () => {
    // arrange
    const positions = pages()
      .slice(0, 3)
      .map((position) => ({ ...position }));

    // act
    renewPages(positions, records(user));

    // assert
    assert.deepStrictEqual(positions, pages().slice(0, 3));
  });

  test("leaves a page without a record as it is", () => {
    // arrange
    const kinds = ["root", "filters", "message", "clear", "document", "bootstrap"] as const;
    const everything = { kind: "change", market: undefined, ...choices } as const;
    const before = [...kinds.map((kind) => ({ kind })), everything];
    const positions = before.map((page) => ({ page }));

    // act
    renewPages(positions, records(fresh));

    // assert
    assert.ok(positions.every(({ page }, index) => page === before[index]));
  });
});

describe("withMembers", () => {
  const root = { page: { kind: "root" } } as const;
  const catalog = { page: { kind: "catalog", market: old } } as const;
  const ofAll = { page: { kind: "batch", market: undefined, ...choices } } as const;
  const ofOne = { page: { kind: "batch", market: old, ...choices } } as const;
  const listOfOne = { page: { kind: "members", market: old } } as const;
  const above = { page: detail } as const;
  const positions = [root, ofAll, catalog, ofOne, listOfOne, above];

  for (const { title, count, expected } of [
    {
      title: "keeps every page while the batches have plugins",
      count: () => 1,
      expected: positions,
    },
    {
      title: "leaves the pages of the batch that lost its last plugin, not the page above",
      count: (shown: MarketplaceEntry | undefined) => (shown ? 0 : 2),
      expected: [root, ofAll, catalog, above],
    },
    {
      title: "leaves all pages of empty batches",
      count: () => 0,
      expected: [root, catalog, above],
    },
  ]) {
    test("PBL-05: " + title, () => {
      // act
      const kept = withMembers(positions, count);

      // assert
      assert.deepStrictEqual(kept, expected);
    });
  }
});

describe("renewInspection", () => {
  const read: PluginInfoRow = { ...info, status: "installed", description: "New" };

  test("PBC-05: gives the page and the Info of a plugin what was read", () => {
    // arrange
    const positions = [{ page: detail }, { page: { kind: "info", of: detail } }] as const;
    const renewed = positions.map((position) => ({ ...position }));

    // act
    renewInspection(renewed, { plugin: current, info: read });

    // assert
    const now = { kind: "detail", plugin: current, info: read };
    assert.deepStrictEqual(renewed, [{ page: now }, { page: { kind: "info", of: now } }]);
  });

  for (const [title, version, partial] of [
    ["the same offer, and keeps the consent", "2", true],
    ["another offer, and ends the consent", "3", false],
  ] as const) {
    test("PBL-07: gives the form of an update " + title, () => {
      // arrange
      const offer: PluginInfoRow = { ...info, version: "2" };
      const shown = { ...detail, offer };
      const options = { ...choices, partial: true };
      const form = { kind: "form", operation: "update", detail: shown, ...options } as const;
      const renewed = [{ page: form }];

      // act
      renewInspection(renewed, { plugin: current, info: read, offer: { ...offer, version } });

      // assert
      const now = { kind: "detail", plugin: current, info: read, offer: { ...offer, version } };
      assert.deepStrictEqual(renewed, [{ page: { ...form, detail: now, partial } }]);
    });
  }

  for (const [title, order, isTaken] of [
    ["leaves what a later read found", 1, false],
    ["takes a read that began later", 3, true],
  ] as const) {
    test("PBL-07: " + title, () => {
      // arrange
      const page = { ...detail, order: 2 };
      const renewed = [{ page }, { page: { kind: "info", of: page } as const }];

      // act
      renewInspection(renewed, { plugin: current, info: read, order });

      // assert
      const now = isTaken ? { kind: "detail", plugin: current, info: read, order } : page;
      assert.deepStrictEqual(renewed, [{ page: now }, { page: { kind: "info", of: now } }]);
    });
  }

  test("D-RG17-17: gives the form of a reinstall another offer, and keeps its choices", () => {
    // arrange
    const offer: PluginInfoRow = { ...info, version: "2" };
    const options = { ...choices, partial: false, keepData: true };
    const form = { kind: "form", operation: "reinstall", detail, ...options } as const;
    const renewed = [{ page: form }];

    // act
    renewInspection(renewed, { plugin: current, info: read, offer });

    // assert
    const now = { kind: "detail", plugin: current, info: read, offer };
    assert.deepStrictEqual(renewed, [{ page: { ...form, detail: now } }]);
  });

  for (const [title, other] of [
    ["name", { name: "lib" }],
    ["marketplace", { marketplace: "more" }],
    ["scope", { scope: "user" }],
  ] as const) {
    test("PBC-05: leaves the pages of a plugin with another " + title, () => {
      // arrange
      const page = { ...detail, plugin: plugin(other) };
      const positions = [{ page }, { page: { kind: "info", of: page } }] as const;
      const renewed = positions.map((position) => ({ ...position }));

      // act
      renewInspection(renewed, { plugin: current, info: read });

      // assert
      assert.deepStrictEqual(renewed, [...positions]);
    });
  }

  test("PBC-05: leaves a form with what the user confirms, and the Info of a marketplace", () => {
    // arrange
    const of = { kind: "market", market: old, installed: [] } as const;
    const positions = [...pages(), { page: { kind: "info", of } }] as const;
    const renewed = positions
      .filter(({ page }) => page.kind !== "detail")
      .map((position) => ({ ...position }));
    const before = structuredClone(renewed);

    // act
    renewInspection(renewed, { plugin: current, info: read });

    // assert
    assert.deepStrictEqual(renewed, before);
  });
});

describe("withoutMarket", () => {
  const removed = { marketplace: "tools", scope: "project" } as const;
  const root = { page: { kind: "root" } } as const;
  const of = { kind: "market", market: old, installed: [] } as const;
  test("pages with no scoped record stay open", () => {
    // arrange
    const kinds = [
      "root",
      "filters",
      "message",
      "clear",
      "document",
      "market-actions",
      "market-scopes",
      "market-flips",
      "actions",
      "scopes",
      "prune",
      "bootstrap",
      "add",
    ] as const;
    const positions = kinds.map((kind) => ({ page: { kind } }));

    // act
    const kept = withoutMarket(positions, removed, records());

    // assert
    assert.deepEqual(kept, positions);
  });

  const related = [
    ...pages(),
    { page: { kind: "market-form", market: old } },
    { page: { kind: "market-remove", command: removed } },
    { page: { kind: "info", of } },
    { page: { kind: "info", of: detail } },
    { page: { kind: "members", market: old } },
    { page: { kind: "batch", market: old } },
  ] as const;

  test("closes the removed record and every page of a lost plugin", () => {
    // arrange
    const positions = [root, ...related];

    // act
    const kept = withoutMarket(positions, removed, records());

    // assert
    assert.deepStrictEqual(kept, [root]);
  });

  test("Apply closes lost pages and inspections even when their marketplace stays", () => {
    // arrange
    const inspecting = { page: { kind: "document", inspecting: oldApp } } as const;
    const positions = [root, { page: of }, { page: detail }, inspecting];

    // act
    const gone = withoutMarket(positions, "apply", records());
    const listed = withoutMarket(positions, "apply", records(market([])));
    const present = withoutMarket(positions, "apply", records(fresh));

    // assert
    assert.deepStrictEqual(gone, [root]);
    assert.deepStrictEqual(listed, [root, { page: of }]);
    assert.deepStrictEqual(present, positions);
  });

  test("a surviving offer renews the plugin and Info but never inherits a form", () => {
    // arrange
    const positions = [root, ...related];
    const twin = { ...detail, plugin: plugin({ scope: "user" }) };

    // act
    const kept = withoutMarket(positions, removed, records(user));

    // assert
    assert.deepStrictEqual(kept, [
      root,
      { page: twin, cursor: 3 },
      { page: { kind: "info", of: twin } },
    ]);
  });

  for (const [status, expected] of [
    ["upgradable", "installed"],
    ["partially-upgradable", "partially-installed"],
  ] as const) {
    test("a twin marked " + status + " waits for its own inspection", () => {
      // arrange
      const twin = plugin({ scope: "project", status });
      const position = { page: { ...detail, plugin: plugin({ scope: "user" }), offer: info } };

      // act
      const kept = withoutMarket(
        [position],
        { ...removed, scope: "user" },
        records(market([twin])),
      );

      // assert
      assert.deepStrictEqual(kept, [
        { page: { kind: "detail", plugin: twin, info: { ...info, status: expected } } },
      ]);
    });
  }

  test("keeps a plugin still listed and pages outside the removed scope", () => {
    // arrange
    const positions = [
      root,
      { page: detail },
      { page: { kind: "info", of: detail } },
      { page: { kind: "batch", market: undefined } },
      { page: { kind: "market", market: user, installed: [] } },
      { page: { ...detail, plugin: plugin({ scope: "user" }) } },
      { page: { kind: "market-remove", command: { ...removed, marketplace: "other" } } },
    ] as const;

    // act
    const kept = withoutMarket(positions, removed, records(fresh, user));

    // assert
    assert.deepEqual(kept, positions);
  });
});
