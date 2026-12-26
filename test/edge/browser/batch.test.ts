import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { setImmediate } from "node:timers/promises";

import {
  afterStop,
  batchPlace,
  batchScopes,
  batchText,
  checkOmissions,
  firstProgress,
  hasOmissions,
  installedBy,
  isLocalOnly,
  isSameOffer,
  noteOmissions,
  planBatch,
  repeatBatch,
  runBatch,
  startScope,
  uncheckedBy,
  unfinishedBy,
  type BatchEnd,
  type BatchRun,
  type BatchStep,
} from "../../../extensions/pi-claude-marketplace/edge/browser/batch.ts";

import type {
  BrowserResult,
  MarketplaceEntry,
  MemberInstall,
  PluginEntry,
  SeenOffer,
} from "../../../extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts";
import type { Scope } from "../../../extensions/pi-claude-marketplace/shared/types.ts";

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
    fetchable: false,
    ...changes,
  };
}

/** A marketplace whose plugins have its name and its scope. */
function market(
  scope: Scope,
  plugins: readonly PluginEntry[],
  changes: Partial<MarketplaceEntry> = {},
): MarketplaceEntry {
  const { name = "tools" } = changes;
  return {
    name,
    scope,
    source: "/" + name,
    sourceKey: "/" + name,
    layer: "",
    pluginCount: plugins.length,
    installedCount: 0,
    plugins: plugins.map((p) => ({ ...p, marketplace: name, scope })),
    ...changes,
  };
}

const app = plugin("app");
const kit = plugin("kit");
const lint = plugin("lint", { marketplace: "extras" });
const held = { status: "installed", installed: true } as const;
const extras = (scope: Scope) => market(scope, [lint], { name: "extras" });

describe("batchScopes", () => {
  for (const [title, markets, members, expected] of [
    ["a marketplace of User", [market("user", [app, kit])], [app, kit], ["project", "user"]],
    ["a marketplace of Project alone", [market("project", [app, kit])], [app, kit], ["project"]],
    [
      "one marketplace of User and one of Project",
      [market("user", [app]), extras("project")],
      [app, lint],
      ["project"],
    ],
    [
      "marketplaces that User has all",
      [market("user", [app]), market("project", [app]), extras("user")],
      [app, lint],
      ["project", "user"],
    ],
    [
      "a member that only the catalog of Project has",
      [market("user", [kit]), market("project", [app, kit])],
      [app, kit],
      ["project"],
    ],
    [
      "a member that User has installed",
      [market("user", [plugin("app", held), kit]), market("project", [app, kit])],
      [app, kit],
      ["project"],
    ],
    [
      "members that no scope has together",
      [market("user", [kit]), market("project", [app])],
      [app, kit],
      ["project", "user"],
    ],
    [
      "members that no scope has together and a marketplace of Project alone",
      [market("user", [kit]), market("project", [app]), extras("project")],
      [app, kit, lint],
      ["project"],
    ],
    [
      "one member that User has installed",
      [market("user", [plugin("app", held)]), market("project", [app])],
      [app],
      ["project"],
    ],
  ] as const) {
    test("PBL-05: offers the scopes that all members permit with " + title, () => {
      // act
      const scopes = batchScopes(markets, members);

      // assert
      assert.deepStrictEqual(scopes, expected);
    });
  }
});

describe("startScope", () => {
  const both = [market("user", [app, kit]), market("project", [app, kit])];
  const inUser = [market("user", [plugin("app", held), plugin("kit", held)])];
  for (const [title, markets, members, shown, expected] of [
    ["User from Browse", both, [app, kit], undefined, "user"],
    ["the scope of the page in Project", both, [app, kit], "project", "project"],
    ["the scope of the page in User", both, [app, kit], "user", "user"],
    [
      "Project when User holds every member",
      [...inUser, market("project", [app, kit])],
      [app, kit],
      undefined,
      "project",
    ],
    [
      "Project when User holds one of them",
      [market("user", [plugin("app", held), kit]), market("project", [app, kit])],
      [app, kit],
      undefined,
      "project",
    ],
    [
      "Project when User has no marketplace",
      [market("project", [app])],
      [app],
      undefined,
      "project",
    ],
    [
      "Project when only one marketplace is in User",
      [market("user", [app]), extras("project")],
      [app, lint],
      "user",
      "project",
    ],
    ["User for a plugin that is gone from every marketplace", [], [app], undefined, "user"],
  ] as const) {
    test("TUI-S78: starts with " + title, () => {
      // act
      const scope = startScope(markets, members, shown);

      // assert
      assert.equal(scope, expected);
    });
  }
});

describe("isLocalOnly", () => {
  for (const [title, layer, scope, expected] of [
    ["only Local declares", " (Local)", "project", true],
    ["Base declares", "", "project", false],
    ["Local declares in the other scope", " (Local)", "user", false],
  ] as const) {
    test("TUI-S79: a marketplace that " + title, () => {
      // arrange
      const markets = [extras("project"), extras("user"), market("project", [app], { layer })];

      // act
      const result = isLocalOnly(markets, [lint, app], scope);

      // assert
      assert.equal(result, expected);
    });
  }
});

describe("batchPlace", () => {
  const user = market("user", [app, kit]);
  const project = market("project", [app, kit]);
  for (const [title, markets, scope, shown, expected] of [
    ["one scope has the plugins", [project], "project", undefined, ""],
    [
      "the list shows rows of both scopes",
      [user, project],
      "project",
      undefined,
      " in Project scope",
    ],
    ["the list shows only rows of User", [user], "project", undefined, " in Project scope"],
    ["the page has the other scope", [user, project], "user", "project", " in User scope"],
    ["the page has the same scope", [user, project], "user", "user", ""],
    [
      "a member is installed in the other scope",
      [market("user", [plugin("kit", held)]), project],
      "project",
      "project",
      " in Project scope",
    ],
  ] as const) {
    test("TUI-S82: names the scope or not when " + title, () => {
      // act
      const place = batchPlace(markets, [app, kit], scope, shown);

      // assert
      assert.equal(place, expected);
    });
  }
});

const chosen = { scope: "project", local: false, partial: false, mapModel: false } as const;
const offer = (changes: Partial<SeenOffer> = {}): SeenOffer => ({
  scope: "project",
  sourceKey: "/tools",
  status: "available",
  version: "1.0.0",
  ...changes,
});
const change = (name: string, changes = {}) => ({
  action: "install" as const,
  plugin: name,
  marketplace: "tools",
  scope: "project" as const,
  local: false,
  ...changes,
});

describe("planBatch", () => {
  const some = plugin("some", { status: "partially-available" });
  const far = plugin("far", { status: "remote" });
  const project = market("project", [app, some, far]);

  test("PBL-05: a member that needs Partial runs no command while Partial is off", () => {
    // act
    const steps = planBatch([project], [app, some, far], chosen);

    // assert
    const check = { target: "project", source: project };
    assert.deepStrictEqual(steps, [
      { command: change("app"), seen: offer(), check, lacksPartial: false },
      {
        command: change("some"),
        seen: offer({ status: "partially-available" }),
        check,
        lacksPartial: true,
      },
      { command: change("far"), seen: offer({ status: "remote" }), check, lacksPartial: false },
    ]);
  });

  test("PBL-05: Partial goes to the members whose content is known, Map model to all", () => {
    // act
    const steps = planBatch([project], [app, some, far], {
      ...chosen,
      partial: true,
      mapModel: true,
    });

    // assert
    const [first, second, third] = steps.map(({ command }) => command);
    assert.deepStrictEqual(first, change("app", { partial: true, mapModel: true }));
    assert.deepStrictEqual(second, change("some", { partial: true, mapModel: true }));
    assert.deepStrictEqual(third, change("far", { mapModel: true }));
    assert.ok(steps.every(({ lacksPartial }) => !lacksPartial));
  });

  test("PBL-05: takes each source from the target scope, else from User", () => {
    // arrange
    const markets = [market("user", [app]), extras("user"), project];

    // act
    const steps = planBatch(markets, [app, lint], chosen);

    // assert
    assert.deepStrictEqual(
      steps.map(({ check }) => check),
      [
        { target: "project", source: project },
        { target: "project", source: markets[1] },
      ],
    );
  });

  test("TUI-S79: installs all in Local when only Local declares one of the marketplaces", () => {
    // arrange
    const markets = [market("project", [app], { layer: " (Local)" }), extras("project")];

    // act
    const steps = planBatch(markets, [app, lint], chosen);

    // assert
    assert.deepStrictEqual(
      steps.map(({ command }) => command.local),
      [true, true],
    );
  });

  for (const partial of [false, true]) {
    const title = partial ? "without the Partial that the user chose" : "without Partial";
    test("PBL-03: a plugin that its source does not show runs " + title, () => {
      // act
      const [step] = planBatch([market("project", [])], [app], { ...chosen, partial });

      // assert
      assert.deepStrictEqual(step?.command, change("app"));
      assert.equal(step.lacksPartial, false);
      assert.deepStrictEqual(step.seen, offer({ status: undefined, version: undefined }));
    });
  }
});

describe("isSameOffer", () => {
  for (const [title, seen, now, target, expected] of [
    ["the same offer", offer(), offer(), "project", true],
    ["another version", offer(), offer({ version: "2.0.0" }), "project", false],
    ["another status", offer(), offer({ status: "remote" }), "project", false],
    ["another source", offer(), offer({ sourceKey: "/other" }), "project", false],
    [
      "User's marketplace, declared in the target",
      offer({ scope: "user" }),
      offer(),
      "project",
      true,
    ],
    ["another scope than the target", offer(), offer({ scope: "user" }), "project", false],
  ] as const) {
    test("PBO-05: compares an offer with " + title, () => {
      // act
      const isSame = isSameOffer(seen, now, target);

      // assert
      assert.equal(isSame, expected);
    });
  }
});

describe("firstProgress", () => {
  const some = plugin("some", { status: "partially-available" });
  for (const [title, members, expected] of [
    ["the first plugin that runs", [some, app, kit], { current: "app@tools", done: 0, total: 2 }],
    ["nothing when no plugin runs", [some], undefined],
  ] as const) {
    test("PBL-05: before the first command a batch shows " + title, () => {
      // arrange
      const steps = planBatch([market("project", [some, app, kit])], members, chosen);

      // act
      const progress = firstProgress(steps);

      // assert
      assert.deepStrictEqual(progress, expected);
    });
  }
});

describe("the omissions of a batch", () => {
  const omits = ["⊖ Hook: ConfigChange · unsupported", "unsupported hooks"];
  const some = plugin("some", { status: "partially-available" });
  const [step] = planBatch([market("project", [some])], [some], { ...chosen, partial: true });
  assert.ok(step);

  for (const [title, partial, status, expected] of [
    ["Partial for a plugin in part", true, "partially-available", true],
    ["Partial for a plugin that needs none", true, "available", false],
    ["Partial for a plugin that nobody saw", true, undefined, false],
    ["no Partial", false, "partially-available", false],
  ] as const) {
    test("PBL-03: a consent leaves something out: " + title, () => {
      // act
      const hasSome = hasOmissions({
        command: change("some", { partial }),
        seen: offer({ status }),
      });

      // assert
      assert.equal(hasSome, expected);
    });
  }

  for (const [title, before, now, isCovered] of [
    ["the same omissions", omits, [...omits], true],
    ["one more", omits, [...omits, "unsupported mcp"], false],
    ["omissions that cannot be read now", omits, undefined, false],
    ["omissions that nobody could read before", undefined, omits, false],
    ["omissions that nobody can read", undefined, undefined, false],
  ] as const) {
    test("PBL-03: a new attempt with " + title, () => {
      // arrange
      const noted = noteOmissions(step, before);

      // act
      const again = checkOmissions(noted, now);

      // assert
      const barred = { ...noted, command: change("some"), lacksPartial: true };
      assert.deepStrictEqual(again, isCovered ? noted : barred);
    });
  }

  test("PBL-03: a new attempt without Partial has no consent to lose", () => {
    // arrange
    const [plain] = planBatch([market("project", [app])], [app], chosen);
    assert.ok(plain);

    // act
    const again = checkOmissions(plain, undefined);

    // assert
    assert.equal(again, plain);
  });
});

describe("repeatBatch", () => {
  const again = (installs: readonly MemberInstall[], markets: readonly MarketplaceEntry[]) =>
    repeatBatch(markets, { action: "install", scope: "project", installs });
  const some = offer({ status: "partially-available" });
  const withPartial = { command: change("app", { partial: true, mapModel: true }), seen: some };

  for (const [title, now, partial, lacksPartial] of [
    ["the same content", { status: "partially-available" }, { partial: true }, false],
    ["another version", { status: "partially-available", version: "2.0.0" }, {}, true],
    ["another status", { status: "available" }, {}, false],
  ] as const) {
    test("PBL-03: a consent to Partial covers " + title + " or runs without it", () => {
      // arrange
      const source = market("project", [plugin("app", now)]);

      // act
      const steps = again([withPartial], [source]);

      // assert
      assert.deepStrictEqual(steps, [
        {
          command: change("app", { mapModel: true, ...partial }),
          seen: some,
          check: { target: "project", source },
          lacksPartial,
          isMoved: false,
        },
      ]);
    });
  }

  test("PBL-03: a member that ran without Partial gets none", () => {
    // arrange
    const command = change("app", { local: true });
    const source = market("project", [plugin("app", { status: "partially-available" })]);

    // act
    const [step] = again([{ command, seen: offer() }], [source]);

    // assert
    assert.deepStrictEqual(step?.command, command);
    assert.equal(step.lacksPartial, true);
  });

  test("PBO-05: a member that its unread source does not show runs without Partial", () => {
    // act
    const [step] = again([withPartial], [market("project", [])]);

    // assert
    assert.deepStrictEqual(step?.command, change("app", { mapModel: true }));
    assert.equal(step.lacksPartial, false);
  });

  for (const [title, seen, source, isMoved] of [
    [
      "User's, declared in Project since",
      offer({ scope: "user" }),
      market("project", [app]),
      false,
    ],
    ["User's as before", offer({ scope: "user" }), market("user", [app]), false],
    ["another source", offer(), market("project", [app], { sourceKey: "/other" }), true],
    ["User's instead of that of Project", offer(), market("user", [app]), true],
  ] as const) {
    test("PBO-05: knows whether the marketplace moved: " + title, () => {
      // act
      const [step] = again([{ command: change("app"), seen }], [source]);

      // assert
      assert.equal(step?.isMoved, isMoved);
      assert.deepStrictEqual(step.check, { target: "project", source });
    });
  }
});

function result(changes: Partial<BrowserResult> = {}): BrowserResult {
  return {
    text: "Installed.",
    info: undefined,
    success: true,
    reload: true,
    outcome: { kind: "installed" },
    ...changes,
  };
}

const project = market("project", [app, kit, plugin("lib"), plugin("far")]);

/** Runs a batch that nobody stops, unless `changes` say it. */
function runAll(
  steps: readonly BatchStep[],
  perform: BatchRun["perform"],
  changes: Partial<BatchRun> = {},
): Promise<readonly BatchEnd[]> {
  const { signal } = new AbortController();
  return runBatch(steps, { perform, signal, onStart: () => undefined, ...changes });
}

describe("runBatch", () => {
  test("PBL-05: runs one install after the other, in the order of the members", async () => {
    // arrange
    const events: string[] = [];
    const steps = planBatch([project], [app, kit], chosen);

    // act
    await runAll(steps, async (command, { target, source }) => {
      events.push("start " + command.plugin);
      assert.deepStrictEqual([target, source], ["project", project]);
      await setImmediate();
      events.push("end " + command.plugin);
      return result();
    });

    // assert
    assert.deepStrictEqual(events, ["start app", "end app", "start kit", "end kit"]);
  });

  test("PBO-05: a member whose marketplace moved fails without a command", async () => {
    // arrange
    const [first, second] = planBatch([project], [app, kit], chosen);
    assert.ok(first && second);
    const ran: (string | undefined)[] = [];
    const counts: unknown[] = [];

    // act
    const ends = await runAll(
      [{ ...first, isMoved: true }, second],
      ({ plugin: name }) => {
        ran.push(name);
        return Promise.resolve(result());
      },
      { onStart: ({ done, total }) => counts.push([done, total]) },
    );

    // assert
    assert.deepStrictEqual(ran, ["kit"]);
    assert.deepStrictEqual(counts, [[0, 1]]);
    assert.deepStrictEqual(ends[0], {
      plugin: { name: "app", marketplace: "tools" },
      kind: "failed",
      reason: "",
      lines: ["app@tools: The marketplace changed. Check the offer again."],
      reload: false,
    });
  });

  for (const { title, target, run, isAdded } of [
    { title: "an install into Project", target: "project", run: result, isAdded: true },
    { title: "an install into User", target: "user", run: result, isAdded: true },
    {
      title: "a command that failed",
      target: "project",
      run: () => result({ success: false, reload: false, outcome: { kind: "failed" } }),
      isAdded: true,
    },
    {
      title: "a command that broke off",
      target: "project",
      run: () => {
        throw new Error("no answer");
      },
      isAdded: true,
    },
    {
      title: "a check that let no command run",
      target: "project",
      run: () => result({ success: false, reload: false, outcome: undefined, problem: "changed" }),
      isAdded: undefined,
    },
  ] as const) {
    test("PBL-05: the next installs expect a changed target scope after " + title, async () => {
      // arrange
      const markets = [
        market("user", [app, kit]),
        market("user", [plugin("lint")], { name: "extras" }),
      ];
      const steps = planBatch(markets, [app, lint, kit], { ...chosen, scope: target });
      const seen: unknown[] = [];

      // act
      await runAll(steps, async ({ plugin: name }, check) => {
        seen.push([name, check.isAdded]);
        await setImmediate();
        return name === "app"
          ? run()
          : result({ success: false, outcome: undefined, problem: "installed" });
      });

      // assert
      assert.deepStrictEqual(seen, [
        ["app", undefined],
        ["lint", isAdded],
        ["kit", isAdded],
      ]);
    });
  }

  test("PBL-05: runs nothing for a member that lacks Partial, and runs the next one", async () => {
    // arrange
    const calls: string[] = [];
    const markets = [market("project", [plugin("app", { status: "partially-available" }), kit])];

    // act
    const ends = await runAll(planBatch(markets, [app, kit], chosen), (command) => {
      calls.push(command.plugin);
      return Promise.resolve(result());
    });

    // assert
    assert.deepStrictEqual(calls, ["kit"]);
    assert.deepStrictEqual(
      ends.map(({ plugin, kind, lines, reload }) => [plugin.name, kind, lines, reload]),
      [
        ["app", "needs-partial", ["app@tools: needs Partial."], false],
        ["kit", "installed", [], true],
      ],
    );
  });

  const gone = { success: false, reload: false, outcome: undefined } as const;
  for (const { title, first, kind, lines, reason = "" } of [
    { title: "installed", first: result(), kind: "installed", lines: [] },
    {
      title: "installed in part",
      first: result({ outcome: { kind: "partial", omitted: ["lsp"] }, notes: ["Left out LSP."] }),
      kind: "installed",
      lines: ["app@tools: Left out LSP."],
    },
    {
      title: "failed with causes",
      first: result({
        ...gone,
        text: "Install failed.",
        outcome: { kind: "failed" },
        failure: { reason: "lock held", causes: ["Lock file is already being held"] },
        notes: ["Run it again.\nThen reload."],
      }),
      kind: "failed",
      reason: "lock held",
      lines: [
        "app@tools: lock held.",
        "Lock file is already being held",
        "app@tools: Run it again.",
        "Then reload.",
      ],
    },
    {
      title: "needs Partial after its download",
      first: result({ ...gone, outcome: { kind: "needs-partial" } }),
      kind: "needs-partial",
      lines: ["app@tools: needs Partial."],
    },
    {
      title: "in need of Partial for named parts",
      first: result({
        ...gone,
        outcome: { kind: "needs-partial" },
        failure: { reason: "lsp, unsupported mcp", causes: [] },
      }),
      kind: "needs-partial",
      reason: "lsp, unsupported mcp",
      lines: ["app@tools: needs Partial (lsp, unsupported mcp)."],
    },
    {
      title: "unavailable",
      first: result({
        ...gone,
        outcome: { kind: "unavailable" },
        failure: { reason: "malformed mcp", causes: ["malformed mcp"] },
      }),
      kind: "unavailable",
      reason: "malformed mcp",
      lines: ["app@tools: unavailable (malformed mcp)."],
    },
    {
      title: "installed by another command before",
      first: result({ ...gone, text: "Already installed.", problem: "installed" }),
      kind: "already installed",
      lines: ["app@tools: already installed."],
    },
    {
      title: "installed by another Pi since",
      first: result({
        ...gone,
        outcome: { kind: "already installed" },
        failure: { reason: "already installed", causes: ["app is there"] },
      }),
      kind: "already installed",
      reason: "already installed",
      lines: ["app@tools: already installed."],
    },
    {
      title: "declared only",
      first: result({
        ...gone,
        text: "Added the Local declaration for app.",
        outcome: { kind: "already installed" },
        declaration: "added",
      }),
      kind: "already installed",
      lines: ["app@tools: Added the Local declaration for app."],
    },
    {
      title: "behind a marketplace that changed",
      first: result({ ...gone, text: "The marketplace changed.", problem: "changed" }),
      kind: "failed",
      lines: ["app@tools: The marketplace changed."],
    },
    {
      title: "behind a configuration that nobody can read",
      first: result({ ...gone, text: "Cannot read it.", problem: "unreadable" }),
      kind: "failed",
      lines: ["app@tools: Cannot read it."],
    },
    {
      title: "refused by a gate",
      first: result({ ...gone, text: "Run reset first." }),
      kind: "failed",
      lines: ["app@tools: Run reset first."],
    },
    {
      title: "without a row that says how it ended",
      first: result({ text: "Skipped app.", outcome: undefined }),
      kind: "failed",
      lines: ["app@tools: Skipped app."],
    },
  ]) {
    test(
      "PBL-05: a member that is " + title + " has an outcome, and the next one runs",
      async () => {
        // arrange
        const steps = planBatch([project], [app, kit], chosen);

        // act
        const ends = await runAll(steps, ({ plugin: name }) =>
          Promise.resolve(name === "app" ? first : result()),
        );

        // assert
        assert.deepStrictEqual(ends, [
          {
            plugin: { name: "app", marketplace: "tools" },
            kind,
            reason,
            lines,
            reload: first.reload,
          },
          {
            plugin: { name: "kit", marketplace: "tools" },
            kind: "installed",
            reason: "",
            lines: [],
            reload: true,
          },
        ]);
      },
    );
  }

  test("PBL-05: an exception is the failure of its member alone", async () => {
    // arrange
    const steps = planBatch([project], [app, kit], chosen);

    // act
    const ends = await runAll(steps, ({ plugin: name }) =>
      name === "app" ? Promise.reject(new Error("private")) : Promise.resolve(result()),
    );

    // assert
    assert.deepStrictEqual(
      ends.map(({ kind, lines }) => [kind, ...lines]),
      [["failed", "app@tools: Command failed unexpectedly."], ["installed"]],
    );
  });

  test("PBL-05: counts the members that are done, and leaves out one that needs Partial", async () => {
    // arrange
    const part = plugin("part", { status: "partially-available" });
    const steps = planBatch(
      [market("project", [app, part, kit]), extras("project")],
      [app, part, kit, lint],
      chosen,
    );
    const seen: unknown[] = [];
    const perform = (...args: Parameters<BatchRun["perform"]>) => {
      seen.push(args.length);
      return Promise.resolve(
        args[0].plugin === "kit"
          ? result({ success: false, outcome: { kind: "failed" } })
          : result(),
      );
    };

    // act
    await runAll(steps, perform, { onStart: (progress) => seen.push(progress) });

    // assert
    assert.deepStrictEqual(seen, [
      { current: "app@tools", done: 0, total: 3 },
      2,
      { current: "kit@tools", done: 1, total: 3 },
      2,
      { current: "lint@extras", done: 2, total: 3 },
      2,
    ]);
  });

  for (const { title, stopAt, first, kinds } of [
    {
      title: "before the first member",
      stopAt: undefined,
      first: result(),
      kinds: ["not-started", "needs-partial", "not-started"],
    },
    {
      title: "during a member that installs",
      stopAt: "app",
      first: result(),
      kinds: ["installed", "needs-partial", "not-started"],
    },
    {
      title: "during a member that fails",
      stopAt: "app",
      first: result({ success: false, reload: false, outcome: { kind: "failed" } }),
      kinds: ["failed", "needs-partial", "not-started"],
    },
    {
      title: "during the last member",
      stopAt: "kit",
      first: result(),
      kinds: ["installed", "needs-partial", "installed"],
    },
  ] as const) {
    test("PBL-05: a stop " + title + " starts no other member", async () => {
      // arrange
      const part = plugin("part", { status: "partially-available" });
      const steps = planBatch([market("project", [app, part, kit])], [app, part, kit], chosen);
      const control = new AbortController();
      if (!stopAt) {
        control.abort();
      }

      // act
      const ends = await runAll(
        steps,
        ({ plugin: name }) => {
          if (name === stopAt) {
            control.abort();
          }

          return Promise.resolve(name === "app" ? first : result());
        },
        { signal: control.signal },
      );

      // assert
      assert.deepStrictEqual(
        ends.map(({ kind }) => kind),
        kinds,
      );
    });
  }

  test("PBL-05: a member that did not start says so in the message", async () => {
    // act
    const ends = await runAll(planBatch([project], [app], chosen), () => assert.fail(), {
      signal: AbortSignal.abort(),
    });

    // assert
    assert.deepStrictEqual(ends, [
      {
        plugin: { name: "app", marketplace: "tools" },
        kind: "not-started",
        reason: "",
        lines: ["app@tools: not started."],
        reload: false,
      },
    ]);
  });
});

const ended = (kind: BatchEnd["kind"], ...names: string[]): BatchEnd[] =>
  names.map((name) => ({
    plugin: { name, marketplace: "tools" },
    kind,
    reason: "",
    lines: [name + " " + kind],
    reload: kind === "installed",
  }));

const failedFor = (reason: string, name: string): BatchEnd[] =>
  ended("failed", name).map((end) => ({ ...end, reason }));

describe("afterStop", () => {
  for (const { title, kind = "not-started", entry, scope = "project", expected } of [
    {
      title: "a dependency that came in",
      entry: held,
      expected: ["dependency", "lib@tools: installed as a dependency of another plugin."],
    },
    {
      title: "an installation of another Pi",
      entry: { ...held, layer: "local" },
      expected: ["already installed", "lib@tools: already installed."],
    },
    { title: "a plugin that is not there", entry: {}, expected: ["not-started"] },
    {
      title: "an installation in the other scope",
      entry: held,
      scope: "user",
      expected: ["not-started"],
    },
    {
      title: "a failure that the scope has now",
      kind: "failed",
      entry: held,
      expected: ["failed"],
    },
  ] as const) {
    test("PBL-05: tells of " + title, () => {
      // arrange
      const [left] = ended(kind, "lib");
      assert.ok(left);

      // act
      const [end] = afterStop([left], [market(scope, [plugin("lib", entry)])], "project");

      // assert
      const [now, line] = expected;
      const told = { ...left, kind: now, lines: line === undefined ? left.lines : [line] };
      assert.deepStrictEqual(end, told);
    });
  }
});

describe("unfinishedBy", () => {
  test("PBO-05: names what failed, did not start or is a dependency, if a command can name it", () => {
    // arrange
    const all = [
      ...ended("installed", "app"),
      ...ended("failed", "kit", "--odd"),
      ...ended("already installed", "held"),
      ...ended("needs-partial", "some"),
      ...ended("unavailable", "bad"),
      ...ended("not-started", "lib"),
      ...ended("dependency", "util"),
    ];

    // act
    const left = unfinishedBy(all, "user");

    // assert
    assert.deepStrictEqual(
      left,
      ["kit", "lib", "util"].map((name) => ({ scope: "user", marketplace: "tools", plugin: name })),
    );
  });
});

describe("the plugins of a batch that ended", () => {
  for (const [title, ends, unchecked, installed] of [
    [
      "an install ends the checks of what the scope had",
      [
        ...ended("installed", "app"),
        ...ended("already installed", "kit"),
        ...ended("failed", "lib"),
        ...ended("needs-partial", "lint"),
      ],
      ["app", "kit"],
      ["app"],
    ],
    [
      "nothing is unchecked when the scope had them all",
      ended("already installed", "app", "kit"),
      [],
      [],
    ],
    [
      "nothing is unchecked when none was installed",
      [...ended("failed", "app"), ...ended("already installed", "kit")],
      [],
      [],
    ],
    [
      "an unavailable plugin is unchecked in any case",
      [...ended("unavailable", "app"), ...ended("needs-partial", "kit")],
      ["app"],
      [],
    ],
    [
      "a plugin that came in as a dependency is unchecked in any case",
      [...ended("failed", "app"), ...ended("dependency", "kit")],
      ["kit"],
      [],
    ],
    [
      "a plugin that did not start stays checked",
      [...ended("installed", "app"), ...ended("not-started", "kit")],
      ["app"],
      ["app"],
    ],
  ] as const) {
    test("TUI-S45: " + title, () => {
      // act
      const names = [uncheckedBy(ends), installedBy(ends)].map((plugins) =>
        plugins.map(({ name }) => name),
      );

      // assert
      assert.deepStrictEqual(names, [unchecked, installed]);
    });
  }
});

describe("batchText", () => {
  for (const [ends, place, text, isError] of [
    [ended("installed", "app"), "", "Installed app.", false],
    [ended("installed", "app", "kit"), "", "Installed 2 plugins.", false],
    [
      ended("installed", "app", "kit"),
      " in Project scope",
      "Installed 2 plugins in Project scope.",
      false,
    ],
    [
      [...ended("already installed", "app"), ...ended("installed", "kit")],
      "",
      "Installed kit. Already installed: app.",
      false,
    ],
    [
      [
        ...ended("installed", "app"),
        ...ended("needs-partial", "kit"),
        ...ended("unavailable", "lib"),
      ],
      "",
      "Installed app. Needs Partial: kit. Unavailable: lib.",
      false,
    ],
    [
      [
        ...ended("unavailable", "one"),
        ...ended("needs-partial", "two"),
        ...ended("failed", "three"),
        ...ended("already installed", "four"),
        ...ended("installed", "five"),
      ],
      " in Project scope",
      "Installed five in Project scope. Already installed: four. Failed: three. " +
        "Needs Partial: two. Unavailable: one.",
      true,
    ],
    [
      ended("already installed", "app", "kit", "lib"),
      "",
      "Already installed in Project scope: app, kit, lib.",
      true,
    ],
    [
      [...ended("already installed", "app"), ...ended("needs-partial", "kit")],
      "",
      "Nothing installed. Already installed: app. Needs Partial: kit.",
      true,
    ],
    [
      ended("failed", "app", "kit", "lib", "far"),
      "",
      "Nothing installed. Failed: app, kit, lib and 1 more.",
      true,
    ],
    [
      [...failedFor("lock held", "app"), ...ended("failed", "kit")],
      "",
      "Nothing installed. Failed: app, kit.",
      true,
    ],
    [
      [...failedFor("lock held", "app"), ...failedFor("lock held", "kit")],
      "",
      "Install failed: lock held.",
      true,
    ],
    [
      [...failedFor("lock held", "app"), ...failedFor("source missing, lock held", "kit")],
      "",
      "Install failed: lock held, source missing.",
      true,
    ],
    [ended("needs-partial", "app"), "", "Needs Partial: app.", true],
    [ended("needs-partial", "a", "b"), "", "Needs Partial: a, b. See Selected plugins.", true],
    [
      ended("needs-partial", "a", "b", "c"),
      "",
      "Needs Partial: a, b, c. See Selected plugins.",
      true,
    ],
    [
      ended("needs-partial", "a", "b", "c", "d", "e"),
      "",
      "Needs Partial: a, b, c and 2 more. See Selected plugins.",
      true,
    ],
    [
      [...ended("needs-partial", "a", "b"), ...ended("unavailable", "c")],
      "",
      "Needs Partial: a, b. Unavailable: c. See Selected plugins.",
      true,
    ],
    [
      [...ended("needs-partial", "a"), ...ended("unavailable", "c")],
      "",
      "Needs Partial: a. Unavailable: c.",
      true,
    ],
    [
      [...ended("installed", "app"), ...ended("not-started", "a", "b", "c", "d")],
      " in Project scope",
      "Installed app in Project scope. Not started: a, b, c and 1 more.",
      true,
    ],
    [
      [
        ...ended("failed", "app"),
        ...ended("needs-partial", "kit"),
        ...ended("not-started", "lint"),
      ],
      "",
      "Canceled. Failed: app. Needs Partial: kit. Not started: lint.",
      true,
    ],
    [
      [...ended("installed", "app"), ...ended("dependency", "kit"), ...ended("not-started", "lib")],
      "",
      "Installed app. Installed as a dependency: kit. Not started: lib.",
      true,
    ],
    [
      [...ended("installed", "app"), ...ended("dependency", "kit")],
      "",
      "Installed app. Installed as a dependency: kit.",
      true,
    ],
    [
      [...ended("failed", "app"), ...ended("dependency", "kit")],
      "",
      "Canceled. Installed as a dependency: kit. Failed: app.",
      true,
    ],
    [
      [...ended("already installed", "app"), ...ended("not-started", "kit")],
      "",
      "Canceled. Already installed: app. Not started: kit.",
      true,
    ],
    [
      ended("unavailable", "a", "b", "c", "d"),
      "",
      "Nothing installed. Unavailable: a, b, c and 1 more.",
      true,
    ],
  ] as const) {
    test("PBL-05: " + text, () => {
      // act
      const result = batchText(ends, "project", place);

      // assert
      const causes = ends.flatMap(({ lines }) => lines);
      assert.deepStrictEqual(result, { text, causes, isError });
    });
  }
});
