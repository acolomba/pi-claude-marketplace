import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { renewPages } from "../../../extensions/pi-claude-marketplace/edge/browser/open-pages.ts";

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
    fetchable: false,
    ...changes,
  };
}

function market(plugins: PluginEntry[], scope: Scope = "project"): MarketplaceEntry {
  return {
    name: "tools",
    scope,
    source: "/tools",
    layer: "",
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

function pages() {
  return [
    { page: { kind: "market", market: old, installed: [] }, cursor: 1 },
    { page: { kind: "catalog", market: old, query: "ap" }, cursor: 2 },
    { page: detail, cursor: 3 },
    { page: { kind: "form", operation: "install", detail, local: true }, cursor: 4 },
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
      { page: renewed, cursor: 3 },
      { page: { kind: "form", operation: "install", detail: renewed, local: true }, cursor: 4 },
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
        .slice(2)
        .map((position) => ({ ...position }));

      // act
      renewPages(positions, records(...markets));

      // assert
      assert.deepStrictEqual(positions, pages().slice(2));
    });
  }

  test("PBO-02: the pages of a marketplace that is gone keep it", () => {
    // arrange
    const positions = pages()
      .slice(0, 2)
      .map((position) => ({ ...position }));

    // act
    renewPages(positions, records(user));

    // assert
    assert.deepStrictEqual(positions, pages().slice(0, 2));
  });

  test("leaves a page without a record as it is", () => {
    // arrange
    const kinds = ["root", "filters", "message", "clear", "document"] as const;
    const before = kinds.map((kind) => ({ kind }));
    const positions = before.map((page) => ({ page }));

    // act
    renewPages(positions, records(fresh));

    // assert
    assert.ok(positions.every(({ page }, index) => page === before[index]));
  });
});
