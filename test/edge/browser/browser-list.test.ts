/** @fileoverview Order, identity and reuse of the browser's lists. */
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  createBrowserList,
  emptyText,
  keepLast,
  keptNames,
  firstFilters,
  nearestAction,
} from "../../../extensions/pi-claude-marketplace/edge/browser/browser-list.ts";

import type {
  EmptyList,
  FilterRow,
  Filters,
  ListView,
  StatusFilter,
} from "../../../extensions/pi-claude-marketplace/edge/browser/browser-list.ts";
import type {
  MarketplaceEntry,
  PluginEntry,
} from "../../../extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts";

const all: ListView = { installed: false, query: "", scope: "all", filters: firstFilters };
const installedOnly: ListView = { ...all, installed: true };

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
    isDependency: false,
    fetchable: false,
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
    layer: "base",
    source: "/tools",
    sourceKey: "/tools",
    pluginCount: plugins.length,
    installedCount: 0,
    plugins,
    ...overrides,
  };
}

describe("plugins", () => {
  test("reserves a second line for option warnings in a filtered list", () => {
    // arrange
    const app = plugin("app", {
      installed: true,
      status: "disabled",
      reasons: ["requires config"],
    });
    const lists = createBrowserList([market([app, plugin("fmt")])]);

    // act
    const entries = lists.plugins({ ...installedOnly, query: "app" });

    // assert
    assert.deepStrictEqual(entries, [{ id: '["project","tools","app"]', record: app, tall: true }]);
  });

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
    const phrase = lists.plugins({ ...all, query: '"code review"' });
    const words = lists.plugins({ ...all, query: " REVIEW  code " });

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
    const matches = lists.plugins({ ...all, query: "fmt" });
    const emptyTerm = lists.plugins({ ...all, query: '""' });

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
    const view = { ...all, query: "app" };

    // act
    const found = lists.plugins(view);
    lists.plugins({ ...installedOnly, query: "lint" });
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
    const page = lists.marketplaces("", "all")[1]?.record;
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
      const entries = lists.marketplaces(query, "all");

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
    const entries = lists.marketplaces("", "all");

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
    assert.equal(lists.marketplaces("", "all"), entries);
  });
});

test("PBM-01: a broken catalog keeps installed names on its page without adding plugin rows", () => {
  // arrange
  const broken = market([], {
    pluginCount: undefined,
    unreadable: "unparseable",
    installedCount: 2,
    installedNames: ["lib", "app"],
  });
  const lists = createBrowserList([broken]);

  // act
  const page = lists.marketplaces("", "all")[0]?.record;
  const rows = lists.plugins(installedOnly);

  // assert
  assert.deepStrictEqual(page?.installed, ["app", "lib"]);
  assert.deepStrictEqual(rows, []);
});

describe("scope", () => {
  const rows = (entries: readonly { readonly record: PluginEntry }[]) =>
    entries.map(({ record }) => record.name + " " + record.scope + " " + record.status);
  const held = { status: "installed", installed: true } as const;
  const user = { scope: "user" } as const;

  for (const { scope, offered, installed, marketplaces } of [
    {
      scope: "all",
      offered: ["both project available", "both user available"],
      installed: ["fmt user installed", "lint project disabled", "lint user installed"],
      marketplaces: ["project", "user"],
    },
    {
      scope: "project",
      offered: ["both project available", "fmt project available"],
      installed: ["lint project disabled"],
      marketplaces: ["project"],
    },
    {
      scope: "user",
      offered: ["both user available"],
      installed: ["fmt user installed", "lint user installed"],
      marketplaces: ["user"],
    },
  ] as const) {
    test("PBN-05: " + scope + " shows its own records and hides only its own offers", () => {
      // arrange
      const lists = createBrowserList([
        market([plugin("both"), plugin("fmt"), plugin("lint", { ...held, status: "disabled" })]),
        market(
          [
            plugin("both", user),
            plugin("fmt", { ...user, ...held }),
            plugin("lint", { ...user, ...held }),
          ],
          user,
        ),
      ]);

      // act
      const shown = [
        rows(lists.plugins({ ...all, scope })),
        rows(lists.plugins({ ...installedOnly, scope })),
        lists.marketplaces("", scope).map(({ record }) => record.market.scope),
      ];

      // assert
      assert.deepStrictEqual(shown, [offered, installed, marketplaces]);
    });
  }
});

describe("filters", () => {
  const everything = [
    plugin("a", { status: "available" }),
    plugin("b", { status: "partially-available" }),
    plugin("c", { status: "remote" }),
    plugin("d", { status: "unavailable" }),
    plugin("e", { status: "partially-upgradable", installed: true }),
  ];
  const withStatus = (...shown: StatusFilter[]): Filters => ({
    ...firstFilters,
    shown: new Set(shown),
  });

  for (const { status, found } of [
    { status: "available", found: ["a"] },
    { status: "partial", found: ["b"] },
    { status: "remote", found: ["c"] },
    { status: "unavailable", found: ["d"] },
    { status: "installed", found: ["e"] },
  ] as const) {
    test("PBC-03: " + status + " alone shows only the plugins of that status", () => {
      // arrange
      const lists = createBrowserList([market(everything)]);

      // act
      const entries = lists.plugins({ ...all, filters: withStatus(status) });

      // assert
      assert.deepStrictEqual(
        entries.map(({ record }) => record.name),
        found,
      );
    });
  }

  test("an installation in one scope is Installed, whatever the other scope offers", () => {
    // arrange
    const own = plugin("app", { installed: true, status: "installed" });
    const lists = createBrowserList([
      market([own]),
      market([plugin("app", { scope: "user", status: "unavailable" })], { scope: "user" }),
    ]);

    // act
    const installed = lists.plugins({ ...all, filters: withStatus("installed") });
    const others = lists.plugins({ ...all, filters: withStatus("unavailable", "available") });

    // assert
    assert.deepStrictEqual(
      installed.map(({ record }) => record),
      [own],
    );
    assert.deepStrictEqual(others, []);
  });

  test("a marketplace without a check hides its plugins in both scopes, on Browse only", () => {
    // arrange
    const held = { installed: true, status: "installed" } as const;
    const lists = createBrowserList([
      market([plugin("app"), plugin("held", held)]),
      market([plugin("lib", { scope: "user" })], { scope: "user" }),
      market([plugin("lint", { marketplace: "more" })], { name: "more" }),
    ]);
    const filters = { ...firstFilters, off: new Set(["tools"]) };

    // act
    const browsed = lists.plugins({ ...all, filters });
    const again = lists.plugins({ ...all, filters });
    const installed = lists.plugins({ ...installedOnly, filters });

    // assert
    assert.deepStrictEqual(
      [browsed, installed].map((entries) => entries.map(({ record }) => record.name)),
      [["lint"], ["held"]],
    );
    assert.equal(again, browsed);
  });

  test("counts each status that differs and the marketplaces once", () => {
    // arrange
    const lists = createBrowserList([market([]), market([], { name: "more" })]);
    const off = new Set(["tools", "more"]);

    // act
    const counts = [
      firstFilters,
      withStatus("available", "partial", "remote", "installed"),
      withStatus("installed", "unavailable"),
      { ...firstFilters, off },
      { ...firstFilters, off: new Set(["removed"]) },
    ].map((filters) => lists.activeFilters(filters));

    // assert
    assert.deepStrictEqual(counts, [0, 1, 5, 1, 0]);
  });

  test("blames the filters only when a changed filter leaves no plugin in the scope", () => {
    // arrange
    const lists = createBrowserList([market([plugin("app")]), market([], { scope: "user" })]);
    const filters = withStatus("available");

    // act
    const answers = [
      { scope: "project", filters },
      { scope: "user", filters },
      { scope: "user", filters: firstFilters },
      { scope: "all", filters: withStatus() },
    ].map((view) => lists.filtersHideAll(view as Pick<ListView, "scope" | "filters">));

    // assert
    assert.deepStrictEqual(answers, [false, true, false, true]);
  });
});

describe("checklist", () => {
  const boxes = (entries: readonly { readonly record: FilterRow }[]) =>
    entries.map(({ record: { label, checked, scopes, use } }) =>
      [
        checked === undefined ? "-" : checked ? "x" : "o",
        label,
        ...(scopes ?? []),
        ...(use ? [] : ["skipped"]),
      ].join(" "),
    );
  const statuses = [
    "- Status skipped",
    "o Installed",
    "x Available",
    "o Unavailable",
    "x Partial",
    "x Remote",
    "- Marketplaces skipped",
  ];

  test("TUI-S101: a name in both scopes has one box with both scopes, and only equal names join", () => {
    // arrange
    const lists = createBrowserList([
      market([], { scope: "user" }),
      market([]),
      market([], { name: "Tools", scope: "user" }),
      market([], { name: "extras" }),
    ]);

    // act
    const rows = lists.checklist("", firstFilters);
    const again = lists.checklist("", firstFilters);

    // assert
    assert.deepStrictEqual(boxes(rows), [
      ...statuses,
      "- Select all marketplaces skipped",
      "- Clear marketplace selection",
      "x extras project",
      "x tools project user",
      "x Tools user",
    ]);
    assert.equal(again, rows);
  });

  for (const { query, found } of [
    { query: "example", found: ["extras project user"] },
    { query: "srv example", found: [] },
    { query: "HIDDEN", found: [] },
    { query: '"team tools"', found: ["teams project"] },
    { query: "team tools", found: ["teams project", "tools project"] },
    { query: "EXTRAS", found: ["extras project user"] },
  ]) {
    test("TUI-S101: the search " + query + " finds what Marketplaces finds", () => {
      // arrange
      const lists = createBrowserList([
        market([], { name: "extras", source: "/srv/extras" }),
        market([], { name: "extras", scope: "user", source: "https://***@example.test/m" }),
        market([], { name: "teams", source: "/srv/team tools" }),
        market([], { name: "tools", source: "/srv/tools/team" }),
      ]);

      // act
      const rows = boxes(lists.checklist(query, firstFilters)).slice(statuses.length);
      const names = lists.marketplaces(query, "all").map(({ record }) => record.market.name);

      // assert
      assert.deepStrictEqual(
        rows,
        found.length
          ? [
              "- Select all marketplaces skipped",
              "- Clear marketplace selection",
              ...found.map((row) => "x " + row),
            ]
          : ["- No marketplaces match \u201c" + query + "\u201d. Esc clears the search. skipped"],
      );
      assert.deepStrictEqual(
        [...new Set(names)],
        found.map((row) => row.split(" ")[0]),
      );
    });
  }

  test("each row returns new filters and leaves the old ones alone", () => {
    // arrange
    const lists = createBrowserList([market([]), market([], { name: "more" })]);
    const use = (filters: Filters, label: string, query = "") => {
      const next = lists
        .checklist(query, filters)
        .find(({ record }) => record.label === label)
        ?.record.use?.();
      assert.ok(next, label);
      return next;
    };

    // act
    const shown = use(use(firstFilters, "Installed"), "Remote");
    const none = use(firstFilters, "Clear marketplace selection", "tools");
    const one = use(none, "more");
    const every = use(one, "Select all marketplaces", "more");

    // assert
    assert.deepStrictEqual(
      [shown, none, one, every, firstFilters].map(({ shown: s, off }) => [[...s], [...off]]),
      [
        [["available", "partial", "installed"], []],
        [
          ["available", "partial", "remote"],
          ["more", "tools"],
        ],
        [["available", "partial", "remote"], ["tools"]],
        [["available", "partial", "remote"], []],
        [["available", "partial", "remote"], []],
      ],
    );
  });
});

describe("nearestAction", () => {
  // The rows are Status, five statuses, Marketplaces, both bulk rows and one box.
  for (const { title, off, index, from, delta, expected } of [
    {
      title: "a new page starts on the first box",
      off: [],
      index: 0,
      from: 0,
      delta: 0,
      expected: 1,
    },
    {
      title: "Down skips the heading and the bulk row without a use",
      off: [],
      index: 6,
      from: 5,
      delta: 1,
      expected: 8,
    },
    { title: "Up skips them too", off: [], index: 7, from: 8, delta: -1, expected: 5 },
    { title: "Up stops at the first box", off: [], index: 0, from: 1, delta: -1, expected: 1 },
    {
      title: "Home reaches the first box",
      off: [],
      index: 0,
      from: 9,
      delta: -Infinity,
      expected: 1,
    },
    {
      title: "a used bulk row hands over to the other",
      off: ["tools"],
      index: 8,
      from: 8,
      delta: 0,
      expected: 7,
    },
  ]) {
    test("TUI-S40: " + title, () => {
      // arrange
      const lists = createBrowserList([market([])]);
      const rows = lists.checklist("", { ...firstFilters, off: new Set(off) });

      // act
      const row = nearestAction(rows, index, from, delta);

      // assert
      assert.equal(row, expected);
    });
  }
});

describe("emptyText", () => {
  const search = "\u201cx\u201d";
  for (const [list, sentence] of [
    [
      { place: "browse", query: "" },
      "No plugins to install. Ctrl+F shows installed and unavailable plugins.",
    ],
    [
      { place: "browse", query: "", scope: "user" },
      "No plugins to install in User scope. Ctrl+F shows installed and unavailable plugins.",
    ],
    [
      { place: "browse", query: "", scope: "user", unrecorded: true },
      "No marketplaces in User scope. Ctrl+S shows the other scope.",
    ],
    [
      { place: "browse", query: "", filtered: true },
      "No plugins match the filters. Ctrl+F changes them.",
    ],
    [
      { place: "browse", query: "", scope: "user", filtered: true, unrecorded: true },
      "No plugins match the filters in User scope. Ctrl+F changes them.",
    ],
    [{ place: "browse", query: "x" }, "No plugins match " + search + ". Esc clears the search."],
    [
      { place: "browse", query: "x", scope: "all" },
      "No plugins match " + search + ". Esc clears the search.",
    ],
    [
      { place: "browse", query: "x", scope: "project" },
      "No plugins match " + search + " in Project scope. Esc clears the search.",
    ],
    [
      { place: "browse", query: "x", filtered: true },
      "No plugins match the filters. Ctrl+F changes them.",
    ],
    [
      { place: "browse", query: "x", scope: "project", filtered: true },
      "No plugins match the filters in Project scope. Ctrl+F changes them.",
    ],
    [{ place: "installed", query: "" }, "No plugins installed. Install one from Browse."],
    [
      { place: "installed", query: "", scope: "project" },
      "No plugins installed in Project scope. Install one from Browse.",
    ],
    [
      { place: "installed", query: "x" },
      "No installed plugins match " + search + ". Esc clears the search.",
    ],
    [
      { place: "installed", query: "x", scope: "user" },
      "No installed plugins match " + search + " in User scope. Esc clears the search.",
    ],
    [
      { place: "browse", query: "x", scope: "user", blank: true },
      "No marketplaces. Run Bootstrap, or add one in Marketplaces.",
    ],
    [
      { place: "marketplaces", query: "x", scope: "user", blank: true },
      "No marketplaces. Add one or run Bootstrap.",
    ],
    [
      { place: "marketplaces", query: "", scope: "user", unrecorded: true },
      "No marketplaces in User scope. Ctrl+S shows the other scope.",
    ],
    [
      { place: "marketplaces", query: "x" },
      "No marketplaces match " + search + ". Esc clears the search.",
    ],
    [
      { place: "marketplaces", query: "x", scope: "user", unrecorded: true },
      "No marketplaces match " + search + " in User scope. Esc clears the search.",
    ],
    [{ place: "messages", query: "", scope: "all" }, "No messages. Operation results appear here."],
    [
      { place: "messages", query: "", scope: "user" },
      "No messages in User scope. Operation results appear here.",
    ],
    [
      { place: "catalog", query: "" },
      "No plugins in this marketplace. Update marketplace refreshes its catalog.",
    ],
    [{ place: "catalog", query: "x" }, "No plugins match " + search + ". Esc clears the search."],
  ] as const satisfies readonly (readonly [EmptyList, string])[]) {
    test("TUI-S27: names the cause for " + JSON.stringify(list), () => {
      // act
      const shown = emptyText(list);

      // assert
      assert.equal(shown, sentence);
    });
  }

  test("quotes no control or bidirectional mark of the search", () => {
    // act
    const sentence = emptyText({ place: "browse", query: "a\u001b[2J\u202eb" });

    // assert
    assert.equal(sentence, "No plugins match \u201ca [2J b\u201d. Esc clears the search.");
  });
});

test("PBC-07: keepLast builds again only for another input", () => {
  // arrange
  const built: number[][] = [];
  const list = keepLast((from: readonly number[], limit: number) => {
    built.push([...from, limit]);
    return from.filter((n) => n < limit);
  });
  const numbers = [1, 2, 3];

  // act
  const first = list(numbers, 3);
  const second = list(numbers, 3);
  list(numbers, 2);
  list([...numbers], 2);

  // assert
  assert.deepStrictEqual(first, [1, 2]);
  assert.equal(second, first);
  assert.deepStrictEqual(built, [
    [1, 2, 3, 3],
    [1, 2, 3, 2],
    [1, 2, 3, 2],
  ]);
});

describe("keptNames", () => {
  test("a name stays off while either scope holds it", () => {
    // arrange
    const off = new Set(["tools", "gone"]);
    const records = [market([], { scope: "user" }), market([], { name: "new" })];

    // act
    const kept = keptNames(off, records);

    // assert
    assert.deepStrictEqual(kept, new Set(["tools"]));
    assert.deepStrictEqual(off, new Set(["tools", "gone"]));
  });
});
