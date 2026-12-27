import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  bulkReport,
  bulkText,
  isStuck,
} from "../../../extensions/pi-claude-marketplace/edge/browser/bulk-outcome.ts";

import type { CommandRow } from "../../../extensions/pi-claude-marketplace/edge/browser/bulk-outcome.ts";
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
        "Updated 2 plugins. Needs Partial: lib. Disabled, not installed: off. " +
        "Content left out: fan. No longer offered: gone. Held: dep. Failed: bad.",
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
      text: "Updated 5 plugins. Content left out: one, two, three and 2 more.",
      causes: [
        "one@tools [project]: 1.0.0 \u2192 2.0.0. Content left out (lsp).",
        "two@tools [project]: 1.0.0 \u2192 2.0.0. Content left out (lsp).",
        "three@tools [project]: 1.0.0 \u2192 2.0.0. Content left out (lsp).",
        "four@tools [user]: 1.0.0 \u2192 2.0.0. Content left out (lsp).",
        "five@tools [user]: 1.0.0 \u2192 2.0.0. Content left out (lsp).",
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
      text: "Updated 1 plugin.",
      causes: [
        app,
        "new@tools [project]: installed. Content left out (lsp).",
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
