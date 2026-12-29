import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { setImmediate } from "node:timers/promises";

import {
  afterRun,
  approvedSteps,
  batchPlace,
  batchScopes,
  batchText,
  checkConsent,
  firstProgress,
  installedBy,
  isLocalOnly,
  listOf,
  needingBy,
  noteOffers,
  ownInstall,
  planBatch,
  promotionOf,
  repeatBatch,
  runBatch,
  startScope,
  uncheckedBy,
  unfinishedBy,
  type BatchEnd,
  type BatchRun,
  type BatchStep,
} from "../../../extensions/pi-claude-marketplace/edge/browser/batch.ts";

import type { ConfirmedOffer } from "../../../extensions/pi-claude-marketplace/edge/browser/browser-session.ts";
import type {
  BrowserResult,
  MarketplaceEntry,
  PluginEntry,
} from "../../../extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts";
import type {
  ContentReason,
  PluginInfoRow,
} from "../../../extensions/pi-claude-marketplace/shared/notification-types.ts";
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
    isDependency: false,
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
    layer: "base",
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
    ["only Local declares", "local", "project", true],
    ["Base declares", "base", "project", false],
    ["Local declares in the other scope", "local", "user", false],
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

const chosen = { scope: "project", local: false, partial: false } as const;
const offer = (info?: PluginInfoRow, changes: Partial<ConfirmedOffer> = {}): ConfirmedOffer => ({
  info,
  scope: "project",
  sourceKey: "/tools",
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

test("approvedSteps keeps consent with the right marketplace of two same-named plugins", () => {
  // arrange
  const extra = plugin("app", { marketplace: "extras" });
  const markets = [market("project", [app]), market("project", [extra], { name: "extras" })];
  const steps = planBatch(markets, [app, extra], chosen);

  // act
  const approved = approvedSteps(steps, [{ key: "app@extras", layer: "Local" }]);

  // assert
  assert.deepStrictEqual(
    approved.map(({ check }) => check.disablingLayer),
    [undefined, "Local"],
  );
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
        seen: offer(),
        check,
        lacksPartial: true,
      },
      { command: change("far"), seen: offer(), check, lacksPartial: false },
    ]);
  });

  test("PBL-05: Partial goes to the members whose content is known", () => {
    // act
    const steps = planBatch([project], [app, some, far], {
      ...chosen,
      partial: true,
    });

    // assert
    const [first, second, third] = steps.map(({ command }) => command);
    assert.deepStrictEqual(first, change("app", { partial: true }));
    assert.deepStrictEqual(second, change("some", { partial: true }));
    assert.deepStrictEqual(third, change("far"));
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
    const markets = [market("project", [app], { layer: "local" }), extras("project")];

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
      assert.deepStrictEqual(step.seen, offer());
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

/** What Info says of a plugin that leaves these parts out, or none. */
function infoOf(name: string, reasons: readonly ContentReason[] = []): PluginInfoRow {
  const status = reasons.length ? "partially-available" : "available";
  return { name, status, componentsResolved: true, components: {}, reasons };
}

const hooks = ["unsupported hooks"] as const;

describe("noteOffers", () => {
  test("PBL-03: notes what each plugin offered, or that nobody could read it", () => {
    // arrange
    const steps = planBatch([market("project", [app, kit])], [app, kit], chosen);
    const info = infoOf("app");

    // act
    const noted = noteOffers(steps, [info, undefined]);

    // assert
    assert.deepStrictEqual(
      noted,
      steps.map((step, index) => ({ ...step, seen: offer(index ? undefined : info) })),
    );
  });
});

describe("repeatBatch", () => {
  for (const [title, seen, source, isMoved] of [
    [
      "User's, declared in Project since",
      offer(undefined, { scope: "user" }),
      market("project", [app]),
      false,
    ],
    ["User's as before", offer(undefined, { scope: "user" }), market("user", [app]), false],
    ["another source", offer(), market("project", [app], { sourceKey: "/other" }), true],
    ["User's instead of that of Project", offer(), market("user", [app]), true],
  ] as const) {
    test("PBO-05: knows whether the marketplace moved: " + title, () => {
      // arrange
      const install = { command: change("app"), seen };

      // act
      const steps = repeatBatch([source], {
        action: "install",
        scope: "project",
        installs: [install],
      });

      // assert
      const check = { target: "project", source };
      assert.deepStrictEqual(steps, [{ ...install, check, lacksPartial: false, isMoved }]);
    });
  }
});

describe("promotionOf", () => {
  const dependency = { ...held, isDependency: true } as const;
  for (const partial of [false, true]) {
    const title = partial ? "with" : "without";
    for (const [status, isInPart] of [
      ["installed", false],
      ["upgradable", false],
      ["partially-upgradable", false],
      ["partially-installed", true],
    ] as const) {
      test(`PBO-05: a dependency that is ${status} follows its copy after an attempt ${title} Partial`, () => {
        // arrange
        const promoted = plugin("app", { ...dependency, status });
        const source = market("project", [promoted]);

        // act
        const step = promotionOf(
          [market("user", [app]), source],
          change("app", { partial }),
          undefined,
        );

        // assert
        assert.deepStrictEqual(step, {
          command: change("app", isInPart ? { partial: true } : {}),
          seen: { ...offer(), wantsPartial: partial },
          check: { target: "project", source, promoted },
          lacksPartial: false,
        });
      });
    }
  }

  test("PBL-03: keeps what the user saw and chose through several attempts", () => {
    // arrange
    const source = market("project", [
      plugin("app", { ...dependency, status: "partially-installed" }),
    ]);
    const seen = offer(infoOf("app"), { scope: "user" });

    // act
    const first = promotionOf([source], change("app"), seen);
    const second = first && promotionOf([source], first.command, first.seen);

    // assert
    assert.deepStrictEqual(second, first);
    assert.deepStrictEqual(second?.command, change("app", { partial: true }));
    assert.deepStrictEqual(second.seen, { ...seen, wantsPartial: false });
  });

  for (const [title, scope, changes] of [
    ["is disabled", "project", { ...dependency, status: "disabled" }],
    ["is explicit", "project", held],
    ["is not installed", "project", {}],
    ["the other scope has", "user", dependency],
  ] as const) {
    test("PBO-05: installs the offer of a plugin that " + title, () => {
      // act
      const step = promotionOf([market(scope, [plugin("app", changes)])], change("app"), offer());

      // assert
      assert.equal(step, undefined);
    });
  }
});

describe("ownInstall", () => {
  const seen = offer(infoOf("app"));
  for (const wantsPartial of [false, true]) {
    const chose = wantsPartial ? "gave" : "did not give";
    test(`PBL-03: a dependency that is gone has the Partial that the user ${chose}, and no offer`, () => {
      // arrange
      const command = change("app", { partial: true });

      // act
      const own = ownInstall({ command, seen: { ...seen, wantsPartial } });

      // assert
      assert.deepStrictEqual(own, {
        command: change("app", wantsPartial ? { partial: true } : {}),
        seen: offer(),
      });
    });
  }

  test("PBL-03: a plugin that no attempt made explicit keeps its command and its offer", () => {
    // arrange
    const install = { command: change("app", { partial: true }), seen };

    // act
    const own = ownInstall(install);

    // assert
    assert.deepStrictEqual(own, install);
  });
});

describe("checkConsent", () => {
  /** A new attempt with Partial for plugins that offered these. */
  const again = (...offers: readonly (PluginInfoRow | undefined)[]) => {
    const names = ["app", "kit"];
    const source = market(
      "project",
      names.map((name) => plugin(name, { status: "partially-available" })),
    );
    const steps = planBatch([source], source.plugins, { ...chosen, partial: true });
    return noteOffers(steps, offers);
  };

  const summaryOf = (steps: readonly BatchStep[]) =>
    steps.map(({ command: { partial = false }, lacksPartial }) => {
      return lacksPartial ? "asks" : partial ? "in part" : "whole";
    });
  const [inPart, kitInPart] = [infoOf("app", hooks), infoOf("kit", hooks)];
  const kitWithMore = infoOf("kit", [...hooks, "unsupported mcp"]);

  for (const [title, before, now, expected] of [
    [
      "every plugin offers the same",
      [inPart, kitInPart],
      [inPart, kitInPart],
      ["in part", "in part"],
    ],
    ["one leaves out more", [inPart, kitInPart], [inPart, kitWithMore], ["asks", "asks"]],
    ["one cannot be read now", [inPart, kitInPart], [inPart, undefined], ["asks", "asks"]],
    ["nobody read one before", [inPart, undefined], [inPart, kitInPart], ["asks", "asks"]],
    [
      "one is not offered in part and another leaves out more",
      [infoOf("app"), kitInPart],
      [infoOf("app"), kitWithMore],
      ["whole", "asks"],
    ],
    [
      "one leaves out nothing any more",
      [inPart, kitInPart],
      [inPart, infoOf("kit")],
      ["asks", "whole"],
    ],
    [
      "nobody read one that is whole now",
      [inPart, undefined],
      [inPart, infoOf("kit")],
      ["asks", "whole"],
    ],
    [
      "one that is whole stays the same",
      [inPart, infoOf("kit")],
      [inPart, infoOf("kit")],
      ["in part", "in part"],
    ],
    [
      "one that is whole has another version",
      [inPart, infoOf("kit")],
      [inPart, { ...infoOf("kit"), version: "2.0.0" }],
      ["asks", "whole"],
    ],
    [
      "one that is whole has another dependency",
      [inPart, infoOf("kit")],
      [inPart, { ...infoOf("kit"), dependencies: ["lib"] }],
      ["asks", "whole"],
    ],
  ] as const) {
    test("PBL-03: one consent holds for all when " + title + ", or for none", () => {
      // arrange
      const steps = again(...before);

      // act
      const checked = checkConsent(steps, now, false);

      // assert
      assert.deepStrictEqual(summaryOf(checked), expected);
    });
  }

  test("PBL-03: no plugin gets Partial while one of the first attempt waits for it", () => {
    // arrange
    const steps = again(inPart, infoOf("kit"));

    // act
    const checked = checkConsent(steps, [inPart, infoOf("kit")], true);

    // assert
    assert.deepStrictEqual(summaryOf(checked), ["asks", "whole"]);
  });

  for (const [title, before, now, isBarred, expected] of [
    ["with the same offer", kitInPart, kitInPart, false, "in part"],
    ["while a plugin waits for a consent", kitInPart, kitInPart, true, "asks"],
    ["with an offer that leaves out more", kitInPart, kitWithMore, false, "asks"],
    ["with an offer that nobody can read", kitInPart, undefined, false, "asks"],
    ["with an offer that nobody read before", undefined, kitInPart, false, "asks"],
    [
      "after a download that leaves something out",
      { name: "kit", status: "remote", componentsResolved: false },
      kitInPart,
      false,
      "asks",
    ],
  ] as const) {
    test(`PBL-03: an enabled dependency keeps its own Partial ${title}, and another plugin ${expected}`, () => {
      // arrange
      const [first] = again(inPart);
      const command = change("kit", { partial: true });
      const copy = plugin("kit", { ...held, isDependency: true, status: "partially-installed" });
      const promotion = promotionOf([market("project", [copy])], command, offer(before));
      assert.ok(first && promotion);

      // act
      const checked = checkConsent([first, promotion], [inPart, now], isBarred);

      // assert
      assert.deepStrictEqual(summaryOf(checked), [expected, "in part"]);
    });
  }

  test("PBL-03: a plugin that ran without Partial gets none", () => {
    // arrange
    const steps = again(inPart, kitInPart).map((step) => ({
      ...step,
      command: change("app"),
    }));

    // act
    const checked = checkConsent(steps, [inPart, kitInPart], false);

    // assert
    assert.deepStrictEqual(summaryOf(checked), ["asks", "asks"]);
  });

  test("PBO-05: a plugin that neither Info nor its source shows runs without Partial", () => {
    // arrange
    const steps = again(inPart, kitInPart).map((step) => ({
      ...step,
      check: { ...step.check, source: market("project", []) },
    }));

    // act
    const checked = checkConsent(steps, [undefined, undefined], false);

    // assert
    assert.deepStrictEqual(summaryOf(checked), ["whole", "whole"]);
  });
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
  const run = { perform, signal, onStart: () => undefined, ...changes };
  return runBatch(steps, run).then(({ ends }) => ends);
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
  test("an install with omissions warns even when all the plugins were installed", async () => {
    // arrange
    const steps = planBatch([project], [app, kit], chosen);
    const partial = result({
      hasOmissions: true,
      outcome: { kind: "partial", omitted: ["unsupported hooks"] },
      notes: ["Omitted: unsupported hooks."],
    });

    // act
    const ends = await runAll(steps, ({ plugin }) =>
      Promise.resolve(plugin === "app" ? partial : result()),
    );
    const report = batchText(ends, "project", "", () => true);

    // assert
    assert.deepEqual(report, {
      text: "⚠ Content left out. Installed 2 plugins.",
      causes: ["app@tools: Omitted: unsupported hooks."],
      isError: false,
    });
  });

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

  const needy = { ...infoOf("kit", hooks), dependencies: ["far"] };
  for (const [title, ending, info, isPromoted, expected] of [
    ["needs none", "needs-partial", { ...infoOf("kit"), dependencies: ["far"] }, false, "whole"],
    ["needs it too", "needs-partial", needy, false, undefined],
    ["nobody could read", "needs-partial", undefined, false, undefined],
    [
      "has parts that nobody could read",
      "needs-partial",
      { name: "kit", status: "partially-available", componentsResolved: false },
      false,
      undefined,
    ],
    [
      "was remote",
      "needs-partial",
      { name: "kit", status: "remote", componentsResolved: false },
      false,
      "whole",
    ],
    ["has no dependencies", "needs-partial", infoOf("kit", hooks), false, "in part"],
    ["only becomes explicit", "needs-partial", undefined, true, "in part"],
    ["comes after a failure", "failed", needy, false, "in part"],
  ] as const) {
    test("PBL-03: one that turns out to need Partial, before one that " + title, async () => {
      // arrange
      const far = plugin("far", { status: "remote" });
      const source = market("project", [far, plugin("kit", { status: "partially-available" })]);
      const [first, second] = planBatch([source], source.plugins, { ...chosen, partial: true });
      assert.ok(first && second);
      const check = { ...second.check, ...(isPromoted && { promoted: kit }) };
      const ran: string[] = [];
      const failure = result({ success: false, reload: false, outcome: { kind: ending } });

      // act
      const { ends, steps } = await runBatch([first, { ...second, seen: offer(info), check }], {
        perform: ({ plugin: name, partial = false }) => {
          if (name === "far") {
            return Promise.resolve(failure);
          }

          ran.push(partial ? "in part" : "whole");
          return Promise.resolve(result());
        },
        signal: new AbortController().signal,
        onStart: () => undefined,
      });

      // assert
      const command = change("kit", expected === "in part" ? { partial: true } : {});
      assert.deepStrictEqual(ran, expected ? [expected] : []);
      assert.deepStrictEqual(
        ends.map(({ kind }) => kind),
        [ending, expected ? "installed" : "needs-partial"],
      );
      assert.deepStrictEqual(steps[1]?.command, command);
    });
  }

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

describe("afterRun", () => {
  for (const { title, kind = "not-started", entry, scope = "project", expected } of [
    {
      title: "a dependency that came in",
      entry: { ...held, isDependency: true },
      expected: ["dependency", "lib@tools: installed as a dependency of another plugin."],
    },
    {
      title: "a declared plugin that came in as a dependency",
      entry: { ...held, layer: "base", isDependency: true },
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
      title: "a dependency whose own install failed",
      kind: "failed",
      entry: { ...held, isDependency: true },
      expected: [
        "dependency",
        "lib@tools: installed as a dependency of another plugin.",
        "lib failed",
      ],
    },
    {
      title: "a plugin whose install failed and that another Pi installed",
      kind: "failed",
      entry: { ...held, layer: "base" },
      expected: ["already installed", "lib@tools: already installed."],
    },
    {
      title: "a dependency that lacks Partial for an install of its own",
      kind: "needs-partial",
      entry: { ...held, isDependency: true, status: "partially-installed" },
      expected: [
        "dependency",
        "lib@tools: installed as a dependency of another plugin.",
        "lib needs-partial",
      ],
    },
    {
      title: "a plugin that lacks Partial and is not there",
      kind: "needs-partial",
      entry: {},
      expected: ["needs-partial"],
    },
    {
      title: "a plugin that lacked Partial and that another Pi installed",
      kind: "needs-partial",
      entry: { ...held, layer: "base" },
      expected: ["already installed", "lib@tools: already installed."],
    },
  ] as const) {
    test("PBL-05: tells of " + title, async () => {
      // arrange
      const [left] = ended(kind, "lib");
      assert.ok(left);

      // act
      const [end] = await afterRun(
        [left],
        () => Promise.resolve([market(scope, [plugin("lib", entry)])]),
        "project",
      );

      // assert
      const [now, ...lines] = expected;
      const told = { ...left, kind: now, lines: lines.length ? lines : left.lines };
      assert.deepStrictEqual(end, told);
    });
  }

  test("PBL-05: reads no lists when no plugin is open", async () => {
    // arrange
    const ends = [...ended("installed", "app"), ...ended("unavailable", "lib")];

    // act
    const told = await afterRun(ends, () => Promise.reject(new Error("no read")), "project");

    // assert
    assert.deepStrictEqual(told, ends);
  });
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

describe("needingBy", () => {
  test("PBL-03: names what needs Partial, and no dependency that the scope has", () => {
    // arrange
    const ends = [
      ...ended("needs-partial", "app", "kit"),
      ...ended("dependency", "lib"),
      ...ended("failed", "lint"),
    ];

    // act
    const needing = needingBy(ends);

    // assert
    assert.deepStrictEqual(
      needing.map(({ name }) => name),
      ["app", "kit"],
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
      "Installed as a dependency: kit. Failed: app.",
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
      const result = batchText(ends, "project", place, () => true);

      // assert
      const causes = ends.flatMap(({ lines }) => lines);
      assert.deepStrictEqual(result, { text, causes, isError });
    });
  }

  test("PBL-05: names Selected plugins only when it still has every plugin", () => {
    // arrange
    const ends = ended("needs-partial", "a", "b");

    // act
    const { text } = batchText(ends, "project", "", ({ name }) => name === "a");

    // assert
    assert.equal(text, "Needs Partial: a, b.");
  });
});

describe("listOf", () => {
  for (const [names, expected] of [
    [["a"], "a"],
    [["a", "b", "c"], "a, b, c"],
    [["a", "b", "c", "d"], "a, b, c and 1 more"],
    [["a", "b", "c", "d", "e"], "a, b, c and 2 more"],
    [["a\u001b[2J\nb"], "a [2J b"],
  ] as const) {
    test("PBL-05: names three plugins at most, of " + String(names.length), () => {
      // act
      const text = listOf(names.map((name) => ({ name })));

      // assert
      assert.equal(text, expected);
    });
  }
});
