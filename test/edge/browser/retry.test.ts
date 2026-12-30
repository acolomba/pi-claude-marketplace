import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { parsePluginSource } from "../../../extensions/pi-claude-marketplace/domain/source.ts";
import {
  bootstrap,
  sourceKey,
} from "../../../extensions/pi-claude-marketplace/edge/browser/market-command.ts";
import {
  canRepeat,
  confirmedOffer,
  installScopes,
  isDependencyIn,
  isPending,
  isSameOffer,
  resetRetryScopes,
  retryExtent,
  retryNotice,
  retrySelection,
  same,
  unreadMarket,
} from "../../../extensions/pi-claude-marketplace/edge/browser/retry.ts";

import type {
  Message,
  Selection,
} from "../../../extensions/pi-claude-marketplace/edge/browser/browser-session.ts";
import type { ChangeOutcome } from "../../../extensions/pi-claude-marketplace/edge/browser/change-outcome.ts";
import type {
  MarketplaceEntry,
  MemberInstall,
  PluginEntry,
} from "../../../extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts";
import type { FetchedSource } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/fetch.ts";
import type { PluginInfoRow } from "../../../extensions/pi-claude-marketplace/shared/notification-types.ts";
import type { Scope } from "../../../extensions/pi-claude-marketplace/shared/types.ts";

function plugin(changes: Partial<PluginEntry> = {}): PluginEntry {
  return {
    name: "app",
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

const installed = (changes: Partial<PluginEntry> = {}) =>
  plugin({ installed: true, status: "installed", layer: "base", ...changes });
const disabled = (changes: Partial<PluginEntry> = {}) =>
  installed({ status: "disabled", ...changes });
const remote = (changes: Partial<PluginEntry> = {}) =>
  plugin({ status: "remote", fetchable: true, ...changes });

function market(
  plugins: readonly PluginEntry[],
  changes: Partial<MarketplaceEntry> = {},
): MarketplaceEntry {
  const { scope = "project" } = changes;
  return {
    name: "tools",
    scope,
    layer: "base",
    source: "/tools",
    sourceKey: "/tools",
    pluginCount: plugins.length,
    installedCount: 0,
    plugins: plugins.map((p) => ({ ...p, scope })),
    ...changes,
  };
}

const inUser = (plugins: readonly PluginEntry[], changes: Partial<MarketplaceEntry> = {}) =>
  market(plugins, { scope: "user", ...changes });
const unread = market([installed()], { pluginCount: undefined });

function failed(selection: Selection, changes: Partial<Message> = {}): Message {
  return {
    id: 1,
    lines: ["Failed."],
    isError: true,
    scopes: ["project"],
    commands: ["/claude:plugin reset"],
    selection,
    from: "project",
    mayRetry: true,
    unfinished: [],
    ...changes,
  };
}

const change = (
  action: "install" | "enable" | "disable" | "uninstall" | "update" | "reinstall" | "fetch",
  scope: Scope = "project",
  local = false,
) => ({ action, plugin: "app", marketplace: "tools", scope, local }) as const;

test("PBO-05: a confirmed reinstall cannot switch from Local to Base", () => {
  // arrange
  const command = {
    action: "reinstall",
    scope: "project",
    marketplace: "tools",
    plugin: "app",
    local: true,
  } as const;
  const local = [market([installed({ layer: "local" })])];
  const base = [market([installed({ layer: "base" })])];

  // act
  const eligible = isPending(local, command);
  const moved = isPending(base, command);

  // assert
  assert.equal(eligible, true);
  assert.equal(moved, false);
});

describe("isSameOffer", () => {
  type Resolved = Extract<PluginInfoRow, { readonly componentsResolved: true }>;
  const whole: Resolved = {
    name: "app",
    status: "available",
    version: "1.0.0",
    componentsResolved: true,
    components: { skills: ["check"] },
  };
  const inPart = {
    ...whole,
    status: "partially-available",
    reasons: ["lsp"],
    options: [{ key: "token", title: "Token", required: true, sensitive: true, state: "not-set" }],
  } as const;
  const { version: _, ...unversioned } = inPart;
  const far = { name: "app", status: "remote", componentsResolved: false } as const;
  const disabledFirst = { ...whole, reasons: ["installs disabled"] } as const;
  const withTwo = [...inPart.options, { ...inPart.options[0], key: "url" }];

  for (const [title, before, now, expected] of [
    ["the same content", whole, whole, true],
    ["the same omissions of a plugin without a version", unversioned, unversioned, true],
    ["another version", whole, { ...whole, version: "2.0.0" }, false],
    ["a version that nobody knew", unversioned, inPart, false],
    ["an option more without a value", inPart, { ...inPart, options: withTwo }, false],
    ["more left out", inPart, { ...inPart, reasons: ["unsupported hooks"] }, false],
    ["another skill", whole, { ...whole, components: { skills: ["check", "more"] } }, false],
    ["no answer now", whole, undefined, false],
    ["no answer before", undefined, whole, false],
    ["what User's catalog says", whole, { ...whole, scope: "user" }, true],
    ["an install that leaves it disabled", whole, disabledFirst, false],
    ["an install that leaves it enabled", disabledFirst, whole, false],
    ["a plugin that is still remote", far, far, true],
    ["a download that leaves nothing out", far, whole, true],
    ["a download of the version it had", { ...far, version: "1.0.0" }, whole, true],
    ["a download of another version", { ...far, version: "0.9.0" }, whole, false],
    ["a download that leaves something out", far, inPart, false],
  ] as const) {
    test("PBO-05: compares an offer with " + title, () => {
      // arrange
      const place = { scope: "project", sourceKey: "/tools" } as const;

      // act
      const isSame = isSameOffer(
        confirmedOffer(before, place),
        confirmedOffer(now, place),
        "project",
      );

      // assert
      assert.equal(isSame, expected);
    });
  }

  test("PBO-05: compares no configuration of another scope with an offer of User", () => {
    // arrange
    const place = { sourceKey: "/tools" };

    // act
    const isSame = isSameOffer(
      confirmedOffer(whole, { ...place, scope: "user" }),
      confirmedOffer(disabledFirst, { ...place, scope: "project" }),
      "project",
    );

    // assert
    assert.equal(isSame, true);
  });

  for (const [title, before, now, expected] of [
    ["another source", {}, { sourceKey: "/other" }, false],
    ["User's marketplace, declared in the target", { scope: "user" }, {}, true],
    ["another scope than the target", {}, { scope: "user" }, false],
  ] as const) {
    test("PBO-05: compares the marketplace of an offer: " + title, () => {
      // arrange
      const place = { scope: "project", sourceKey: "/tools" } as const;

      // act
      const isSame = isSameOffer(
        confirmedOffer(whole, { ...place, ...before }),
        confirmedOffer(whole, { ...place, ...now }),
        "project",
      );

      // assert
      assert.equal(isSame, expected);
    });
  }
});

test("PBM-04: a retry names only the sources that remain", () => {
  // arrange
  const project = market([], { sourceKey: "first" });
  const user = inUser([], { sourceKey: "second" });
  const only = [
    { marketplace: "tools", scope: "project", sourceKey: "first" },
    { marketplace: "tools", scope: "user", sourceKey: "second" },
  ] as const;
  const action = "marketplace update";
  const message = failed({ action, only });

  // act
  const both = retrySelection(message, [project, user]);
  const one = retrySelection(message, [user]);
  const none = retrySelection(message, [{ ...project, sourceKey: "replacement" }]);

  // assert
  assert.deepStrictEqual(both, { action, only });
  assert.deepStrictEqual(one, { action, ...only[1] });
  assert.ok(one);
  assert.equal(retrySelection(failed(one), [{ ...user, sourceKey: "replacement" }]), undefined);
  assert.equal(none, undefined);
});

test("PBM-04: Retry leaves a marketplace of the other scope alone", () => {
  // arrange
  const selection = {
    action: "marketplace update",
    sourceKey: "/tools",
    marketplace: "tools",
    scope: "project",
  } as const;
  const message = failed(selection);

  // act
  const replaced = retrySelection(message, [market([], { sourceKey: "replacement" })]);
  const gone = retrySelection(message, [market([], { scope: "user" })]);
  const kept = retrySelection(message, [market([])]);

  // assert
  assert.equal(gone, undefined);
  assert.equal(replaced, undefined);
  assert.deepStrictEqual(kept, selection);
});

describe("canRepeat", () => {
  const texts = { target: "app", text: "A sentence." };
  for (const [change, expected] of [
    [undefined, true],
    ["needed", true],
    ["changed", true],
    ["overridden", false],
    ["updated", false],
    ["reinstalled", false],
    ["current", false],
    ["needs-partial", false],
    ["offer-changed", false],
    ["recorded", false],
    ["held", false],
    ["gone", false],
    ["disabled", false],
  ] as const) {
    test("PBO-05: tells whether an end can be repeated: " + (change ?? "a failure"), () => {
      // act
      const isRepeatable = canRepeat(change && ({ kind: change, ...texts } as ChangeOutcome));

      // assert
      assert.equal(isRepeatable, expected);
    });
  }
});

describe("isDependencyIn", () => {
  for (const [title, entry, scope, expected] of [
    ["what nothing declares", installed({ layer: "none", isDependency: true }), "project", true],
    ["a declared one", installed({ isDependency: true }), "project", true],
    ["what the user installed", installed(), "project", false],
    ["what is installed and nothing declares", installed({ layer: "none" }), "project", false],
    ["what is not installed", plugin(), "project", false],
    [
      "a dependency of the other scope",
      installed({ layer: "none", isDependency: true }),
      "user",
      false,
    ],
  ] as const) {
    test("PBO-05: tells a dependency from " + title, () => {
      // act
      const isDependency = isDependencyIn([market([entry])], entry, scope);

      // assert
      assert.equal(isDependency, expected);
    });
  }
});

describe("retrySelection", () => {
  for (const [title, selection, markets] of [
    ["a fetch with a source", change("fetch"), [market([remote()])]],
    ["a fetch of an installed plugin", change("fetch"), [market([installed({ fetchable: true })])]],
    ["an install that the scope offers", change("install"), [market([plugin()])]],
    ["an install of a plugin that was not fetched", change("install"), [market([remote()])]],
    ["an install in Project from the User marketplace", change("install"), [inUser([plugin()])]],
    [
      "an install in Project of what User has installed",
      change("install"),
      [inUser([installed()])],
    ],
    [
      "an install in Local of a marketplace that only Local declares",
      change("install", "project", true),
      [market([plugin()], { layer: "local" })],
    ],
    [
      "an install in Local of what only Base declares",
      change("install", "project", true),
      [market([plugin({ layer: "base" })])],
    ],
    ["an install that Base declares", change("install"), [market([plugin({ layer: "base" })])]],
    [
      "an install in Local that both files declare",
      change("install", "project", true),
      [market([plugin({ layer: "both" })])],
    ],
    [
      "an install of a dependency, which makes it explicit",
      change("install"),
      [market([installed({ layer: "none", isDependency: true })])],
    ],
    ["an enable of a disabled plugin", change("enable"), [market([disabled()])]],
    [
      "an enable in Local with both declarations",
      change("enable", "project", true),
      [market([disabled({ layer: "both" })])],
    ],
    ["a disable of an enabled plugin", change("disable"), [market([installed()])]],
    [
      "a disable in Base while Local decides",
      change("disable"),
      [market([installed({ layer: "override" })])],
    ],
    ["a removal of an installed plugin", change("uninstall"), [market([installed()])]],
    ["a removal of a disabled plugin", change("uninstall"), [market([disabled()])]],
    [
      "a disable of an installed dependency that nothing declares",
      change("disable"),
      [market([installed({ layer: "none", isDependency: true })])],
    ],
    [
      "a removal of an installed dependency that nothing declares",
      change("uninstall"),
      [market([installed({ layer: "none", isDependency: true })])],
    ],
    ["a removal in User", change("uninstall", "user"), [market([plugin()]), inUser([installed()])]],
    ["a change while the catalog cannot be read", change("enable"), [unread]],
    ["an update of an installed plugin", change("update"), [market([installed()])]],
    ["an update of a disabled plugin", change("update"), [market([disabled()])]],
    [
      "an update in Local, with its options",
      { ...change("update", "project", true), partial: true },
      [market([installed({ layer: "override" })])],
    ],
    [
      "an update of an installed dependency that nothing declares",
      change("update"),
      [market([installed({ layer: "none", isDependency: true })])],
    ],
    ["an update while the catalog cannot be read", change("update"), [unread]],
    [
      "a reinstall that keeps the data",
      { ...change("reinstall"), keepData: true },
      [market([installed()])],
    ],
    [
      "a reinstall in Local",
      change("reinstall", "project", true),
      [market([installed({ layer: "both" })])],
    ],
    [
      "a reinstall of an installed dependency that nothing declares",
      change("reinstall"),
      [market([installed({ layer: "none", isDependency: true })])],
    ],
    ["a reinstall while the catalog cannot be read", change("reinstall"), [unread]],
    [
      "an install while the catalog of User cannot be read",
      change("install"),
      [inUser([], { pluginCount: undefined })],
    ],
  ] satisfies [string, Selection, MarketplaceEntry[]][]) {
    test("PBO-05: offers again " + title + ", with the same scope and configuration", () => {
      // arrange
      const message = failed(selection);

      // act
      const again = retrySelection(message, markets);

      // assert
      assert.equal(again, selection);
    });
  }

  for (const [title, selection, markets] of [
    ["a fetch without a source", change("fetch"), [market([plugin()])]],
    ["a fetch of a plugin that is gone", change("fetch"), [market([])]],
    ["a fetch that only the other scope can run", change("fetch"), [inUser([remote()])]],
    ["an install that is done", change("install"), [market([installed()])]],
    ["an install of a plugin that is gone", change("install"), [market([])]],
    ["an install without its marketplace", change("install"), []],
    [
      "an install in User that only Project offers",
      change("install", "user"),
      [market([plugin()])],
    ],
    [
      "an install in Project whose own marketplace has no offer",
      change("install"),
      [market([]), inUser([plugin()])],
    ],
    [
      "an install in Base of a marketplace that only Local declares",
      change("install"),
      [market([plugin()], { layer: "local" })],
    ],
    [
      "an install in Local of what Base has installed",
      change("install", "project", true),
      [market([installed()])],
    ],
    [
      "an install in Base of what Local has installed",
      change("install"),
      [market([installed({ layer: "local" })])],
    ],
    [
      "an install of a disabled plugin that Base declares",
      change("install"),
      [market([disabled()])],
    ],
    [
      "an install in User of a dependency of Project",
      change("install", "user"),
      [market([installed({ layer: "none", isDependency: true })])],
    ],
    ["an unavailable install", change("install"), [market([plugin({ status: "unavailable" })])]],
    ["an enable of an enabled plugin", change("enable"), [market([installed()])]],
    ["a disable of a disabled plugin", change("disable"), [market([disabled()])]],
    ["an enable of a plugin that is not installed", change("enable"), [market([plugin()])]],
    [
      "a disable in Local without its declaration",
      change("disable", "project", true),
      [market([installed()])],
    ],
    [
      "a disable in Local of what nothing declares any more",
      change("disable", "project", true),
      [market([installed({ layer: "none", isDependency: true })])],
    ],
    [
      "an enable of what nothing declares",
      change("enable"),
      [market([disabled({ layer: "none", isDependency: true })])],
    ],
    ["a removal that is done", change("uninstall"), [market([plugin()])]],
    [
      "a removal in Base without its declaration",
      change("uninstall"),
      [market([installed({ layer: "local" })])],
    ],
    ["a removal that only the other scope can run", change("uninstall"), [inUser([installed()])]],
    ["a removal without its marketplace", change("uninstall"), []],
    ["an update of a plugin that is gone", change("update"), [market([plugin()])]],
    ["an update that only the other scope can run", change("update"), [inUser([installed()])]],
    [
      "an update in Local without its declaration",
      change("update", "project", true),
      [market([installed()])],
    ],
    [
      "an update in Local of what nothing declares any more",
      change("update", "project", true),
      [market([installed({ layer: "none", isDependency: true })])],
    ],
    [
      "an update of what nothing declares or needs",
      change("update"),
      [market([installed({ layer: "none" })])],
    ],
    ["a reinstall of a plugin that is gone", change("reinstall"), [market([plugin()])]],
    ["a reinstall of a disabled plugin", change("reinstall"), [market([disabled()])]],
    [
      "a reinstall in Base without its declaration",
      change("reinstall"),
      [market([installed({ layer: "local" })])],
    ],
    [
      "a reinstall of what nothing declares or needs",
      change("reinstall"),
      [market([installed({ layer: "none" })])],
    ],
    [
      "a reinstall of several plugins that left none",
      { action: "reinstall" },
      [market([installed()])],
    ],
  ] satisfies [string, Selection, MarketplaceEntry[]][]) {
    test("PBO-05: does not offer " + title, () => {
      // arrange
      const message = failed(selection);

      // act
      const again = retrySelection(message, markets);

      // assert
      assert.equal(again, undefined);
    });
  }

  for (const [title, selection, unfinished] of [
    ["a prune", { action: "prune", scope: "user" }, undefined],
    ["a prune that only names", { action: "prune", scope: "user", dryRun: true }, undefined],
    [
      "an update that named no plugin",
      { action: "update", marketplace: "tools", scope: "user", local: true, partial: true },
      undefined,
    ],
    [
      "a reinstall that named no plugin",
      { action: "reinstall", local: true, keepData: true },
      undefined,
    ],
  ] satisfies [string, Selection, undefined][]) {
    test("PBO-05: " + title + " runs again as it was", () => {
      // arrange
      const message = failed(selection, { unfinished });

      // act
      const again = retrySelection(message, [market([installed()])]);

      // assert
      assert.equal(again, selection);
    });
  }

  for (const { title, markets, expected } of [
    { title: "no scope has the marketplace", markets: [market([])], expected: bootstrap },
    { title: "User has it", markets: [inUser([], { name: "claude-plugins-official" })] },
    { title: "only Project has it", markets: [market([], { name: "claude-plugins-official" })] },
  ]) {
    test("PBO-05: Bootstrap has " + (expected ? "a" : "no") + " Retry while " + title, () => {
      // arrange
      const message = failed(bootstrap, { unfinished: undefined });

      // act
      const again = retrySelection(message, markets);

      // assert
      assert.equal(again, expected);
    });
  }

  test("the notice names an official marketplace added by another terminal", () => {
    // arrange
    const markets = [market([], { name: bootstrap.marketplace })];

    // act & assert
    assert.equal(
      retryNotice(bootstrap, markets),
      "Marketplace claude-plugins-official is already added.",
    );
    assert.equal(retryNotice(bootstrap, []), "Nothing left to retry.");
    assert.equal(retryNotice(change("install"), markets), "Nothing left to retry.");
  });

  test("a relative path only counts as added where it resolves to its recorded root", () => {
    // arrange
    const add = {
      action: "marketplace add",
      source: "./tools",
      scope: "user",
      local: false,
    } as const;
    const path = parsePluginSource(add.source);
    const saved = inUser([], { sourceKey: sourceKey(path, "/one/tools") });
    const sameRoot = { ...saved, addPathKey: sourceKey(path) };

    // act
    const another = retrySelection(failed(add), [saved]);
    const sameDirectory = retrySelection(failed(add), [sameRoot]);

    // assert
    assert.equal(another, add);
    assert.equal(sameDirectory, undefined);
    assert.equal(retryNotice(add, [sameRoot]), "Marketplace tools is already added in User scope.");
  });

  for (const [source, stored, same] of [
    ["https://example.test/catalog.json.git", "https://example.test/catalog.json", false],
    ["git@github.com:acme/tools.git", "acme/tools", true],
    ["git@github.com:acme/tools.git#v2", "acme/tools#v1", false],
  ] as const) {
    test("Retry compares " + source + " with " + stored + " as Add does", () => {
      // arrange
      const add = { action: "marketplace add", scope: "user", local: false, source } as const;
      const flip = {
        action: "marketplace autoupdate",
        marketplace: "tools",
        scope: "user",
        local: false,
        sourceKey: sourceKey(parsePluginSource(source)),
      } as const;
      const markets = [inUser([], { sourceKey: sourceKey(parsePluginSource(stored)) })];

      // act & assert
      assert.equal(retrySelection(failed(add), markets), same ? undefined : add);
      assert.equal(retrySelection(failed(flip), markets), same ? flip : undefined);
    });
  }

  const ownKey = { sourceKey: sourceKey(parsePluginSource("acme/tools")) };
  for (const [scope, label] of [
    ["user", "User"],
    ["project", "Project"],
  ] as const) {
    for (const layer of ["base", "local"] as const) {
      test("the notice names the source already declared in " + scope + " " + layer, () => {
        // arrange
        const add = {
          action: "marketplace add",
          source: "acme/tools",
          scope,
          local: layer === "local",
        } as const;
        const markets = [market([], { scope, layer, ...ownKey, name: "tools" })];
        const missing = [
          market([], { scope, layer, ...ownKey, name: "tools", missingDownload: true }),
        ];

        // act & assert
        assert.equal(retrySelection(failed(add), missing), add);
        assert.equal(retrySelection(failed(add), markets), undefined);
        assert.equal(
          retryNotice(add, markets),
          "Marketplace tools is already added in " + label + " scope.",
        );
        assert.equal(retrySelection(failed(add), [market([], { scope, layer })]), add);
      });
    }
  }

  for (const { title, local, markets, isOffered } of [
    { title: "no scope has its source", local: false, markets: [inUser([])], isOffered: true },
    {
      title: "only the other scope has its source",
      local: false,
      markets: [market([], ownKey)],
      isOffered: true,
    },
    {
      title: "only Local declares its source and it names Base",
      local: false,
      markets: [inUser([], { ...ownKey, layer: "local" })],
      isOffered: true,
    },
    {
      title: "only Base declares its source and it names Local",
      local: true,
      markets: [inUser([], ownKey)],
      isOffered: true,
    },
    {
      title: "nothing declares the record of its source",
      local: false,
      markets: [inUser([], { ...ownKey, layer: "none" })],
      isOffered: true,
    },
    {
      title: "Base declares its source",
      local: false,
      markets: [inUser([], { ...ownKey, name: "other" })],
      isOffered: false,
    },
    {
      title: "Local declares its source",
      local: true,
      markets: [inUser([], { ...ownKey, layer: "local" })],
      isOffered: false,
    },
    {
      title: "both configurations declare its source",
      local: true,
      markets: [inUser([], { ...ownKey, layer: "both" })],
      isOffered: false,
    },
  ] satisfies {
    title: string;
    local: boolean;
    markets: MarketplaceEntry[];
    isOffered: boolean;
  }[]) {
    test("PBO-05: an Add has " + (isOffered ? "a" : "no") + " Retry while " + title, () => {
      // arrange
      const add = {
        action: "marketplace add",
        source: "https://github.com/acme/tools",
        scope: "user",
        local,
      } as const;
      const message = failed(add, { unfinished: undefined });

      // act
      const again = retrySelection(message, markets);

      // assert
      assert.equal(again, isOffered ? add : undefined);
    });
  }

  describe("with several plugins that are left", () => {
    const left = (plugin: string, scope: Scope = "project", marketplace = "tools") => ({
      scope,
      marketplace,
      plugin,
    });
    const base = installed({ name: "base" });
    const own = installed({ name: "own", layer: "local" });
    const both = installed({ name: "both", layer: "both" });
    const over = disabled({ name: "over", layer: "override" });
    const dep = installed({ name: "dep", layer: "none", isDependency: true });
    const all = [base, own, both, over, dep];
    const every = all.map(({ name }) => left(name));
    const update = (name: string, options: object = {}, scope: Scope = "project") => ({
      action: "update",
      ...left(name, scope),
      ...options,
    });
    const local = { local: true };

    for (const { title, selection, unfinished = every, markets = [market(all)], only } of [
      {
        title: "All names Local for the plugin that Local alone declares",
        selection: { action: "update" },
        only: [update("base"), update("own", local), update("both"), update("over"), update("dep")],
      },
      {
        title: "Local only leaves out what Local does not declare any more",
        selection: { action: "update", scope: "project", local: true },
        only: [update("own", local), update("both", local), update("over", local)],
      },
      {
        title: "the options of an update go with each command",
        selection: { action: "update", marketplace: "tools", partial: true },
        unfinished: [left("own"), left("base")],
        only: [update("own", { ...local, partial: true }), update("base", { partial: true })],
      },
      {
        title: "a reinstall keeps the data of each plugin and leaves a disabled one",
        selection: { action: "reinstall", keepData: true },
        only: [
          { action: "reinstall", ...left("base"), keepData: true },
          { action: "reinstall", ...left("own"), ...local, keepData: true },
          { action: "reinstall", ...left("both"), keepData: true },
          { action: "reinstall", ...left("dep"), keepData: true },
        ],
      },
      {
        title: "one name in two scopes stays two plugins, each with its own configuration",
        selection: { action: "update" },
        unfinished: [left("app"), left("app", "user")],
        markets: [market([installed({ layer: "local" })]), inUser([installed()])],
        only: [update("app", local), update("app", {}, "user")],
      },
      {
        title: "a plugin that is gone, and one that nobody can type, are left out",
        selection: { action: "update" },
        unfinished: [
          left("base"),
          left("gone"),
          left("two words"),
          left("own"),
          left("app", "user"),
        ],
        markets: [market([base, own, installed({ name: "two words" }), plugin({ name: "gone" })])],
        only: [update("base"), update("own", local)],
      },
      {
        title: "a plugin counts while its catalog cannot be read",
        selection: { action: "update" },
        unfinished: [left("app"), left("far")],
        markets: [unread],
        only: [update("app"), update("far")],
      },
    ] satisfies {
      title: string;
      selection: Selection;
      unfinished?: FetchedSource[];
      markets?: MarketplaceEntry[];
      only: object[];
    }[]) {
      test("PBO-05: " + title, () => {
        // arrange
        const message = failed(selection, { unfinished });

        // act
        const again = retrySelection(message, markets);

        // assert
        assert.deepStrictEqual(again, { ...selection, only });
      });
    }

    test("PBO-05: the last plugin that is left is an operation on that plugin", () => {
      // arrange
      const selection = { action: "update", local: true, partial: true } as const;
      const message = failed(selection, { unfinished: [left("base"), left("own")] });

      // act
      const again = retrySelection(message, [market([base, own])]);

      // assert
      assert.deepStrictEqual(again, update("own", { ...local, partial: true }));
    });

    test("PBO-05: another attempt repeats the choice, not the commands of the one before", () => {
      // arrange
      const first = failed({ action: "update", partial: true }, { unfinished: every });
      const again = retrySelection(first, [market(all)]);
      assert.ok(again);
      const second = failed(again, { unfinished: [left("own"), left("base")] });

      // act
      const third = retrySelection(second, [market(all)]);

      // assert
      const partial = { partial: true };
      const only = [update("own", { ...local, ...partial }), update("base", partial)];
      assert.deepStrictEqual(third, { action: "update", ...partial, only });
    });
  });

  test("PBO-05: a message that may not be tried again offers nothing", () => {
    // arrange
    const message = failed(change("enable"), { mayRetry: false });

    // act
    const again = retrySelection(message, [market([disabled()])]);

    // assert
    assert.equal(again, undefined);
  });

  const source = (name: string, changes: Partial<FetchedSource> = {}): FetchedSource => ({
    scope: "project",
    marketplace: "tools",
    plugin: name,
    ...changes,
  });
  const names = (...all: string[]) => all.map((name) => remote({ name }));

  test("PBO-05: a fetch of many keeps the unfinished sources that are still offered, in order", () => {
    // arrange
    const selection = { action: "fetch", scope: "project" } as const;
    const unfinished = [
      source("two"),
      source("gone"),
      source("one"),
      source("done"),
      source("far", { marketplace: "lost" }),
      source("one", { scope: "user" }),
      source("three", { marketplace: "torn" }),
    ];
    const torn = market([], { name: "torn", pluginCount: undefined });
    const markets = [market([...names("one", "two", "other"), plugin({ name: "done" })]), torn];

    // act
    const again = retrySelection(failed(selection, { unfinished }), markets);

    // assert
    assert.deepStrictEqual(again, {
      ...selection,
      only: [source("two"), source("one"), source("three", { marketplace: "torn" })],
    });
  });

  for (const [title, unfinished] of [
    ["only a catalog failed", []],
    ["nothing is left", [source("gone")]],
  ] satisfies [string, FetchedSource[]][]) {
    test("PBO-05: a fetch of many offers nothing when " + title, () => {
      // arrange
      const message = failed(
        { action: "fetch", marketplace: "tools", scope: "project" },
        {
          unfinished,
        },
      );

      // act
      const again = retrySelection(message, [market(names("one"))]);

      // assert
      assert.equal(again, undefined);
    });
  }
});

describe("an install of several plugins", () => {
  const member = (name: string, marketplace = "tools"): MemberInstall => ({
    command: { ...change("install"), action: "install", plugin: name, marketplace, partial: true },
    seen: { info: undefined, scope: "project", sourceKey: "/tools" },
  });
  const batch = (...installs: MemberInstall[]) =>
    ({ action: "install", scope: "project", installs }) as const;
  const left = (...plugins: string[]): FetchedSource[] =>
    plugins.map((name) => ({ scope: "project", marketplace: "tools", plugin: name }));
  const [app, kit, lib] = [member("app"), member("kit"), member("lib")];

  test("PBO-05: keeps the members that are left, in order and with their choices", () => {
    // arrange
    const selection = batch(app, kit, lib);
    const message = failed(selection, { unfinished: left("lib", "app") });
    const markets = [market([plugin(), plugin({ name: "kit" }), plugin({ name: "lib" })])];

    // act
    const again = retrySelection(message, markets);

    // assert
    assert.deepStrictEqual(again, batch(app, lib));
  });

  for (const [title, markets, expected] of [
    ["what another Pi installed", [market([installed(), plugin({ name: "kit" })])], batch(kit)],
    [
      "what another Pi installed in the other file",
      [market([installed({ layer: "local" }), plugin({ name: "kit" })])],
      batch(kit),
    ],
    [
      "what is unavailable now",
      [market([plugin({ status: "unavailable" }), plugin({ name: "kit" })])],
      batch(kit),
    ],
    ["what its marketplace lost", [market([plugin({ name: "kit" })])], batch(kit)],
    ["everything when the marketplace is gone", [], undefined],
    ["everything when all is done", [market([installed(), installed({ name: "kit" })])], undefined],
  ] satisfies [string, MarketplaceEntry[], Selection | undefined][]) {
    test("PBO-05: leaves out " + title, () => {
      // arrange
      const message = failed(batch(app, kit), { unfinished: left("app", "kit") });

      // act
      const again = retrySelection(message, markets);

      // assert
      assert.deepStrictEqual(again, expected);
    });
  }

  for (const [title, unread] of [
    ["of the scope", market([], { pluginCount: undefined })],
    ["of User, which Project takes", inUser([], { pluginCount: undefined })],
  ] as const) {
    test("PBO-05: waits for a catalog " + title + " that cannot be read", () => {
      // arrange
      const message = failed(batch(app, kit), { unfinished: left("app", "kit") });

      // act
      const again = retrySelection(message, [unread]);
      const missing = unreadMarket(message, [unread]);

      // assert
      assert.deepStrictEqual(again, batch(app, kit));
      assert.equal(missing, unread);
    });
  }

  test("PBO-05: takes the plugin of the marketplace that is left, and no other of its name", () => {
    // arrange
    const extras = market([plugin({ marketplace: "extras" })], { name: "extras" });
    const message = failed(batch(app, member("app", "extras")), {
      unfinished: [{ scope: "project", marketplace: "extras", plugin: "app" }],
    });

    // act
    const again = retrySelection(message, [market([plugin()]), extras]);

    // assert
    assert.deepStrictEqual(again, batch(member("app", "extras")));
  });

  test("PBO-05: offers nothing without the names of those that are left", () => {
    // arrange
    const message = failed(batch(app), { unfinished: undefined });

    // act
    const again = retrySelection(message, [market([plugin()])]);

    // assert
    assert.equal(again, undefined);
  });
});

describe("a fetch of many that failed before it named a source", () => {
  const many = { action: "fetch", marketplace: "tools", scope: "project" } as const;
  const everything = { action: "fetch" } as const;
  for (const [title, selection, markets, expected] of [
    ["the whole selection", many, [market([remote()])], many],
    ["every scope and marketplace", everything, [market([]), inUser([remote()])], everything],
    ["a selection whose catalog cannot be read", many, [unread], many],
    ["nothing without a source to fetch", many, [market([plugin()])], undefined],
    ["nothing that only another scope can fetch", many, [inUser([remote()])], undefined],
    [
      "nothing that only another marketplace can fetch",
      many,
      [market([remote()], { name: "other" })],
      undefined,
    ],
  ] satisfies [string, Selection, MarketplaceEntry[], Selection | undefined][]) {
    test("PBO-05: offers again " + title, () => {
      // arrange
      const message = failed(selection, { unfinished: undefined });

      // act
      const again = retrySelection(message, markets);

      // assert
      assert.deepStrictEqual(again, expected);
    });
  }

  test("PBO-05: waits for no catalog, because its command names those that fail", () => {
    // arrange
    const message = failed(many, { unfinished: undefined });

    // act
    const market = unreadMarket(message, [unread]);

    // assert
    assert.equal(market, undefined);
  });
});

describe("unreadMarket", () => {
  const torn = market([], { name: "torn", pluginCount: undefined });
  const many = (marketplace: string) =>
    failed({ action: "fetch" }, { unfinished: [{ scope: "project", marketplace, plugin: "app" }] });
  for (const { title, message, markets, expected } of [
    {
      title: "a catalog that a change needs",
      message: failed(change("enable")),
      markets: [unread],
      expected: unread,
    },
    {
      title: "no other catalog of a change",
      message: failed(change("enable")),
      markets: [torn, market([])],
      expected: undefined,
    },
    {
      title: "a catalog that a fetch of many needs",
      message: many("torn"),
      markets: [market([]), torn],
      expected: torn,
    },
    {
      title: "no catalog without an unfinished source",
      message: many("tools"),
      markets: [market([]), torn],
      expected: undefined,
    },
    {
      title: "no catalog of a marketplace that is gone",
      message: many("lost"),
      markets: [torn],
      expected: undefined,
    },
  ]) {
    test("PBO-05: names " + title, () => {
      // act
      const found = unreadMarket(message, markets);

      // assert
      assert.equal(found, expected);
    });
  }
});

describe("installScopes", () => {
  const key = { name: "app", marketplace: "tools" };
  for (const { title, markets, expected } of [
    {
      title: "both scopes with an offer",
      markets: [market([plugin()]), inUser([plugin()])],
      expected: ["project", "user"],
    },
    {
      title: "both scopes from User alone",
      markets: [inUser([plugin()])],
      expected: ["project", "user"],
    },
    { title: "Project when User has it", markets: [inUser([installed()])], expected: ["project"] },
    {
      title: "User when Project has it",
      markets: [market([installed()]), inUser([plugin()])],
      expected: ["user"],
    },
    {
      title: "both scopes for a plugin that Pi supports in part",
      markets: [
        market([plugin({ status: "partially-available" })]),
        inUser([plugin({ status: "partially-available" })]),
      ],
      expected: ["project", "user"],
    },
    {
      title: "no scope for an unavailable plugin",
      markets: [market([plugin({ status: "unavailable" })])],
      expected: [],
    },
    {
      title: "the scope of a plugin that was not fetched",
      markets: [market([remote()])],
      expected: ["project"],
    },
  ] satisfies { title: string; markets: MarketplaceEntry[]; expected: Scope[] }[]) {
    test("gives " + title, () => {
      // act
      const scopes = installScopes(markets, key);

      // assert
      assert.deepStrictEqual(scopes, expected);
    });
  }
});

describe("same", () => {
  for (const [plugin, isSame] of [
    [{ name: "app", marketplace: "tools" }, true],
    [{ name: "lib", marketplace: "tools" }, false],
    [{ name: "app", marketplace: "docs" }, false],
  ] as const) {
    test("compares app of tools with " + plugin.name + " of " + plugin.marketplace, () => {
      // act
      const result = same({ name: "app", marketplace: "tools" }, plugin);

      // assert
      assert.equal(result, isSame);
    });
  }
});

test("PBM-05: Retry only changes the configuration that still needs the value", () => {
  // arrange
  const command = {
    action: "marketplace autoupdate",
    sourceKey: "/tools",
    marketplace: "tools",
    scope: "project",
  } as const;
  const message = failed(command);
  const done = market([], { layer: "both", autoupdateIn: { base: true, local: false } });

  // act
  const pending = retrySelection(message, [market([])]);
  const already = retrySelection(message, [done]);
  const other = retrySelection(message, [inUser([])]);
  const absent = retrySelection(message, [market([], { layer: "local" })]);
  const replacement = retrySelection(message, [market([], { sourceKey: "/other" })]);

  // assert
  assert.deepStrictEqual(pending, command);
  assert.equal(already, undefined);
  assert.equal(other, undefined);
  assert.equal(absent, undefined);
  assert.equal(replacement, undefined);
});

for (const local of [false, true]) {
  test("Retry checks the selected declaration with local " + String(local), () => {
    // arrange
    const command = {
      action: "marketplace autoupdate",
      marketplace: "tools",
      scope: "project",
      local,
      sourceKey: "/tools",
      declarationKey: "first",
    } as const;
    const message = failed(command);
    const record = market([], {
      layer: "both",
      declarationKeys: { base: "first", local: "first" },
    });
    const replacement = { ...record, declarationKeys: { base: "second", local: "first" } };

    // act & assert
    assert.equal(retrySelection(message, [record]), command);
    assert.equal(retrySelection(message, [replacement]), local ? command : undefined);
    assert.equal(
      retrySelection(message, [{ ...record, declarationKeys: { base: "first", local: "second" } }]),
      local ? undefined : command,
    );
  });
}

test("Retry names the scope and configuration of a bulk switch", () => {
  // arrange
  const command = { action: "marketplace noautoupdate", scope: "user", local: true } as const;

  // act
  const local = retryExtent(command, undefined);
  const all = retryExtent({ action: "marketplace autoupdate" }, undefined);
  const named = retryExtent({ ...command, marketplace: "tools" }, undefined);

  // assert
  assert.equal(local, "Retry checks all declarations in User scope (Local).");
  assert.equal(all, "Retry checks all declarations in both scopes.");
  assert.equal(named, "");
});

for (const command of [
  { action: "fetch" },
  { action: "update" },
  { action: "reinstall" },
] as const) {
  test("Retry warns about a full batch when " + command.action + " reported no progress", () => {
    // arrange
    const target = { plugin: "app", marketplace: "tools", scope: "project" } as const;

    // act
    const all = retryExtent(command, undefined);
    const remaining = retryExtent(command, [target]);
    const single = retryExtent({ ...command, ...target }, undefined);

    // assert
    assert.equal(all, "Retry repeats the entire batch.");
    assert.equal(remaining, "");
    assert.equal(single, "");
  });
}

test("PBM-05: Retry skips a scope that another Pi settled before a second attempt", () => {
  // arrange
  const command = { action: "marketplace noautoupdate", local: true } as const;
  const message = failed(command);
  const project = market([], { layer: "both", autoupdateIn: { base: true, local: false } });
  const user = inUser([], { layer: "local", autoupdateIn: { local: true } });

  // act
  const pending = retrySelection(message, [project, user]);
  const both = retrySelection(message, [
    market([], { layer: "local", autoupdateIn: { local: true } }),
    user,
  ]);

  // assert
  assert.deepStrictEqual(pending, { ...command, scope: "user" });
  assert.deepStrictEqual(both, command);
});

test("PBM-05: Retry of a bulk switch checks each declaration the command can write", () => {
  // arrange
  const command = { action: "marketplace autoupdate" } as const;
  const both = failed(command);
  const local = failed({ ...command, local: true });
  const user = failed({ ...command, scope: "user" });
  const done = market([], { layer: "both", autoupdateIn: { base: true, local: true } });
  const baseLeft = market([], { layer: "both", autoupdateIn: { local: true } });
  const localLeft = market([], { layer: "local" });
  const baseSaved = market([], { layer: "both", autoupdateIn: { base: true, local: false } });

  // act
  const hidden = retrySelection(both, [baseLeft]);
  const skipped = retrySelection(local, [baseLeft]);
  const pending = retrySelection(both, [localLeft]);
  const partial = retrySelection(both, [baseSaved, inUser([])]);
  const elsewhere = retrySelection(user, [localLeft]);
  const finished = retrySelection(both, [done, market([], { layer: "none" })]);

  // assert
  assert.deepStrictEqual(hidden, { ...command, scope: "project" });
  assert.equal(skipped, undefined);
  assert.deepStrictEqual(pending, { ...command, scope: "project" });
  assert.deepStrictEqual(partial, command);
  assert.equal(elsewhere, undefined);
  assert.equal(finished, undefined);
});

for (const local of [true, false]) {
  test("a removal asks about the present record with local = " + String(local), () => {
    // arrange
    const command = {
      action: "marketplace remove",
      marketplace: "tools",
      scope: "project",
      local,
    } as const;
    const message = failed({
      ...command,
      expected: {
        sourceKey: "tools",
        declarations: [],
        kept: [],
        layerOnly: false,
        removed: ["app@tools"],
      },
    });
    const replacement = market([], { sourceKey: "replacement", layer: local ? "local" : "base" });
    const other = market([], { layer: local ? "base" : "local" });
    const orphan = market([], { layer: "none" });

    // act & assert
    assert.deepStrictEqual(retrySelection(message, [replacement]), command);
    assert.deepStrictEqual(retrySelection(message, [market([], { layer: "both" })]), command);
    assert.equal(retrySelection(message, [other]), undefined);
    assert.equal(retrySelection(message, [inUser([])]), undefined);
    assert.equal(retrySelection(message, [orphan]), undefined);
    assert.deepStrictEqual(
      retrySelection(failed({ ...command, undeclared: true as const }), [orphan]),
      command,
    );
  });
}

test("a plugin retry cannot cycle an Autoapply setting", () => {
  // arrange
  const message = failed(change("install"), {
    selection: { action: "autoapply", scope: "project", local: true, value: "off" },
  });

  // act
  const retry = retrySelection(message, []);

  // assert
  assert.equal(retry, undefined);
});

test("Retry describes the remaining scope when the original Import asked for both", () => {
  // arrange
  const request = { action: "import", scope: undefined } as const;

  // act
  const both = retryExtent({ ...request, remaining: ["project", "user"] }, undefined);
  const user = retryExtent({ ...request, remaining: ["user"] }, undefined);

  // assert
  assert.equal(both, "Retry checks all current Claude Code settings in both scopes.");
  assert.equal(user, "Retry checks all current Claude Code settings in User scope.");
});

test("a configuration message cannot repeat a save", () => {
  // arrange
  const message = failed(change("install"), {
    selection: { action: "configure", plugin: "app", marketplace: "tools", scope: "project" },
  });

  // act
  const retry = retrySelection(message, [market([plugin()])]);

  // assert
  assert.equal(retry, undefined);
});

test("a Reset retry drops an excluded, repaired or completed scope", () => {
  // arrange
  const summary = {
    writesBase: false,
    installed: [],
    marketplaces: ["tools"],
    plugins: [],
    generated: 0,
    data: 0,
    agents: 0,
    servers: 0,
    workflows: 0,
    keptWorkflows: [],
  };
  const project = { scope: "project", summary } as const;
  const user = { scope: "user", summary } as const;
  const both = { keepData: false, targets: [project, user] };
  const one = { keepData: false, targets: [project] };

  // act
  const pending = resetRetryScopes(["project"], one);
  const excluded = resetRetryScopes(["project"], {
    keepData: false,
    targets: [{ scope: "project" }],
  });
  const cleared = resetRetryScopes(["project"], one, both);
  const recovered = resetRetryScopes(["project"], one, {
    keepData: false,
    targets: [{ ...project, generation: "3" }],
  });
  const wider = resetRetryScopes(["project"], both);

  // assert
  assert.deepStrictEqual(
    [pending, excluded, cleared, recovered, wider],
    [["project"], [], [], ["project"], []],
  );
});

test("a plugin retry cannot repeat a Reset", () => {
  // arrange
  const message = failed(change("install"), {
    selection: { action: "reset", scope: undefined, remaining: ["project"], keepData: true },
  });

  // act
  const retry = retrySelection(message, []);

  // assert
  assert.equal(retry, undefined);
});

test("a plugin retry cannot dispatch Import", () => {
  // arrange
  const message = failed(change("install"), {
    selection: { action: "import", scope: undefined, remaining: ["user"] },
  });

  // act
  const retry = retrySelection(message, []);

  // assert
  assert.equal(retry, undefined);
});

test("a plugin retry cannot dispatch Apply", () => {
  // arrange
  const message = failed(change("install"), {
    selection: { action: "apply", scope: "project" },
  });

  // act
  const retry = retrySelection(message, []);

  // assert
  assert.equal(retry, undefined);
});
