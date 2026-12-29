import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  bulkReport,
  bulkText,
  isStuck,
  marketMembers,
  pruneReport,
  reinstallReport,
  restReport,
  unfinishedOf,
} from "../../../extensions/pi-claude-marketplace/edge/browser/bulk-outcome.ts";

import type {
  CommandRow,
  RestEnd,
} from "../../../extensions/pi-claude-marketplace/edge/browser/bulk-outcome.ts";
import type { BulkChange } from "../../../extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts";
import type {
  UpdateProgress,
  UpdateTarget,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts";
import type { ResolvedRow } from "../../../extensions/pi-claude-marketplace/shared/notification-resolve.ts";
import type { Reason } from "../../../extensions/pi-claude-marketplace/shared/notification-types.ts";

const quiet = { severity: "info", needsReload: false } as const;

function inTools(row: ResolvedRow): CommandRow {
  return { marketplace: "tools", scope: "project", row };
}

const failureOf = (...causeChain: string[]) => ({
  cause: { causeChain, truncated: false },
  leaks: [],
  rollbackPartial: [],
});
const moved = (name: string, from = "1.0.0", to = "2.0.0") =>
  inTools({ ...quiet, name, status: "updated", from, to, reasons: [] });
const partly = (name: string, ...reasons: Reason[]) =>
  inTools({
    ...quiet,
    name,
    status: "partially-installed",
    from: "1.0.0",
    version: "2.0.0",
    reasons,
  });
const skipped = (name: string, ...reasons: Reason[]) =>
  inTools({ ...quiet, name, status: "skipped", version: "1.0.0", reasons });
const needing = (name: string, ...reasons: Reason[]) =>
  inTools({ ...quiet, name, status: "partially-upgradable", reasons });
const failing = (name: string, reasons: Reason[], ...causes: string[]) =>
  inTools({
    severity: "error",
    needsReload: false,
    name,
    status: "failed",
    reasons,
    failure: failureOf(...causes),
  });
const inUser = (member: CommandRow): CommandRow => ({ ...member, scope: "user" });

const targetOf = ({ row, marketplace, scope }: CommandRow): UpdateTarget => ({
  scope,
  marketplace,
  plugin: row.name,
});
const target = (plugin: string, marketplace = "tools"): UpdateTarget => ({
  scope: "project",
  marketplace,
  plugin,
});

/** The events of a command that ended `settled` and began no later one. */
function eventsOf(
  settled: readonly UpdateTarget[],
  waiting: readonly UpdateTarget[] = [],
  outcome: Extract<UpdateProgress, { kind: "settled" }>["outcome"] = "updated",
): UpdateProgress[] {
  return [
    { kind: "started", targets: [...settled, ...waiting] },
    ...settled.flatMap<UpdateProgress>((plugin) => [
      { kind: "begun", target: plugin },
      { kind: "settled", target: plugin, outcome },
    ]),
  ];
}

interface Ran {
  readonly rows?: readonly CommandRow[];
  readonly events?: readonly UpdateProgress[];
  readonly notes?: readonly string[];
  readonly command?: Omit<BulkChange, "action">;
  readonly market?: string;
}

/** Every row is that of a target that the command ended, unless `events` say more. */
function resultOf({ rows = [], events, notes = [], command = {}, market = "" }: Ran) {
  const report = bulkReport(rows, events ?? eventsOf(rows.map(targetOf)), notes);
  return report && bulkText(report, { action: "update", ...command }, market);
}

const many = Array.from({ length: 40 }, (_, i) => "p" + String(i));
const app = "app@tools [project]: 1.0.0 \u2192 2.0.0.";

describe("The result of an update of several plugins", () => {
  for (const { title, text, causes, isError = false, ...ran } of [
    {
      title: "one plugin that moved",
      rows: [moved("app")],
      text: "Updated 1 plugin.",
      causes: [app],
    },
    {
      title: "plugins of a marketplace that moved",
      rows: [moved("app"), moved("lib", "1.0.0", "1.0.0")],
      market: "tools",
      text: "Updated 2 plugins of tools.",
      causes: [app, "lib@tools [project]: updated."],
    },
    {
      title: "one name in two scopes",
      rows: [moved("app"), inUser(needing("app", "lsp"))],
      text: "Updated 1 plugin. Needs Partial: app.",
      causes: [app, "app@tools [user]: needs Partial (lsp)."],
    },
    {
      title: "each plugin by its cause",
      rows: [
        failing("bad", ["source missing"], "no folder"),
        partly("fan", "unsupported hooks", "lsp"),
        skipped("dep", "dependents constrain"),
        skipped("gone", "not in manifest"),
        skipped("off", "already disabled"),
        needing("lib", "unsupported hooks"),
        moved("app"),
      ],
      text:
        "⚠ Content left out: fan. Updated 2 plugins. Needs Partial: lib. Disabled, not installed: off. " +
        "No longer offered: gone. Held: dep. Failed: bad.",
      isError: true,
      causes: [
        "bad@tools [project]: source missing.",
        "no folder",
        "fan@tools [project]: 1.0.0 \u2192 2.0.0. Content left out (lsp, unsupported hooks).",
        "dep@tools [project]: stays at 1.0.0.",
        "gone@tools [project]: not offered any more.",
        "off@tools [project]: disabled. The offered version is recorded, nothing installed.",
        "lib@tools [project]: needs Partial (unsupported hooks).",
        app,
      ],
    },
    {
      title: "five plugins that lost content in two scopes",
      rows: [
        ...["one", "two", "three"].map((name) => partly(name, "lsp")),
        ...["four", "five"].map((name) => inUser(partly(name, "lsp"))),
      ],
      text: "⚠ Content left out: one, two, three and 2 more. Updated 5 plugins.",
      causes: [
        "one@tools [project]: 1.0.0 \u2192 2.0.0. Content left out (lsp).",
        "two@tools [project]: 1.0.0 \u2192 2.0.0. Content left out (lsp).",
        "three@tools [project]: 1.0.0 \u2192 2.0.0. Content left out (lsp).",
        "four@tools [user]: 1.0.0 \u2192 2.0.0. Content left out (lsp).",
        "five@tools [user]: 1.0.0 \u2192 2.0.0. Content left out (lsp).",
      ],
    },
    {
      title: "an option without a value, which is no lost content",
      rows: [partly("opt", "options not set"), partly("both", "options not set", "lsp")],
      text: "⚠ Content left out: both. Updated 2 plugins.",
      causes: [
        "opt@tools [project]: 1.0.0 \u2192 2.0.0 (options not set).",
        "both@tools [project]: 1.0.0 \u2192 2.0.0 (options not set). Content left out (lsp).",
      ],
    },
    {
      title: "a held plugin without a version",
      rows: [
        inTools({ ...quiet, name: "dep", status: "skipped", reasons: ["dependents constrain"] }),
      ],
      text: "Nothing updated. Held: dep.",
      isError: true,
      causes: ["dep@tools [project]: stays installed."],
    },
    {
      title: "plugins of a marketplace that all stayed",
      rows: [skipped("off", "already disabled")],
      market: "tools",
      text: "Nothing updated for tools. Disabled, not installed: off.",
      causes: [
        "off@tools [project]: disabled. The offered version is recorded, nothing installed.",
      ],
    },
    {
      title: "skips that no group names, as failures",
      rows: [moved("app"), skipped("odd", "no longer installable"), skipped("lib", "lsp")],
      text: "Updated 1 plugin. Failed: odd, lib.",
      isError: true,
      causes: [app, "odd@tools [project]: no longer installable.", "lib@tools [project]: lsp."],
    },
    {
      title: "failures of every plugin, each reason once",
      rows: [
        failing("one", ["source missing"]),
        failing("two", ["source missing"]),
        failing("three", ["lock held"]),
      ],
      market: "tools",
      text: "Update failed for tools: source missing, lock held.",
      isError: true,
      causes: [
        "one@tools [project]: source missing.",
        "two@tools [project]: source missing.",
        "three@tools [project]: lock held.",
      ],
    },
    {
      title: "a failure without a reason",
      rows: [failing("one", [])],
      text: "Update failed.",
      isError: true,
      causes: ["one@tools [project]: failed."],
    },
    {
      title: "a failure beside a plugin that needs Partial",
      rows: [failing("one", ["source missing"]), needing("lib", "lsp")],
      text: "Update failed: source missing. Needs Partial: lib.",
      isError: true,
      causes: ["one@tools [project]: source missing.", "lib@tools [project]: needs Partial (lsp)."],
    },
    {
      title: "the first plugin that failed and ended the command",
      rows: [failing("one", ["lock held"])],
      events: eventsOf([target("one")], [target("two")], "failed"),
      text: "Update failed: lock held.",
      isError: true,
      causes: ["one@tools [project]: lock held.", "two@tools [project]: not started."],
    },
    {
      title: "a marketplace that stopped the command before the rest",
      rows: [{ ...failing("gits", ["network error"], "404"), marketplace: "gits" }, moved("app")],
      events: eventsOf([target("app")], [target("one", "gits"), target("two", "more")]),
      text: "Updated 1 plugin. Failed: gits. Not started: one, two.",
      isError: true,
      causes: [
        "gits [project]: network error.",
        "404",
        app,
        "one@gits [project]: not started.",
        "two@more [project]: not started.",
      ],
    },
    {
      title: "a marketplace that stopped the command after a plugin that needs Partial",
      rows: [{ ...failing("gits", ["network error"]), marketplace: "gits" }, needing("lib", "lsp")],
      events: eventsOf([target("lib")], [target("one", "gits")], "skipped"),
      text: "Update failed: network error. Needs Partial: lib. Not started: one.",
      isError: true,
      causes: [
        "gits [project]: network error.",
        "lib@tools [project]: needs Partial (lsp).",
        "one@gits [project]: not started.",
      ],
    },
    {
      title: "a plugin with the name of its marketplace",
      rows: [failing("tools", ["source missing"]), moved("app")],
      text: "Updated 1 plugin. Failed: tools.",
      isError: true,
      causes: ["tools@tools [project]: source missing.", app],
    },
    {
      title: "dependencies only in the message",
      rows: [
        moved("app"),
        inTools({ ...quiet, name: "new@tools", status: "installed", reasons: ["lsp"] }),
        inTools({ ...quiet, name: "opt@tools", status: "installed", reasons: ["options not set"] }),
        moved("old@tools"),
        failing("bad@tools", ["source missing"], "no folder"),
        inTools({
          ...quiet,
          name: "leaky@tools",
          status: "installed",
          reasons: [],
          failure: failureOf("a note"),
        }),
      ],
      events: eventsOf([target("app")]),
      notes: ["A notice of the command."],
      text: "⚠ Content left out: new@tools. Updated 1 plugin.",
      causes: [
        app,
        "new@tools [project]: installed. Content left out (lsp).",
        "opt@tools [project]: installed (options not set).",
        "old@tools [project]: 1.0.0 \u2192 2.0.0.",
        "bad@tools [project]: source missing.",
        "no folder",
        "leaky@tools [project]: installed.",
        "a note",
        "A notice of the command.",
      ],
    },
    {
      title: "nothing about plugins that are up to date",
      rows: [skipped("app", "up-to-date")],
      events: eventsOf([target("app"), target("lib")], [], "unchanged"),
      text: "Already up to date.",
      causes: [],
    },
    {
      title: "nothing to do in a marketplace",
      events: eventsOf([target("app")], [], "unchanged"),
      market: "tools in Project scope",
      text: "The plugins of tools in Project scope are already up to date.",
      causes: [],
    },
    {
      title: "three of forty plugins, and each of them in the message",
      rows: [moved("app"), ...many.map((name) => failing(name, ["source missing"]))],
      text: "Updated 1 plugin. Failed: p0, p1, p2 and 37 more.",
      isError: true,
      causes: [app, ...many.map((name) => name + "@tools [project]: source missing.")],
    },
    {
      title: "no plugin in either scope",
      events: eventsOf([]),
      text: "Nothing to update: no plugins are installed in either scope.",
      causes: [],
    },
    {
      title: "no plugin in Project",
      events: eventsOf([]),
      command: { scope: "project" },
      text: "Nothing to update: no plugins are installed in Project scope.",
      causes: [],
    },
    {
      title: "no plugin in Local",
      events: eventsOf([]),
      command: { local: true },
      text: "Nothing to update: no plugins are declared in Local of either scope.",
      causes: [],
    },
    {
      title: "no plugin of a marketplace in Local",
      events: eventsOf([]),
      command: { marketplace: "tools", scope: "user", local: true },
      market: "tools in User scope",
      text: "Nothing to update: no plugins of tools are declared in Local of User scope.",
      causes: [],
    },
    ...["(update)", "(tools)"].map((name) => ({
      title: "records that cannot be read, from the row " + name,
      rows: [failing(name, ["unreadable"], "bad json")],
      events: [],
      text: "Update failed: unreadable.",
      isError: true,
      causes: ["bad json"],
    })),
  ] satisfies (Ran & {
    title: string;
    text: string;
    causes: string[];
    isError?: boolean;
  })[]) {
    test("PBL-07: names " + title, () => {
      // act
      const result = resultOf(ran);

      // assert
      assert.deepStrictEqual(result, { text, causes, isError });
    });
  }

  for (const { title, rows, events } of [
    { title: "a row names no target", rows: [moved("app")], events: eventsOf([]) },
    { title: "a target that moved has no row", rows: [], events: eventsOf([target("app")]) },
    {
      title: "a target has two rows",
      rows: [moved("app"), moved("app")],
      events: eventsOf([target("app")]),
    },
    {
      title: "the row of a marketplace that did not fail names no target",
      rows: [moved("tools")],
      events: eventsOf([], [target("app")]),
    },
    {
      title: "the failed marketplace of another scope is not the one that waits",
      rows: [inUser(failing("tools", ["network error"]))],
      events: eventsOf([], [target("app")]),
    },
    {
      title: "the failed marketplace has no target that waits",
      rows: [moved("app"), failing("tools", ["network error"])],
      events: eventsOf([target("app")]),
    },
    {
      title: "the command stopped without a failure",
      rows: [moved("app")],
      events: eventsOf([target("app")], [target("lib")]),
    },
    { title: "there is no row and no event", rows: [], events: [] },
    { title: "a row without an event did not fail", rows: [moved("app")], events: [] },
    {
      title: "two rows without an event failed",
      rows: [failing("one", []), failing("two", [])],
      events: [],
    },
  ] satisfies { title: string; rows: CommandRow[]; events: UpdateProgress[] }[]) {
    test("PBL-07: is unknown when " + title, () => {
      // act
      const report = bulkReport(rows, events, []);

      // assert
      assert.equal(report, undefined);
    });
  }

  for (const { title, rows, waiting = [], expected } of [
    { title: "a failure alone", rows: [failing("one", [])], expected: true },
    {
      title: "a failure beside an update",
      rows: [moved("app"), failing("one", [])],
      expected: false,
    },
    {
      title: "a held plugin",
      rows: [skipped("dep", "dependents constrain")],
      expected: false,
    },
    {
      title: "plugins that were not started",
      rows: [failing("one", [])],
      waiting: [target("two")],
      expected: true,
    },
  ] satisfies {
    title: string;
    rows: CommandRow[];
    waiting?: UpdateTarget[];
    expected: boolean;
  }[]) {
    test(`PBL-07: another run can${expected ? "" : "not"} change ${title}`, () => {
      // arrange
      const report = bulkReport(rows, eventsOf(rows.map(targetOf), waiting), []);
      assert.ok(report);

      // act
      const stuck = isStuck(report);

      // assert
      assert.equal(stuck, expected);
    });
  }
});

describe("The result of a prune", () => {
  const removal = (name: string, status: "uninstalled" | "will uninstall", ...more: Reason[]) =>
    inTools({
      ...quiet,
      name,
      status,
      version: "1.0.0",
      reasons: ["dependency pruned", ...more],
    });
  const pruned = (name: string, ...more: Reason[]) => removal(name, "uninstalled", ...more);
  const planned = (name: string) => removal(name, "will uninstall");
  const whole = (reason: Reason, ...causes: string[]): CommandRow => ({
    ...failing("(prune)", [reason], ...causes),
    marketplace: "(prune)",
  });

  for (const { title, rows, isDry = false, isEmpty = false, text, causes, isError = false } of [
    {
      title: "names every plugin with its marketplace, in order",
      rows: [
        pruned("old"),
        inUser(pruned("lib")),
        { ...pruned("mid"), marketplace: "more" },
        pruned("zed"),
      ],
      text: "Pruned 4 unused dependencies: lib@tools, mid@more, old@tools, zed@tools",
      causes: [
        "lib@tools [user]: removed.",
        "mid@more [project]: removed.",
        "old@tools [project]: removed.",
        "zed@tools [project]: removed.",
      ],
    },
    {
      title: "of a dry run names what would go",
      rows: [planned("lib")],
      isDry: true,
      text: "Would prune 1 unused dependency: lib@tools",
      causes: ["lib@tools [project]: would go."],
    },
    {
      title: "with nothing to remove says so",
      rows: [],
      isEmpty: true,
      text: "No unused dependencies to prune.",
      causes: [],
    },
    {
      title: "keeps what else a row says",
      rows: [
        {
          ...pruned("lib", "workflow kept"),
          row: { ...pruned("lib", "workflow kept").row, failure: failureOf("EACCES: data") },
        },
      ],
      text: "Pruned 1 unused dependency: lib@tools",
      causes: ["lib@tools [project]: removed (workflow kept).", "EACCES: data"],
    },
    {
      title: "names what failed beside what is gone",
      rows: [pruned("lib"), failing("mid", ["permission denied"], "EACCES: skills")],
      text: "Pruned 1 unused dependency: lib@tools. Failed: mid@tools.",
      isError: true,
      causes: [
        "lib@tools [project]: removed.",
        "mid@tools [project]: permission denied.",
        "EACCES: skills",
      ],
    },
    {
      title: "that could not run gives its reason and causes",
      rows: [whole("lock held", "Another operation is in progress.")],
      text: "Prune failed: lock held.",
      isError: true,
      causes: ["Another operation is in progress."],
    },
    {
      title: "names the plugin whose files it could not read",
      rows: [inUser(failing("app", ["unreadable"], "bad JSON"))],
      text: "Prune failed: unreadable.",
      isError: true,
      causes: ["app@tools [user]: unreadable.", "bad JSON"],
    },
  ] satisfies {
    title: string;
    rows: CommandRow[];
    isDry?: boolean;
    isEmpty?: boolean;
    text: string;
    causes: string[];
    isError?: boolean;
  }[]) {
    test("PBL-09: " + title, () => {
      // act
      const report = pruneReport(rows, { isDry, isEmpty }, ["A notice."]);

      // assert
      assert.ok(report);
      const command = {
        action: "prune",
        scope: "project",
        ...(isDry && { dryRun: true }),
      } as const;
      assert.deepStrictEqual(bulkText(report, command, ""), {
        text,
        causes: [...causes, "A notice."],
        isError,
      });
    });
  }

  for (const { title, rows, isDry = false, isEmpty = false } of [
    { title: "the command named nothing and did not say that nothing was unused", rows: [] },
    { title: "a dry run removed something", rows: [pruned("lib")], isDry: true },
    { title: "a prune only named something", rows: [planned("lib")] },
    { title: "a plugin that is no unused dependency went", rows: [moved("app")] },
    {
      title: "a removal has another reason",
      rows: [inTools({ ...quiet, name: "app", status: "uninstalled", reasons: [] })],
    },
    { title: "the word about nothing has a row beside it", rows: [pruned("lib")], isEmpty: true },
  ] satisfies { title: string; rows: CommandRow[]; isDry?: boolean; isEmpty?: boolean }[]) {
    test("PBL-09: is unknown when " + title, () => {
      // act
      const report = pruneReport(rows, { isDry, isEmpty }, []);

      // assert
      assert.equal(report, undefined);
    });
  }
});

describe("The result of a reinstall of several plugins", () => {
  const again = (name: string, version = "1.0.0", ...reasons: Reason[]) =>
    inTools({ ...quiet, name, status: "reinstalled", from: "1.0.0", version, reasons });
  const off = (name: string) => skipped(name, "already disabled");
  const whole = (reason: Reason, ...causes: string[]): CommandRow => ({
    ...failing("(reinstall)", [reason], ...causes),
    marketplace: "(reinstall)",
  });
  interface Named {
    title: string;
    rows: CommandRow[];
    command?: Omit<BulkChange, "action">;
    market?: string;
    text: string;
    causes: string[];
    isError?: boolean;
  }

  const fails = ["one", "two", "three", "four", "five"];

  for (const { title, rows, command = {}, market = "", text, causes, isError = false } of [
    {
      title: "plugins at their versions and at newer ones",
      rows: [again("app"), again("lib", "2.0.0", "data kept"), inUser(off("off"))],
      text: "Reinstalled 2 plugins. Disabled, not reinstalled: off. Data kept.",
      causes: [
        "app@tools [project]: reinstalled.",
        "lib@tools [project]: 1.0.0 \u2192 2.0.0.",
        "off@tools [user]: disabled. Nothing reinstalled.",
      ],
    },
    {
      title: "each plugin by its cause",
      rows: [
        again("app", "1.0.0", "stale workflow command"),
        failing("bad", ["source missing"], "no folder"),
        skipped("dep", "dependents constrain"),
        skipped("gone", "not in manifest"),
      ],
      market: "tools",
      text: "Reinstalled 1 plugin of tools. No longer offered: gone. Held: dep. Failed: bad.",
      isError: true,
      causes: [
        "app@tools [project]: reinstalled (stale workflow command).",
        "bad@tools [project]: source missing.",
        "no folder",
        "dep@tools [project]: stays at 1.0.0.",
        "gone@tools [project]: not offered any more.",
      ],
    },
    {
      title: "an option without a value, which is no lost content",
      rows: [again("opt", "2.0.0", "options not set")],
      text: "Reinstalled 1 plugin.",
      causes: ["opt@tools [project]: 1.0.0 \u2192 2.0.0 (options not set)."],
    },
    {
      title: "five plugins that lost content",
      rows: fails.map((name) => again(name, "2.0.0", "unsupported hooks")),
      text: "⚠ Content left out: one, two, three and 2 more. Reinstalled 5 plugins.",
      causes: fails.map(
        (name) =>
          name + "@tools [project]: 1.0.0 \u2192 2.0.0. Content left out (unsupported hooks).",
      ),
    },
    {
      title: "a plugin that has to be repaired by hand",
      rows: [
        inTools({
          severity: "warning",
          needsReload: false,
          name: "app",
          status: "manual recovery",
          reasons: ["rollback partial"],
        }),
      ],
      text: "Reinstall failed: rollback partial.",
      isError: true,
      causes: ["app@tools [project]: rollback partial."],
    },
    {
      title: "disabled plugins beside a held one",
      rows: [off("off"), skipped("dep", "dependents constrain")],
      text: "Nothing reinstalled. Disabled, not reinstalled: off. Held: dep.",
      isError: true,
      causes: [
        "off@tools [project]: disabled. Nothing reinstalled.",
        "dep@tools [project]: stays at 1.0.0.",
      ],
    },
    {
      title: "a command that could not find its plugins",
      rows: [whole("unreadable", "bad JSON")],
      text: "Reinstall failed: unreadable.",
      isError: true,
      causes: ["bad JSON"],
    },
    {
      title: "a marketplace whose plugins all failed",
      rows: [failing("app", ["lock held"])],
      market: "tools",
      text: "Reinstall failed for tools: lock held.",
      isError: true,
      causes: ["app@tools [project]: lock held."],
    },
    ...[
      { text: "Every installed plugin is" },
      { command: { scope: "project" }, text: "Every installed plugin of Project scope is" },
      { command: { local: true }, text: "Every plugin declared in Local is" },
      {
        command: { scope: "user", local: true },
        text: "Every plugin declared in Local of User scope is",
      },
      { market: "tools", text: "The installed plugins of tools are" },
      {
        command: { local: true },
        market: "tools",
        text: "The plugins of tools declared in Local are",
      },
    ].map<Named>(({ text, ...given }) => ({
      ...(given as Partial<Named>),
      title: "only disabled plugins: " + text,
      rows: [off("off")],
      text: text + " disabled: nothing reinstalled.",
      causes: ["off@tools [project]: disabled. Nothing reinstalled."],
    })),
    ...[
      { command: {}, text: "installed in either scope." },
      { command: { scope: "project" }, text: "installed in Project scope." },
      { command: { scope: "user", local: true }, text: "declared in Local of User scope." },
      { command: { local: true }, text: "declared in Local of either scope." },
    ].map<Named>(({ command: given, text }) => ({
      command: given as Omit<BulkChange, "action">,
      title: "no plugin: " + text,
      rows: [],
      text: "Nothing to reinstall: no plugins are " + text,
      causes: [],
    })),
  ] as Named[]) {
    test("PBL-07: names " + title, () => {
      // act
      const report = reinstallReport(rows, rows.length === 0, ["A notice."]);

      // assert
      assert.ok(report);
      assert.deepStrictEqual(bulkText(report, { action: "reinstall", ...command }, market), {
        text,
        causes: [...causes, "A notice."],
        isError,
      });
    });
  }

  for (const { title, rows, isEmpty = false } of [
    { title: "the command named nothing and did not say that it had no plugin", rows: [] },
    { title: "the word about no plugin has a row beside it", rows: [again("app")], isEmpty: true },
    { title: "one plugin has two rows", rows: [again("app"), again("app")] },
    { title: "a row is about no target of a reinstall", rows: [again("app"), moved("lib")] },
  ] satisfies { title: string; rows: CommandRow[]; isEmpty?: boolean }[]) {
    test("PBL-07: is unknown when " + title, () => {
      // act
      const report = reinstallReport(rows, isEmpty, []);

      // assert
      assert.equal(report, undefined);
    });
  }
});

describe("The commands of a new attempt together", () => {
  const ended = (plugin: string, ...rows: CommandRow[]): RestEnd => ({
    target: target(plugin),
    said: { rows, notes: [], text: "Its text." },
  });
  const reinstalled = (name: string, ...reasons: Reason[]) =>
    inTools({ ...quiet, name, status: "reinstalled", version: "1.0.0", reasons });

  for (const { title, action = "update", ends, text, causes, left, isError = true } of [
    {
      title: "that all did it",
      ends: [ended("app", moved("app")), ended("kit", partly("kit", "unsupported hooks"))],
      text: "⚠ Content left out: kit. Updated 2 plugins.",
      causes: [
        app,
        "kit@tools [project]: 1.0.0 \u2192 2.0.0. Content left out (unsupported hooks).",
      ],
      left: [],
      isError: false,
    },
    {
      title: "with a marketplace that could not be synced",
      ends: [
        ended("app", failing("tools", ["network error"], "No answer.")),
        { target: target("kit") },
        ended("web", moved("web")),
      ],
      text: "Updated 1 plugin. Failed: app. Not started: kit.",
      causes: [
        "app@tools [project]: network error.",
        "No answer.",
        "kit@tools [project]: not started.",
        "web@tools [project]: 1.0.0 \u2192 2.0.0.",
      ],
      left: [target("app"), target("kit")],
    },
    {
      title: "that all failed for one reason",
      ends: [
        ended("app", failing("app", ["lock held"])),
        ended("kit", failing("kit", ["lock held"])),
      ],
      text: "Update failed: lock held.",
      causes: ["app@tools [project]: lock held.", "kit@tools [project]: lock held."],
      left: [target("app"), target("kit")],
    },
    {
      title: "that have no row about a plugin",
      ends: [ended("app"), ended("kit", inTools({ ...moved("dep@tools").row }))],
      text: "Update failed.",
      causes: [
        "app@tools [project]: Its text.",
        "kit@tools [project]: Its text.",
        "dep@tools [project]: 1.0.0 \u2192 2.0.0.",
      ],
      left: [target("app"), target("kit")],
    },
    {
      title: "that ask for something else first",
      ends: [
        ended("app", needing("app", "unsupported hooks")),
        ended("kit", skipped("kit", "up-to-date")),
        ended("off", failing("off", ["lock held"])),
      ],
      text: "Update failed: lock held. Needs Partial: app.",
      causes: [
        "app@tools [project]: needs Partial (unsupported hooks).",
        "off@tools [project]: lock held.",
      ],
      left: [target("off")],
    },
    {
      title: "of a reinstall",
      action: "reinstall",
      ends: [
        ended("app", reinstalled("app", "data kept")),
        ended("kit", failing("(reinstall)", ["unreadable"])),
      ],
      text: "Reinstalled 1 plugin. Failed: kit. Data kept.",
      causes: ["app@tools [project]: reinstalled.", "kit@tools [project]: unreadable."],
      left: [target("kit")],
    },
  ] satisfies {
    title: string;
    action?: BulkChange["action"];
    ends: RestEnd[];
    text: string;
    causes: string[];
    left: UpdateTarget[];
    isError?: boolean;
  }[]) {
    test("PBO-05: several commands " + title + " have one result", () => {
      // act
      const report = restReport(action, ends);

      // assert
      assert.deepStrictEqual(bulkText(report, { action }, ""), { text, causes, isError });
      assert.deepStrictEqual(unfinishedOf(report), left);
    });
  }

  test("PBO-05: the notes of each command stay, except where they already say why it failed", () => {
    // arrange
    const saidBeside = { notes: ["Beside it."], text: "Beside it." };

    // act
    const { notes } = restReport("update", [
      { target: target("app"), said: { rows: [moved("app")], ...saidBeside } },
      { target: target("kit"), said: { rows: [], ...saidBeside } },
    ]);

    // assert
    assert.deepStrictEqual(notes, ["Beside it."]);
  });
});

describe("The plugins that a command left", () => {
  for (const { title, report, left } of [
    {
      title: "are those after a marketplace that could not be synced, without its own row",
      report: bulkReport(
        [moved("app"), failing("tools", ["network error"])],
        eventsOf([target("app")], [target("kit"), target("web", "more")]),
        [],
      ),
      left: [target("kit"), target("web", "more")],
    },
    {
      title: "are those that failed, in the scope of their own row",
      report: reinstallReport(
        [
          failing("app", ["lock held"]),
          inUser(failing("app", ["lock held"])),
          skipped("off", "already disabled"),
        ],
        false,
        [],
      ),
      left: [target("app"), { ...target("app"), scope: "user" }],
    },
    {
      title: "are none when all of them stay for a reason of their own",
      report: bulkReport(
        [skipped("app", "dependents constrain"), needing("kit", "unsupported hooks")],
        eventsOf([target("app"), target("kit")]),
        [],
      ),
      left: [],
    },
    {
      title: "are unknown when a reinstall could not read its targets",
      report: reinstallReport([failing("(reinstall)", ["unreadable"])], false, []),
      left: undefined,
    },
    {
      title: "are unknown when an update could not read its targets",
      report: bulkReport([failing("(update)", ["unreadable"])], [], []),
      left: undefined,
    },
    {
      title: "are unknown when a prune failed",
      report: pruneReport([failing("app", ["lock held"])], { isDry: false, isEmpty: false }, []),
      left: undefined,
    },
  ]) {
    test("PBO-05: the plugins that are left " + title, () => {
      // arrange
      assert.ok(report);

      // act
      const unfinished = unfinishedOf(report);

      // assert
      assert.deepStrictEqual(unfinished, left);
    });
  }
});

describe("The plugins that move with a marketplace", () => {
  for (const [member, kind, line] of [
    [moved("app"), "done", "1.0.0 → 2.0.0."],
    [partly("app", "lsp"), "done", "1.0.0 → 2.0.0. Content left out (lsp)."],
    [skipped("app", "up-to-date"), "current", "already up to date."],
    [skipped("app", "not in manifest"), "gone", "not offered any more."],
    [skipped("app", "dependents constrain"), "held", "stays at 1.0.0."],
    [
      skipped("app", "already disabled"),
      "recorded",
      "disabled. The offered version is recorded, nothing installed.",
    ],
    [failing("app", ["network error"]), "failed", "network error."],
    [failing("app@tools", []), "failed", "failed."],
    [
      inTools({
        ...quiet,
        name: "app@tools",
        status: "installed",
        reasons: ["dependency installed"],
      }),
      "dependency",
      "installed (dependency installed).",
    ],
    [
      inTools({ ...quiet, name: "app", status: "upgradable", reasons: [] }),
      "failed",
      "upgradable.",
    ],
  ] as const) {
    test("names a plugin that reports " + line, () => {
      // act
      const [plugin] = marketMembers([member]);

      // assert
      assert.equal(plugin?.kind, kind);
      assert.deepStrictEqual(plugin?.lines, ["app@tools [project]: " + line]);
    });
  }

  test("does not count a failure of the marketplace twice", () => {
    // arrange
    const row = inTools({
      severity: "error",
      needsReload: false,
      name: "tools",
      status: "failed",
      reasons: ["network error"],
      marketplaceSubject: true,
    });

    // act
    const plugins = marketMembers([row]);

    // assert
    assert.deepStrictEqual(plugins, []);
  });
});
