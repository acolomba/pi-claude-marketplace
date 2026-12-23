/** @fileoverview Order, identity and reuse of the browser's lists. */
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  createBrowserList,
  emptyText,
} from "../../../extensions/pi-claude-marketplace/edge/browser/browser-list.ts";

import type {
  MarketplaceEntry,
  PluginEntry,
} from "../../../extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts";

const all = { installed: false, query: "" };
const installedOnly = { installed: true, query: "" };

function plugin(name: string, overrides: Partial<PluginEntry> = {}): PluginEntry {
  return {
    name,
    displayName: undefined,
    marketplace: "tools",
    version: "1",
    description: undefined,
    status: "available",
    installed: false,
    scope: "project",
    layer: "none",
    toggleLocal: false,
    ...overrides,
  };
}

function market(
  plugins: PluginEntry[],
  overrides: Partial<MarketplaceEntry> = {},
): MarketplaceEntry {
  return {
    name: "tools",
    scope: "project",
    layer: "",
    source: "/tools",
    pluginCount: plugins.length,
    installedCount: 0,
    plugins,
    ...overrides,
  };
}

describe("plugins", () => {
  test("orders offers by name, then scope, then marketplace", () => {
    // arrange
    const userFmt = plugin("fmt", { scope: "user" });
    const lateFmt = plugin("fmt", { marketplace: "zoo" });
    const fmt = plugin("fmt");
    const app = plugin("App");
    const lists = createBrowserList([
      market([userFmt], { scope: "user" }),
      market([lateFmt], { name: "zoo" }),
      market([fmt, app]),
    ]);

    // act
    const entries = lists.plugins(all);

    // assert
    assert.deepStrictEqual(entries, [
      { id: '["project","tools","App"]', record: app, tall: false },
      { id: '["project","tools","fmt"]', record: fmt, tall: false },
      { id: '["project","zoo","fmt"]', record: lateFmt, tall: false },
      { id: '["user","tools","fmt"]', record: userFmt, tall: false },
    ]);
  });

  test("offers only what a plugin command can install and leaves out installed names", () => {
    // arrange
    const partial = plugin("partial", { status: "partially-available" });
    const remote = plugin("remote", { status: "remote" });
    const blocked = plugin("blocked", { status: "unavailable" });
    const held = plugin("held", { status: "installed", installed: true });
    const offerOfHeld = plugin("held", { scope: "user" });
    const lists = createBrowserList([
      market([remote, blocked, held, partial]),
      market([offerOfHeld], { scope: "user" }),
    ]);

    // act
    const offered = lists.plugins(all);
    const installed = lists.plugins(installedOnly);

    // assert
    assert.deepStrictEqual(
      offered.map(({ record }) => record),
      [partial, remote],
    );
    assert.deepStrictEqual(
      installed.map(({ record }) => record),
      [held],
    );
  });

  for (const { description, tall } of [
    { description: "Formats code", tall: true },
    { description: undefined, tall: false },
    { description: " \u0007\u202e\n ", tall: false },
  ]) {
    test(
      "gives a description of " + JSON.stringify(description) + " its own row: " + String(tall),
      () => {
        // arrange
        const lists = createBrowserList([market([plugin("fmt", { description })])]);

        // act
        const entries = lists.plugins(all);

        // assert
        assert.deepStrictEqual(
          entries.map((entry) => entry.tall),
          [tall],
        );
      },
    );
  }

  test("PBC-07: hands out the original records in one array until the catalogs change", () => {
    // arrange
    const plugins = Array.from({ length: 2000 }, (_, i) => plugin("p" + String((i * 7) % 2000)));
    const lists = createBrowserList([market(plugins)]);

    // act
    const entries = lists.plugins(all);
    const again = lists.plugins({ ...all });
    const installed = lists.plugins(installedOnly);
    const installedAgain = lists.plugins({ ...installedOnly });
    const refreshed = createBrowserList([market(plugins)]).plugins(all);

    // assert
    const sorted = [...plugins].sort((a, b) => (a.name < b.name ? -1 : 1));
    assert.equal(entries.length, 2000);
    assert.equal(entries[0]?.record, sorted[0]);
    assert.equal(entries.at(-1)?.record, sorted.at(-1));
    assert.equal(again, entries);
    assert.equal(installedAgain, installed);
    assert.notEqual(refreshed, entries);
  });
});

describe("search", () => {
  const names = (entries: readonly { readonly record: PluginEntry }[]) =>
    entries.map(({ record }) => record.name + "@" + record.marketplace + " " + record.scope);

  test("D-PBT-07: ranks matches as the search command does", () => {
    // arrange
    const lists = createBrowserList([
      market([
        plugin("app", { description: "Runs a code review on every file." }),
        plugin("lib", { description: "Reviews code by hand." }),
        plugin("lint", { displayName: "Code Review" }),
        plugin("other"),
      ]),
    ]);

    // act
    const phrase = lists.plugins({ installed: false, query: '"code review"' });
    const words = lists.plugins({ installed: false, query: " REVIEW  code " });

    // assert
    assert.deepStrictEqual(names(phrase), ["lint@tools project", "app@tools project"]);
    assert.deepStrictEqual(names(words), [
      "lint@tools project",
      "app@tools project",
      "lib@tools project",
    ]);
  });

  test("orders equal matches by name, then marketplace, then scope", () => {
    // arrange
    const lists = createBrowserList([
      market([plugin("fmt", { scope: "user" })], { scope: "user" }),
      market([plugin("fmt", { marketplace: "zoo" })], { name: "zoo" }),
      market([plugin("fmt"), plugin("App")]),
    ]);

    // act
    const matches = lists.plugins({ installed: false, query: "fmt" });
    const emptyTerm = lists.plugins({ installed: false, query: '""' });

    // assert
    assert.deepStrictEqual(names(matches), [
      "fmt@tools project",
      "fmt@tools user",
      "fmt@zoo project",
    ]);
    assert.deepStrictEqual(names(emptyTerm), ["App@tools project", ...names(matches)]);
  });

  test("PBC-07: keeps the last result of each list and builds a new query once", () => {
    // arrange
    const lists = createBrowserList([market([plugin("app"), plugin("lint")])]);
    const view = { installed: false, query: "app" };

    // act
    const found = lists.plugins(view);
    lists.plugins({ installed: true, query: "lint" });
    const again = lists.plugins({ ...view });
    const other = lists.plugins({ ...view, query: "lint" });

    // assert
    assert.equal(again, found);
    assert.deepStrictEqual(names(other), ["lint@tools project"]);
  });
});

describe("catalog", () => {
  test("keeps every plugin of one marketplace in name order", () => {
    // arrange
    const lint = plugin("lint", { status: "unavailable" });
    const app = plugin("app", { status: "installed", installed: true });
    const lists = createBrowserList([
      market([lint, app]),
      market([plugin("other", { marketplace: "more" })], { name: "more" }),
    ]);
    const page = lists.marketplaces("")[1]?.record;
    assert.ok(page);

    // act
    const entries = lists.catalog(page, "");
    const again = lists.catalog({ market: page.market }, "");

    // assert
    assert.deepStrictEqual(
      entries.map(({ record }) => record),
      [app, lint],
    );
    assert.equal(again, entries);
  });
});

describe("marketplaces", () => {
  for (const { query, found } of [
    { query: '"team tools"', found: ["extras"] },
    { query: "team tools", found: ["extras", "tools"] },
    { query: "TOOLS srv", found: ["extras", "tools"] },
    { query: "tools/srv", found: [] },
    { query: "example ***", found: ["hosted"] },
    { query: '""', found: ["extras", "hosted", "tools"] },
  ]) {
    test("TUI-S101: " + query + " finds " + (found.join(" and ") || "nothing"), () => {
      // arrange
      const lists = createBrowserList([
        market([], { name: "tools", source: "/srv/tools/team" }),
        market([], { name: "extras", source: "/srv/team tools" }),
        market([], { name: "hosted", source: "https://***@example.test/m?token=***" }),
      ]);

      // act
      const entries = lists.marketplaces(query);

      // assert
      assert.deepStrictEqual(
        entries.map(({ record }) => record.market.name),
        found,
      );
    });
  }

  test("orders marketplaces by name and scope and names their installed plugins", () => {
    // arrange
    const held = { status: "installed", installed: true } as const;
    const user = market([], { scope: "user" });
    const tools = market([plugin("b", held), plugin("a", held), plugin("c")]);
    const extras = market([], { name: "extras", pluginCount: undefined, source: "\u0007" });
    const lists = createBrowserList([user, tools, extras]);

    // act
    const entries = lists.marketplaces("");

    // assert
    assert.deepStrictEqual(entries, [
      {
        id: '["project","extras"]',
        record: { kind: "market", market: extras, installed: [] },
        tall: false,
      },
      {
        id: '["project","tools"]',
        record: { kind: "market", market: tools, installed: ["a", "b"] },
        tall: true,
      },
      {
        id: '["user","tools"]',
        record: { kind: "market", market: user, installed: [] },
        tall: true,
      },
    ]);
    assert.equal(lists.marketplaces(""), entries);
  });
});

describe("emptyText", () => {
  for (const { place, plain, filtered } of [
    {
      place: "browse",
      plain: "No plugins to install. See Installed.",
      filtered: "No plugins match \u201cx\u201d. Esc clears the search.",
    },
    {
      place: "installed",
      plain: "No plugins installed. Install one from Browse.",
      filtered: "No installed plugins match \u201cx\u201d. Esc clears the search.",
    },
    {
      place: "marketplaces",
      plain: "No marketplaces. After closing, run\n/claude:plugin marketplace add <source>",
      filtered: "No marketplaces match \u201cx\u201d. Esc clears the search.",
    },
    {
      place: "catalog",
      plain: "No plugins in this marketplace.",
      filtered: "No plugins match \u201cx\u201d. Esc clears the search.",
    },
  ] as const) {
    test("names what is empty in " + place, () => {
      // act
      const sentences = [emptyText(place, ""), emptyText(place, "x")];

      // assert
      assert.deepStrictEqual(sentences, [plain, filtered]);
    });
  }

  test("quotes no control or bidirectional mark of the search", () => {
    // act
    const sentence = emptyText("browse", "a\u001b[2J\u202eb");

    // assert
    assert.equal(sentence, "No plugins match \u201ca [2J b\u201d. Esc clears the search.");
  });
});
