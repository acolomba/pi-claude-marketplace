import assert from "node:assert/strict";
import { test } from "node:test";
import { stripVTControlCharacters } from "node:util";

import { visibleWidth } from "@earendil-works/pi-tui";

import {
  closeHint,
  fetchEnd,
  fetchReport,
  type FetchReport,
  progressAfter,
  unfinishedAfter,
  stillRow,
  type Work,
  words,
  workRow,
} from "../../../extensions/pi-claude-marketplace/edge/browser/operation.ts";

import type {
  FetchedSource,
  FetchProgress,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/fetch.ts";
import type { UpdateProgress } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts";

const longName = "a-plugin-with-a-very-long-name";
const source = (plugin: string, marketplace = "gits"): FetchedSource => ({
  scope: "project",
  marketplace,
  plugin,
});
const one = source("one");
const two = source("two");
const three = source("three");
/** A fetch that a user can stop. */
const fetchWork = (changes: Partial<Work> = {}): Work => ({
  verb: "Fetching",
  target: "gits",
  place: "",
  from: undefined,
  start: {},
  mark: 0,
  cancel: new AbortController(),
  ...changes,
});

test("closing stops an install before its first write and skips only queued plugins after it starts", () => {
  // arrange
  const work = fetchWork({ verb: "Installing", isRunning: true });

  // act
  const checking = closeHint({ ...work, preparingInstall: true }, true);
  const installing = closeHint(work, true);
  const last = closeHint({ ...work, cancel: undefined }, true);

  // assert
  assert.equal(checking, "Closing stops this change before it starts.");
  assert.equal(installing, "Closing lets this plugin finish and skips the rest.");
  assert.equal(last, "Work continues after close. See Messages.");
});

test("Reset continues after close and rejects a second action", () => {
  // arrange
  const work = fetchWork({
    verb: "Resetting",
    target: "Project scope",
    isRunning: true,
    cancel: undefined,
  });

  // act
  const progress = workRow(work, 60);
  const hint = closeHint(work, true);
  const busy = stillRow(work, 60);

  // assert
  assert.equal(progress, "Resetting Project scope…");
  assert.equal(hint, "Work continues after close. See Messages.");
  assert.equal(busy, "Still resetting Project scope. Wait for it to finish.");
});

test("Closing leaves a running Autoapply save in Messages", () => {
  // arrange
  const save = fetchWork({
    verb: "Saving",
    target: "Autoapply",
    isRunning: true,
    cancel: undefined,
  });

  // act
  const hint = closeHint(save, true);
  const busy = stillRow(save, 60);

  // assert
  assert.equal(hint, "Work continues after close. See Messages.");
  assert.equal(busy, "Still saving Autoapply. Wait for it to finish.");
});

test("only closing the browser that started a fetch cancels it", () => {
  // arrange
  const work = fetchWork({ isRunning: true });

  // act
  const own = closeHint(work, true);
  const other = closeHint(work, false);
  const stopping = closeHint({ ...work, isCanceling: true, cancel: undefined }, true);
  const checking = closeHint(fetchWork({ verb: "Enabling", cancel: undefined }), true);

  // assert
  assert.equal(own, "Closing cancels the fetch.");
  assert.equal(other, "Closing leaves the other browser's work running.");
  assert.equal(stopping, "Cancel requested. See Messages for the result.");
  assert.equal(checking, "Closing stops this change before it starts.");
});

for (const { action, target = "app", width = 57, row, still } of [
  {
    action: "install",
    row: "Installing app…",
    still: "Still installing app. Wait for it to finish.",
  },
  {
    action: "enable",
    row: "Enabling app…",
    still: "Still enabling app. Wait for it to finish.",
  },
  {
    action: "disable",
    row: "Disabling app…",
    still: "Still disabling app. Wait for it to finish.",
  },
  {
    action: "uninstall",
    row: "Uninstalling app…",
    still: "Still uninstalling app. Wait for it to finish.",
  },
  {
    action: "update",
    row: "Updating app…",
    still: "Still updating app. Wait for it to finish.",
  },
  {
    action: "reinstall",
    row: "Reinstalling app…",
    still: "Still reinstalling app. Wait for it to finish.",
  },
  {
    action: "fetch",
    row: "Fetching app…",
    still: "Still fetching app. Wait for it to finish.",
  },
  {
    action: "prune",
    row: "Pruning app…",
    still: "Still pruning app. Wait for it to finish.",
  },
  {
    action: "bootstrap",
    target: "claude-plugins-official",
    width: 80,
    row: "Adding claude-plugins-official…",
    still: "Still adding claude-plugins-official. Wait for it to finish.",
  },
  {
    action: "uninstall",
    target: longName + longName,
    row: "Uninstalling a-plugin-with-a-very-long-namea-plugin-with…",
    still: "Still uninstalling a-plugin-with…. Wait for it to finish.",
  },
  {
    action: "install",
    target: "東京東京東京",
    width: 48,
    row: "Installing 東京東京東京…",
    still: "Still installing 東京東…. Wait for it to finish.",
  },
] satisfies {
  action: keyof typeof words;
  target?: string;
  width?: number;
  row: string;
  still: string;
}[]) {
  test("PBO-02: says " + row + " and " + still, () => {
    // arrange
    const work = {
      verb: words[action].now,
      target,
      place: "",
      from: undefined,
      start: {},
      mark: 0,
    };

    // act
    const rows = [workRow(work, width), stillRow(work, width)].map(stripVTControlCharacters);

    // assert
    assert.deepStrictEqual(rows, [row, still]);
    assert.ok(rows.every((shown) => visibleWidth(shown) <= width));
  });
}

test("PBO-02: the row of a fetch follows its events and counts what ended, in any way", () => {
  // arrange
  const events: FetchProgress[] = [
    { kind: "started", sources: [one, two] },
    { kind: "begun", source: one },
    { kind: "settled", source: one, outcome: "failed" },
    { kind: "begun", source: two },
    { kind: "settled", source: two, outcome: "fetched" },
  ];
  const work = fetchWork();

  // act
  const rows = [workRow(work, 57)];
  for (const event of events) {
    work.progress = progressAfter(work.progress, event);
    rows.push(workRow(work, 57));
  }

  // assert
  assert.deepStrictEqual(rows, [
    "Fetching gits…",
    "Fetching gits…",
    "Fetching one@gits: 0 of 2 done",
    "Fetching one@gits: 1 of 2 done",
    "Fetching two@gits: 1 of 2 done",
    "Fetching two@gits: 2 of 2 done",
  ]);
});

test("PBL-07: the row of an update follows its events and counts what ended, in any way", () => {
  // arrange
  const events: UpdateProgress[] = [
    { kind: "started", targets: [one, two] },
    { kind: "begun", target: one },
    { kind: "settled", target: one, outcome: "failed" },
    { kind: "begun", target: two },
  ];
  const work = fetchWork({ verb: "Updating", target: "plugins", cancel: undefined });

  // act
  const rows = [workRow(work, 57)];
  for (const event of events) {
    work.progress = progressAfter(work.progress, event);
    rows.push(workRow(work, 57));
  }

  // assert
  assert.deepStrictEqual(rows, [
    "Updating plugins\u2026",
    "Updating plugins\u2026",
    "Updating one@gits: 0 of 2 done",
    "Updating one@gits: 1 of 2 done",
    "Updating two@gits: 1 of 2 done",
  ]);
});

test("PBO-05: a fetch leaves what it did not fetch, however it ended", () => {
  // arrange
  const events = [
    { kind: "started", sources: [one, two, three, { ...one, scope: "user" }] },
    { kind: "begun", source: one },
    { kind: "settled", source: { ...one }, outcome: "fetched" },
    { kind: "begun", source: two },
    { kind: "settled", source: two, outcome: "failed" },
    { kind: "begun", source: three },
    { kind: "settled", source: three, outcome: "canceled" },
  ] satisfies FetchProgress[];

  // act
  const unfinished = events.reduce<readonly FetchedSource[] | undefined>(
    unfinishedAfter,
    undefined,
  );

  // assert
  assert.deepStrictEqual(unfinished, [two, three, { ...one, scope: "user" }]);
});

test("PBO-02: an event without a start changes no row", () => {
  // act
  const progress = progressAfter(undefined, { kind: "begun", source: one });

  // assert
  assert.equal(progress, undefined);
});

test("PBO-02: a long name in the row of a fetch gives way to the count", () => {
  // arrange
  const progress = progressAfter(
    { current: "", done: 11, total: 40 },
    { kind: "begun", source: source(longName + "\u202e\u001b[31m", longName) },
  );

  // act
  const row = stripVTControlCharacters(workRow(fetchWork({ progress }), 45));

  // assert
  assert.equal(row, "Fetching a-plugin-with-a-very…: 11 of 40 done");
  assert.ok(visibleWidth(row) <= 45);
});

for (const { width, current = "app@tools", cancel, row, still } of [
  {
    width: 57,
    cancel: undefined,
    row: "Installing app@tools: 2 of 3 done",
    still: "Still installing 3 plugins. Wait for it to finish.",
  },
  {
    width: 45,
    current: longName + "@tools",
    cancel: new AbortController(),
    row: "Installing a-plugin-with-a-very…: 2 of 3 done",
    still: "Still installing. Wait for it to finish.",
  },
]) {
  test("PBL-05: a batch says " + row + " and " + still, () => {
    // arrange
    const progress = { current, done: 2, total: 3 };
    const batch = fetchWork({ verb: "Installing", target: "3 plugins", cancel, progress });

    // act
    const rows = [workRow(batch, width), stillRow(batch, width)].map(stripVTControlCharacters);

    // assert
    assert.deepStrictEqual(rows, [row, still]);
    assert.ok(rows.every((shown) => visibleWidth(shown) <= width));
  });
}

test("PBO-03: a fetch that can stop asks to wait, and one that stops says only that", () => {
  // arrange
  const progress = { current: "one@gits", done: 0, total: 2 };
  const running = fetchWork({ progress });
  const canceling = fetchWork({ progress, cancel: undefined, isCanceling: true });

  // act
  const rows = [stillRow(running, 45), workRow(canceling, 57), stillRow(canceling, 57)];

  // assert
  assert.deepStrictEqual(rows, [
    "Still fetching. Wait for it to finish.",
    "Canceling…",
    "Canceling…",
  ]);
});

test("PBO-03: a report sorts the sources by the events of the loop", () => {
  // arrange
  const four = source("four");
  const events: FetchProgress[] = [
    { kind: "started", sources: [one, two, three, four] },
    { kind: "begun", source: one },
    { kind: "settled", source: one, outcome: "fetched" },
    { kind: "begun", source: two },
    { kind: "settled", source: two, outcome: "failed" },
    { kind: "begun", source: three },
    { kind: "settled", source: three, outcome: "canceled" },
  ];
  const unread = [{ marketplace: "tools", scope: "user", reason: "unparseable" }] as const;

  // act
  const report = fetchReport(events, ({ plugin }) => "reason of " + plugin, unread);

  // assert
  assert.deepStrictEqual(report, {
    fetched: [one],
    failed: [{ source: two, reason: "reason of two" }],
    canceled: [three],
    notStarted: [four],
    unread,
  });
});

for (const { title, events } of [
  { title: "never started", events: [] },
  {
    title: "ended inside a source",
    events: [
      { kind: "started", sources: [one, two] },
      { kind: "begun", source: one },
    ],
  },
] satisfies { title: string; events: FetchProgress[] }[]) {
  test("PBO-03: a loop that " + title + " has no report", () => {
    // act
    const report = fetchReport(events, () => "", []);

    // assert
    assert.equal(report, undefined);
  });
}

const tools = { marketplace: "tools", scope: "project", reason: "unparseable" } as const;
const lockedTwo = { source: two, reason: "lock held" };

for (const { report, market = "gits", text, causes = [], isError = true } of [
  { report: { fetched: [one] }, text: "Fetched 1 plugin of gits.", isError: false },
  { report: { fetched: [one, two] }, text: "Fetched 2 plugins of gits.", isError: false },
  { report: { fetched: [one, two] }, market: "", text: "Fetched 2 plugins.", isError: false },
  { report: {}, text: "Nothing to fetch: gits is up to date.", isError: false },
  {
    report: {},
    market: "",
    text: "Nothing to fetch: all plugins are up to date.",
    isError: false,
  },
  {
    report: { fetched: [one], failed: [lockedTwo] },
    text: "Fetched 1 of 2 plugins of gits.",
    causes: ["two@gits: lock held."],
  },
  {
    report: { fetched: [one], failed: [lockedTwo] },
    market: "",
    text: "Fetched 1 of 2 plugins.",
    causes: ["two@gits: lock held."],
  },
  {
    report: {
      failed: [
        lockedTwo,
        { source: three, reason: "lock held" },
        { source: one, reason: "network unreachable" },
      ],
    },
    text: "Fetch failed for gits: lock held, network unreachable.",
    causes: ["two@gits: lock held.", "three@gits: lock held.", "one@gits: network unreachable."],
  },
  {
    report: { failed: [lockedTwo] },
    market: "",
    text: "Fetch failed: lock held.",
    causes: ["two@gits: lock held."],
  },
  {
    report: { fetched: [one], canceled: [two], notStarted: [three] },
    text: "Fetch canceled: 1 fetched, 1 canceled, 1 not started.",
    causes: ["Fetched: one@gits", "Canceled: two@gits", "Not started: three@gits"],
  },
  {
    report: { fetched: [one, three], failed: [lockedTwo], notStarted: [source("four")] },
    market: "",
    text: "Fetch canceled: 2 fetched, 1 failed, 1 not started.",
    causes: ["Fetched: one@gits, three@gits", "two@gits: lock held.", "Not started: four@gits"],
  },
  {
    report: { fetched: [one], unread: [tools] },
    market: "",
    text: "Fetched 1 plugin. Cannot read tools [project].",
    causes: ["tools [project]: unparseable."],
  },
  {
    report: { canceled: [one], unread: [tools] },
    market: "",
    text: "Fetch canceled: 1 canceled. Cannot read tools [project].",
    causes: ["Canceled: one@gits", "tools [project]: unparseable."],
  },
  {
    report: { unread: [tools] },
    market: "",
    text: "Fetch failed for tools: unparseable.",
  },
  {
    report: { unread: [tools] },
    market: "tools in Project scope",
    text: "Fetch failed for tools in Project scope: unparseable.",
  },
  {
    report: { unread: [tools, { ...tools, scope: "user", reason: "source missing" }] },
    market: "",
    text: "Fetch failed. Cannot read tools [project]. Cannot read tools [user].",
    causes: ["tools [project]: unparseable.", "tools [user]: source missing."],
  },
] satisfies {
  report: Partial<FetchReport>;
  market?: string;
  text: string;
  causes?: string[];
  isError?: boolean;
}[]) {
  test("PBO-04: a fetch of several plugins ends with " + text + " " + causes.join(" "), () => {
    // arrange
    const whole = { fetched: [], failed: [], canceled: [], notStarted: [], unread: [], ...report };

    // act
    const end = fetchEnd(whole, market);

    // assert
    assert.deepStrictEqual(end, { text, causes, isError });
  });
}

test("Import continues after close and tells another browser to wait", () => {
  // arrange
  const work: Work = {
    verb: "Importing",
    target: "from Claude Code",
    place: "",
    from: undefined,
    start: {},
    mark: 0,
    isRunning: true,
  };

  // act
  const rows = [
    workRow(work, 80),
    stillRow(work, 80),
    closeHint(work, true),
    closeHint(work, false),
  ];

  // assert
  assert.deepEqual(rows, [
    "Importing from Claude Code…",
    "Still importing from Claude Code. Wait for it to finish.",
    "Work continues after close. See Messages.",
    "Closing leaves the other browser's work running.",
  ]);
});
