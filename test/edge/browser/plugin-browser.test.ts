/** @fileoverview Drives the public Pi component with scoped catalog snapshots. */
import assert from "node:assert/strict";
import { describe, test, type TestContext } from "node:test";
import { setImmediate } from "node:timers/promises";
import { stripVTControlCharacters } from "node:util";

import { type TuiMouseEvent, visibleWidth } from "@earendil-works/pi-tui";

import { parsePluginSource } from "../../../extensions/pi-claude-marketplace/domain/source.ts";
import { createBrowserSession } from "../../../extensions/pi-claude-marketplace/edge/browser/browser-session.ts";
import { sourceKey } from "../../../extensions/pi-claude-marketplace/edge/browser/market-command.ts";
import {
  PluginBrowser,
  type BrowserResult,
  type MarketplaceEntry,
  type MemberInstall,
  type PluginEntry,
  type PluginBrowserOptions,
} from "../../../extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts";
import { pickerBoxes, withoutFreeBox } from "../../../features/lib/plugin-picker.ts";

import type { Message } from "../../../extensions/pi-claude-marketplace/edge/browser/browser-session.ts";
import type { BulkMember } from "../../../extensions/pi-claude-marketplace/edge/browser/bulk-outcome.ts";
import type { ChangeProgress } from "../../../extensions/pi-claude-marketplace/edge/browser/operation.ts";
import type {
  FetchControl,
  FetchedSource,
  FetchProgress,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/fetch.ts";
import type {
  UpdateProgress,
  UpdateTarget,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts";
import type {
  McpServerStatus,
  PluginInfoRow,
} from "../../../extensions/pi-claude-marketplace/shared/notification-types.ts";
import type { Scope } from "../../../extensions/pi-claude-marketplace/shared/types.ts";

type Performed = Parameters<PluginBrowserOptions["perform"]>[0];

const enter = "\r",
  escape = "\x1b",
  right = "\x1b[C",
  left = "\x1b[D",
  up = "\x1b[A",
  down = "\x1b[B",
  end = "\x1b[F",
  home = "\x1b[H",
  pageDown = "\x1b[6~",
  pageUp = "\x1b[5~",
  cutToStart = "\x15",
  restore = "\x19",
  scopeKey = "\x13",
  filtersKey = "\x06",
  bootstrapKey = "\x02",
  clearKey = "\x0c";

function plugin(overrides: Partial<PluginEntry> = {}): PluginEntry {
  return {
    name: "fmt",
    displayName: undefined,
    marketplace: "tools",
    version: "1",
    description: "Code formatter",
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

function installed(overrides: Partial<PluginEntry> = {}) {
  return plugin({ installed: true, status: "installed", layer: "base", ...overrides });
}

function market(
  plugins: PluginEntry[] = [plugin()],
  overrides: Partial<MarketplaceEntry> = {},
): MarketplaceEntry {
  return {
    name: "tools",
    scope: "project",
    source: "/tools",
    sourceKey: "/tools",
    pluginCount: plugins.length,
    installedCount: plugins.filter((p) => p.installed).length,
    plugins,
    layer: "base",
    ...overrides,
  };
}

function outcome(changes: Partial<BrowserResult> = {}): BrowserResult {
  return {
    success: true,
    reload: true,
    text: "Done",
    info: {
      name: "fmt",
      status: "available",
      componentsResolved: true,
      components: { mcp: [{ name: "tools" }], skills: ["format"], agents: [] },
    },
    ...changes,
  };
}

function delayedCommand<Result = BrowserResult>() {
  let resolve!: (result: Result) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<Result>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
}

function settings() {
  return {
    kind: "autoapply-status",
    trusted: true,
    enabled: false,
    files: [
      { scope: "user", file: "claude-plugins.json" },
      { scope: "user", file: "claude-plugins.local.json" },
      { scope: "project", file: "claude-plugins.json" },
      { scope: "project", file: "claude-plugins.local.json" },
    ],
  } as const;
}

function setup(
  markets: MarketplaceEntry[] = [market()],
  overrides: Partial<PluginBrowserOptions> = {},
) {
  const terminal = { columns: 100, rows: 32 };
  const calls: Performed[] = [];
  const session = overrides.session ?? createBrowserSession();
  const exits: ("reload" | undefined)[] = [];
  let frames = 0;
  const browser = new PluginBrowser({
    marketplaces: markets,
    configure: () => Promise.resolve(undefined),
    readAutoapply: () => Promise.resolve(settings()),
    readPending: () => Promise.resolve([]),
    applyPending: () => Promise.reject(new Error("Unexpected Apply.")),
    reviewImport: () => Promise.resolve(undefined),
    resetHint: () => Promise.resolve(""),
    reviewReset: () => Promise.reject(new Error("Unexpected Reset review.")),
    confirmReset: () => Promise.reject(new Error("Unexpected Reset.")),
    importSettings: () => Promise.reject(new Error("Unexpected Import.")),
    changeAutoapply: () => Promise.reject(new Error("Unexpected Autoapply change.")),
    theme: { fg: (_color, text) => text, bold: (text) => text, inverse: (text) => text },
    tui: {
      terminal,
      requestRender: () => {
        frames++;
      },
    },
    session,
    exit: (next) => {
      exits.push(next);
    },
    refresh: () => Promise.resolve(markets),
    previewInstall: () => Promise.resolve([]),
    previewRemoval: () =>
      Promise.resolve({
        kind: "known",
        removed: [],
        kept: [],
        held: [],
        unused: [],
        sourceKey: "tools",
        declarations: [],
        layerOnly: false,
      }),
    ...overrides,
    perform(selection, offer, control) {
      calls.push(selection);
      return overrides.perform?.(selection, offer, control) ?? Promise.resolve(outcome());
    },
  });
  /** The rows without the boxes that hold no check, as the scenarios show them. */
  function screen() {
    return browser
      .render(terminal.columns)
      .map((line) => withoutFreeBox(line).trim())
      .filter(Boolean)
      .join("\n");
  }

  function key(input: string) {
    screen();
    browser.handleInput(input);
    return screen();
  }

  async function press(...keys: string[]) {
    for (const input of keys) {
      key(input);

      await setImmediate();
    }

    return screen();
  }

  return {
    browser,
    terminal,
    press,
    screen,
    key,
    calls,
    session,
    exits: () => exits.length,
    next: () => exits.at(-1),
    frames: () => frames,
  };
}

const messageMenuOf = (screen: string) =>
  screen.match(/^(?:❯ )?(?:Open \w+|Retry|Dismiss message)$/gmu);

function pending(scope: Scope, rows: string[] = ["Install fmt@tools"]) {
  const review = {
    targets: new Set(["private-target"]),
    affected: [],
    layers: new Map(),
    removals: new Map(),
  };
  return { scope, rows, review: rows.length ? review : undefined };
}

test("Pending quotes forged controls and keeps the scope visible after clipping", async () => {
  // arrange
  const view = setup(undefined, {
    readPending: () =>
      Promise.resolve([
        { scope: "project", review: undefined, rows: ["❯ Apply now\n" + "a".repeat(120)] },
      ]),
  });
  view.terminal.columns = 60;

  // act
  const screen = await view.press(right, right, right, enter);

  // assert
  assert.match(stripVTControlCharacters(screen), /│ ❯ Apply now.*… \[project\]/u);
  assert.doesNotMatch(screen, /\n❯ /u);
  assert.equal(view.session.messages.length, 0);
});

test("Pending cannot activate a hidden Reload before the plan is ready", async () => {
  // arrange
  const read = delayedCommand<Awaited<ReturnType<PluginBrowserOptions["readPending"]>>>();
  const view = setup(undefined, { readPending: () => read.promise });
  view.session.changed();

  // act
  const waiting = await view.press(right, right, right, enter);
  read.resolve([pending("project")]);
  await setImmediate();

  // assert
  assert.equal(view.exits(), 0);
  assert.match(waiting, /Working…/u);
  assert.match(view.screen(), /❯ Apply Project changes/u);
});

test("Pending reads only visible rows and ignores Enter when Apply scrolls out of view", async () => {
  // arrange
  const counts: number[] = [];
  for (const count of [100, 10000]) {
    let reads = 0;
    let starts = 0;
    const rows = new Proxy(
      Array.from({ length: count }, (_, i) => "Install item-" + String(i)),
      {
        get(target, key, receiver) {
          if (/^\d+$/u.test(String(key))) {
            reads++;
          }

          return Reflect.get(target, key, receiver) as unknown;
        },
      },
    );
    const view = setup(undefined, {
      readPending: () => Promise.resolve([pending("project", rows)]),
      applyPending: () => {
        starts++;
        return Promise.resolve({ isError: false, lines: [], reload: false });
      },
    });
    view.terminal.columns = 60;
    view.terminal.rows = 20;

    // act
    const top = await view.press(right, right, right);
    const bottom = await view.press(end, enter);
    counts.push(reads);

    // assert
    assert.match(top, /❯ Apply Project changes +↑\nInstall item-0/u);
    assert.doesNotMatch(bottom, /Apply Project changes/u);
    assert.ok(bottom.includes("Install item-" + String(count - 1)));
    assert.equal(starts, 0);
  }

  assert.equal(counts[0], counts[1]);
  assert.ok(counts.every((count) => count > 0 && count < 100));
});

test("Pending reads once and filters scrolled changes without touching marks or running a row", async () => {
  // arrange
  let reads = 0;
  const rows = Array.from({ length: 40 }, (_, i) => "Install entry-" + String(i) + "@tools");
  const view = setup(undefined, {
    readPending: () => {
      reads++;
      return Promise.resolve([pending("project", rows), pending("user", [])]);
    },
  });
  view.terminal.columns = 60;
  view.terminal.rows = 20;

  // act
  const top = await view.press(right, right, right);
  view.key(down);
  const next = view.key(down);
  view.key(up);
  const back = view.key(up);
  const last = view.key(end);
  const empty = await view.press(scopeKey, scopeKey, " ", "/", enter);

  // assert
  assert.match(top, /❯ Apply Project changes +↑\nInstall entry-0@tools \[project\]/u);
  assert.match(top, /↑ ↓ scroll · Enter apply\nPgUp\/Dn · ←→ tabs · Esc close/u);
  assert.match(next, /↑↓ scroll · Home\/End\nPgUp\/Dn · ←→ tabs · Esc close/u);
  assert.match(next, /Install entry-1@tools \[project\]/u);
  assert.doesNotMatch(next, /entry-0@/u);
  assert.equal(back, top);
  assert.match(last, /Install entry-39@tools \[project\]/u);
  assert.match(empty, /No pending changes in User scope\./u);
  assert.doesNotMatch(empty, /Apply|private-target|Search/u);
  assert.equal(reads, 1);
  assert.deepEqual(view.calls, []);
});

for (const { keys, userRows, expected } of [
  { keys: [scopeKey], userRows: ["Install lint@tools"], expected: "❯ Apply Project changes" },
  {
    keys: [scopeKey, scopeKey],
    userRows: ["Install lint@tools"],
    expected: "❯ Apply User changes",
  },
  {
    keys: [scopeKey, scopeKey],
    userRows: [],
    expected: "No pending changes in User scope. Configuration edits appear here.",
  },
]) {
  test("Enter waits until Pending shows " + expected, async () => {
    // arrange
    const sent: string[] = [];
    const view = setup(undefined, {
      readPending: () => Promise.resolve([pending("project"), pending("user", userRows)]),
      applyPending(_scopes, args) {
        sent.push(args);
        return Promise.resolve({ lines: [], isError: false, reload: false });
      },
    });
    await view.press(right, right, right);

    // act
    for (const key of [...keys, enter]) {
      view.browser.handleInput(key);
    }

    const rows = view.screen().split("\n");

    // assert
    assert.equal(rows.includes(expected), true);
    assert.deepEqual(sent, []);
  });
}

test("Apply sends only the reviewed scope, refreshes the catalog and keeps activation separate", async () => {
  // arrange
  const plan = pending("project");
  const sent: string[] = [];
  const view = setup(undefined, {
    readPending: () =>
      Promise.resolve([sent.length ? pending("project", []) : plan, pending("user")]),
    applyPending(scopes, args) {
      sent.push(args);
      assert.deepEqual([...scopes], [["project", plan.review]]);
      return Promise.resolve({ lines: ["Installed fmt@tools"], isError: false, reload: true });
    },
    refresh: () => Promise.resolve([market([installed()])]),
  });

  // act
  const applied = await view.press(right, right, right, scopeKey, enter);
  const user = view.key(scopeKey);
  const focused = view.key(up);
  const catalog = await view.press(left, left);

  // assert
  assert.match(applied, /No pending changes in Project scope\.\n❯ Reload now/u);
  assert.match(user, /Apply User changes\nInstall fmt@tools \[user\]\n❯ Reload now/u);
  assert.match(focused, /❯ Apply User changes/u);
  assert.match(catalog, /fmt/u);
  assert.deepEqual(sent, ["--scope project"]);
  assert.deepEqual(view.session.messages[0]?.commands, ["/claude:plugin apply --scope project"]);
  assert.doesNotMatch(JSON.stringify(view.session.messages), /private-target/u);
  assert.equal(view.session.reloadDue, true);
});

for (const page of ["marketplace", "plugin", "pending inspection"]) {
  test("Apply closes a removed " + page, async () => {
    // arrange
    const job = delayedCommand<Awaited<ReturnType<PluginBrowserOptions["applyPending"]>>>();
    const info = delayedCommand();
    const view = setup([market([installed({ status: "disabled" })])], {
      readPending: () => Promise.resolve([pending("project", ["Remove marketplace tools"])]),
      applyPending: () => job.promise,
      refresh: () => Promise.resolve([]),
      perform: () => info.promise,
    });
    if (page === "plugin") {
      info.resolve(outcome());
    }

    await view.press(right, right, right, enter, left);

    // act
    if (page !== "marketplace") {
      await view.press(left);
    }

    const opened = await view.press(enter);
    job.resolve({ lines: [], isError: false, reload: true });
    await setImmediate();
    const refreshed = view.screen();
    info.resolve(outcome());
    await setImmediate();
    const settled = view.screen();

    // assert
    if (page === "marketplace") {
      assert.match(opened, /Browse plugins/u);
      assert.match(refreshed, /No marketplaces\./u);
    } else {
      if (page === "plugin") {
        assert.match(opened, /Enable plugin/u);
      }

      assert.match(refreshed, /No plugins installed\./u);
    }

    assert.equal(settled, refreshed);
  });
}

for (const { options, move, expected } of [
  { options: true, move: "without input", expected: "Configure options" },
  { options: false, move: "without options", expected: "Info" },
  { options: true, move: "after Up", expected: "Install in Project scope" },
  { options: true, move: "after Up and Down", expected: "Info" },
  { options: true, move: "after clicking away and back", expected: "Info" },
]) {
  test("Apply follows the User copy and selects " + expected + " " + move, async () => {
    // arrange
    const job = delayedCommand<Awaited<ReturnType<PluginBrowserOptions["applyPending"]>>>();
    const info = delayedCommand();
    const project = market([installed({ status: "disabled" })]);
    const user = market([installed({ scope: "user" })], { scope: "user" });
    const configured: Scope[] = [];
    const view = setup([project, user], {
      readPending: () => Promise.resolve([pending("project", ["Remove marketplace tools"])]),
      applyPending: () => job.promise,
      refresh: () => Promise.resolve([user]),
      perform: ({ scope }) =>
        scope === "project"
          ? Promise.resolve(outcome({ info: optionsInfo("disabled") }))
          : info.promise,
      configure({ scope }) {
        configured.push(scope);
        return Promise.resolve(undefined);
      },
    });
    const projectPage = await view.press(
      right,
      right,
      right,
      enter,
      left,
      left,
      enter,
      down,
      down,
      down,
    );

    // act
    job.resolve({ lines: [], isError: false, reload: true });
    await setImmediate();
    view.browser.handleInput(enter);
    const waiting = view.screen();
    if (move === "after clicking away and back") {
      clickAt(view, cellOf(view, "Install in Project scope"));
      clickAt(view, cellOf(view, "Info"));
    } else if (move === "after Up and Down") {
      view.key(up);
      view.key(down);
    } else if (move === "after Up") {
      view.key(up);
    }

    info.resolve(outcome({ info: options ? optionsInfo() : { ...optionsInfo(), options: [] } }));
    await setImmediate();
    view.browser.handleInput(enter);
    const refreshed = view.screen();
    const before = [...configured];
    if (expected === "Configure options") {
      await view.press(enter);
    }

    // assert
    assert.match(projectPage, /❯ Configure options/u);
    assert.match(waiting, /Scope: +user[\s\S]*❯ Info/u);
    assert.deepEqual(
      view.calls.map(({ action, scope }) => [action, scope]),
      [
        ["info", "project"],
        ["info", "user"],
      ],
    );
    assert.deepEqual(before, []);
    assert.equal(refreshed.split("\n").includes("❯ " + expected), true, refreshed);
    assert.deepEqual(configured, expected === "Configure options" ? ["user"] : []);
  });
}

test("Pending keeps the operation lock across tabs and reports a partial failure once", async () => {
  // arrange
  const job = delayedCommand<Awaited<ReturnType<PluginBrowserOptions["applyPending"]>>>();
  const sent: string[] = [];
  const view = setup(undefined, {
    readPending: () => Promise.resolve([pending("project"), pending("user")]),
    applyPending(scopes, args) {
      sent.push(args);
      assert.deepEqual([...scopes.keys()], ["project", "user"]);
      return job.promise;
    },
    refresh: () => Promise.reject(new Error("private refresh error")),
  });

  // act
  const busy = await view.press(right, right, right, enter, enter);
  view.key(right);
  job.resolve({ isError: true, lines: ["Only one changed."], reload: true });
  await setImmediate();

  // assert
  assert.match(busy, /Still applying pending changes/u);
  assert.deepEqual(sent, [""]);
  assert.equal(view.session.messages.length, 1);
  assert.match(
    view.session.messages[0]?.lines.join(" ") ?? "",
    /Only one changed.*Could not refresh/u,
  );
  assert.doesNotMatch(view.screen(), /private|No pending changes/u);
  assert.equal(view.session.reloadDue, true);
});

test("a failed Pending read explains why no action is available", async () => {
  // arrange
  const view = setup(undefined, {
    readPending: () => Promise.reject(new Error("private option")),
  });

  // act
  const error = await view.press(right, right, right, enter);

  // assert
  assert.match(error, /Cannot read pending changes/u);
  assert.doesNotMatch(error, /No pending changes|Apply|private/u);
});

test("a Pending read that ends on another tab cannot replace the next plan", async () => {
  // arrange
  const first = delayedCommand<Awaited<ReturnType<PluginBrowserOptions["readPending"]>>>();
  let read = false;
  const view = setup(undefined, {
    readPending() {
      if (read) {
        return Promise.resolve([pending("user", ["Install lint@tools"])]);
      }

      read = true;
      return first.promise;
    },
  });

  // act
  const waiting = await view.press(right, right, right);
  await view.press(left, right);
  first.resolve([pending("project")]);
  await setImmediate();

  // assert
  assert.match(waiting, /Working…/u);
  assert.match(view.screen(), /Install lint@tools \[user\]/u);
  assert.doesNotMatch(view.screen(), /fmt@tools/u);
});

test("Retry reviews the whole unfinished scope and checks it again before showing Apply", async () => {
  // arrange
  const sent: string[] = [];
  let plans = [pending("project"), pending("user")];
  const view = setup(undefined, {
    readPending: () => Promise.resolve(plans),
    applyPending(scopes, args) {
      sent.push(args);
      if (!args) {
        return Promise.resolve({
          lines: ["Lock held."],
          reload: true,
          isError: true,
          remaining: ["user"],
        });
      }

      assert.deepEqual([...scopes], [["user", plans[1]?.review]]);
      plans = [pending("project"), pending("user", [])];
      return Promise.resolve({ lines: ["Disabled."], reload: true, isError: false });
    },
  });

  // act
  const message = await view.press(right, right, right, enter, right, enter);
  plans = [pending("project"), pending("user", ["Uninstall lib@tools"])];
  const review = await view.press(enter);

  // assert
  assert.match(message, /Retry reviews all remaining changes in User scope\.\n❯ Retry/u);
  assert.match(review, /❯ Apply User changes\nUninstall lib@tools \[user\]/u);
  assert.doesNotMatch(review, /Install fmt|private-target/u);
  assert.deepEqual(sent, [""]);
  await view.press(enter);
  assert.deepEqual(sent, ["", "--scope user"]);
  assert.deepEqual(
    view.session.messages.map(({ mayRetry }) => mayRetry),
    [false, false],
  );
  assert.equal(view.session.reloadDue, true);
});

for (const reason of ["settled", "unreadable", "left", "both", "dismissed"] as const) {
  test("Apply checks the plan again on Retry when the scopes are " + reason, async () => {
    // arrange
    const plans = [pending("project"), pending("user")];
    const read = delayedCommand<typeof plans>();
    let wait = false;
    const view = setup(undefined, {
      readPending: () => (wait ? read.promise : Promise.resolve(plans)),
      applyPending: () => Promise.resolve({ lines: ["Refused."], isError: true, reload: false }),
    });
    const message = await view.press(right, right, right, enter, right, enter);

    // act
    wait = true;
    const waiting = await view.press(enter);
    if (reason === "left") {
      view.key(escape);
    }

    if (reason === "dismissed") {
      view.session.clear();
    }

    if (reason === "unreadable") {
      read.reject(new Error("private"));
    } else {
      read.resolve(reason === "settled" ? [pending("project", []), pending("user", [])] : plans);
    }

    await setImmediate();

    // assert
    assert.match(message, /Retry reviews all remaining changes in both scopes\./u);
    assert.match(waiting, /Working…/u);
    const screen = view.screen();
    if (reason === "both") {
      assert.match(screen, /❯ Apply all pending changes/u);
    } else if (reason === "left") {
      assert.doesNotMatch(screen, /‹ Message|Apply all pending/u);
    } else {
      assert.match(
        screen,
        reason === "unreadable" ? /Cannot read pending changes/u : /Nothing left to retry/u,
      );
      assert.doesNotMatch(screen, /❯ Retry|private/u);
    }

    assert.equal(view.session.messages.length, reason === "dismissed" ? 0 : 1);
  });
}

test("Apply finishes after closing and leaves the next browser a warning in Messages", async () => {
  // arrange
  const job = delayedCommand<Awaited<ReturnType<PluginBrowserOptions["applyPending"]>>>();
  const view = setup(undefined, {
    readPending: () => Promise.resolve([pending("user")]),
    applyPending: () => job.promise,
  });

  // act
  await view.press(right, right, right, enter);
  view.browser.dispose();
  job.resolve({ isError: false, warning: true, lines: ["Check hooks."], reload: false });
  await setImmediate();

  // assert
  assert.match(view.session.messages[0]?.lines[0] ?? "", /Check hooks\. See Messages\./u);
  assert.equal(view.session.reloadDue, false);
});

test("Apply without a report leaves an error and reloads even after a catalog read failed", async () => {
  // arrange
  const view = setup(undefined, {
    readPending: () => Promise.resolve([pending("project")]),
    applyPending: () => Promise.resolve({ lines: [], isError: true, reload: false }),
    refresh: () => Promise.reject(new Error("private")),
  });

  // act
  const shown = await view.press(right, right, right, enter);

  // assert
  assert.match(shown, /Apply failed\. See Messages\./u);
  assert.match(shown, /❯ Apply Project changes/u);
  assert.doesNotMatch(shown, /private/u);
});

function countedCatalog(count: number, query = "") {
  const reads = { name: 0, description: 0 };
  const plugins = Array.from({ length: count }, (_, i) =>
    plugin({ name: "lib-" + String(i).padStart(4, "0") }),
  );
  for (const entry of plugins) {
    for (const field of ["name", "description"] as const) {
      const text = entry[field];
      Object.defineProperty(entry, field, {
        get() {
          reads[field]++;
          return text;
        },
      });
    }
  }

  const view = setup([market(plugins)]);
  view.screen();
  for (const input of query && [...Array.from(query), enter]) {
    view.key(input);
  }

  function tally(act: () => void) {
    Object.assign(reads, { name: 0, description: 0 });
    act();
    const visible = view.screen().match(/○ lib-/gu)?.length ?? 0;
    return { ...reads, visible };
  }

  return {
    view,
    tally,
    press: (input: string) =>
      tally(() => {
        view.browser.handleInput(input);
      }),
  };
}

test("a narrow search and the disabled plugin's page keep both option warnings and the scope", async () => {
  // arrange
  const entry = installed({
    status: "disabled",
    reasons: ["invalid options", "requires config", "ignored"],
  });
  const view = setup([market([entry, installed({ name: "lint", reasons: ["unreadable"] })])]);
  view.terminal.columns = 60;
  view.terminal.rows = 20;

  // act
  const list = await view.press(right);
  const matches = await view.press("f", "m", enter);
  const detail = await view.press(enter);
  const info = await view.press(end, enter);

  // assert
  assert.match(list, /● lint {2}@tools {2}\[project\]\n\{unreadable\} Code formatter/u);
  assert.match(
    matches,
    /◍ fmt {2}@tools {2}\[project\]\n\{invalid options, requires config\} Code formatter/u,
  );
  assert.doesNotMatch(matches, /lint|unreadable|ignored/u);
  assert.match(detail, /Scope: +project/u);
  assert.match(detail, /\{invalid options, requires config\}/u);
  assert.match(info, /Status: disabled \{invalid options, requires config\}/u);
});

test("a long plugin name leaves room for both warnings at 60 columns", async () => {
  // arrange
  const name = "format-code-for-the-entire-repository";
  const entry = installed({ name, reasons: ["invalid options", "requires config"] });
  const view = setup([market([entry])], {
    perform: () => Promise.resolve(outcome({ info: { ...optionsInfo(), name } })),
  });
  Object.assign(view.terminal, { columns: 60, rows: 20 });

  // act
  const detail = await view.press(right, enter);

  // assert
  assert.match(
    stripVTControlCharacters(detail),
    /‹ format-code-for-the… \{invalid options, requires config\}/u,
  );
  assert.match(detail, /Scope: +project/u);
  assert.equal(view.browser.render(60).length, 20);
});

test("says how to add the first marketplace and returns control on Escape", () => {
  // arrange
  const view = setup([]);
  // act
  view.browser.invalidate();
  const rows = view.screen();
  view.key(escape);
  // assert
  assert.equal(view.browser.capturesViewportInput, true);
  assert.match(rows, /\nNo marketplaces\. Run Bootstrap, or add one in Marketplaces\.\n/u);
  assert.deepStrictEqual(view.calls, []);
  assert.equal(view.exits(), 1);
  assert.equal(view.screen(), "");
});

const reloadKey = "\x12";
const reloadNotice = "Changes applied. Reload now ^R";

for (const [place, keys] of [
  ["a list", []],
  ["a search field", ["f"]],
  ["a plugin page", [enter]],
] as const) {
  test("PBO-06: Ctrl+R on " + place + " closes the browser for a due reload", async () => {
    // arrange
    const view = setup();
    view.session.changed();
    const before = await view.press(...keys);

    // act
    await view.press(reloadKey);

    // assert
    assert.ok(before.includes(reloadNotice), before);
    assert.equal(view.exits(), 1);
    assert.equal(view.next(), "reload");
  });

  test("PBO-06: Ctrl+R on " + place + " does nothing before a change", async () => {
    // arrange
    const view = setup();
    const before = await view.press(...keys);

    // act
    const after = await view.press(reloadKey);

    // assert
    assert.equal(after, before);
    assert.doesNotMatch(after, /Reload now/u);
    assert.equal(view.exits(), 0);
  });
}

const resetSummary = {
  writesBase: false,
  installed: [{ id: "app@tools", version: "1.0", enabled: true }],
  plugins: [{ id: "app@tools", enabled: true }],
  marketplaces: ["tools"],
  generated: 1,
  data: 1,
  agents: 0,
  servers: 0,
  workflows: 0,
  keptWorkflows: [],
} as const;

test("Reset with All keeps the review private and submits it once", async () => {
  // arrange
  const job = delayedCommand<Awaited<ReturnType<PluginBrowserOptions["confirmReset"]>>>();
  const calls: string[] = [];
  const review = {
    keepData: true,
    targets: [
      { scope: "project", summary: resetSummary },
      { scope: "user", summary: resetSummary },
    ],
  } as const;
  const view = setup([], {
    readAutoapply: () => Promise.resolve("Cannot read settings."),
    reviewReset: (args) => {
      calls.push("preview " + args);
      return Promise.resolve(review);
    },
    confirmReset(args, reviewed) {
      calls.push("confirm " + args);
      assert.equal(reviewed, review);
      return job.promise;
    },
  });

  // act
  const menu = await view.press(left, down, down, enter);
  const question = await view.press(end, " ", home, enter);
  await view.press(right);
  view.browser.handleInput(enter);
  view.browser.handleInput(enter);
  const running = view.screen();
  job.resolve({ lines: ["Swept."], reload: true, isError: false });
  await setImmediate();

  // assert
  assert.match(menu, /‹ Reset\nScope\n❯ All\nProject\nUser\n\[ \] Keep data/u);
  assert.match(question, /Reset Project and User\?/u);
  assert.match(question, /Rebuild app@tools \[user\]/u);
  assert.match(question, /❯ Cancel +Reset/u);
  assert.match(running, /Resetting Project and User scopes…/u);
  assert.deepEqual(calls, ["preview --keep-data", "confirm --keep-data"]);
  assert.match(view.screen(), /❯ Reset\nPreview a rebuild/u);
  assert.deepEqual(view.session.messages[0]?.selection, {
    action: "reset",
    scope: undefined,
    keepData: true,
    remaining: [],
  });
  assert.deepEqual(view.session.messages[0]?.commands, ["/claude:plugin reset --keep-data"]);
  assert.doesNotMatch(JSON.stringify(view.session.messages), /app@tools/u);
});

test("Reset names excluded targets and approved replacements before removing data", async () => {
  // arrange
  const summary = {
    ...resetSummary,
    writesBase: true,
    installed: [{ id: "old@tools", enabled: false }],
    plugins: [{ id: "new@tools", enabled: false }],
    marketplaces: [],
    data: 2,
    agents: 1,
    servers: 2,
    workflows: 3,
    keptWorkflows: ["notes"],
  };
  const view = setup([], {
    resetHint: () => Promise.resolve("Only Project needs recovery"),
    reviewReset: () =>
      Promise.resolve({
        keepData: false,
        targets: [{ scope: "user" }, { scope: "project", summary }],
      }),
  });

  // act
  const menu = await view.press(left, down, down, enter);
  const question = await view.press(enter);
  const back = await view.press(enter);
  view.terminal.columns = 60;
  view.terminal.rows = 20;
  const short = await view.press(enter);

  // assert
  assert.match(menu, /Only Project needs recovery/u);
  assert.match(question, /User excluded/u);
  assert.match(question, /Rebuild new@tools \[project\] \(disabled\)/u);
  assert.match(question, /Project: 2 data entries\. Rebuild marketplaces: none\./u);
  assert.match(question, /Restore missing claude-plugins\.json/u);
  assert.match(question, /Installed: old@tools \(disabled\)\./u);
  assert.match(question, /Remove owned agents: 1, workflows: 3, MCP servers: 2\./u);
  assert.match(question, /Keep workflows: notes\./u);
  assert.match(back, /❯ All/u);
  assert.match(short, /❯ Cancel +Reset/u);
  assert.deepEqual(view.session.messages, []);
});

test("a single Reset shows the reviewed command and scope after a failure", async () => {
  // arrange
  const view = setup([], {
    reviewReset: () =>
      Promise.resolve({
        scope: "project",
        keepData: false,
        targets: [{ scope: "project", summary: { ...resetSummary, installed: [], plugins: [] } }],
      }),
    confirmReset: () => Promise.resolve({ lines: ["Interrupted."], isError: true, reload: false }),
  });

  // act
  const menu = await view.press(left, down, down, enter, down, enter, right, enter);
  const details = await view.press(left, enter);

  // assert
  assert.match(menu, /Interrupted\. See Messages/u);
  assert.match(details, /reset --scope project/u);
  assert.deepEqual(view.session.messages[0]?.selection, {
    action: "reset",
    scope: "project",
    keepData: false,
    remaining: ["project"],
  });
});

test("Reset asks again for only the unfinished scope and keeps the first message", async () => {
  // arrange
  const calls: string[] = [];
  const view = setup([], {
    reviewReset: (args) => {
      calls.push("preview " + args);
      const target = { scope: "user", summary: resetSummary } as const;
      return Promise.resolve(
        args.startsWith("--scope")
          ? { scope: "user", keepData: true, targets: [target] }
          : { keepData: true, targets: [{ scope: "project", summary: resetSummary }, target] },
      );
    },
    confirmReset: (args) => {
      calls.push("confirm " + args);
      return Promise.resolve(
        args.startsWith("--scope")
          ? { lines: ["Recovered."], isError: false, reload: false }
          : { lines: ["User locked."], remaining: ["user"], isError: true, reload: true },
      );
    },
  });
  await view.press(left, down, down, enter, end, " ", home, enter, right, enter);

  // act
  const message = await view.press(left, enter);
  const confirmation = await view.press(enter);
  const canceled = await view.press(enter);
  const result = await view.press(enter, right, enter);

  // assert
  assert.match(message, /Retry reviews a new Reset of User scope\./u);
  assert.match(confirmation, /Reset User\?[\s\S]+Keep saved plugin data\.[\s\S]+❯ Cancel +Reset/u);
  assert.match(canceled, /❯ Retry/u);
  assert.match(result, /Reset User scope\./u);
  assert.deepEqual(
    view.session.messages.map((message) => [message.mayRetry, message.lines[1]]),
    [
      [false, "Recovered."],
      [false, "User locked."],
    ],
  );
  assert.deepEqual(calls, [
    "preview --keep-data",
    "confirm --keep-data",
    "preview --scope user --keep-data",
    "preview --scope user --keep-data",
    "preview --scope user --keep-data",
    "confirm --scope user --keep-data",
  ]);
});

for (const interruption of [
  "repair",
  "failure",
  "cancel",
  "new result",
  "resize",
  "different browser",
]) {
  test("a Reset retry cannot reuse consent after " + interruption, async () => {
    // arrange
    const read = delayedCommand<Awaited<ReturnType<PluginBrowserOptions["reviewReset"]>>>();
    const review = {
      keepData: true,
      targets: [{ scope: "user", summary: resetSummary, generation: "3" }],
    } as const;
    let reads = 0;
    const view = setup([], {
      reviewReset: () => (++reads <= 2 ? Promise.resolve(review) : read.promise),
    });
    view.session.add({
      lines: ["Interrupted."],
      commands: ["/claude:plugin reset --keep-data"],
      scopes: ["user"],
      from: undefined,
      isError: true,
      mayRetry: true,
      unfinished: undefined,
      selection: {
        action: "reset",
        scope: undefined,
        remaining: ["user"],
        keepData: true,
        recovery: true,
      },
    });
    const message = await view.press(left, left, enter);

    // act
    view.key(enter);
    if (interruption === "new result") {
      view.session.clear();
    } else if (interruption === "different browser") {
      setup([], { session: view.session });
    } else if (interruption === "cancel") {
      view.key(escape);
    } else if (interruption === "resize") {
      view.terminal.rows = 24;
      view.screen();
    }

    read.resolve(
      interruption === "failure"
        ? "Failed."
        : { keepData: true, targets: [{ scope: "user", summary: resetSummary }] },
    );
    await setImmediate();

    // assert
    assert.match(message, /❯ Retry/u);
    assert.doesNotMatch(view.screen(), /Cancel +Reset/u);
    if (interruption === "repair") {
      assert.equal(view.session.messages[0]?.mayRetry, false);
      assert.match(view.screen(), /Nothing left to retry\./u);
    }
  });
}

test("retry of two old scopes keeps the recovery intent through another failure and resize", async () => {
  // arrange
  const view = setup([], {
    reviewReset: () =>
      Promise.resolve({
        keepData: false,
        targets: [
          { scope: "user", generation: "3", summary: resetSummary },
          { scope: "project", generation: "3", summary: resetSummary },
        ],
      }),
    confirmReset: () => Promise.resolve({ isError: true, lines: ["Locked."], reload: false }),
  });
  await view.press(left, down, down, enter, enter, right, enter);
  const message = await view.press(left, enter);

  // act
  await view.press(enter, right);
  view.terminal.columns = 80;
  const question = view.screen();
  await view.press(right, enter);

  // assert
  assert.match(message, /Retry reviews a new Reset of both scopes\./u);
  assert.match(question, /❯ Cancel +Reset/u);
  assert.deepEqual(view.session.messages[0]?.selection, {
    action: "reset",
    scope: undefined,
    remaining: ["user", "project"],
    keepData: false,
    recovery: true,
  });
  assert.equal(view.session.messages[1]?.mayRetry, false);
});

test("Enter before a resized Reset question is redrawn cannot confirm it", async () => {
  // arrange
  let confirmations = 0;
  const view = setup([], {
    reviewReset: () =>
      Promise.resolve({ keepData: false, targets: [{ scope: "project", summary: resetSummary }] }),
    confirmReset: () => {
      confirmations += 1;
      return Promise.resolve({ isError: false, lines: [], reload: false });
    },
  });
  const selected = await view.press(left, down, down, enter, enter, right);
  const frames = view.frames();

  // act
  view.terminal.rows = 24;
  view.browser.handleInput(enter);
  await setImmediate();

  // assert
  assert.match(selected, /Cancel +❯ Reset/u);
  assert.equal(confirmations, 0);
  assert.equal(view.frames(), frames + 1);
  assert.match(view.screen(), /❯ Cancel +Reset/u);
});

test("Reset drops a question invalidated by intervening work", async () => {
  // arrange
  const view = setup([], {
    reviewReset: () =>
      Promise.resolve({ keepData: false, targets: [{ scope: "project", summary: resetSummary }] }),
  });
  await view.press(left, down, down, enter, enter, right);
  view.session.clear();

  // act
  const next = await view.press(enter);

  // assert
  assert.match(next, /Reset changed\. Select a scope again/u);
  assert.deepEqual(view.session.messages, []);
});

test("Reset names a refused file without displaying the private diagnostic", async () => {
  // arrange
  const view = setup([], {
    reviewReset: () =>
      Promise.resolve({
        keepData: false,
        targets: [{ scope: "project", refusedFile: "mcp.json" }],
      }),
  });

  // act
  const question = await view.press(left, down, down, enter, down, enter);

  // assert
  assert.match(question, /Project excluded\. Check mcp\.json\./u);
});

test("Reset offers only Cancel when every scope was refused", async () => {
  // arrange
  const view = setup([], {
    reviewReset: () => Promise.resolve({ keepData: false, targets: [{ scope: "user" }] }),
  });

  // act
  const question = await view.press(left, down, down, enter, down, down, enter);
  const returned = await view.press(right, enter);

  // assert
  assert.match(question, /User excluded/u);
  assert.match(question, /❯ Cancel\n/u);
  assert.match(returned, /❯ User/u);
  assert.deepEqual(view.session.messages, []);
});

for (const reason of ["Back", "other browser", "other work", "failed read", "resize"]) {
  test("Reset leaves no late question after " + reason, async () => {
    // arrange
    const read = delayedCommand<Awaited<ReturnType<PluginBrowserOptions["reviewReset"]>>>();
    const view = setup([], { reviewReset: () => read.promise });
    await view.press(left, down, down, enter, enter);

    // act
    if (reason === "Back") {
      view.key(escape);
    } else if (reason === "resize") {
      view.terminal.columns = 80;
      view.screen();
    } else if (reason === "other browser") {
      setup([], { session: view.session });
    } else if (reason === "other work") {
      view.session.changed();
      view.session.clear();
    }

    read.resolve(
      reason === "failed read"
        ? "Cannot read state."
        : { keepData: false, targets: [{ scope: "user", summary: resetSummary }] },
    );
    await setImmediate();

    // assert
    assert.doesNotMatch(view.screen(), /Cancel +Reset/u);
    if (reason === "failed read") {
      assert.match(view.screen(), /Cannot read state/u);
    }
  });
}

test("Import keeps its focus and accepts just one submission in a compact terminal", async () => {
  // arrange
  const job = delayedCommand<Awaited<ReturnType<PluginBrowserOptions["importSettings"]>>>();
  const calls: string[] = [];
  const view = setup([], {
    readAutoapply: () => Promise.resolve("Cannot read settings."),
    importSettings(scope) {
      calls.push(scope);
      return job.promise;
    },
    refresh: () => Promise.resolve([market([installed()])]),
  });
  view.terminal.columns = 60;
  view.terminal.rows = 20;

  // act
  const menu = await view.press(left, down, enter, down, escape, enter);
  view.terminal.rows = 12;
  view.key(enter);
  assert.deepEqual(calls, []);
  view.terminal.rows = 20;
  view.screen();
  view.browser.handleInput(enter);
  view.browser.handleInput(enter);
  const progress = view.screen();
  job.resolve({
    lines: ["Installed fmt@tools [project]"],
    reload: true,
    isError: false,
    remaining: [],
  });
  await setImmediate();
  const returned = view.screen();
  const list = await view.press(right, right);

  // assert
  assert.match(
    menu,
    /‹ Import\nScope\n❯ All\nKeep each item in its Claude Code scope\nProject\nUser\n↑↓ move · Enter import/u,
  );
  assert.match(progress, /Importing from Claude Code…/u);
  assert.match(returned, /Cannot read settings\.\n❯ Import/u);
  assert.match(list, /❯ ● fmt {2}@tools {2}\[project\]/u);
  assert.deepEqual(calls, ["all"]);
  assert.deepEqual(view.session.messages, [
    {
      id: 0,
      lines: [
        "Imported from Claude Code into both scopes. Reload to activate.",
        "Installed fmt@tools [project]",
      ],
      isError: false,
      scopes: ["project", "user"],
      commands: ["/claude:plugin import"],
      selection: { action: "import", scope: undefined, remaining: [] },
      from: undefined,
      mayRetry: false,
      unfinished: undefined,
    },
  ]);
});

test("Import reports a failed scope even when the list refresh fails", async () => {
  // arrange
  const view = setup([], {
    importSettings: () =>
      Promise.resolve({
        lines: ["Failed marketplace tools [user]"],
        failure: "Import failed.",
        isError: true,
        reload: false,
        remaining: ["user"],
      }),
    refresh: () => Promise.reject(new Error("Refresh failed.")),
  });

  // act
  const summary = await view.press(left, down, enter, end, enter);
  const details = await view.press(left, enter);

  // assert
  assert.match(summary, /Import failed\. See Messages\./u);
  assert.match(details, /Could not refresh the browser\. Close it and try again\./u);
  assert.deepEqual(view.session.messages[0]?.selection, {
    action: "import",
    scope: "user",
    remaining: ["user"],
  });
  assert.equal(view.session.reloadDue, false);
});

test("Retry checks the remaining Import scope again before dispatch", async () => {
  // arrange
  const checks: Scope[][] = [];
  const calls: string[] = [];
  const view = setup([], {
    importSettings(scope) {
      calls.push(scope);
      return Promise.resolve({
        lines: ["Failed marketplace tools [project]"],
        isError: true,
        reload: true,
        remaining: ["project"],
      });
    },
    reviewImport(scopes) {
      checks.push([...scopes]);
      return Promise.resolve(checks.length === 1 ? ["project"] : []);
    },
  });

  // act
  const details = await view.press(left, down, enter, enter, left, enter);
  const settled = await view.press(enter);

  // assert
  assert.deepEqual(messageMenuOf(details), ["❯ Retry", "Dismiss message"]);
  assert.match(settled, /Nothing left to retry\./u);
  assert.deepEqual(checks, [["project"], ["project"]]);
  assert.deepEqual(calls, ["all"]);
  assert.equal(view.session.messages[0]?.mayRetry, false);
});

for (const remaining of [["user"], ["project", "user"]] as const) {
  test("Retry selects the new Import result for " + remaining.join(" and "), async () => {
    // arrange
    const calls: string[] = [];
    const view = setup([], {
      importSettings(scope) {
        calls.push(scope);
        return Promise.resolve({
          lines: ["Failed marketplace tools [user]"],
          failure: "Import failed.",
          isError: true,
          reload: false,
          remaining,
        });
      },
      reviewImport: (scopes) => Promise.resolve(scopes),
    });

    // act
    const details = await view.press(left, down, enter, enter, left, enter);
    const list = await view.press(enter);

    // assert
    assert.deepEqual(messageMenuOf(details), ["❯ Retry", "Dismiss message"]);
    assert.deepEqual(calls, ["all", remaining.length === 1 ? "user" : "all"]);
    assert.match(list, /❯ ⊘ Import failed\./u);
    assert.equal(list.split("Import failed.").length, 3);
    assert.equal(view.session.messages[1]?.mayRetry, false);
  });
}

test("Reading another message while Import runs keeps that message selected", async () => {
  // arrange
  const retry = delayedCommand<Awaited<ReturnType<PluginBrowserOptions["importSettings"]>>>();
  const view = setup([], {
    reviewImport: (scopes) => Promise.resolve(scopes),
    importSettings: () => retry.promise,
  });
  view.session.add(kept("Earlier result."));
  view.session.add(
    kept("Lock held.", {
      isError: true,
      mayRetry: true,
      selection: { action: "import", scope: "project", remaining: ["project"] },
      commands: ["/claude:plugin import --scope project"],
    }),
  );

  // act
  await view.press(left, left, enter, enter, down);
  retry.resolve({ lines: ["Installed app@tools."], isError: false, reload: true });
  await setImmediate();
  const screen = view.screen();

  // assert
  assert.match(screen, /❯ ✓ Earlier result\./u);
  assert.equal(view.session.messages.length, 3);
  assert.equal(view.session.reloadDue, true);
});

for (const interruption of [
  "new result",
  "cleared message",
  "another browser",
  "earlier dismissal",
]) {
  test("Import drops a pending Retry after " + interruption, async () => {
    // arrange
    const review = delayedCommand<readonly Scope[]>();
    const calls: string[] = [];
    let reads = 0;
    const view = setup([], {
      reviewImport: (scopes) => (++reads === 1 ? Promise.resolve(scopes) : review.promise),
      importSettings: (scope) => {
        calls.push(scope);
        return Promise.resolve({ lines: ["Imported."], isError: false, reload: false });
      },
    });
    const message = kept("Import failed.", {
      isError: true,
      mayRetry: true,
      scopes: ["project"],
      selection: { action: "import", scope: "project", remaining: ["project"] },
      commands: ["/claude:plugin import --scope project"],
    });
    view.session.add(message);
    await view.press(left, left, enter);

    // act
    if (interruption === "earlier dismissal") {
      view.session.clear();
    }

    view.key(enter);
    if (interruption === "new result") {
      view.session.add({ ...message, isError: false, mayRetry: false, lines: ["Imported."] });
    } else if (interruption === "cleared message") {
      view.session.clear();
    } else if (interruption === "another browser") {
      setup([], { session: view.session });
    }

    review.resolve(["project"]);
    await setImmediate();

    // assert
    assert.deepEqual(calls, []);
    assert.doesNotMatch(view.screen(), /❯ Retry/u);
  });
}

test("Import checks only scopes still unfinished when Retry is pressed", async () => {
  // arrange
  const calls: string[] = [];
  const view = setup([], {
    reviewImport: (scopes) => Promise.resolve(scopes),
    importSettings: (scope, retry) => {
      assert.equal(retry, true);
      calls.push(scope);
      return Promise.resolve({ lines: ["Imported."], isError: false, reload: false });
    },
  });
  view.session.add(
    kept("Failed.", {
      isError: true,
      mayRetry: true,
      scopes: ["project", "user"],
      selection: { action: "import", scope: undefined, remaining: ["project", "user"] },
      commands: ["/claude:plugin import"],
    }),
  );
  await view.press(left, left, enter);

  // act
  view.session.add(
    kept("Completed Project.", {
      selection: { action: "import", scope: "project", remaining: [] },
      commands: ["/claude:plugin import --scope project"],
    }),
  );
  await view.press(enter);

  // assert
  assert.deepEqual(calls, ["user"]);
});

test("Closing during the retry check leaves the Import unstarted", async () => {
  // arrange
  const review = delayedCommand<readonly Scope[]>();
  const view = setup([], {
    importSettings: () =>
      Promise.resolve({
        lines: ["Failed marketplace tools [user]"],
        isError: true,
        reload: false,
        remaining: ["user"],
      }),
    reviewImport: () => review.promise,
  });

  // act
  await view.press(left, down, enter, enter, left, enter);
  view.browser.dispose();
  const frames = view.frames();
  review.resolve([]);
  await setImmediate();

  // assert
  assert.equal(view.frames(), frames);
  assert.equal(view.session.messages[0]?.mayRetry, true);
});

test("TUI-S116: Autoapply opens on User Base without changing a setting", async () => {
  // arrange
  const view = setup();

  // act
  const summary = await view.press(left);
  const matrix = await view.press(enter);

  // assert
  assert.match(summary, /❯ Autoapply\nEffective: Off · default\nImport/u);
  assert.match(
    matrix,
    /‹ Autoapply\nScope +Base +Local\nUser +❯ Inherit +Inherit\nProject +Inherit +Inherit/u,
  );
  assert.equal(view.session.reloadDue, false);
  assert.deepEqual(view.calls, []);
});

test("A click on either edge of a cell selects its scope and layer", async () => {
  // arrange
  const changes: string[] = [];
  const view = setup(undefined, {
    changeAutoapply: (args) => {
      changes.push(args);
      return Promise.resolve(undefined);
    },
  });
  await view.press(left, enter);
  const { x, y } = cellOf(view, "Project     Inherit");

  // act
  for (const offset of [10, 18, 19, 22, 23, 31, 32]) {
    frameOf(view);
    clickAt(view, { x: x + offset, y });
    await setImmediate();
  }

  // assert
  assert.match(view.screen(), /Project +Inherit +❯ Inherit/u);
  assert.deepEqual(changes, [
    "on --scope project",
    "on --scope project",
    "on --scope project --local",
    "on --scope project --local",
  ]);
});

test("Autoapply cycles the focused cell and preserves a due reload", async () => {
  // arrange
  const changes: string[] = [];
  const view = setup(undefined, {
    readAutoapply: () => {
      const status = settings();
      const source = status.files[3];
      const value = [undefined, true, false][changes.length];
      return Promise.resolve({
        ...status,
        enabled: value === true,
        ...(value !== undefined && { source }),
        files: [...status.files.slice(0, 3), { ...source, ...(value !== undefined && { value }) }],
      });
    },
    changeAutoapply: (args) => {
      changes.push(args);
      return Promise.resolve(undefined);
    },
  });
  view.session.changed();

  // act
  const on = await view.press(left, enter, down, right, enter);
  const off = await view.press(" ");
  const inherited = await view.press(" ");
  const moved = await view.press(left, up, "x");
  const back = await view.press(escape);

  // assert
  assert.deepEqual(changes, [
    "on --scope project --local",
    "off --scope project --local",
    "inherit --scope project --local",
  ]);
  assert.match(on, /Project +Inherit +❯ On\nEffective: On · \[project\] Local/u);
  assert.match(off, /Project +Inherit +❯ Off\nEffective: Off · \[project\] Local/u);
  assert.match(inherited, /Project +Inherit +❯ Inherit\nEffective: Off · default/u);
  assert.match(moved, /User +❯ Inherit/u);
  assert.match(back, /❯ Autoapply\nEffective: Off · default/u);
  assert.equal(view.session.reloadDue, true);
  assert.deepEqual(
    view.session.messages.map((m) => m.commands),
    [
      ["/claude:plugin autoapply inherit --scope project --local"],
      ["/claude:plugin autoapply off --scope project --local"],
      ["/claude:plugin autoapply on --scope project --local"],
    ],
  );
});

for (const { source, trusted, message } of [
  { source: settings().files[3], trusted: true, message: "Project scope Local keeps it off." },
  { source: settings().files[1], trusted: true, message: "Local keeps it off." },
  {
    source: settings().files[0],
    trusted: false,
    message: "Pi ignores untrusted project settings.",
  },
]) {
  test("Autoapply explains why a save leaves the setting off: " + message, async () => {
    // arrange
    const view = setup(undefined, {
      readAutoapply: () =>
        Promise.resolve({
          ...settings(),
          trusted,
          source,
          files: settings().files.map((file) =>
            file.file === source.file && file.scope === source.scope
              ? { ...file, value: false }
              : file,
          ),
        }),
      changeAutoapply: () => Promise.resolve(undefined),
    });

    // act
    const matrix = await view.press(left, enter, trusted ? up : down, " ");

    // assert
    assert.ok(matrix.includes(message), matrix);
    assert.equal(view.session.reloadDue, false);
  });
}

test("User Local can keep Autoapply on after a change to User Base", async () => {
  // arrange
  const status = settings();
  const view = setup(undefined, {
    readAutoapply: () =>
      Promise.resolve({
        ...status,
        enabled: true,
        source: status.files[1],
        files: [
          { ...status.files[0], value: true },
          { ...status.files[1], value: true },
          ...status.files.slice(2),
        ],
      }),
    changeAutoapply: () => Promise.resolve(undefined),
  });

  // act
  const matrix = await view.press(left, enter, " ");

  // assert
  assert.ok(matrix.includes("Local keeps it on."), matrix);
});

test("Down can select Import between the Settings read and the next frame", async () => {
  // arrange
  const view = setup();
  view.key(left);

  // act
  await setImmediate();
  view.browser.handleInput(down);
  const summary = view.screen();

  // assert
  assert.match(summary, /Effective: Off · default\n❯ Import/u);
});

test("Autoapply keeps the new summary when a read ends after Back", async () => {
  // arrange
  const read = delayedCommand<string>();
  let reads = 0;
  const view = setup(undefined, {
    readAutoapply: () => (++reads === 2 ? read.promise : Promise.resolve(settings())),
  });

  // act
  const waiting = await view.press(left, enter, " ");
  await view.press(escape);
  read.resolve("Late failure.");
  const summary = await view.press("a");

  // assert
  assert.match(waiting, /Working…/u);
  assert.match(summary, /Effective: Off · default/u);
  assert.doesNotMatch(summary, /Late failure/u);
  assert.equal(reads, 3);
});

test("An incomplete Autoapply read never offers a change", async () => {
  // arrange
  const view = setup(undefined, { readAutoapply: () => Promise.resolve("Cannot read the files.") });

  // act
  const screen = await view.press(left, enter, " ");

  // assert
  assert.match(screen, /Cannot read the files\./u);
  assert.doesNotMatch(screen, /Inherit|change|Effective:/u);
  assert.deepEqual(view.session.messages, []);
});

test("A save followed by an unreadable configuration reports both facts", async () => {
  // arrange
  let saved = false;
  const view = setup(undefined, {
    readAutoapply: () => Promise.resolve(saved ? "Read failed." : settings()),
    changeAutoapply: () => {
      saved = true;
      return Promise.resolve(undefined);
    },
  });

  // act
  const matrix = await view.press(left, enter, " ");

  // assert
  assert.match(matrix, /Saved Autoapply\. Read failed\./u);
  assert.doesNotMatch(matrix, /Inherit/u);
  assert.equal(view.session.messages[0]?.isError, true);
});

for (const reopen of [true, false]) {
  test(
    "A delayed save wins over a stale Settings read after " +
      (reopen ? "reopening" : "changing tabs"),
    async () => {
      // arrange
      const save = delayedCommand<undefined>();
      const stale = delayedCommand<string>();
      let saving = false;
      let saved = false;
      const options = {
        readAutoapply: () => {
          if (saving) {
            return stale.promise;
          }

          const initial = settings();
          return Promise.resolve(
            saved
              ? {
                  ...initial,
                  enabled: true,
                  source: initial.files[0],
                  files: [{ ...initial.files[0], value: true }, ...initial.files.slice(1)],
                }
              : initial,
          );
        },
        changeAutoapply: () => {
          saving = true;
          return save.promise;
        },
      };
      const origin = setup(undefined, options);
      await origin.press(left, enter, " ", ...(reopen ? ["\x03"] : [escape, left]));
      const { session } = origin;
      const view = reopen ? setup(undefined, { ...options, session }) : origin;
      await view.press(reopen ? left : right);

      // act
      saving = false;
      saved = true;
      save.resolve(undefined);
      await setImmediate();
      const after = view.screen();
      stale.resolve("Late failure.");
      await setImmediate();

      // assert
      assert.match(after, /❯ Autoapply\nEffective: On · \[user\] Base/u);
      assert.equal(view.screen(), after);
      assert.equal(session.messages.length, 1);
      assert.equal(session.reloadDue, false);
    },
  );
}

test("Retry repeats the Autoapply request for the original file", async () => {
  // arrange
  const changes: string[] = [];
  const view = setup(undefined, {
    changeAutoapply: (args) => {
      changes.push(args);
      return Promise.resolve(changes.length === 1 ? "Lock held." : undefined);
    },
  });

  await view.press(left, enter, down, right, " ", escape, left, enter);

  // act
  const retried = await view.press(enter);

  // assert
  assert.match(retried, /✓ Turned Autoapply on in Project scope \(Local\)\./u);
  assert.deepEqual(changes, ["on --scope project --local", "on --scope project --local"]);
  assert.deepEqual(
    view.session.messages.map(({ mayRetry }) => mayRetry),
    [false, false],
  );
});

for (const failure of [false, true]) {
  test(
    "Retry skips an Autoapply file that is " + (failure ? "unreadable" : "already set"),
    async () => {
      // arrange
      const initial = settings();
      const changes: string[] = [];
      let changed = false;
      const view = setup(undefined, {
        readAutoapply: () => {
          if (!changed) {
            return Promise.resolve(initial);
          }

          return Promise.resolve(
            failure
              ? "Read failed."
              : {
                  ...initial,
                  files: [{ ...initial.files[0], value: true }, ...initial.files.slice(1)],
                },
          );
        },
        changeAutoapply: (args) => {
          changes.push(args);
          return Promise.resolve("Lock held.");
        },
      });
      await view.press(left, enter, " ", escape, left, enter);
      changed = true;

      // act
      const skipped = await view.press(enter);
      const reopened = await view.press(enter);

      // assert
      assert.match(skipped, failure ? /⊘ Read failed\./u : /✓ Nothing left to retry\./u);
      assert.deepEqual(
        messageMenuOf(reopened),
        failure ? ["❯ Retry", "Dismiss message"] : ["❯ Dismiss message"],
      );
      assert.deepEqual(changes, ["on --scope user"]);
      assert.equal(view.session.messages.length, 1);
    },
  );
}

test("Opening a failed Autoapply message retires Retry when its file matches", async () => {
  // arrange
  const initial = settings();
  let changed = false;
  const view = setup(undefined, {
    readAutoapply: () =>
      Promise.resolve(
        changed
          ? {
              ...initial,
              files: [{ ...initial.files[0], value: true }, ...initial.files.slice(1)],
            }
          : initial,
      ),
    changeAutoapply: () => Promise.resolve("Lock held."),
  });
  await view.press(left, enter, " ", escape, left);

  // act
  changed = true;
  const opened = await view.press(enter);
  changed = false;
  const reopened = await view.press(escape, enter);

  // assert
  assert.deepEqual(messageMenuOf(opened), ["❯ Dismiss message"]);
  assert.equal(reopened, opened);
  assert.deepEqual(
    view.session.messages.map(({ mayRetry }) => mayRetry),
    [false],
  );
});

test("Autoapply can retry clearing an explicit Off", async () => {
  // arrange
  const initial = settings();
  const changes: string[] = [];
  const view = setup(undefined, {
    readAutoapply: () =>
      Promise.resolve({
        ...initial,
        files: [{ ...initial.files[0], value: false }, ...initial.files.slice(1)],
      }),
    changeAutoapply: (args) => {
      changes.push(args);
      return Promise.resolve("Lock held.");
    },
  });
  await view.press(left, enter, " ", escape, left, enter);

  // act
  await view.press(enter);

  // assert
  assert.deepEqual(changes, ["inherit --scope user", "inherit --scope user"]);
  assert.deepEqual(
    view.session.messages.map(({ mayRetry }) => mayRetry),
    [true, false],
  );
});

for (const finished of [false, true]) {
  test(
    "Autoapply Retry sees another save that " +
      (finished ? "finished" : "started") +
      " during the read",
    async () => {
      // arrange
      const pending = delayedCommand<ReturnType<typeof settings>>();
      let retry = false;
      const view = setup(undefined, {
        readAutoapply: () => (retry ? pending.promise : Promise.resolve(settings())),
        changeAutoapply: () => Promise.resolve("Lock held."),
      });
      await view.press(left, enter, " ", escape, left, enter);
      retry = true;
      await view.press(enter);
      const save = delayedCommand<undefined>();
      const other = setup(undefined, {
        session: view.session,
        changeAutoapply: () => save.promise,
      });
      await other.press(left, enter, " ");

      // act
      if (finished) {
        save.resolve(undefined);
        await setImmediate();
      }

      pending.resolve(settings());
      await setImmediate();
      const after = view.screen();
      save.resolve(undefined);
      await setImmediate();

      // assert
      assert.match(after, finished ? /Nothing left to retry/u : /Still saving Autoapply/u);
      assert.equal(view.session.messages.length, 2);
    },
  );
}

test("Leaving a pending Autoapply retry starts no write", async () => {
  // arrange
  const pending = delayedCommand<ReturnType<typeof settings>>();
  let retry = false;
  const view = setup(undefined, {
    readAutoapply: () => (retry ? pending.promise : Promise.resolve(settings())),
    changeAutoapply: () => Promise.resolve("Lock held."),
  });
  await view.press(left, enter, " ", escape, left, enter);
  retry = true;

  // act
  await view.press(enter, escape);
  pending.resolve(settings());
  await setImmediate();

  // assert
  assert.equal(view.session.messages.length, 1);
  assert.match(view.screen(), /❯ ⊘ Lock held\./u);
});

test("A delayed Autoapply save runs once after Back", async () => {
  // arrange
  const save = delayedCommand<undefined>();
  const changes: string[] = [];
  const view = setup(undefined, {
    changeAutoapply: (args) => {
      changes.push(args);
      return save.promise;
    },
  });

  // act
  await view.press(left, enter, " ", " ", escape);
  save.resolve(undefined);
  const after = await view.press("a");

  // assert
  assert.deepEqual(changes, ["on --scope user"]);
  assert.match(after, /❯ Autoapply/u);
  assert.doesNotMatch(after, /Turned Autoapply/u);
  assert.equal(view.session.messages.length, 1);
});

test("Closing the browser keeps a delayed Autoapply refusal in Messages", async () => {
  // arrange
  const save = delayedCommand<string>();
  const view = setup(undefined, { changeAutoapply: () => save.promise });

  // act
  await view.press(left, enter, " ", "\x03");
  save.resolve("Write refused.");
  await view.browser.settle();

  // assert
  assert.deepEqual(view.session.messages[0]?.lines, ["Write refused."]);
  assert.equal(view.session.messages[0]?.isError, true);
  assert.equal(view.session.reloadDue, false);
});

for (const { due, footer } of [
  { due: false, footer: "" },
  { due: true, footer: "\nChanges applied. Reload now ^R" },
]) {
  const when = due ? "a due" : "no due";
  test("TUI-S5: Settings offers Autoapply and Reload with " + when + " reload", async () => {
    // arrange
    const unreadable = market([], { pluginCount: undefined });
    const view = setup([unreadable]);
    if (due) {
      view.session.changed();
    }

    // act
    const wide = await view.press(left);
    const ignored = [scopeKey, filtersKey, "a", "/", " "].map((input) => view.key(input));
    view.terminal.columns = 60;
    const narrow = view.screen();

    // assert
    const page =
      "❯ Autoapply\nEffective: Off · default\nImport\nAdd marketplaces and plugins from Claude Code\nReset\nPreview a rebuild from the existing configuration\nReload now\nReload Pi even when no plugin changes are pending\nHelp\nKeys, plugin states and the command reference" +
      footer;
    assert.ok(
      wide.endsWith(page + "\n↑ ↓ navigate · Enter select\n← → tabs · Esc close · ? help"),
      wide,
    );
    assert.deepStrictEqual(ignored, Array(5).fill(wide));
    assert.match(narrow, /‹ Settings 6\/6 ›/u);
    assert.ok(
      narrow.endsWith(page + "\n↑↓ move · Enter select\n←→ tabs · Esc close · ? help"),
      narrow,
    );
  });

  test("PBO-06: Reload now in Settings closes the browser with " + when + " reload", async () => {
    // arrange
    const view = setup();
    if (due) {
      view.session.changed();
    }

    // act
    await view.press(left, down, down, down, enter);

    // assert
    assert.equal(view.exits(), 1);
    assert.equal(view.next(), "reload");
  });
}

for (const [name, input] of [
  ["Escape", escape],
  ["Ctrl+C", "\x03"],
] as const) {
  test("PBO-06: " + name + " closes the browser without the due reload", () => {
    // arrange
    const view = setup();
    view.session.changed();

    // act
    view.key(input);

    // assert
    assert.equal(view.exits(), 1);
    assert.equal(view.next(), undefined);
    assert.equal(view.session.reloadDue, true);
  });
}

for (const reload of [true, false]) {
  test(`PBO-06: a result with reload ${String(reload)} counts after the browser closed`, async () => {
    // arrange
    const pending = delayedCommand();
    const view = setup([market()], {
      perform: ({ action }) =>
        action === "install" ? pending.promise : Promise.resolve(outcome({ reload: false })),
    });
    await view.press(enter, enter, enter);
    view.browser.handleInput("\x03");

    // act
    pending.resolve(outcome({ reload }));
    await view.browser.settle();

    // assert
    assert.deepStrictEqual(
      view.calls.map(({ action }) => action),
      ["info", "info", "install"],
    );
    assert.equal(view.session.reloadDue, reload);
  });
}

test("distinguishes empty, unreadable and uninstalled catalogs", async () => {
  // arrange
  const view = setup([market([], { pluginCount: undefined, source: "/long".repeat(48) })]);
  // act
  const root = view.screen();
  const empty = view.key(right);
  const details = await view.press(right, enter);
  const catalog = view.key(enter);
  const source = await view.press(escape, down, enter);
  // assert
  assert.match(root, /No plugins in your marketplaces.*\n⊘ Cannot read tools \[project\]/u);
  assert.match(empty, /No plugins installed/u);
  assert.match(details, /Available:\s+unknown\nInstalled:\s+none/u);
  assert.match(catalog, /No plugins in this marketplace/u);
  assert.match(source, /‹ Info\ntools \[project\]\nSource:\n\/long/u);
});

test("TUI-S100: Browse plugins takes the marker when a wider terminal shows the whole source", () => {
  // arrange
  const source = "/" + "long".repeat(16);
  const view = setup([market([plugin()], { source })]);
  view.terminal.columns = 80;
  for (const input of [right, right, enter, down]) {
    view.key(input);
  }

  const narrow = view.screen();

  // act
  view.terminal.columns = 81;
  const wide = view.screen();
  const opened = view.key(enter);

  // assert
  assert.match(narrow, /…[\s\S]*Browse plugins \(1\)\n❯ Info/u);
  assert.ok(wide.includes(source), wide);
  assert.match(wide, /❯ Browse plugins \(1\)/u);
  assert.doesNotMatch(wide, /Info/u);
  assert.match(opened, /❯ ○ fmt/u);
});

test("keeps a missing source in Installed and in its scoped marketplace", async () => {
  // arrange
  const view = setup([market([installed({ version: undefined })])]);
  // act
  const root = view.screen();
  const actions = await view.press(right, right, enter);
  const detail = await view.press(enter, enter);
  // assert
  assert.match(root, /No plugins to install/u);
  assert.match(actions, /Installed:\s+fmt/u);
  assert.match(detail, /Version:\s+unknown/u);
  assert.match(detail, /^Components: Skills, MCP servers$/mu);
  assert.match(detail, /❯ Disable plugin\nUpdate now\nReinstall\nUninstall\nInfo/u);
});

test("sorts Browse by plugin name across scopes and marketplaces", () => {
  // arrange
  const view = setup([
    market([plugin({ name: "lint" })]),
    market([plugin({ name: "App", marketplace: "other", scope: "user" })], {
      name: "other",
      scope: "user",
    }),
  ]);

  // act
  const offers = view.screen();

  // assert
  assert.match(offers, /❯ ○ App .*@other {2}\[user\][\s\S]*○ lint .*@tools {2}\[project\]/u);
});

test("orders Installed by name and scope and keeps like names in separate markets", async () => {
  // arrange
  const view = setup([
    market([installed({ scope: "user" })], { scope: "user" }),
    market([installed(), installed({ name: "app" })]),
    market([installed({ marketplace: "other" })], { name: "other" }),
  ]);
  // act
  const list = view.key(right);
  await view.press(down, enter);
  // assert
  assert.deepStrictEqual(
    list.split("\n").filter((line) => line.includes("@")),
    [
      "❯ ● app (installed)  @tools  [project]",
      "● fmt (installed)  @other  [project]",
      "● fmt (installed)  @tools  [project]",
      "● fmt (installed)  @tools  [user]",
    ],
  );
  assert.deepStrictEqual(view.calls, [
    { action: "info", plugin: "fmt", scope: "project", marketplace: "other" },
  ]);
});

test("selects a neighboring row and scrolls complete entries into view", async () => {
  // arrange
  const view = setup([
    market(
      Array.from({ length: 45 }, (_, i) => plugin({ name: "item" + String(i).padStart(2, "0") })),
    ),
  ]);
  // act
  const last = await view.press(pageDown, end);
  const first = await view.press(pageUp, home);
  // assert
  assert.match(last, /❯ ○ item44 .*[\s\S]*\u201345 of 45/u);
  assert.match(first, /❯ ○ item00 /u);
  assert.doesNotMatch(first, /item44/u);
});

test("installs into the selected scope and layer and reloads both lists", async () => {
  // arrange
  const markets = [market(), market([plugin({ scope: "user" })], { scope: "user" })];
  const view = setup(markets, {
    refresh: () => Promise.resolve([market([installed({ layer: "local" })]), markets[1]!]),
  });
  view.terminal.columns = 60;
  view.terminal.rows = 20;
  // act
  const form = await view.press(enter, enter);
  const scope = await view.press(home, left, right, " ");
  const success = await view.press(down, " ", end, enter);
  const root = view.key(escape);
  // assert
  assert.match(form, /Install only plugins that you trust/u);
  assert.match(scope, /❯ Scope: \(x\) Project/u);
  const target = { plugin: "fmt", marketplace: "tools", scope: "project" };
  assert.deepStrictEqual(view.calls.slice(-2), [
    { action: "install", ...target, local: true },
    { action: "info", ...target },
  ]);
  assert.match(success, /❯ Info\n✓ Installed fmt.\nChanges applied\. Reload now \^R/u);
  assert.match(root, /No plugins to install/u);
});

test("keeps a Local-only target fixed and shows a refusal without success feedback", async () => {
  // arrange
  const view = setup([market([plugin()], { layer: "local" })], {
    perform: () => Promise.resolve(outcome({ success: false, text: "Refused", reload: false })),
  });
  // act
  const form = await view.press(enter, enter);
  const response = await view.press(enter);
  // assert
  assert.match(
    form,
    /Configuration: Local\n\[ \] Partial \(omit unsupported components\)\n❯ Install/u,
  );
  assert.deepStrictEqual(
    view.calls.slice(-2).map(({ action, local }) => [action, local]),
    [
      ["install", true],
      ["info", undefined],
    ],
  );
  assert.match(response, /⊘ Refused/u);
  assert.doesNotMatch(response, /Reload now/u);
});

test("keeps the User catalog as source for a Project target without its own catalog", async () => {
  // arrange
  const view = setup([market([plugin({ scope: "user" })], { scope: "user" })]);
  // act
  await view.press(enter, enter, home, enter, end, enter);
  // assert
  assert.deepStrictEqual(view.calls.slice(-2), [
    { action: "info", plugin: "fmt", marketplace: "tools", scope: "user" },
    { action: "install", plugin: "fmt", marketplace: "tools", scope: "project", local: false },
  ]);
});

test("shows remote source warnings without offering a fetch that gets nothing", async () => {
  // arrange
  const view = setup(
    [market([plugin({ status: "remote", description: undefined, version: undefined })])],
    {
      perform: () =>
        Promise.resolve(
          outcome({
            info: {
              name: "fmt",
              status: "remote",
              componentsResolved: false,
              notes: ["Some files skipped"],
            },
          }),
        ),
    },
  );
  // act
  const detail = await view.press(enter);
  const info = await view.press(end, enter);
  const inert = view.key(enter);
  const back = view.key(escape);
  // assert
  assert.match(detail, /❯ Install\nInfo\n/u);
  assert.match(
    info,
    /Version: unknown\nStatus: remote\nNo description provided.\nSome files skipped\nCompatibility unknown/u,
  );
  assert.equal(inert, info);
  assert.match(back, /Install\n❯ Info\n/u);
  assert.equal(view.calls.length, 1);
});

test("shows the scroll range and the end of a clipped source", async () => {
  // arrange
  const source = "https://***@example.test/" + "a".repeat(700) + "?token=***";
  const view = setup([market([], { source })]);
  view.terminal.columns = 60;
  view.terminal.rows = 20;

  // act
  const first = await view.press(right, right, enter, down, enter);
  const last = view.key(end);

  // assert
  assert.match(first, /tools \[project\] +↑[\s\S]*1\u201312 of 18/u);
  assert.match(last, /\?token=\*\*\* +┃\nAutoupdate: {2}off +↓\n7\u201318 of 18/u);
});

test("paginates long Info without displacing the install warning or buttons", async () => {
  // arrange
  const view = setup([
    market([plugin({ description: "start " + "content ".repeat(400) + "finish" })]),
  ]);
  view.terminal.rows = 20;
  // act
  const form = await view.press(enter, enter, pageDown);
  const endOfInfo = await view.press(escape, down, enter, end);
  view.terminal.columns = 60;
  const start = await view.press(home);
  // assert
  assert.match(form, /Install only plugins that you trust[\s\S]*❯ Install\nInfo \d+\u2013/u);
  assert.match(endOfInfo, /finish[\s\S]*↑ ↓ scroll/u);
  assert.match(start, /start content[\s\S]*↑↓ scroll/u);
});

for (const { status, version, lines } of [
  ...(["2", undefined] as const).map((version) => ({
    status: "unavailable" as const,
    version,
    lines: [
      "⊘ fmt@tools [project]",
      "Version: " + (version ?? "unknown"),
      "Status: unavailable",
      "No description provided.",
      "⊘ source missing",
      "⊘ unsupported component",
      "Some files skipped",
      "│ ⊘ untrusted note",
      "Partial cannot override this unavailable result.",
    ],
  })),
  { status: "failed", version: undefined, lines: ["Inspection failed"] },
] as const) {
  test(
    "replaces the install action with the fresh " +
      status +
      " inspection at version " +
      (version ?? "unknown"),
    async () => {
      // arrange
      let count = 0;
      const view = setup(undefined, {
        perform: () =>
          Promise.resolve(
            ++count === 1
              ? outcome()
              : outcome({
                  text: "Inspection failed",
                  info: {
                    name: "fmt",
                    status,
                    componentsResolved: false,
                    ...(version && { version }),
                    ...(status === "unavailable" && {
                      reasons: ["source missing", "unsupported component"],
                      notes: ["Some files\nskipped", "⊘ untrusted note"],
                    }),
                  },
                }),
          ),
      });
      const detail = await view.press(enter);
      // act
      const info = await view.press(enter);
      const inert = view.key(enter);
      const parent = view.key(escape);
      const focused = view.key(end);
      // assert
      assert.ok(info.includes(["‹ Info", ...lines].join("\n")), info);
      assert.doesNotMatch(info, /❯ Install|Status: available|Code formatter|Reload now/u);
      assert.equal(inert, info);
      assert.equal(parent, detail);
      assert.match(focused, /❯ Info/u);
      assert.deepStrictEqual(view.calls, [
        { action: "info", plugin: "fmt", scope: "project", marketplace: "tools" },
        { action: "info", plugin: "fmt", scope: "project", marketplace: "tools" },
      ]);
    },
  );
}

for (const action of ["enable", "disable"] as const) {
  test("runs " + action + " on the original scoped declaration", async () => {
    // arrange
    const p = installed({
      status: action === "enable" ? "disabled" : "installed",
      layer: "local",
      toggleLocal: true,
    });
    const view = setup([market([p])]);
    // act
    const detail = await view.press(right, enter, enter);
    // assert
    assert.match(detail, /‹ fmt/u);
    const target = { plugin: "fmt", marketplace: "tools", scope: "project" };
    assert.deepStrictEqual(view.calls, [
      { action: "info", ...target },
      { action, ...target, local: true },
      { action: "info", ...target },
    ]);
  });
  test("Space invokes " + action + " once on the focused Installed record", async () => {
    // arrange
    const p = installed({ status: action === "enable" ? "disabled" : "installed" });
    const view = setup([market([p])]);
    // act
    const feedback = await view.press(right, " ");
    // assert
    assert.deepStrictEqual(
      view.calls.map((call) => call.action),
      ["info", action],
    );
    assert.match(feedback, /✓ (Enabled|Disabled) fmt\./u);
  });
}

for (const { title, keys, choices } of [
  { title: "Left keeps Cancel selected", keys: [left], choices: ["Cancel"] },
  {
    title: "repeated arrows select the same removal choice",
    keys: [right, right, left, left],
    choices: ["Uninstall", "Uninstall", "Cancel", "Cancel"],
  },
  {
    title: "Tab cycles through both choices",
    keys: ["\t", "\t"],
    choices: ["Uninstall", "Cancel"],
  },
  {
    title: "Shift+Tab cycles through both choices",
    keys: ["\x1b[Z", "\x1b[Z"],
    choices: ["Uninstall", "Cancel"],
  },
]) {
  test(title, async () => {
    // arrange
    const view = setup([market([installed()])], {
      theme: {
        fg: (_color, text) => text,
        bold: (text) => text,
        inverse: (text) => "<inverse>" + text + "</inverse>",
      },
    });
    const question = await view.press(right, enter, down, down, down, enter, end, enter);

    // act
    const frames = [question, ...keys.map((input) => view.key(input))];
    const form = await view.press(enter);

    // assert
    assert.deepStrictEqual(
      frames.map((frame) =>
        ["Cancel", "Uninstall"].filter((label) =>
          frame.includes("<inverse> " + label + " </inverse>"),
        ),
      ),
      ["Cancel", ...choices].map((choice) => [choice]),
    );
    assert.match(form, /\[x\] Prune unused dependencies\n❯ Uninstall/u);
    assert.deepStrictEqual(
      view.calls.map((call) => call.action),
      ["info", "info"],
    );
  });
}

for (const styled of [false, true]) {
  test(
    styled
      ? "keeps both padded removal choices in their original columns with inverse"
      : "marks only the current removal choice when inverse leaves it unchanged",
    async () => {
      // arrange
      const view = setup([market([installed()])], {
        theme: {
          fg: (_color, text) => text,
          bold: (text) => text,
          inverse: (text) => (styled ? "\x1b[7m" + text + "\x1b[0m" : text),
        },
      });
      const cancel = styled ? "   \x1b[7m Cancel \x1b[0m   Uninstall " : "  ❯ Cancel    Uninstall ";
      const uninstall = styled
        ? "    Cancel   \x1b[7m Uninstall \x1b[0m"
        : "    Cancel  ❯ Uninstall ";
      const buttons = () =>
        view.browser.render(view.terminal.columns).filter((line) => line.includes("Cancel"));
      await view.press(right, enter, down, down, down, enter, end, enter);

      // act
      const frames = [buttons()];
      for (const input of [left, right, right, left, "\t", "\x1b[Z", "\x1b[Z", "\t", right]) {
        view.key(input);
        frames.push(buttons());
      }

      view.terminal.columns = 60;
      view.terminal.rows = 20;
      const resized = buttons();
      await view.press(escape, enter);

      // assert
      assert.deepStrictEqual(frames, [
        [cancel],
        [cancel],
        [uninstall],
        [uninstall],
        [cancel],
        [uninstall],
        [cancel],
        [uninstall],
        [cancel],
        [uninstall],
      ]);
      assert.deepStrictEqual(resized, [uninstall]);
      assert.deepStrictEqual(buttons(), [cancel]);
      assert.deepStrictEqual(
        view.calls.map((call) => call.action),
        ["info", "info", "info"],
      );
    },
  );
}

test("defaults removal to Cancel and retains the other installation after confirmation", async () => {
  // arrange
  const user = market([installed({ scope: "user" })], { scope: "user" });
  const view = setup([market([installed()]), user], {
    refresh: () => Promise.resolve([market(), user]),
  });
  // act
  const question = await view.press(right, enter, down, down, down, enter, end, enter);
  const cancelled = await view.press(down, enter);
  const remaining = await view.press(enter, right, right, enter);
  // assert
  assert.match(question, /Project \/ Base · fmt[\s\S]*Will uninstall:\nfmt@tools/u);
  assert.match(question, /Prune unused dependency installations throughout this scope\./u);
  assert.match(
    cancelled,
    /Configuration: Base\n\[ \] Keep data\n\[x\] Prune unused dependencies\n❯ Uninstall/u,
  );
  assert.deepStrictEqual(
    view.calls.map((call) => call.action),
    ["info", "info", "info", "uninstall"],
  );
  assert.match(
    remaining,
    /❯ ● fmt \(installed\) {2}@tools {2}\[user\]\nCode formatter\n✓ Uninstalled/u,
  );
});

for (const { title, keys, chosen, lines } of [
  {
    title: "deletes the data and prunes by default",
    keys: [],
    chosen: { keepData: false, prune: true },
    lines: [/\nDelete saved plugin data\.\n/u, /\nPrune unused dependency installations/u],
  },
  {
    title: "keeps the data and prunes",
    keys: [" "],
    chosen: { keepData: true, prune: true },
    lines: [/\nKeep saved plugin data\.\n/u, /\nPrune unused dependency installations/u],
  },
  {
    title: "keeps the data and the unused dependencies",
    keys: [" ", down, " "],
    chosen: { keepData: true, prune: false },
    lines: [/\nKeep saved plugin data\.\n/u, /\nLeave unused dependency installations/u],
  },
]) {
  test("PBL-08: a removal " + title, async () => {
    // arrange
    const view = setup([market([installed()])]);

    // act
    const question = await view.press(right, enter, down, down, down, enter, ...keys, end, enter);
    await view.press(right, enter);

    // assert
    for (const line of lines) {
      assert.match(question, line);
    }

    const { keepData, prune } = chosen;
    assert.deepStrictEqual(view.calls[2], {
      action: "uninstall",
      plugin: "fmt",
      marketplace: "tools",
      scope: "project",
      local: false,
      ...(keepData && { keepData }),
      ...(prune && { prune }),
      expectedRemoval: {
        plugin: "fmt",
        marketplace: "tools",
        scope: "project",
        local: false,
        declared: true,
        retainedBy: null,
        ...chosen,
        pruned: [],
      },
    });
  });
}

describe("the question of a removal", () => {
  type Read = NonNullable<BrowserResult["dependents"]>;
  const known = (facts: Partial<Extract<Read, { kind: "known" }>>): Read => ({
    kind: "known",
    plugins: [],
    pruned: [],
    needers: [],
    ...facts,
  });
  const cancelOnly = /\n❯ Cancel\nEnter select · Esc back · \? help$/u;

  /** Answers each read with who needs the plugin at that moment. */
  function reading(read: () => Promise<Read | undefined>, change = () => outcome()) {
    return setup([market([installed()])], {
      refresh: () => Promise.resolve([market([installed()])]),
      perform: async ({ action }) =>
        action === "info" ? { ...outcome(), dependents: await read() } : change(),
    });
  }

  for (const prune of [true, false]) {
    test(`PBL-08: sends the names that it showed when Prune is ${prune}`, async () => {
      // arrange
      const view = reading(() =>
        Promise.resolve(
          known({
            pruned: ["lib@tools"],
            plugins: [
              { key: "top@tools", enabled: true },
              { key: "lib@tools", enabled: false },
            ],
          }),
        ),
      );
      await view.press(right, enter, down, down, down, enter);

      // act
      const question = await view.press(down, ...(prune ? [] : [" "]), end, enter);
      await view.press(right, enter);

      // assert
      assert.equal(question.includes("lib@tools (unused dependency)"), prune);
      assert.match(question, /\nStill needed by:\ntop@tools\n/u);
      const removal = view.calls.find(({ action }) => action === "uninstall");
      assert.ok(removal?.plugin !== undefined);
      assert.deepStrictEqual(removal.expectedRemoval?.pruned, prune ? ["lib@tools"] : []);
      assert.deepStrictEqual(removal.expectedRemoval?.dependents, [
        { key: "top@tools", enabled: true },
        ...(prune ? [] : [{ key: "lib@tools", enabled: false }]),
      ]);
    });
  }

  for (const { title, read, line } of [
    {
      title: "a needed dependency",
      read: () => Promise.resolve(known({ needers: ["top@tools"] })),
      line: "\u2298 top@tools needs this plugin. Uninstall top@tools first.",
    },
    {
      title: "a plugin whose dependents nobody knows",
      read: () => Promise.reject(new Error("no answer")),
      line: "\u2298 Cannot find out which plugins need fmt@tools.",
    },
  ]) {
    test(`PBL-08: offers only Cancel for ${title}`, async () => {
      // arrange
      let isKnown = false;
      const view = reading(() => (isKnown ? read() : Promise.resolve(undefined)));
      await view.press(right, enter, down, down, down, enter, end);
      isKnown = true;

      // act
      const question = await view.press(enter);
      const form = await view.press(right, enter);

      // assert
      assert.ok(question.includes("\n" + line + "\n"), question);
      assert.match(question, cancelOnly);
      assert.match(form, /\n❯ Uninstall\n/u);
      assert.deepStrictEqual(
        view.calls.filter(({ action }) => action !== "info"),
        [],
      );
    });
  }

  test("PBL-08: Escape during the read goes back to the form, and the answer changes nothing", async () => {
    // arrange
    const held = delayedCommand<Read | undefined>();
    let read = Promise.resolve<Read | undefined>(undefined);
    const view = reading(() => read);
    await view.press(right, enter, down, down, down, enter, end);
    read = held.promise;

    // act
    const during = await view.press(enter, right, enter);
    const form = await view.press(escape);
    held.resolve(known({ needers: ["top@tools"] }));
    await setImmediate();

    // assert
    assert.match(during, /\nWorking…\n/u);
    assert.match(form, /\n❯ Uninstall\n/u);
    assert.equal(view.screen(), form);
  });

  for (const isGone of [false, true]) {
    test(`PBL-08: a removal that would take more ${isGone ? "leaves a plugin that is gone" : "asks again with Cancel selected"}`, async () => {
      // arrange
      const changed = outcome({
        success: false,
        text: "Uninstall preview changed.",
        reload: false,
        change: { kind: "changed" },
      });
      let pruned: string[] = [];
      const view = setup([market([installed()])], {
        refresh: () => Promise.resolve([market(isGone ? [] : [installed()])]),
        perform({ action }) {
          if (action === "info") {
            return Promise.resolve({ ...outcome(), dependents: known({ pruned }) });
          }

          pruned = ["lib@tools"];
          return Promise.resolve(changed);
        },
      });
      await view.press(right, enter, down, down, down, enter, " ", end, enter);

      // act
      const page = await view.press(right, enter);
      const form = await view.press(enter);

      // assert
      assert.match(page, /\n⊘ Uninstall preview changed\./u);
      assert.equal(page.includes("lib@tools (unused dependency)"), !isGone);
      assert.equal(/\n❯ Cancel {4}Uninstall\n/u.test(page), !isGone);
      assert.equal(/\[x\] Keep data\n[\s\S]*❯ Uninstall\n/u.test(form), !isGone);
    });
  }
});

test("PBL-08: a removal that keeps the installation offers no choices", async () => {
  // arrange
  const view = setup([market([installed({ layer: "both" })])]);

  // act
  const form = await view.press(right, enter, down, down, down, enter);

  // assert
  assert.match(form, /❯ Configuration: [^\n]*Local\nUninstall\n/u);
});

test("offers the Project destination on a User installation", async () => {
  // arrange
  const view = setup([market([installed({ scope: "user" })], { scope: "user" })]);
  // act
  const detail = await view.press(right, enter);
  // assert
  assert.match(detail, /Install in Project/u);
});

test("returns to the selected marketplace catalog after installation", async () => {
  // arrange
  const extras = market([], { name: "extras", scope: "user" });
  const lib = plugin({ name: "lib" });
  const view = setup([market([plugin(), lib]), extras], {
    refresh: () => Promise.resolve([market([lib, installed()], { source: "/fresh" }), extras]),
  });

  // act
  const installedPage = await view.press(right, right, down, enter, enter, enter, enter, enter);
  const info = view.key(enter);
  const detail = view.key(escape);
  const catalog = view.key(escape);
  const tools = view.key(escape);
  const root = view.key(escape);
  view.key(escape);

  // assert
  assert.match(installedPage, /❯ Info\n✓ Installed fmt\./u);
  assert.match(info, /‹ Info\n● fmt@tools \[project\]/u);
  assert.match(detail, /❯ Info/u);
  assert.match(catalog, /‹ tools \[project\][\s\S]*❯ ● fmt \(installed\) {2}\[project\]/u);
  assert.match(tools, /Source: +\/fresh[\s\S]*Installed: +fmt[\s\S]*❯ Browse plugins \(2\)/u);
  assert.match(root, /❯ tools \[project\]\n2 available • 1 installed -- \/fresh/u);
  assert.equal(view.exits(), 1);
  assert.deepStrictEqual(
    view.calls.filter((call) => call.action !== "info"),
    [{ action: "install", plugin: "fmt", marketplace: "tools", scope: "project", local: false }],
  );
});

test("keeps the marketplace summary and catalog alphabetical after an install", async () => {
  // arrange
  const lib = installed({ name: "lib" });
  const old = installed({ name: "old" });
  const user = market([installed({ scope: "user" }), installed({ name: "lib", scope: "user" })], {
    scope: "user",
  });
  const view = setup([market([plugin(), lib, old]), user], {
    refresh: () => Promise.resolve([user, market([lib, installed()])]),
  });

  // act
  await view.press(right, right, enter, enter, enter, enter, enter);
  const catalog = view.key(escape);
  const detail = view.key(escape);
  const reopened = view.key(enter);
  view.key(escape);
  view.key(escape);
  const returned = view.key(enter);
  const returnedCatalog = view.key(enter);
  const other = await view.press(escape, escape, down, enter);

  // assert
  assert.match(detail, /Installed: +fmt, lib\n/u);
  assert.match(catalog, /❯ ● fmt \(installed\)[\s\S]*● lib \(installed\)/u);
  assert.equal(reopened, catalog);
  assert.equal(returned, detail);
  assert.equal(returnedCatalog, catalog);
  assert.match(other, /‹ tools \[user\][\s\S]*Installed: +fmt, lib\n/u);
});

test("drops the catalog when only a like-named marketplace in another scope survives", async () => {
  // arrange
  const user = market([installed({ scope: "user" })], { scope: "user" });
  const view = setup([market(), user], { refresh: () => Promise.resolve([user]) });

  // act
  const root = await view.press(right, right, enter, enter, enter, enter, enter);
  view.key(escape);

  // assert
  assert.match(root, /❯ tools \[user\]/u);
  assert.doesNotMatch(root, /‹ tools|‹ fmt/u);
  assert.equal(view.exits(), 1);
});

test("keeps the scoped offer after a refused install to a missing destination", async () => {
  // arrange
  const user = market([plugin({ scope: "user" })], { scope: "user" });
  const view = setup([user], {
    perform: ({ action }) =>
      Promise.resolve(
        action === "install"
          ? outcome({ success: false, text: "Refused", reload: false })
          : outcome(),
      ),
  });

  // act
  const refusal = await view.press(
    right,
    right,
    enter,
    enter,
    enter,
    enter,
    home,
    right,
    end,
    enter,
  );
  const catalog = view.key(escape);
  const marketplace = view.key(escape);
  const root = view.key(escape);
  view.key(escape);

  // assert
  assert.equal(view.calls.find((call) => call.action === "install")?.scope, "project");
  assert.match(refusal, /‹ fmt[\s\S]*❯ Install\nInfo\n⊘ Refused/u);
  assert.match(catalog, /‹ tools \[user\]\n⌕ Search plugins…\n❯ ○ fmt \(available\) {2}\[user\]/u);
  assert.match(marketplace, /❯ Browse plugins \(1\)/u);
  assert.match(root, /❯ tools \[user\]/u);
  assert.equal(view.exits(), 1);
});

for (const { title, before, after, selected } of [
  {
    title: "selects the replacement for the first plugin",
    before: [],
    after: [plugin({ name: "next" })],
    selected: "❯ ○ next (available)  [project]",
  },
  {
    title: "selects the previous last plugin after a scrolled catalog shrinks",
    before: Array.from({ length: 36 }, (_, i) => plugin({ name: "a" + String(i) })),
    after: [plugin({ name: "first" }), plugin({ name: "last" })],
    selected: "❯ ○ last (available)  [project]",
  },
  {
    title: "keeps Back available in an emptied catalog",
    before: [],
    after: [],
    selected: "No plugins in this marketplace. Update marketplace refreshes its catalog.",
  },
]) {
  test(title, async () => {
    // arrange
    const view = setup([market([...before, installed()])], {
      refresh: () => Promise.resolve([market(after)]),
    });
    view.terminal.columns = 60;
    view.terminal.rows = 20;
    const start = await view.press(right, right, enter, enter, end);
    view.terminal.columns = 100;
    view.terminal.rows = 32;

    // act
    const list = await view.press(enter, down, down, down, enter, end, enter, right, enter);
    const tools = view.key(escape);
    const root = view.key(escape);
    view.key(escape);

    // assert
    assert.match(start, /❯ ● fmt {2}\[project\]/u);
    assert.ok(list.includes("‹ tools [project]") && list.includes(selected), list);
    assert.match(list, /✓ Uninstalled fmt\./u);
    assert.match(tools, /❯ Browse plugins/u);
    assert.match(root, /❯ tools \[project\]/u);
    assert.equal(view.exits(), 1);
  });
}

test("rebinds a retained installation and follows its marketplace through two refreshes", async () => {
  // arrange
  const both = installed({ layer: "both" });
  const sibling = market([installed({ scope: "user" })], { scope: "user" });
  const other = market([], { name: "extras", scope: "user" });
  const remaining = market([installed({ layer: "local", toggleLocal: true })]);
  let refreshed = [other, remaining, sibling];
  const view = setup([market([both]), sibling], {
    refresh: () => Promise.resolve(refreshed),
    perform: ({ action }) =>
      Promise.resolve(
        action === "uninstall"
          ? outcome({
              success: false,
              declaration: "removed",
              reload: false,
              text: "Still installed",
            })
          : outcome(),
      ),
  });

  // act
  const retained = await view.press(
    right,
    right,
    enter,
    enter,
    enter,
    down,
    down,
    down,
    enter,
    end,
    enter,
    right,
    enter,
  );
  const list = view.key(escape);
  const tools = view.key(escape);
  const root = view.key(escape);
  refreshed = [
    sibling,
    market([installed({ status: "disabled", layer: "local", toggleLocal: true })]),
  ];
  const disabled = await view.press(enter, enter, enter, enter);
  const updated = await view.press(escape, escape, escape);
  const installedTab = view.key(left);

  // assert
  assert.match(retained, /❯ Uninstall[\s\S]*⊘ Still installed/u);
  assert.match(list, /❯ ● fmt \(installed\) {2}\[project\]/u);
  assert.match(tools, /‹ tools \[project\]/u);
  assert.match(root, /extras \[user\][\s\S]*❯ tools \[project\]/u);
  assert.match(disabled, /❯ Enable plugin/u);
  assert.match(updated, /❯ tools \[project\][\s\S]*tools \[user\]/u);
  assert.match(installedTab, /❯ ◍ fmt \(disabled\) {2}@tools {2}\[project\]/u);
  assert.deepStrictEqual(
    view.calls
      .filter(({ action }) => action !== "info")
      .map(({ action, scope, local }) => [action, scope, local]),
    [
      ["uninstall", "project", false],
      ["disable", "project", true],
    ],
  );
});

async function delayedInstall(notes: readonly string[]) {
  const pending = delayedCommand();
  const lib = plugin({ name: "lib" });
  let refreshing = false;
  const view = setup([market([plugin(), lib])], {
    refresh: () => {
      refreshing = true;
      return Promise.resolve([market([installed(), lib])]);
    },
    perform: ({ plugin: name = "", action }) => {
      if (action === "install") {
        return Promise.resolve(outcome({ notes }));
      }

      if (refreshing && name === "fmt") {
        return pending.promise;
      }

      return Promise.resolve(
        outcome({
          info: { name, status: "available", componentsResolved: false },
        }),
      );
    },
  });
  view.terminal.columns = 60;
  view.terminal.rows = 20;
  const working = await view.press(right, right, enter, enter, enter, enter, enter);
  assert.match(working, /Installing fmt…\nChanges applied\. Reload now \^R/u);
  assert.doesNotMatch(working, /Installed fmt|Last warning/u);
  assert.deepStrictEqual(
    view.calls.map(({ action, scope }) => [action, scope]),
    [
      ["info", "project"],
      ["info", "project"],
      ["install", "project"],
      ["info", "project"],
    ],
  );
  async function finish() {
    pending.resolve(outcome());
    await setImmediate();
  }

  return { view, finish, pending };
}

const warning = "Running agents requires pi-subagents. Install pi-subagents to use them.";

for (const [timing, before, after] of [
  ["without navigation", [], []],
  ["with Down during inspection", [down], []],
  ["with Down before repaint", [], [down]],
  ["with repeated keys", [down, up, enter, "\x1b[13;1:3u"], [enter, up]],
] as const) {
  test("keeps the two-line install notice " + timing, async () => {
    // arrange
    const { view, finish } = await delayedInstall([warning]);

    // act
    for (const input of before) {
      view.browser.handleInput(input);
    }

    await finish();
    for (const input of after) {
      view.browser.handleInput(input);
    }

    const result = view.screen();
    const next = view.key(up);

    // assert
    assert.match(result, /● installed[\s\S]*Scope: +project[\s\S]*❯ Info\n✓ Installed fmt\./u);
    assert.ok(result.replaceAll("\n", " ").includes("✓ Installed fmt. " + warning), result);
    assert.equal(result.split("Running agents").length, 2);
    assert.match(next, /❯ Uninstall[\s\S]*Changes applied\. Reload now \^R/u);
    assert.doesNotMatch(next, /Installed fmt|pi-subagents/u);
    assert.equal(view.calls.length, 4);
  });

  test("TUI-S61: points a long install result to Messages " + timing, async () => {
    // arrange
    const notes = Array.from({ length: 16 }, (_, i) => "Skipped lib-" + String(i + 1));
    const { view, finish } = await delayedInstall([...notes, "⚠ Last warning"]);

    // act
    for (const input of before) {
      view.browser.handleInput(input);
    }

    await finish();
    for (const input of after) {
      view.browser.handleInput(input);
    }

    const result = stripVTControlCharacters(view.screen());
    const next = view.key(up);

    // assert
    const [message, ...others] = view.session.messages;
    assert.match(
      result,
      /‹ fmt\n[\s\S]*● installed[\s\S]*❯ Info\n✓ See Messages\. Installed fmt\. Skipped lib-1 [^\n]+\n[^\n]+…\nChanges applied\. Reload now \^R/u,
    );
    assert.match(next, /❯ Uninstall\nInfo\nChanges applied\. Reload now \^R/u);
    assert.deepStrictEqual(others, []);
    assert.deepStrictEqual(message?.lines, [
      ["Installed fmt.", ...notes, "⚠ Last warning"].join(" "),
    ]);
    assert.equal(view.calls.length, 4);
  });
}

test("keeps a refusal in the error color until its page changes, without a reload reminder", async () => {
  // arrange
  const view = setup(undefined, {
    perform: ({ action }) =>
      Promise.resolve(
        action === "install"
          ? outcome({ success: false, reload: false, text: "Refused." })
          : outcome(),
      ),
    theme: {
      fg: (color, text) => (color === "error" ? "<error>" + text + "</error>" : text),
      bold: (text) => text,
      inverse: (text) => text,
    },
  });
  await view.press(enter, enter);

  // act
  view.browser.handleInput(enter);
  await setImmediate();
  view.browser.handleInput(down);
  const first = view.screen();
  const next = view.key(down);
  const back = view.key(escape);

  // assert
  assert.match(first, /❯ Install[\s\S]*<error>⊘ Refused\. See Messages\.<\/error>/u);
  assert.match(next, /❯ Info\n<error>⊘ Refused\. See Messages\.<\/error>/u);
  assert.doesNotMatch(back, /Refused/u);
  assert.doesNotMatch(first + next + back, /Reload now/u);
});

test("keeps feedback through undersized frames and a release key", async () => {
  // arrange
  const { view, finish } = await delayedInstall([warning]);

  // act
  view.terminal.columns = 59;
  await finish();
  const small = view.key(down);
  view.terminal.columns = 60;
  const restored = view.screen();
  const release = view.key("\x1b[13;1:3u");

  // assert
  assert.match(small, /Resize/u);
  assert.match(restored, /❯ Info\n✓ Installed fmt\./u);
  assert.equal(release, restored);
});

for (const [reason, complete] of [
  [
    "success",
    (pending: ReturnType<typeof delayedCommand<BrowserResult>>) => {
      pending.resolve(outcome());
    },
  ],
  [
    "failure",
    (pending: ReturnType<typeof delayedCommand<BrowserResult>>) => {
      pending.reject(new Error("old read"));
    },
  ],
] as const) {
  test("preserves feedback on Back and ignores a superseded inspection " + reason, async () => {
    // arrange
    const { view, pending } = await delayedInstall(["⚠ Last warning"]);

    // act
    const returned = view.key(escape);
    const newer = await view.press(down, enter);
    const frames = view.frames();
    complete(pending);
    await setImmediate();
    const settled = view.screen();
    const paints = view.frames();
    view.terminal.columns = 100;
    const catalog = view.key(escape);

    // assert
    assert.match(returned, /‹ tools \[project\][\s\S]*✓ Installed fmt\. ⚠ Last warning/u);
    assert.match(newer, /‹ lib/u);
    assert.doesNotMatch(newer, /Installed fmt|Last warning/u);
    assert.equal(settled, newer);
    assert.equal(paints, frames);
    assert.match(catalog, /❯ ○ lib \(available\) {2}\[project\]/u);
  });
}

for (const [reason, exit, exits] of [
  [
    "interrupt",
    (browser: PluginBrowser) => {
      browser.handleInput("\x03");
    },
    1,
  ],
  [
    "disposal",
    (browser: PluginBrowser) => {
      browser.dispose();
    },
    0,
  ],
] as const) {
  test("ignores a refreshed inspection after " + reason, async () => {
    // arrange
    const { view, finish } = await delayedInstall([warning]);

    // act
    exit(view.browser);
    const frames = view.frames();
    await finish();

    // assert
    assert.equal(view.screen(), "");
    assert.equal(view.frames(), frames);
    assert.equal(view.exits(), exits);
    assert.equal(view.calls.length, 4);
  });
}

test("retains the selected record across a change in sort order", async () => {
  // arrange
  const view = setup([market([installed()])], {
    refresh: () => Promise.resolve([market([installed({ name: "a" }), installed()])]),
  });
  // act
  const rows = await view.press(right, enter, enter, escape);
  // assert
  assert.match(rows, /❯ ● fmt /u);
});

test("keeps a failed action in the browser without leaking error details", async () => {
  // arrange
  const view = setup(undefined, {
    perform: ({ action }) =>
      action === "info" ? Promise.resolve(outcome()) : Promise.reject(new Error("write failed")),
  });
  // act
  const lines = await view.press(enter, enter, enter);
  // assert
  assert.equal(view.exits(), 0);
  assert.match(lines, /Command failed unexpectedly/u);
  assert.doesNotMatch(lines, /write failed/u);
});

const offered = plugin({ version: "1.0.0" });
const enabled = installed({ version: "1.0.0" });
const disabled = installed({ version: "1.0.0", status: "disabled" });
for (const { title, list, before, after, focus, toInfo, status, runtime } of [
  {
    title: "Disable",
    list: [right],
    before: { entry: enabled, state: "needs authentication" },
    after: { entry: disabled, state: undefined },
    focus: "❯ Enable plugin\nUpdate now\nUninstall\nInfo\n✓ Disabled fmt.",
    toInfo: [end, enter],
    status: "Status: disabled",
    runtime: [],
  },
  {
    title: "Enable",
    list: [right],
    before: { entry: disabled, state: undefined },
    after: { entry: enabled, state: "not loaded" },
    focus: "❯ Disable plugin\nUpdate now\nReinstall\nUninstall\nInfo\n✓ Enabled fmt.",
    toInfo: [end, enter],
    status: "Status: installed",
    runtime: ["Runtime: MCP server: api · not loaded"],
  },
  {
    title: "Install",
    list: [enter],
    before: { entry: offered, state: undefined },
    after: { entry: enabled, state: "not loaded" },
    focus: "Disable plugin\nUpdate now\nReinstall\nUninstall\n❯ Info\n✓ Installed fmt.",
    toInfo: [enter],
    status: "Status: installed",
    runtime: ["Runtime: MCP server: api · not loaded"],
  },
] as const) {
  test("PBC-04: Info shows what the typed command reads after " + title, async () => {
    // arrange
    let now: { entry: PluginEntry; state: McpServerStatus | undefined } = before;
    const view = setup([market([before.entry])], {
      refresh: () => Promise.resolve([market([now.entry])]),
      perform: ({ action }) => {
        if (action !== "info") {
          now = after;
        }

        const { state } = now;
        const mcp = [{ name: "plugin:fmt:api", ...(state && { status: state }) }];
        return Promise.resolve(
          outcome({
            info: {
              name: "fmt",
              status: "available",
              componentsResolved: true,
              components: { mcp },
            },
          }),
        );
      },
    });

    // act
    const page = await view.press(...list, enter, enter);
    const info = await view.press(...toInfo);

    // assert
    assert.ok(page.includes(focus), page);
    const facts = [status, "Code formatter", "MCP servers · supported", ...runtime];
    assert.ok(info.includes([...facts, "Changes applied. Reload now ^R"].join("\n")), info);
    assert.deepStrictEqual(view.calls.at(-1), {
      action: "info",
      plugin: "fmt",
      marketplace: "tools",
      scope: "project",
    });
  });
}

for (const { title, read, reason } of [
  {
    title: "stops",
    read: () => Promise.reject(new Error("read failed")),
    reason: "│ ⊘ Cannot inspect this plugin.",
  },
  {
    title: "reports a failure",
    read: () => Promise.resolve(outcome({ info: undefined, text: "Cannot read state.json." })),
    reason: "Cannot read state.json.",
  },
]) {
  test("keeps the result of an action when the next read " + title, async () => {
    // arrange
    let isDone = false;
    const view = setup([market([installed()])], {
      refresh: () => Promise.resolve([market([installed({ status: "disabled" })])]),
      perform: ({ action }) => {
        const answer = isDone ? read() : Promise.resolve(outcome());
        isDone ||= action === "disable";
        return answer;
      },
    });

    // act
    const page = await view.press(right, enter, enter);
    const list = view.key(escape);

    // assert
    assert.ok(
      page.includes("‹ Info\n" + reason + "\n✓ Disabled fmt.\nChanges applied. Reload now ^R"),
      page,
    );
    assert.match(list, /❯ ◍ fmt \(disabled\) {2}@tools {2}\[project\]/u);
  });
}

test("rejects repeated confirmation while a write is outstanding", async () => {
  // arrange
  const pending = delayedCommand();
  const view = setup(undefined, {
    perform: ({ action }) => (action === "info" ? Promise.resolve(outcome()) : pending.promise),
  });
  await view.press(enter, enter, enter);

  // act
  const busy = view.key(enter);
  view.key("\x03");
  pending.resolve(outcome());
  await view.browser.settle();
  // assert
  assert.match(busy, /\nStill installing fmt\. Wait for it to finish\.\n/u);
  assert.equal(view.calls.length, 3);
  assert.equal(view.exits(), 1);
});

test("reports a failed lookup on its own page", async () => {
  // arrange
  const view = setup(undefined, { perform: () => Promise.reject(new Error("read failed")) });
  // act
  const screen = await view.press(enter);
  // assert
  assert.match(screen, /⊘ Cannot inspect this plugin/u);
});

for (const reject of [false, true]) {
  for (const close of [false, true]) {
    test(
      "ignores a stale " +
        (reject ? "failure" : "success") +
        " after " +
        (close ? "disposal" : "Back"),
      async () => {
        // arrange
        const pending = delayedCommand();
        const view = setup(undefined, { perform: () => pending.promise });
        const root = view.screen();
        view.key(enter);
        view.key(down);
        if (close) {
          view.browser.dispose();
        } else {
          view.key(escape);
        }

        const frames = view.frames();
        // act
        if (reject) {
          pending.reject(new Error("read failed"));
        } else {
          pending.resolve(outcome());
        }

        await setImmediate();
        // assert
        assert.equal(view.screen(), close ? "" : root);
        assert.equal(view.frames(), frames);
      },
    );
  }
}

for (const reject of [false, true]) {
  test("keeps the newer detail after an earlier " + (reject ? "failure" : "success"), async () => {
    // arrange
    const app = delayedCommand();
    const lib = delayedCommand();
    const view = setup([market([plugin({ name: "app" }), plugin({ name: "lib", version: "2" })])], {
      perform: (selection) => (selection.plugin === "app" ? app.promise : lib.promise),
    });
    view.key(enter);
    view.key(escape);
    view.key(down);
    view.key(enter);
    lib.resolve(
      outcome({
        info: { name: "lib", version: "2", status: "available", componentsResolved: false },
      }),
    );
    await setImmediate();
    const selected = view.screen();
    const frames = view.frames();

    // act
    if (reject) {
      app.reject(new Error("late failure"));
    } else {
      app.resolve(
        outcome({ info: { name: "app", status: "available", componentsResolved: false } }),
      );
    }

    await setImmediate();
    const settled = view.screen();
    const paints = view.frames();
    const info = await view.press(end, enter);
    const detail = view.key(escape);
    const list = view.key(escape);
    view.browser.dispose();

    // assert
    assert.match(selected, /‹ lib[\s\S]*❯ Install/u);
    assert.equal(settled, selected);
    assert.equal(paints, frames);
    assert.match(info, /‹ Info\n○ lib@tools \[project\]\nVersion: 2\nStatus: available/u);
    assert.match(detail, /‹ lib[\s\S]*❯ Info/u);
    assert.match(list, /❯ ○ lib /u);
    assert.equal(view.screen(), "");
    assert.deepStrictEqual(view.calls, [
      { action: "info", plugin: "app", scope: "project", marketplace: "tools" },
      { action: "info", plugin: "lib", scope: "project", marketplace: "tools" },
    ]);
  });
}

test("preserves a scoped choice below the minimum size and ignores releases", async () => {
  // arrange
  const view = setup();
  await view.press(enter, enter);
  view.terminal.columns = 59;
  // act
  const small = view.key(enter);
  view.terminal.columns = 60;
  view.terminal.rows = 3;
  const tiny = view.key(down);
  view.terminal.rows = 20;
  const form = view.key("\x1b[13;1:3u");
  view.terminal.rows = 19;
  view.key(escape);
  view.browser.handleInput(enter);
  // assert
  assert.match(small, /Resize to at least/u);
  assert.match(tiny, /Plugin browser/u);
  assert.match(form, /❯ Install/u);
  assert.equal(view.calls.length, 2);
  assert.equal(view.exits(), 1);
});

test("sorts identical marketplace labels by scope and suppresses the logo at eighty columns", () => {
  // arrange
  const view = setup([market([], { scope: "user" }), market(), market([], { name: "apps" })]);
  view.terminal.columns = 80;
  view.key(right);

  // act
  const list = view.key(right);

  // assert
  assert.match(list, /❯ apps \[project\][\s\S]*tools \[project\][\s\S]*tools \[user\]/u);
  assert.doesNotMatch(list, /⡏/u);
});

for (const { columns, strip, hasLogo } of [
  { columns: 79, strip: "  Plugins  ‹ Browse 1/6 ›", hasLogo: true },
  { columns: 80, hasLogo: false },
  { columns: 87, hasLogo: false },
  { columns: 88, hasLogo: true },
  { columns: 60, strip: "  Plugins  ‹ Browse 1/6 ›  Messages (100+)", hasLogo: true },
  { columns: 79, strip: "  Plugins  ‹ Browse 1/6 ›  Messages (100+)", hasLogo: true },
  { columns: 80, label: "Messages (100+)", hasLogo: false },
  { columns: 87, label: "Messages (100+)", hasLogo: false },
  { columns: 88, label: "Messages (100+)", hasLogo: true },
].map(({ label = "Messages", ...rest }) => ({
  strip: `  Plugins  Browse  Installed  Marketplaces  Pending  ${label}  Settings `,
  ...rest,
}))) {
  test(`TUI-S30: ${strip.trim()} and the logo at ${columns} columns`, () => {
    // arrange
    const view = setup();
    view.terminal.columns = columns;
    for (let i = strip.includes("100+") ? 101 : 0; i > 0; i--) {
      view.session.add(kept("Done."));
    }

    // act
    const header = view.browser.render(columns).slice(0, 3);

    // assert
    assert.deepStrictEqual(
      header,
      hasLogo
        ? [
            "".padEnd(columns - 9) + "⡏⠉⣉⣉⣉⣉⣉⢹",
            strip.padEnd(columns - 9) + "⡇⠶⢿⡾⢷⡿⠉⢸",
            "".padEnd(columns - 9) + "⣇⣀⣘⣃⣘⣃⣀⣸",
          ]
        : ["", strip, ""],
    );
  });
}

test("rejects Info for a different record and accepts no action from that response", async () => {
  // arrange
  const view = setup(undefined, {
    perform: () =>
      Promise.resolve(
        outcome({
          text: "Wrong record",
          info: { name: "other", status: "available", componentsResolved: false },
        }),
      ),
  });

  // act
  const rows = await view.press(enter);

  // assert
  assert.match(rows, /‹ Info\nWrong record/u);
  assert.doesNotMatch(rows, /Install\n/u);
});

test("waits for a late handler error without drawing over the editor", async () => {
  // arrange
  const pending = delayedCommand();
  const view = setup(undefined, {
    perform: ({ action }) => (action === "info" ? Promise.resolve(outcome()) : pending.promise),
  });
  await view.press(enter, enter, enter);
  view.key("\x03");

  // act
  pending.resolve(outcome({ success: false, text: "Internal failure" }));

  // assert
  await assert.doesNotReject(view.browser.settle());
  assert.equal(view.exits(), 1);
});

for (const [name, key] of [
  ["Down", down],
  ["PgDn", pageDown],
  ["End", end],
] as const) {
  for (const query of ["", "lib"]) {
    const list = query ? "searched list" : "list";
    test(
      "PBC-07: " + name + " formats as many plugins in a long " + list + " as in a short one",
      () => {
        // arrange
        const short = countedCatalog(100, query);
        const long = countedCatalog(2000, query);

        // act
        const shortReads = short.press(key);
        const longReads = long.press(key);

        // assert
        assert.deepStrictEqual(longReads, shortReads);
        assert.ok(shortReads.description > 0);
        assert.ok(shortReads.description <= shortReads.visible + 2, JSON.stringify(shortReads));
      },
    );
  }
}

test("PBC-07: a long list runs from the first to the last plugin in name order", () => {
  // arrange
  const names = Array.from({ length: 2000 }, (_, i) => "p" + String((i * 7) % 2000));
  const view = setup([market(names.map((name) => plugin({ name })))]);
  const order = new Intl.Collator().compare;
  const sorted = [...names].sort(order);

  // act
  const first = view.screen();
  const last = view.key(end);

  // assert
  assert.ok(first.includes("❯ ○ " + String(sorted[0]) + " (available)"), first);
  assert.ok(last.includes("❯ ○ " + String(sorted.at(-1)) + " (available)"), last);
  assert.match(first, /^1\u2013\d+ of 2000$/mu);
  assert.match(last, /^\d+\u20132000 of 2000$/mu);
});

test("fills a taller terminal with earlier plugins at the end of a list", () => {
  // arrange
  const plugins = Array.from({ length: 12 }, (_, i) =>
    plugin({ name: "lib-" + String(i + 1).padStart(2, "0") }),
  );
  const view = setup([market(plugins)]);
  view.terminal.rows = 20;
  const short = view.key(end);

  // act
  view.terminal.rows = 40;
  const tall = view.screen();

  // assert
  assert.doesNotMatch(short, /lib-01/u);
  assert.match(tall, /^○ lib-01 [\s\S]*^❯ ○ lib-12 [\s\S]*^1\u201312 of 12$/mu);
});

for (const { title, own, namesake } of [
  {
    title: "the other scope",
    own: market([installed({ scope: "user" })], { scope: "user" }),
    namesake: market([installed()]),
  },
  {
    title: "another marketplace",
    own: market([installed()]),
    namesake: market([installed({ marketplace: "extras" })], { name: "extras" }),
  },
]) {
  const label = "@" + own.name + "  [" + own.scope + "]";
  const others = market(
    ["earlier", "later"].map((name) => installed({ name, marketplace: "more" })),
    { name: "more" },
  );

  test("PBN-04: a changed plugin keeps the focus beside its namesake in " + title, async () => {
    // arrange
    const view = setup([own, namesake], {
      refresh: () => Promise.resolve([others, namesake, own]),
    });

    // act
    const list = await view.press(right, down, enter, enter, escape);

    // assert
    assert.deepStrictEqual(
      list.split("\n").filter((line) => line.startsWith("❯")),
      ["❯ ● fmt (installed)  " + label],
    );
  });

  test("PBN-04: a removed plugin leaves no focus to its namesake in " + title, async () => {
    // arrange
    const view = setup([own, namesake, others], {
      refresh: () => Promise.resolve([namesake, others]),
    });

    // act
    const list = await view.press(
      right,
      down,
      down,
      enter,
      down,
      down,
      down,
      enter,
      end,
      enter,
      right,
      enter,
    );

    // assert
    assert.equal(view.calls.at(-1)?.marketplace, own.name);
    assert.equal(view.calls.at(-1)?.scope, own.scope);
    assert.deepStrictEqual(
      list.split("\n").filter((line) => line.startsWith("❯")),
      ["❯ ● later (installed)  @more  [project]"],
    );
  });
}

test("opens the first plugin of a tab when Enter follows the tab key at once", async () => {
  // arrange
  const view = setup([market([installed()])]);
  view.screen();

  // act
  view.browser.handleInput(right);
  view.browser.handleInput(enter);
  await setImmediate();

  // assert
  assert.deepStrictEqual(view.calls, [
    { action: "info", plugin: "fmt", marketplace: "tools", scope: "project" },
  ]);
  assert.match(view.screen(), /‹ fmt/u);
});

test("ignores a secondary mouse report on a narrow page", () => {
  // arrange
  const view = setup([market(Array.from({ length: 20 }, (_, i) => plugin({ name: String(i) })))]);
  view.terminal.columns = 60;
  const first = view.screen();

  // act
  const rows = view.key("\x1b[<2;2;2M");

  // assert
  assert.equal(rows, first);
  assert.match(rows, /PgUp\/Dn/u);
});

test("retains the scope and marketplace on a clipped offer", () => {
  // arrange
  const view = setup([market([plugin({ name: "a".repeat(100) })])]);
  view.terminal.columns = 60;

  // act
  const list = view.screen();

  // assert
  assert.match(stripVTControlCharacters(list), /❯ ○ a+… {2}@tools {2}\[project\]/u);
});

test("never activates a previous tab's selection before repaint", () => {
  // arrange
  const view = setup();
  view.screen();

  // act
  view.browser.handleInput(right);
  view.browser.handleInput(enter);

  // assert
  assert.deepStrictEqual(view.calls, []);
  assert.match(view.screen(), /No plugins installed/u);
});

test("preserves the action result on an unrelated terminal report", async () => {
  // arrange
  const view = setup([market([installed()])]);
  const detail = await view.press(right, enter, enter);

  // act
  const rows = view.key("\x1b[<2;4;8M");

  // assert
  assert.match(detail, /✓ Disabled fmt\./u);
  assert.equal(rows, detail);
});

test("compacts spaces only in the catalog list", async () => {
  // arrange
  const description = "Example       ❯ Install";
  const view = setup([market([plugin({ description })])]);

  // act
  const list = view.screen();
  const detail = await view.press(enter);
  const info = await view.press(end, enter);

  // assert
  assert.ok(list.includes("Example ❯ Install"));
  assert.ok(detail.includes(description));
  assert.ok(info.includes(description));
});

for (const [prefix, name] of [
  ["\u034f", "a grapheme joiner"],
  ["\u200b \u034f", "mixed format marks and whitespace"],
  ["\ufe0f", "a variation selector"],
  ["\u0301", "an isolated combining accent"],
  ["\u3164", "a Hangul filler"],
] as const) {
  for (const marker of ["❯ Install", "✓ Installed", "⊘ Install failed"]) {
    test("quotes " + marker + " after " + name + " on every catalog page", async () => {
      // arrange
      const description = prefix + marker;
      const view = setup([market([plugin({ description })])]);
      view.terminal.columns = 60;
      view.terminal.rows = 22;

      // act
      const list = view.screen();
      const detail = await view.press(enter);
      const form = await view.press(enter);
      const info = await view.press(escape, end, enter);

      // assert
      for (const page of [list, detail, form, info]) {
        assert.deepStrictEqual(
          page.split("\n").filter((line) => line.includes(prefix)),
          ["│ " + description],
        );
      }
    });
  }
}

test("quotes a second reserved marker when the first quote forces a new line", async () => {
  // arrange
  const first = "\u034f❯" + "x".repeat(54);
  const view = setup([market([plugin({ description: first + "✓x" })])]);
  view.terminal.columns = 60;
  view.terminal.rows = 20;

  // act
  const detail = await view.press(enter);

  // assert
  assert.deepStrictEqual(
    detail.split("\n").filter((line) => line.startsWith("│")),
    ["│ " + first, "│ ✓x"],
  );
});

test("quotes a marker after controls and wraps the extra cells without losing text", async () => {
  // arrange
  const description = "\u202e\t✓ " + "界".repeat(24) + "a";
  const view = setup([market([plugin({ description })])]);
  view.terminal.columns = 60;
  view.terminal.rows = 22;

  // act
  const list = view.screen();
  const detail = await view.press(enter);
  const form = await view.press(enter);
  const info = await view.press(escape, end, enter);

  // assert
  assert.match(stripVTControlCharacters(list), /│ ✓ 界+…/u);
  assert.ok(detail.includes("│ ✓ " + "界".repeat(24) + "a"));
  assert.ok(form.includes("│ ✓ " + "界".repeat(24) + "a"));
  assert.ok(info.includes("│ ✓ " + "界".repeat(23) + "\n界a"));
});

/** What the info command reads about a plugin that Pi runs only in part. */
const inPart = (status: "partially-available" | "partially-installed") =>
  outcome({
    info: {
      name: "fmt",
      status,
      componentsResolved: true,
      components: {
        mcp: [{ name: "plugin:fmt:live", unsupportedFeature: "ws" }],
        skills: ["format"],
      },
      reasons: ["unsupported mcp"],
    },
  });

for (const { title, rows, facts } of [
  {
    title: "one fact on each row when they fit",
    rows: 21,
    facts: [
      "Status:       ● installed",
      "Marketplace:  tools",
      "Scope:        project",
      "Version:      1",
    ],
  },
  {
    title: "two facts on each row when they do not fit",
    rows: 20,
    facts: ["Status: ● installed · Version: 1", "Marketplace: tools · Scope: project"],
  },
]) {
  test("PBC-04: the page of an installed plugin has " + title, async () => {
    // arrange
    const info = {
      name: "fmt",
      status: "installed",
      componentsResolved: true,
      components: { skills: ["format"] },
    } as const;
    const offers = [market([installed()]), market([plugin({ scope: "user" })], { scope: "user" })];
    const view = setup(offers, { perform: () => Promise.resolve(outcome({ info })) });
    view.terminal.rows = rows;

    // act
    await view.press(right, enter, end);

    // assert
    const actions = ["Disable plugin", "Update now", "Reinstall", "Uninstall"].concat(
      "Install in User scope",
    );
    assert.deepStrictEqual(
      pageRows(view).filter((row) => row !== ""),
      [...facts, "Code formatter", "Components: Skills", ...actions],
    );
  });
}

for (const { status, held } of [
  { status: "partially-available", held: plugin() },
  { status: "partially-installed", held: installed() },
] as const) {
  test("PBC-04: the page and Info of a plugin name what Pi leaves out, " + status, async () => {
    // arrange
    const view = setup([market([{ ...held, status }])], {
      perform: () => Promise.resolve(inPart(status)),
    });
    await view.press(...(held.installed ? [right] : []), enter);

    // act
    const page = view.screen();
    const info = await view.press(end, enter);

    // assert
    assert.ok(page.includes("\nComponents: Skills · unsupported: MCP server: live\n"), page);
    assert.match(
      info,
      /\nSkills · supported\n⊖ MCP server: live · unsupported \u2014 ws\n⊘ unsupported mcp\n/u,
    );
  });
}

const fieldsOf = (status: string) => [
  "Status:       " + status,
  "Marketplace:  tools",
  "Version:      1",
];

/** The rows of a page between its title and Info, with the blank ones. */
function pageRows(view: View): string[] {
  const rows = frameOf(view).map((row) => row.trim());
  return rows.slice(rows.findIndex((row) => row.startsWith("‹ ")) + 1, rows.indexOf("❯ Info"));
}

const unavailable = { reasons: ["source missing"], componentsResolved: false } as const;
for (const { title, rows, held, info, expected } of [
  {
    title: "parts the note from the description",
    rows: 32,
    held: plugin({ status: "unavailable" }),
    info: unavailable,
    expected: ["", ...fieldsOf("⊘ unavailable"), "", "source missing", "", "Code formatter", ""],
  },
  {
    title: "ends with the note without a description",
    rows: 32,
    held: plugin({ status: "unavailable", description: undefined }),
    info: unavailable,
    expected: ["", ...fieldsOf("⊘ unavailable"), "", "source missing", ""],
  },
  {
    title: "keeps a blank row above the actions from 24 rows",
    rows: 24,
    held: plugin({ status: "remote", description: undefined }),
    info: { componentsResolved: false } as const,
    expected: ["", ...fieldsOf("◌ remote"), "", "Install"],
  },
  {
    title: "has no blank row above the actions below 24 rows",
    rows: 23,
    held: plugin({ status: "remote", description: undefined }),
    info: { componentsResolved: false } as const,
    expected: [...fieldsOf("◌ remote"), "Install"],
  },
]) {
  test("PBC-04: the page of a plugin " + title, async () => {
    // arrange
    const status = held.status === "remote" ? "remote" : "unavailable";
    const view = setup([market([held, plugin({ name: "last" })])], {
      perform: () => Promise.resolve(outcome({ info: { name: "fmt", status, ...info } })),
    });
    view.terminal.rows = rows;

    // act
    await view.press(right, right, enter, enter, enter, end);

    // assert
    assert.deepStrictEqual(pageRows(view), expected);
  });
}

test("PBC-04: a crowded page of a partial installation keeps its last action in view", async () => {
  // arrange
  const held = installed({ scope: "user", status: "partially-installed", description: undefined });
  const view = setup([market([held], { scope: "user" })], {
    perform: ({ action }) =>
      Promise.resolve(
        action === "info"
          ? inPart("partially-installed")
          : outcome({ success: false, text: "Refused", notes: ["one", "two"] }),
      ),
  });
  view.terminal.columns = 60;
  view.terminal.rows = 20;

  // act
  const screen = await view.press(right, enter, enter);

  // assert
  assert.match(
    screen,
    /see Info\.\n(?:.+\n){1,2}.*Disable plugin\nUpdate now\nReinstall\nUninstall\nInstall in Project scope\nInfo\n⊘ Refused/u,
  );
  assert.equal(view.browser.render(60).length, 20);
});

test("PBC-04: Info and its page run the offline info command alone", async () => {
  // arrange
  const remote = plugin({ status: "remote", version: undefined });
  const view = setup([market([remote])], {
    perform: () =>
      Promise.resolve(
        outcome({ info: { name: "fmt", status: "remote", componentsResolved: false } }),
      ),
  });

  // act
  const info = await view.press(enter, end, enter);

  // assert
  assert.match(info, /‹ Info\n◌ fmt@tools[\s\S]*Compatibility unknown until installation/u);
  assert.deepStrictEqual(view.calls, [
    { action: "info", plugin: "fmt", marketplace: "tools", scope: "project" },
  ]);
});

test("PBC-04: a long component row is cut to the width of the page", async () => {
  // arrange
  const servers = Array.from({ length: 9 }, (_, i) => ({ name: "plugin:fmt:server-" + String(i) }));
  const view = setup(undefined, {
    perform: () =>
      Promise.resolve(
        outcome({
          info: {
            name: "fmt",
            status: "available",
            componentsResolved: true,
            components: { mcp: servers.map((s) => ({ ...s, unsupportedFeature: "ws" })) },
          },
        }),
      ),
  });

  // act
  const page = await view.press(enter);

  // assert
  const row = page.split("\n").find((line) => line.startsWith("Unsupported components: "));
  assert.match(stripVTControlCharacters(String(row)), /server-2, MCP se…$/u);
});

test("keeps the component summary below a visibly clipped description", async () => {
  // arrange
  const description = "東京 é ".repeat(70) + "finish";
  const view = setup([market([plugin({ description })])]);
  view.terminal.columns = 60;
  view.terminal.rows = 20;

  // act
  const detail = await view.press(enter);
  const info = await view.press(end, enter, end);

  // assert
  assert.match(
    stripVTControlCharacters(detail),
    /…\nComponents: Skills, MCP servers\n❯ Install\nInfo/u,
  );
  assert.match(info, /finish/u);
});

test("keeps long grapheme clusters intact and leaves the action gutter empty", async () => {
  // arrange
  const description = "東京 é 👩‍💻 ".repeat(32);
  const view = setup([market([plugin({ description })])]);
  view.terminal.columns = 60;
  view.terminal.rows = 20;

  // act
  const rows = view.browser.render(60).map(stripVTControlCharacters);
  const detail = await view.press(enter, enter);

  // assert
  assert.equal(rows.length, 20);
  for (const line of rows) {
    assert.ok(visibleWidth(line) <= 60, line);
  }

  assert.deepStrictEqual(
    rows.filter((line) => line.includes("…")),
    ["    ⌕ Search plugins…", "          東京 é 👩‍💻 東京 é 👩‍💻 東京 é 👩‍💻 東京 é 👩‍💻 東京…"],
  );
  assert.match(
    detail,
    /⚠ Plugins can run code on your computer.\nInstall only plugins that you trust.[\s\S]*❯ Install/u,
  );
});

test("keeps canonically equivalent identities separate after clipping the marketplace", async () => {
  // arrange
  const marketplace = "catalog".repeat(18);
  const first = plugin({ marketplace, name: "é" });
  const second = plugin({ marketplace, name: "é" });
  const view = setup([market([first, second], { name: marketplace })], {
    perform: ({ plugin: name = "" }) =>
      Promise.resolve(outcome({ info: { name, status: "available", componentsResolved: false } })),
  });
  view.terminal.columns = 60;

  // act
  const rows = stripVTControlCharacters(view.screen());
  await view.press(down, enter, enter, enter);

  // assert
  assert.match(rows, /❯ ○ é {2}@catalog[a-z]+… {2}\[project\]/u);
  const target = { plugin: "é", marketplace, scope: "project" };
  assert.deepStrictEqual(view.calls.slice(-2), [
    { action: "install", ...target, local: false },
    { action: "info", ...target },
  ]);
});

test("checks the live viewport between renders and restores the focused choice", async () => {
  // arrange
  const view = setup();
  const focused = await view.press(enter, enter, home);
  view.terminal.rows = 19;

  // act
  view.browser.handleInput(enter);
  view.terminal.rows = 32;
  const recovered = view.screen();
  view.browser.render(59);
  view.browser.handleInput(enter);

  // assert
  assert.equal(recovered, focused);
  assert.match(recovered, /❯ Configuration: \(x\) Base/u);
  assert.equal(view.screen(), focused);
  assert.equal(view.calls.length, 2);
});

test("cannot submit a previous scope while the next offer awaits repaint", async () => {
  // arrange
  const view = setup([market(), market([plugin({ scope: "user" })], { scope: "user" })]);
  await view.press(enter, enter, home);
  view.key(left);
  await setImmediate();

  // act
  view.browser.handleInput(end);
  view.browser.handleInput(enter);

  // assert
  assert.deepStrictEqual(
    view.calls.map((call) => [call.action, call.scope]),
    [
      ["info", "project"],
      ["info", "user"],
      ["info", "project"],
    ],
  );
  assert.match(view.screen(), /❯ Scope: \(x\) Project/u);
});

test("PBC-05: a scope chosen twice between two frames is the first one again", async () => {
  // arrange
  const far = (scope: "project" | "user") =>
    market([plugin({ status: "remote", fetchable: true, scope })], { scope });
  const view = setup([far("project"), far("user")]);
  await view.press(enter, down, enter);

  // act
  for (const input of [right, right, end, enter]) {
    view.browser.handleInput(input);
  }

  // assert
  assert.deepStrictEqual(view.calls.at(-1), {
    action: "fetch",
    plugin: "fmt",
    marketplace: "tools",
    scope: "project",
    local: false,
  });
});

test("keeps the installed version on its own page after a second install", async () => {
  // arrange
  const first = market([installed({ scope: "user" })], { scope: "user" });
  const view = setup([first], {
    refresh: () => Promise.resolve([first, market([installed({ version: "2" })])]),
    perform: (selection) =>
      Promise.resolve(
        outcome({
          info: {
            name: selection.plugin ?? "",
            status: "available",
            version: "2",
            componentsResolved: true,
            components: {},
          },
        }),
      ),
  });
  // act
  const form = await view.press(right, enter, down, down, down, down, enter);
  const after = await view.press(enter);
  // assert
  assert.match(form, /Status: available · Version: 2/u);
  assert.match(after, /Scope: +user\nVersion: +1/u);
  assert.match(after, /❯ Info\n✓ Installed fmt in Project scope\./u);
});

test("restores Base after a scope with only a Local configuration", async () => {
  // arrange
  const view = setup([
    market([plugin()], { layer: "local" }),
    market([plugin({ scope: "user" })], { scope: "user" }),
  ]);
  // act
  const fixed = await view.press(enter, enter, home, right);
  const back = await view.press(left);
  // assert
  assert.match(
    fixed,
    /❯ Scope: \(x\) Project.*\nConfiguration: Local\n\[ \] Partial \(omit unsupported components\)\nInstall/u,
  );
  assert.match(back, /Configuration: \(x\) Base {2}\( \) Local/u);
});

test("names User after installing from a Project record", async () => {
  // arrange
  const first = market([installed()]);
  const second = market([plugin({ scope: "user" })], { scope: "user" });
  const view = setup([first, second], {
    refresh: () =>
      Promise.resolve([first, market([installed({ scope: "user" })], { scope: "user" })]),
  });
  // act
  const after = await view.press(right, enter, down, down, down, down, enter, enter);
  // assert
  assert.match(after, /Scope: +project/u);
  assert.match(after, /❯ Info\n✓ Installed fmt in User scope\./u);
});

test("dismisses a pending write on Escape and drains a late rejection without another notification", async () => {
  // arrange
  const pending = delayedCommand();
  const view = setup(undefined, {
    perform: ({ action }) => (action === "info" ? Promise.resolve(outcome()) : pending.promise),
  });
  await view.press(enter, enter, enter);
  // act
  view.key(escape);
  const frames = view.frames();
  view.key("\x03");
  pending.reject(new Error("late failure"));
  await assert.doesNotReject(view.browser.settle());
  // assert
  assert.equal(view.exits(), 1);
  assert.equal(view.frames(), frames);
  assert.equal(view.screen(), "");
});

test("reports a declaration change without suggesting activation", async () => {
  // arrange
  const view = setup(undefined, {
    perform: ({ action }) =>
      Promise.resolve(
        action === "info"
          ? outcome()
          : outcome({
              success: false,
              declaration: "added",
              reload: false,
              text: "Added the Local declaration.",
            }),
      ),
  });
  // act
  const rows = await view.press(enter, enter, enter);
  // assert
  assert.match(rows, /✓ Added the Local declaration\./u);
  assert.doesNotMatch(rows, /Reload now/u);
});

for (const fails of [true, false]) {
  test(
    "does not repaint a closed view after a late refresh " + (fails ? "failure" : "success"),
    async () => {
      // arrange
      const pending = delayedCommand();
      const view = setup(undefined, {
        refresh: async () => {
          await pending.promise;
          return [market()];
        },
      });
      await view.press(enter, enter, enter);
      view.browser.dispose();
      const frames = view.frames();
      // act
      if (fails) {
        pending.reject(new Error("unreadable"));
      } else {
        pending.resolve(outcome());
      }

      await view.browser.settle();
      // assert
      assert.equal(view.frames(), frames);
      assert.equal(view.screen(), "");
    },
  );
}

for (const [toggleLocal, layer, radio] of [
  [true, "Local", "( ) Base  (x) Local"],
  [false, "Base", "(x) Base  ( ) Local"],
] as const) {
  test("Space and the form both target " + layer + " for the focused scope", async () => {
    // arrange
    const project = installed({ layer: "both", toggleLocal });
    const user = installed({ scope: "user", layer: "both", toggleLocal: !toggleLocal });
    const view = setup([market([user], { scope: "user" }), market([project])]);
    const selection = {
      action: "disable",
      marketplace: "tools",
      plugin: "fmt",
      scope: "project",
      local: toggleLocal,
    };

    // act
    const feedback = await view.press(right, " ");
    const form = await view.press(enter, enter);
    const changed = await view.press(right, end, enter);

    // assert
    assert.ok(feedback.includes("✓ Disabled fmt in " + layer + "."), feedback);
    assert.ok(form.includes("❯ Configuration: " + radio), form);
    assert.ok(
      changed.includes("✓ Disabled fmt in " + (toggleLocal ? "Base" : "Local") + "."),
      changed,
    );
    assert.deepStrictEqual(
      view.calls.filter((c) => c.action !== "info"),
      [selection, { ...selection, local: !toggleLocal }],
    );
  });
}

describe("a change of Base that Local overrides (TUI-S68)", () => {
  const text = "fmt stays enabled: Local enables it. Choose Local to disable it.";
  const change = { kind: "overridden", isEnabled: true } as const;
  /** Local decides from the first change on, as when another Pi just wrote it. */
  function overtaken(first: PluginEntry) {
    const decided = installed({ layer: "both", toggleLocal: true });
    const view = setup([market([first])], {
      perform: (selection) =>
        Promise.resolve(
          selection.action === "disable" && !selection.local
            ? outcome({ success: false, reload: false, text, change })
            : outcome(),
        ),
      refresh: () => Promise.resolve([market([decided])]),
    });
    const locals = () => view.calls.filter((c) => c.action === "disable").map((c) => c.local);
    return { ...view, locals };
  }

  test("the form stays on its action, and its message offers no Retry", async () => {
    // arrange
    const view = overtaken(installed({ layer: "override", toggleLocal: true }));

    // act
    const form = await view.press(right, enter, enter, " ", end, enter);
    const page = await view.press(escape);
    const message = await view.press(escape, right, right, right, enter);

    // assert
    assert.match(form, /‹ Disable · fmt[\s\S]*\(x\) Base {2}\( \) Local\n❯ Disable\n/u);
    assert.ok(form.includes("⊘ " + text), form);
    assert.match(page, /Scope: +project \(Base, Local\)/u);
    assert.match(message, /❯ Open plugin\nDismiss message/u);
    assert.deepStrictEqual(view.locals(), [false]);
  });

  test("Space on the list says so, and the next Space writes Local", async () => {
    // arrange
    const view = overtaken(installed());

    // act
    const refused = await view.press(right, " ");
    await view.press(" ");

    // assert
    assert.match(refused, /❯ ● fmt \(installed\)/u);
    assert.ok(refused.includes("⊘ " + text), refused);
    assert.deepStrictEqual(view.locals(), [false, true]);
  });
});

test("a retained removal keeps focus and an earlier reload reminder", async () => {
  // arrange
  const both = installed({ layer: "both", toggleLocal: true });
  const view = setup([market([both])], {
    perform: ({ action }) =>
      Promise.resolve(
        action === "uninstall"
          ? outcome({
              success: false,
              declaration: "removed",
              reload: false,
              text: "fmt stays installed: uninstall it from Local too.",
            })
          : outcome(),
      ),
    refresh: () =>
      Promise.resolve([
        market([
          view.calls.at(-1)?.action === "uninstall"
            ? installed({ layer: "local", toggleLocal: true })
            : both,
        ]),
      ]),
  });
  await view.press(right, " ", enter, down, down, down, enter, down, enter, right);

  // act
  const detail = await view.press(enter);

  // assert
  assert.match(
    detail,
    /Scope: +project \(Local\)[\s\S]*❯ Uninstall[\s\S]*⊘ fmt stays installed: uninstall it from Local too\.[\s\S]*Changes applied\. Reload now \^R/u,
  );
});

test("selects the Local declaration when both configurations declare an installation", async () => {
  // arrange
  const view = setup([market([installed({ layer: "both", scope: "user" })], { scope: "user" })]);

  // act
  const form = await view.press(right, enter, down, down, down, enter, right);
  const question = await view.press(down, enter);

  // assert
  assert.match(form, /❯ Configuration: \( \) Base {2}\(x\) Local/u);
  assert.match(question, /User \/ Local · fmt[\s\S]*Will retain:\nfmt@tools/u);
});

test("confirms that removing Base retains the Local declaration and data", async () => {
  // arrange
  const view = setup([market([installed({ layer: "both" })])]);

  // act
  const question = await view.press(right, enter, down, down, down, enter, down, enter);
  await view.press(right, enter);

  // assert
  assert.match(question, /Project \/ Base · fmt[\s\S]*Will retain:/u);
  const [, , removal] = view.calls;
  assert.ok(removal?.plugin !== undefined);
  assert.deepStrictEqual(removal.expectedRemoval, {
    marketplace: "tools",
    plugin: "fmt",
    scope: "project",
    local: false,
    declared: true,
    retainedBy: "local",
    keepData: true,
    prune: false,
    pruned: [],
  });
});

test("confirms only the displayed Local removal during repeated Enter", async () => {
  // arrange
  const pending = delayedCommand();
  const view = setup([market([installed({ layer: "both" })])], {
    perform: ({ action }) => (action === "info" ? Promise.resolve(outcome()) : pending.promise),
    refresh: () => Promise.resolve([market([installed()])]),
  });
  const question = await view.press(right, enter, down, down, down, enter, right, down, enter);

  // act
  view.key(right);
  view.key(enter);
  view.key(enter);
  pending.resolve(outcome({ success: false, text: "Uninstall preview changed.", reload: false }));
  await setImmediate();
  const after = view.screen();
  const retry = await view.press(enter, enter, enter);

  // assert
  assert.match(question, /Project \/ Local · fmt[\s\S]*Will retain:/u);
  assert.deepStrictEqual(view.calls.slice(2), [
    {
      action: "uninstall",
      plugin: "fmt",
      marketplace: "tools",
      scope: "project",
      local: true,
      expectedRemoval: {
        plugin: "fmt",
        marketplace: "tools",
        scope: "project",
        local: true,
        declared: true,
        retainedBy: "base",
        keepData: true,
        prune: false,
        pruned: [],
      },
    },
    { action: "info", plugin: "fmt", marketplace: "tools", scope: "project" },
  ]);
  assert.match(after, /Uninstall preview changed/u);
  assert.match(retry, /❯ \[ \] Keep data\n\[x\] Prune unused dependencies\nUninstall/u);
});

test("scrolls the removal warning while Cancel remains selected", async () => {
  // arrange
  const name = "formatter-for-project-configuration-files-v1";
  const view = setup([market([installed({ name })])], {
    perform: () =>
      Promise.resolve(outcome({ info: { name, status: "available", componentsResolved: false } })),
  });
  view.terminal.columns = 60;
  view.terminal.rows = 20;

  // act
  const first = await view.press(right, enter, down, down, down, enter, end, enter);
  const last = await view.press(end);

  // assert
  assert.match(first, /1\u201310 of 12/u);
  assert.match(last, /Reload after removal[\s\S]*Cancel {4}Uninstall/u);
});

test("names the only plugin and shows the complete source in Info", async () => {
  // arrange
  const source = "/catalog/" + "a".repeat(86);
  const view = setup([market([plugin()], { autoupdateIn: { base: true }, source })]);

  // act
  const details = await view.press(right, right, enter);
  const info = await view.press(down, enter);

  // assert
  assert.match(
    details,
    /Available: +1 plugin\nInstalled: +none\nAutoupdate: +on\n❯ Browse plugins \(1\)\nInfo/u,
  );
  assert.ok(info.includes("tools [project]"));
  assert.ok(info.replaceAll("\n", "").includes(source));
});

test("TUI-S61: a long result stays under the page of the refreshed plugin", async () => {
  // arrange
  const notes = Array.from({ length: 40 }, (_, i) => "Skipped dependency-" + String(i));
  const view = setup(undefined, {
    perform: () => Promise.resolve(outcome({ notes, reload: false })),
    refresh: () => Promise.resolve([market([installed({ status: "disabled" })])]),
  });

  // act
  const wide = stripVTControlCharacters(await view.press(enter, enter, enter));
  Object.assign(view.terminal, { columns: 60, rows: 20 });
  const narrow = stripVTControlCharacters(view.screen());
  const info = await view.press(enter);

  // assert
  assert.match(
    wide,
    /◍ disabled[\s\S]*❯ Info\n✓ See Messages\. Installed fmt\. [^\n]+\n[^\n]+…\n↑/u,
  );
  assert.match(
    narrow,
    /◍ disabled[\s\S]*❯ Info\n✓ See Messages\. Installed fmt\. [^\n]+\n[^\n]+…\n↑/u,
  );
  assert.ok(narrow.split("\n").every((line) => visibleWidth(line) < 60));
  assert.match(info, /‹ Info[\s\S]*Status: disabled/u);
  assert.doesNotMatch(info, /Installed fmt/u);
  assert.deepStrictEqual(
    view.calls.map((call) => call.action),
    ["info", "info", "install", "info"],
  );
});

test("TUI-S61: a long refusal keeps its mark and the page of the plugin", async () => {
  // arrange
  const text = "Refused. " + "details ".repeat(80) + "Try again.";
  const view = setup(undefined, {
    perform: ({ action }) =>
      Promise.resolve(
        action === "install" ? outcome({ success: false, text, reload: false }) : outcome(),
      ),
  });

  // act
  const refusal = stripVTControlCharacters(await view.press(enter, enter, enter));

  // assert
  assert.match(refusal, /❯ Install\nInfo\n⊘ See Messages\. Refused\. [^\n]+\n[^\n]+…\n/u);
  assert.deepStrictEqual(view.session.messages[0]?.lines, [text]);
});

test("wraps a long result without repeating the success mark", async () => {
  // arrange
  const note = "This plugin needs another step before you can use it.";
  const view = setup(undefined, {
    perform: () => Promise.resolve(outcome({ notes: [note] })),
  });
  view.terminal.columns = 60;

  // act
  const lines = await view.press(enter, enter, enter);

  // assert
  assert.ok(lines.includes("✓ Installed fmt. " + note.replace(" you", "\nyou")));
});

const tab = "\t";
const shiftTab = "\x1b[Z";
const names = (...plugins: string[]) => market(plugins.map((name) => plugin({ name })));

const answer = ({ plugin: name = "" }: Performed) =>
  Promise.resolve(
    outcome({ info: { name, status: "available", componentsResolved: true, components: {} } }),
  );
const mixed = (offers: string[], held: string[]) => [
  market([...offers.map((name) => plugin({ name })), ...held.map((name) => installed({ name }))]),
];

function fieldRow(screen: string): string | undefined {
  return screen.split("\n").find((line) => /^(?:❯ )?⌕ /u.test(line));
}

function focusedRow(screen: string): string | undefined {
  return screen.split("\n").find((line) => line.startsWith("❯ "));
}

test("PBC-04: an unreadable catalog keeps its warning while a search is active", () => {
  // arrange
  const view = setup([
    names("app", "lint"),
    market([], { name: "broken", scope: "user", pluginCount: undefined }),
  ]);

  // act
  for (const input of "lint") {
    view.key(input);
  }

  // assert
  const screen = view.key(enter);
  assert.match(screen, /❯ ○ lint \(available\)/u);
  assert.doesNotMatch(screen, /○ app/u);
  assert.match(screen, /⊘ Cannot read broken \[user\]\./u);
});

test("TUI-S42: a search and two Enters without a frame between them open the best match", () => {
  // arrange
  const view = setup([
    market([
      plugin({ name: "aaa", description: "Works with app." }),
      plugin({ name: "app" }),
      plugin({ name: "lint" }),
    ]),
  ]);
  view.screen();
  const frames = view.frames();

  // act
  for (const input of ["a", "p", "p", enter, enter]) {
    view.browser.handleInput(input);
  }

  // assert
  assert.equal(view.frames(), frames + 5);
  assert.deepStrictEqual(
    view.calls.map(({ action, plugin: name }) => [action, name]),
    [["info", "app"]],
  );
});

test("TUI-S34: text on a list replaces the search, and Space starts none", () => {
  // arrange
  const view = setup([names("app", "lint")]);

  // act
  const ignored = [" ", "\x1b[1~"].map((input) => fieldRow(view.key(input)));
  view.key("l");
  const committed = view.key(enter);
  const replaced = view.key("p");
  view.key(enter);
  const slash = view.key("/");
  const text = view.key("/");

  // assert
  assert.deepStrictEqual(ignored, Array(2).fill("⌕ Search plugins…"));
  assert.equal(fieldRow(committed), "⌕ l");
  assert.equal(focusedRow(committed), "❯ ○ lint (available)  @tools  [project]");
  assert.equal(focusedRow(replaced), "❯ ⌕ p");
  assert.match(replaced, /1\u20131 of 1/u);
  assert.equal(focusedRow(slash), "❯ ⌕ Search plugins…");
  assert.match(slash, /1\u20132 of 2/u);
  assert.equal(focusedRow(text), "❯ ⌕ /");
});

test("TUI-S92: every field of one open browser restores its cuts, and a list does not", () => {
  // arrange
  const markets = mixed(["lint"], ["app"]);
  const view = setup(markets);
  const other = setup(markets);
  const hint = (screen: string) => screen.split("\n").at(-1);
  for (const input of "app") {
    view.key(input);
  }

  // act
  const cut = view.key(cutToStart);
  const list = view.key("\t");
  const onList = view.key(restore);
  const slash = view.key("/");
  const restored = view.key(restore);
  other.key("/");
  const elsewhere = other.key(restore);

  // assert
  assert.equal(focusedRow(cut), "❯ ⌕ Search plugins…");
  assert.equal(hint(cut), "Ctrl+Y paste deleted text · Esc results");
  assert.equal(hint(list), "← → tabs · Esc close · ? help");
  assert.equal(onList, list);
  assert.equal(focusedRow(slash), "❯ ⌕ Search installed plugins…");
  assert.equal(focusedRow(restored), "❯ ⌕ app");
  assert.match(restored, /● app [\s\S]*1\u20131 of 1/u);
  assert.equal(focusedRow(elsewhere), "❯ ⌕ Search plugins…");
  assert.equal(hint(elsewhere), "Esc results");
});

test("TUI-S111: a paste starts a search or joins it at the caret, and submits nothing", () => {
  // arrange
  const view = setup([names("app", "lint")]);
  const paste = (text: string) => view.key("\x1b[200~" + text + "\x1b[201~");
  view.key("l");
  const list = view.key(enter);

  // act
  const refused = ["\r\n", "app\x07", "app\rlint", "\x1b[2J"].map(paste);
  const started = paste("app\r\n");
  view.key("\x1b[1~");
  const joined = paste("li\r\r");
  const kept = [paste("\r\n"), paste("a\x1b[2J")];
  const drawn = paste("\u202e\u2028");

  // assert
  assert.deepStrictEqual(refused, Array(4).fill(list));
  assert.equal(focusedRow(started), "❯ ⌕ app");
  assert.match(started, /1\u20131 of 1/u);
  assert.equal(focusedRow(joined), "❯ ⌕ liapp");
  assert.match(joined, /No plugins match \u201cliapp\u201d/u);
  assert.deepStrictEqual(kept, [joined, joined]);
  assert.equal(focusedRow(drawn), "❯ ⌕ li  app");
  assert.match(drawn, /No plugins match \u201cli {2}app\u201d/u);
  assert.deepStrictEqual(view.calls, []);
});

test("starts a search with a character that has no key name", () => {
  // arrange
  const view = setup([market([plugin({ name: "app", description: "東京" }), plugin()])]);

  // act
  const found = view.key("東");

  // assert
  assert.equal(focusedRow(found), "❯ ⌕ 東");
  assert.match(found, /○ app [\s\S]*1\u20131 of 1/u);
});

for (const { title, row, held, keys, calls } of [
  { title: "a page reads", row: "Working…", held: "info", keys: [enter], calls: ["info"] },
  {
    title: "the form of an operation shows",
    row: "Installing app…",
    held: "install",
    keys: [enter, enter, enter],
    calls: ["info", "info", "install", "info"],
  },
] as const) {
  test("drops text typed while " + title, async () => {
    // arrange
    const pending = delayedCommand();
    const view = setup(mixed(["app", "lint"], []), {
      perform: (selection) => (selection.action === held ? pending.promise : answer(selection)),
    });
    await view.press(...keys);
    const waiting = view.screen();

    // act
    const typed = view.key("l");
    pending.resolve(await answer({ ...plugin(), plugin: "app", action: held }));
    await setImmediate();
    const list = await view.press(escape);

    // assert
    assert.deepStrictEqual(
      view.calls.map(({ action }) => action),
      calls,
    );
    assert.ok(waiting.includes("\n" + row + "\n"), waiting);
    assert.equal(typed, waiting);
    assert.equal(fieldRow(list), "⌕ Search plugins…");
    assert.match(list, /1\u20132 of 2/u);
  });
}

test("TUI-S23: Escape clears the text, leaves the field, clears the search and then closes", () => {
  // arrange
  const view = setup([names("app", "fmt", "lib", "lint")]);
  const typed = Array.from("li")
    .map((input) => view.key(input))
    .at(-1);

  // act
  const cleared = view.key(escape);
  const left = view.key(escape);
  const [, , , onLint] = ["l", "i", enter, down].map((input) => view.key(input));
  const unsearched = view.key(escape);
  const exitsBefore = view.exits();
  view.key(escape);

  // assert
  assert.match(String(typed), /1\u20132 of 2/u);
  assert.equal(focusedRow(cleared), "❯ ⌕ Search plugins…");
  assert.match(cleared, /1\u20134 of 4/u);
  assert.equal(focusedRow(left), "❯ ○ app (available)  @tools  [project]");
  assert.equal(focusedRow(String(onLint)), "❯ ○ lint (available)  @tools  [project]");
  assert.equal(focusedRow(unsearched), "❯ ○ lint (available)  @tools  [project]");
  assert.equal(fieldRow(unsearched), "⌕ Search plugins…");
  assert.equal(exitsBefore, 0);
  assert.equal(view.exits(), 1);
});

test("Up from the first row returns to the search text", () => {
  // arrange
  const view = setup([names("app", "lint")]);
  view.key("p");
  view.key(enter);

  // act
  const field = view.key(up);
  const still = view.key(up);
  const extended = view.key("x");

  // assert
  assert.equal(focusedRow(field), "❯ ⌕ p");
  assert.equal(still, field);
  assert.equal(focusedRow(extended), "❯ ⌕ px");
});

test("TUI-S47: tab keys switch root tabs from a list and from an empty field only", () => {
  // arrange
  const view = setup([market([plugin({ name: "app" }), installed({ name: "lint" })])]);
  const fields = (...inputs: string[]) => inputs.map((input) => fieldRow(view.key(input)));

  // act
  const fromList = fields(tab, tab, tab, tab, tab, tab, shiftTab, shiftTab, shiftTab, shiftTab);
  const fromField = fields("/", shiftTab, "/", left, "/", right);
  const withText = fields("a", "p", left, tab, shiftTab, right, "p");

  // assert
  assert.deepStrictEqual(fromList, [
    "⌕ Search installed plugins…",
    "⌕ Search marketplaces…",
    undefined,
    undefined,
    undefined,
    "⌕ Search plugins…",
    undefined,
    undefined,
    undefined,
    "⌕ Search marketplaces…",
  ]);
  assert.deepStrictEqual(fromField, [
    "❯ ⌕ Search marketplaces…",
    "⌕ Search installed plugins…",
    "❯ ⌕ Search installed plugins…",
    "⌕ Search plugins…",
    "❯ ⌕ Search plugins…",
    "⌕ Search installed plugins…",
  ]);
  assert.deepStrictEqual(withText, [
    "❯ ⌕ a",
    "❯ ⌕ ap",
    "❯ ⌕ ap",
    "❯ ⌕ ap",
    "❯ ⌕ ap",
    "❯ ⌕ ap",
    "❯ ⌕ app",
  ]);
});

test("the tab keys change nothing in a catalog or its empty field", async () => {
  // arrange
  const view = setup([market([installed()])]);
  await view.press(right, right, enter, enter);
  const catalog = view.screen();

  // act
  const unchanged = [tab, shiftTab, left, right].map((input) => view.key(input));
  view.key("/");
  const field = view.key(tab);

  // assert
  assert.deepStrictEqual(unchanged, Array(4).fill(catalog));
  assert.equal(focusedRow(field), "❯ ⌕ Search plugins…");
});

for (const { title, action, before, after, inputs, keys, focused } of [
  {
    title: "a disable marks the changed plugin",
    action: "disable",
    before: mixed([], ["lib-a", "lib-b", "lib-c", "zoo"]),
    after: mixed([], ["aaa", "lib-0", "lib-a", "lib-b", "lib-c"]),
    inputs: [right],
    keys: [" "],
    focused: "● lib-b (installed)  @tools  [project]",
  },
  {
    title: "an uninstall marks the row in its place",
    action: "uninstall",
    before: mixed([], ["lib-a", "lib-b", "lib-c", "zoo"]),
    after: mixed(["lib-b"], ["lib-a", "lib-c", "zoo"]),
    inputs: [right],
    keys: [enter, down, down, down, enter, end, enter, right, enter],
    focused: "● lib-c (installed)  @tools  [project]",
  },
  {
    title: "an install marks the row in its place",
    action: "install",
    before: mixed(["lib-a", "lib-b", "lib-c", "zoo"], []),
    after: mixed(["lib-a", "lib-c", "zoo"], ["lib-b"]),
    inputs: [],
    keys: [enter, enter, enter, escape],
    focused: "○ lib-c (available)  @tools  [project]",
  },
  {
    title: "an install in a catalog marks the changed plugin",
    action: "install",
    before: mixed(["lib-a", "lib-b", "lib-c", "zoo"], []),
    after: mixed(["lib-a", "lib-c", "zoo"], ["lib-b"]),
    inputs: [right, right, enter, enter],
    keys: [enter, enter, enter, escape],
    focused: "● lib-b (installed)  [project]",
  },
] as const) {
  test("with a search, " + title, async () => {
    // arrange
    const view = setup(before, { perform: answer, refresh: () => Promise.resolve(after) });
    await view.press(...inputs, ...Array.from("lib"), enter, down);

    // act
    const list = await view.press(...keys);

    // assert
    assert.deepStrictEqual(
      view.calls.filter((call) => call.action !== "info").map((c) => [c.action, c.plugin]),
      [[action, "lib-b"]],
    );
    assert.equal(fieldRow(list), "⌕ lib");
    assert.equal(focusedRow(list), "❯ " + focused);
    assert.doesNotMatch(list, /zoo|aaa/u);
  });
}

test("TUI-S113: the search of a tab goes with its last record", async () => {
  // arrange
  const states = [mixed(["app"], []), mixed([], ["app"])];
  const view = setup(mixed([], ["app"]), {
    perform: answer,
    refresh: () => Promise.resolve(states.shift() ?? []),
  });
  await view.press(right, ...Array.from("app"), enter);

  // act
  const removed = await view.press(enter, down, down, down, enter, end, enter, right, enter);
  await view.press(left, enter, enter, enter);
  const again = await view.press(escape, right);

  // assert
  assert.equal(fieldRow(removed), undefined);
  assert.match(removed, /No plugins installed\. Install one from Browse\./u);
  assert.equal(fieldRow(again), "⌕ Search installed plugins…");
  assert.equal(focusedRow(again), "❯ ● app (installed)  @tools  [project]");
});

test("the search of a catalog goes with its last plugin", async () => {
  // arrange
  const view = setup(mixed([], ["app"]), {
    perform: answer,
    refresh: () => Promise.resolve([market([])]),
  });
  await view.press(right, right, enter, enter, ...Array.from("app"), enter);

  // act
  const removed = await view.press(enter, down, down, down, enter, end, enter, right, enter);

  // assert
  assert.equal(fieldRow(removed), undefined);
  assert.match(removed, /No plugins in this marketplace\./u);
});

test("keeps the text, the caret and the row through a frame that is too small", () => {
  // arrange
  const view = setup([names("app", "lib", "lint")]);
  for (const input of ["l", "i", enter, down]) {
    view.key(input);
  }

  const committed = view.screen();

  // act
  view.terminal.columns = 59;
  view.key("x");
  view.terminal.columns = 100;
  const restored = view.screen();
  view.key(up);
  view.key(up);
  view.key(left);
  view.terminal.rows = 19;
  view.key("x");
  view.terminal.rows = 32;
  const typed = view.key("b");

  // assert
  assert.equal(restored, committed);
  assert.equal(fieldRow(typed), "❯ ⌕ lbi");
});

test("ignores a key release in the field and on a list", () => {
  // arrange
  const view = setup([names("app")]);
  const release = "\x1b[97;1:3u";
  const list = view.screen();

  // act
  const onList = view.key(release);
  const field = view.key("p");
  const inField = view.key(release);

  // assert
  assert.equal(onList, list);
  assert.equal(inField, field);
});

for (const { columns, hints } of [
  {
    columns: 100,
    hints: [
      "↑ ↓ navigate · Space select · Enter details · type to search | ← → tabs · Esc close · ? help",
      "Type to search · ← → tabs · ↓ / Enter results | Esc results",
      "Type to search · ← → caret · ↓ / Enter results | Esc clear",
      "Type to search · ← → caret | Esc clear",
      "type to search | ← → tabs · Esc clear search · ? help",
    ],
  },
  {
    columns: 60,
    hints: [
      "↑↓ move · Space select · Enter open · type to search | ←→ tabs · Esc close · ? help",
      "Type to search · ←→ tabs · ↓ / Enter results | Esc results",
      "Type to search · ← → caret · ↓ / Enter results | Esc clear",
      "Type to search · ← → caret | Esc clear",
      "type to search | ←→ tabs · Esc clear · ? help",
    ],
  },
]) {
  test("names the keys of a list and its field at " + String(columns) + " columns", () => {
    // arrange
    const view = setup([names("app")]);
    view.terminal.columns = columns;
    const hint = (screen: string) => screen.split("\n").slice(-2).join(" | ");

    // act
    const shown = [view.screen(), ...["/", "a", "z", enter].map((input) => view.key(input))];

    // assert
    assert.deepStrictEqual(shown.map(hint), hints);
  });
}

test("names the keys of a catalog field without the tabs", async () => {
  // arrange
  const view = setup([names("app")]);
  await view.press(right, right, enter, enter);
  const hint = (screen: string) => screen.split("\n").slice(-2);

  // act
  const field = view.key("/");
  view.key("z");
  const empty = view.key(enter);

  // assert
  assert.deepStrictEqual(hint(field), ["Type to search · ↓ / Enter results", "Esc results"]);
  assert.deepStrictEqual(hint(empty), ["type to search", "Esc clear search · ? help"]);
});

test("wraps the sentence of a long search and drops its control characters", () => {
  // arrange
  const view = setup([names("app")]);
  view.terminal.columns = 60;
  view.terminal.rows = 20;
  const query = "x".repeat(30) + "\u202e " + "y".repeat(30);

  // act
  const empty = Array.from(query)
    .map((input) => view.key(input))
    .at(-1);

  // assert
  assert.ok(
    String(empty).includes(
      "No plugins match \u201c" +
        "x".repeat(30) +
        "\n" +
        "y".repeat(30) +
        "\u201d. Esc clears the\nsearch.",
    ),
    empty,
  );
});

for (const { title, keys, shown, hint } of [
  { title: "Browse", keys: [], shown: "No plugins match \u201cword-001", hint: "" },
  {
    title: "Installed",
    keys: [right],
    shown: "No installed plugins match \u201cword-001",
    hint: "",
  },
  {
    title: "Marketplaces",
    keys: [right, right],
    shown: "No marketplaces match \u201cword-001",
    hint: "",
  },
  {
    title: "a catalog",
    keys: [right, right, enter, enter],
    shown: "No plugins match \u201cword-001",
    hint: "",
  },
  // The sentence does not fit below the choices, so it is out of view.
  { title: "Filters", keys: [filtersKey], shown: "1\u20137 of 8", hint: " · ↓ / Enter filters" },
]) {
  test("PBN-08: a search of many rows keeps the hints at the end of " + title, () => {
    // arrange
    const view = setup([market([plugin({ name: "lint" }), installed()])]);
    view.terminal.columns = 60;
    view.terminal.rows = 20;
    for (const input of keys) {
      view.key(input);
    }

    const words = Array.from({ length: 80 }, (_, i) => "word-" + String(i + 1).padStart(3, "0"));

    // act
    const found = view.key("\x1b[200~" + words.join(" ") + "\x1b[201~");

    // assert
    assert.ok(found.includes(shown), found);
    assert.ok(found.endsWith("\nType to search · ← → caret" + hint + "\nEsc clear"), found);
    assert.equal(view.browser.render(60).length, 20);
  });
}

test("draws the scrollbar at one column from the first to the last row", () => {
  // arrange
  const view = setup([
    market(Array.from({ length: 40 }, (_, i) => plugin({ name: "p" + String(i) }))),
  ]);
  const bar = () =>
    view.browser
      .render(100)
      .map((line) => line.slice(96, 97))
      .join("")
      .replace(/[^↑┃│↓]/gu, "");

  // act
  const first = bar();
  view.key(end);
  const last = bar();
  view.key("p");
  view.key("3");
  view.key("9");
  const found = bar();

  // assert
  assert.match(first, /^↑┃+│+↓$/u);
  assert.match(last, /^↑│+┃+↓$/u);
  assert.equal(last.length, first.length);
  assert.equal(first.length % 2, 0);
  assert.equal(found, "");
});

test("draws the whole scrollbar when a two-row plugin leaves a row empty", () => {
  // arrange
  const short = plugin({ name: "a", description: undefined });
  const tall = Array.from({ length: 40 }, (_, i) => plugin({ name: "p" + String(i) }));
  const view = setup([market([short, ...tall])]);

  // act
  const bars = [31, 32].map((rows) => {
    view.terminal.rows = rows;
    return view.browser
      .render(100)
      .map((line) => line.slice(96, 97))
      .join("")
      .replace(/[^↑┃│↓]/gu, "");
  });

  // assert
  assert.deepStrictEqual(
    bars.map((bar) => /^↑┃+│+↓$/u.test(bar)),
    [true, true],
  );
  assert.equal(Number(bars[1]?.length) - Number(bars[0]?.length), 1);
});

test("an empty field over a list with nothing to install leads back to the list", () => {
  // arrange
  const view = setup([market([installed()])]);

  // act
  const field = view.key("/");
  const list = view.key(escape);

  // assert
  assert.match(
    field,
    /❯ ⌕ Search plugins…\nNo plugins to install\. Ctrl\+F shows installed and unavailable plugins\./u,
  );
  assert.match(field, /Type to search · ← → tabs\nEsc back$/u);
  assert.equal(fieldRow(list), "⌕ Search plugins…");
  assert.equal(view.exits(), 0);
});

for (const { size, count } of [
  { size: "one hit", count: () => 1 },
  { size: "one full page", count: (page: number) => page },
  { size: "one hit more than a page", count: (page: number) => page + 1 },
  { size: "2,000 hits", count: () => 2000 },
]) {
  test("the keys reach the first and the last of " + size, () => {
    // arrange
    const lists = (hits: number) => [
      market(
        [
          "zoo",
          ...Array.from({ length: hits }, (_, i) => "lib-" + String(i + 1).padStart(4, "0")),
        ].map((name) => plugin({ name, description: undefined })),
      ),
    ];
    const page = setup(lists(2000)).screen().match(/○ /gu)?.length ?? 0;
    const hits = count(page);
    const view = setup(lists(hits));
    for (const input of ["l", "i", "b", enter]) {
      view.key(input);
    }

    // act
    const last = view.key(end);
    const first = view.key(home);

    // assert
    assert.match(String(focusedRow(last)), new RegExp("lib-" + String(hits).padStart(4, "0")));
    assert.ok(last.includes("\u2013" + String(hits) + " of " + String(hits)), last);
    assert.match(String(focusedRow(first)), /lib-0001/u);
    assert.equal(/[│┃]/u.test(last), hits > page);
  });
}

/** Both scopes record `tools`, and each offers its own `fmt`. */
function bothScopes() {
  const user = { scope: "user" } as const;
  return [
    market([plugin({ name: "app" }), plugin()]),
    market([plugin(user), plugin({ ...user, name: "lint" })], user),
  ];
}

const scopeRow = (screen: string) => screen.split("\n").find((row) => row.startsWith("Scope ^S:"));

test("TUI-S32: Ctrl+S steps through the scopes and wraps, on a list and in a field", () => {
  // arrange
  const view = setup(bothScopes());
  const steps = () => [scopeKey, scopeKey, scopeKey].map((input) => view.key(input));

  // act
  const onList = steps();
  view.key("f");
  view.key("m");
  view.key(left);
  const inField = steps();
  const typed = view.key("x");

  // assert
  const expected = [
    "Scope ^S: ( ) All  (x) Project  ( ) User   Filters ^F   Bootstrap ^B",
    "Scope ^S: ( ) All  ( ) Project  (x) User   Filters ^F   Bootstrap ^B",
    "Scope ^S: (x) All  ( ) Project  ( ) User   Filters ^F   Bootstrap ^B",
  ];
  assert.deepStrictEqual(onList.map(scopeRow), expected);
  assert.deepStrictEqual(inField.map(scopeRow), expected);
  assert.deepStrictEqual(inField.map(fieldRow), Array(3).fill("❯ ⌕ fm"));
  assert.equal(fieldRow(typed), "❯ ⌕ fxm");
});

test("PBN-05: a scope change moves the marker from a hidden record to the row in its place", () => {
  // arrange
  const view = setup(bothScopes());
  view.key(down);
  const onUser = view.key(down);

  // act
  const project = view.key(scopeKey);
  const user = view.key(scopeKey);

  // assert
  assert.equal(focusedRow(onUser), "❯ ○ fmt (available)  @tools  [user]");
  assert.equal(focusedRow(project), "❯ ○ fmt (available)  @tools  [project]");
  assert.match(project, /1\u20132 of 2/u);
  assert.equal(focusedRow(user), "❯ ○ lint (available)  @tools  [user]");
});

for (const { title, keys, scope } of [
  { title: "on a list", keys: [down, down, scopeKey, enter], scope: "project" },
  { title: "in a field", keys: ["f", "m", "t", scopeKey, scopeKey, enter, enter], scope: "user" },
] as const) {
  test("PBN-05: keys in one burst with Ctrl+S act on the shown record, " + title, async () => {
    // arrange
    const view = setup(bothScopes(), { perform: answer });
    view.screen();

    // act
    for (const input of keys) {
      view.browser.handleInput(input);
    }

    await setImmediate();

    // assert
    assert.deepStrictEqual(view.calls, [
      { action: "info", plugin: "fmt", marketplace: "tools", scope },
    ]);
  });
}

test("PBC-03: keys in one burst with Ctrl+F change the filters and not the list", () => {
  // arrange
  const view = setup([market([plugin(), installed({ name: "held" })])]);
  view.screen();

  // act
  for (const input of [filtersKey, " ", down, enter, escape]) {
    view.browser.handleInput(input);
  }

  const list = view.screen();

  // assert
  assert.deepStrictEqual(view.calls, []);
  assert.match(list, /Filters \(2\) \^F/u);
  assert.equal(focusedRow(list), "❯ ● held (installed)  @tools  [project]");
  assert.match(list, /1\u20131 of 1/u);
});

test("TUI-S40: a tab without records and a nested page have no controls and ignore their keys", async () => {
  // arrange
  const view = setup([names("app")]);
  const pages = [view.key(right)];
  pages.push(view.key(right));
  for (let depth = 0; depth < 2; depth++) {
    pages.push(await view.press(enter));
  }

  // act
  const changed = [scopeKey, filtersKey].map((input) => view.key(input));
  view.key(escape);
  view.key(escape);
  view.key(left);
  const onEmptyTab = [scopeKey, filtersKey].map((input) => view.key(input));

  // assert
  assert.deepStrictEqual(pages.map(scopeRow), [
    undefined,
    "Scope ^S: (x) All  ( ) Project  ( ) User   Add marketplace ^N   Actions ^A   Bootstrap ^B",
    undefined,
    undefined,
  ]);
  assert.deepStrictEqual(changed, [pages[3], pages[3]]);
  assert.deepStrictEqual(onEmptyTab, [pages[0], pages[0]]);
});

test("Ctrl+F moves the caret in a field that has no Filters control", () => {
  // arrange
  const view = setup([names("app")]);
  view.key(right);
  view.key(right);
  for (const input of ["a", "b", home]) {
    view.key(input);
  }

  // act
  view.key(filtersKey);
  const marketplaces = view.key("x");
  for (const input of [escape, escape, left, left]) {
    view.key(input);
  }

  const filters = view.key(filtersKey);
  for (const input of ["a", "b", home, filtersKey]) {
    view.key(input);
  }

  const checklist = view.key("x");

  // assert
  assert.equal(fieldRow(marketplaces), "❯ ⌕ axb");
  assert.equal(fieldRow(filters), "⌕ Search marketplaces…");
  assert.equal(fieldRow(checklist), "❯ ⌕ axb");
});

const scopeControl = "    Scope ^S: (x) All  ( ) Project  ( ) User";

for (const { columns, rows } of [
  { columns: 60, rows: [scopeControl, "    Filters (1) ^F   Bootstrap ^B"] },
  { columns: 61, rows: [scopeControl, "    Filters (1) ^F   Bootstrap ^B"] },
  { columns: 62, rows: [scopeControl + "   Filters (1) ^F", "    Bootstrap ^B"] },
  { columns: 80, rows: [scopeControl + "   Filters (1) ^F   Bootstrap ^B"] },
]) {
  test("PBN-08: a control that does not fit wraps whole at " + String(columns) + " columns", () => {
    // arrange
    const plugins = Array.from({ length: 8 }, (_, i) =>
      plugin({ name: "a" + String(i), description: undefined }),
    );
    const view = setup([market(plugins)]);
    view.terminal.columns = columns;
    view.terminal.rows = 20;

    // act
    for (const input of [filtersKey, " ", escape]) {
      view.key(input);
    }

    const lines = view.browser.render(columns);

    // assert
    assert.deepStrictEqual(lines.slice(3, 3 + rows.length), rows);
    assert.equal(lines[3 + rows.length], "    ⌕ Search plugins…");
    assert.equal(lines.filter((line) => /[❯ ] \[ \] ○ a\d/u.test(line)).length, 8);
    assert.equal(lines.length, 20);
  });
}

for (const { columns, hints } of [
  {
    columns: 80,
    hints: [
      "↑ ↓ navigate · Space toggle · type to search marketplaces | Esc back · ? help",
      "Type to search · ↓ / Enter filters | Esc results",
      "Type to search · ← → caret · ↓ / Enter filters | Esc clear",
      "Type to search · ← → caret · ↓ / Enter results | Esc clear",
      "↑ ↓ navigate · Space toggle · type to search marketplaces | Esc clear search · ? help",
      "↑ ↓ navigate · Enter select · type to search marketplaces | Esc clear search · ? help",
      "Ctrl+F filters | ← → tabs · Esc close · ? help",
      "Type to search · ← → caret | Esc clear",
      "Ctrl+F filters | ← → tabs · Esc clear search · ? help",
      "type to search | ← → tabs · Esc clear search · ? help",
    ],
  },
  {
    columns: 60,
    hints: [
      "↑↓ move · Space toggle · type to search | Esc back · ? help",
      "Type to search · ↓ / Enter filters | Esc results",
      "Type to search · ← → caret · ↓ / Enter filters | Esc clear",
      "Type to search · ← → caret · ↓ / Enter results | Esc clear",
      "↑↓ move · Space toggle · type to search | Esc clear · ? help",
      "↑↓ move · Enter select · type to search | Esc clear · ? help",
      "Ctrl+F filters | ←→ tabs · Esc close · ? help",
      "Type to search · ← → caret | Esc clear",
      "Ctrl+F filters | ←→ tabs · Esc clear · ? help",
      "type to search | ←→ tabs · Esc clear · ? help",
    ],
  },
]) {
  test(
    "names the keys of Filters and of an emptied Browse at " + String(columns) + " columns",
    () => {
      // arrange
      const view = setup([market([plugin({ name: "app" })])]);
      view.terminal.columns = columns;
      const hint = (screen: string) => screen.split("\n").slice(-2).join(" | ");
      const last = (...inputs: string[]) =>
        hint(String(inputs.map((input) => view.key(input)).at(-1)));

      // act
      const shown = [
        last(filtersKey),
        last("/"),
        last("z"),
        last(escape, "t"),
        last(enter),
        last(up),
        last(enter, escape, escape),
        last("a"),
        last(enter),
        last(filtersKey, end, " ", escape, "z", enter),
      ];

      // assert
      assert.deepStrictEqual(shown, hints);
    },
  );
}

test("Up from the first box returns to the search of the marketplaces", () => {
  // arrange
  const view = setup([market(), market([], { name: "more" })]);
  view.key(filtersKey);
  for (const input of ["m", "o", enter]) {
    view.key(input);
  }

  // act
  const box = focusedRow(view.screen());
  const steps = [home, up, up].map((input) => focusedRow(view.key(input)));

  // assert
  assert.equal(box, "❯ [x] more [project]");
  assert.deepStrictEqual(steps, ["❯ [ ] Installed", "❯ ⌕ mo", "❯ ⌕ mo"]);
});

test("clearing the search of Filters keeps the marker on its box", () => {
  // arrange
  const view = setup([market(), market([], { name: "more", source: "/more" })]);
  for (const input of [filtersKey, "t", enter]) {
    view.key(input);
  }

  // act
  const cleared = view.key(escape);

  // assert
  assert.equal(focusedRow(cleared), "❯ [x] tools [project]");
  assert.match(cleared, /\[x\] more \[project\]/u);
});

test("scrolls a long checklist and names its range", () => {
  // arrange
  const many = Array.from({ length: 20 }, (_, i) =>
    market([], { name: "m" + String(i + 1).padStart(2, "0") }),
  );
  const view = setup([market(), ...many]);
  view.terminal.columns = 60;
  view.terminal.rows = 20;

  // act
  const top = view.key(filtersKey);
  const bottom = view.key(end);
  const page = view.key(pageUp);
  const again = view.key(home);

  // assert
  assert.match(top, /Filters\n⌕ [^\n]+\nStatus +↑\n❯ \[ \] Installed +┃/u);
  assert.match(top, /1\u201311 of 30\n[^\n]+\nPgUp\/Dn · Esc back · \? help$/u);
  assert.match(bottom, /❯ \[x\] tools \[project\] +↓\n20\u201330 of 30/u);
  assert.match(String(focusedRow(page)), /^❯ \[x\] m10 \[project\]/u);
  assert.equal(again, top);
});

test("T-02-08: a marketplace name cannot copy a heading, a box or a bulk row", () => {
  // arrange
  const hostile = [
    "Status",
    "[x] Installed",
    "Select all marketplaces",
    "a\u001b[2J\nb\u202e",
    "z".repeat(80),
  ];
  const view = setup([market(), ...hostile.map((name) => market([], { name }))]);
  view.terminal.columns = 60;

  // act
  const rows = stripVTControlCharacters(view.key(filtersKey)).split("\n");
  view.key(end);
  view.key(up);
  const used = view.key(" ");
  const list = view.key(escape);

  // assert
  assert.deepStrictEqual(rows.slice(rows.indexOf("Marketplaces")).slice(0, 9), [
    "Marketplaces",
    "Select all marketplaces",
    "Clear marketplace selection",
    "[x] [x] Installed [project]",
    "[x] a [2J b [project]",
    "[x] Select all marketplaces [project]",
    "[x] Status [project]",
    "[x] tools [project]",
    "[x] " + "z".repeat(36) + "… [project]",
  ]);
  assert.equal(focusedRow(used), "❯ [ ] tools [project]");
  assert.match(list, /No plugins match the filters\. Ctrl\+F changes them\./u);
});

test("wraps the sentence of a long checklist search under its heading", () => {
  // arrange
  const view = setup();
  view.terminal.columns = 60;
  view.terminal.rows = 20;
  view.key(filtersKey);

  // act
  const found = view.key("\x1b[200~" + "x".repeat(40) + " " + "y".repeat(10) + "\x1b[201~");
  const list = view.key(enter);

  // assert
  assert.match(found, /yyyyyyyyyy\u201d\. Esc clears the[\s\S]*search\./u);
  assert.equal(focusedRow(list), "❯ [ ] Installed");
  assert.equal(view.browser.render(60).length, 20);
});

test("PBC-03: an emptied list gives the marker back to its plugin", () => {
  // arrange
  const view = setup([names("app", "fmt", "lib")]);
  view.key(down);
  const uncheck = [filtersKey, end, " ", escape];
  for (const input of uncheck) {
    view.key(input);
  }

  // act
  const empty = view.key(down);
  for (const input of uncheck) {
    view.key(input);
  }

  // assert
  assert.match(empty, /No plugins match the filters/u);
  assert.equal(focusedRow(empty), undefined);
  assert.equal(focusedRow(view.screen()), "❯ ○ fmt (available)  @tools  [project]");
});

for (const { status, title } of [
  { status: "installed", title: "● installed" },
  { status: "unavailable", title: "⊘ unavailable" },
] as const) {
  test(
    "a shown " + status + " plugin opens the same page from Browse as from its catalog",
    async () => {
      // arrange
      const held =
        status === "installed" ? installed({ name: "app" }) : plugin({ name: "app", status });
      const view = setup([market([held])], { perform: answer });
      for (const input of [filtersKey, " ", down, down, " ", escape]) {
        view.key(input);
      }

      // act
      const fromBrowse = await view.press(enter);
      await view.press(escape, right, right, enter, enter);
      const fromCatalog = await view.press(enter);

      // assert
      assert.ok(fromBrowse.includes(title), fromBrowse);
      assert.deepStrictEqual(fromBrowse.split("\n").slice(3), fromCatalog.split("\n").slice(3));
    },
  );
}

test("a marketplace that a refresh adds starts checked", async () => {
  // arrange
  const after = [
    names("app"),
    market([plugin({ name: "new", marketplace: "added" })], { name: "added" }),
  ];
  const view = setup([names("app")], { perform: answer, refresh: () => Promise.resolve(after) });
  for (const input of [filtersKey, end, " ", escape, right, right]) {
    view.key(input);
  }

  await view.press(enter, enter, enter, enter, enter);
  for (const input of [escape, escape, escape, left, left]) {
    view.key(input);
  }

  // act
  const list = view.screen();
  const filters = view.key(filtersKey);

  // assert
  assert.match(list, /❯ ○ new \(available\) {2}@added {2}\[project\]\n[^\n]+\n1\u20131 of 1/u);
  assert.match(filters, /\[x\] added \[project\]\n\[ \] tools \[project\]/u);
});

for (const { title, tab: keys } of [
  { title: "Browse", tab: [] },
  { title: "Marketplaces", tab: [right, right] },
]) {
  test("TUI-S27: " + title + " names a scope without a marketplace and its way out", () => {
    // arrange
    const view = setup([names("app")]);
    for (const input of keys) {
      view.key(input);
    }

    // act
    const [project, user] = [scopeKey, scopeKey].map((input) => view.key(input));

    // assert
    assert.match(String(project), /1\u20131 of 1/u);
    assert.match(String(user), /No marketplaces in User scope\. Ctrl\+S shows the other scope\./u);
    assert.equal(focusedRow(String(user)), undefined);
  });
}

type View = ReturnType<typeof setup>;
interface Cell {
  readonly x: number;
  readonly y: number;
}

function frameOf(view: View): string[] {
  return view.browser.render(view.terminal.columns).map(stripVTControlCharacters);
}

/** The first cell of a text that the frame shows once. A line break in it is the end of a row. */
function cellOf(view: View, text: string): Cell {
  const lines = frameOf(view).map((line) => line + "\n");
  const found = lines.flatMap((line, y) =>
    line.includes(text) ? [{ x: visibleWidth(line.slice(0, line.indexOf(text))), y }] : [],
  );
  assert.equal(found.length, 1, text + " in:\n" + lines.join(""));
  return found[0]!;
}

function point(view: View, type: TuiMouseEvent["type"], cell: Cell, more = {}) {
  const { columns: width, rows: height } = view.terminal;
  return view.browser.handleMouse({
    type,
    button: type === "wheel" || type === "move" ? "none" : "left",
    ...cell,
    screenX: cell.x,
    screenY: cell.y,
    width,
    height,
    shift: false,
    alt: false,
    ctrl: false,
    ...more,
  });
}

/** Sends what Pi sends for a click: a press, a release and the click it adds. */
function clickAt(view: View, cell: Cell): string {
  for (const type of ["press", "release", "click"] as const) {
    point(view, type, cell);
    frameOf(view);
  }

  return view.screen();
}

const click = (view: View, text: string) => clickAt(view, cellOf(view, text));

function wheel(view: View, delta: number): string {
  frameOf(view);
  point(view, "wheel", { x: 8, y: 9 }, { wheelDelta: delta });
  return view.screen();
}

/** The cells of the scrollbar, from the upper arrow to the lower one. */
function barOf(view: View) {
  const x = view.terminal.columns - 4;
  const rows = [...frameOf(view).entries()]
    .filter(([, line]) => /[↑┃│↓]$/u.test(line) && visibleWidth(line) === x + 1)
    .map(([y, line]) => ({ y, glyph: line.at(-1) }));
  return {
    glyphs: rows.map(({ glyph }) => glyph).join(""),
    at: (index: number): Cell => ({ x, y: rows.at(index)!.y }),
    thumb: (): Cell => ({ x, y: rows.find(({ glyph }) => glyph === "┃")!.y }),
  };
}

const rangeOf = (screen: string) => /(?:Info )?\d+\u2013\d+ of \d+/u.exec(screen)?.[0];
const numbered = (count: number) =>
  market(
    Array.from({ length: count }, (_, i) =>
      plugin({ name: "lib-" + String(i + 1).padStart(2, "0"), description: undefined }),
    ),
  );

/** A list of 40 plugins that shows 14 of them. */
function longList() {
  const view = setup([numbered(40)]);
  view.terminal.columns = 80;
  view.terminal.rows = 24;
  view.screen();
  return view;
}

async function openRoute(
  keys: readonly string[],
  columns = 100,
  perform: PluginBrowserOptions["perform"] = answer,
): Promise<View> {
  const lint = plugin({ name: "lint", fetchable: true });
  const markets = [market([plugin({ name: "app" }), lint, installed({ name: "held" })])];
  const view = setup(markets, { perform });
  view.terminal.columns = columns;
  await view.press(...keys);
  return view;
}

const toChoices = [right, enter, end, up, enter];
const toRemoval = [...toChoices, end, enter];
const toReinstall = [right, enter, down, down, enter];
// The last key clears the result, and the reload stays due.
const toReload = [enter, enter, enter, up];
// An installation leaves one message.
const toMessages = [enter, enter, enter, escape, right, right, right, right];
const toMessage = [...toMessages, enter];
/** The message of the failed fetch of "lint". */
const toRetry = [down, enter, down, enter, escape, right, right, right, right, enter];
const failedFetch = (selection: Performed) =>
  selection.action === "fetch"
    ? Promise.resolve(outcome({ success: false, failure: { reason: "lost", causes: [] } }))
    : answer(selection);
const toClearing = [...toMessages, clearKey];
const toMarket = [right, right, enter];
/** The list of the two checked plugins. */
const toSelected = [" ", down, " ", "i", up, enter];
const actionsKey = "\x01";
const toActions = [right, actionsKey];
const toFlips = [right, right, actionsKey, down, enter];
const toUpdate = [...toActions, enter];
const toScopes = [...toActions, down, enter];
const toPrune = [...toActions, end, enter];
const toReinstallAll = [...toActions, end, up, enter];
const toMarketMessage = [...toMarket, down, down, down, enter, escape, right, right, enter];

const addKey = "\x0e";
const toAdd = [right, right, addKey, "a"];

// Each control with the way to its page, and the keys that do what a click on it does.
const pointerTargets = [
  { title: "tab", text: " Marketplaces ", route: [], keys: [right, right] },
  { title: "arrow to the previous tab", text: "‹ ", route: [], columns: 60, keys: [left] },
  { title: "arrow to the next tab", text: " ›", route: [], columns: 60, keys: [right] },
  { title: "scope option", text: "( ) User", route: [], keys: [scopeKey, scopeKey] },
  { title: "Filters control", text: "Filters ^F", route: [], keys: [filtersKey] },
  { title: "Bootstrap control", text: "Bootstrap ^B", route: [], keys: [bootstrapKey] },
  {
    title: "Bootstrap control beside an open field",
    text: "Bootstrap ^B",
    route: [right, right, "t"],
    keys: [bootstrapKey],
  },
  { title: "marked Bootstrap row", text: "❯ Bootstrap", route: [bootstrapKey], keys: [enter] },
  {
    title: "Actions on the Marketplaces tab",
    text: "Actions ^A",
    route: [right, right],
    keys: [actionsKey],
  },
  {
    title: "Actions beside the marketplace search",
    text: "Actions ^A",
    route: [right, right, "t"],
    keys: [down, actionsKey],
  },
  {
    title: "marked Autoupdate action",
    text: "❯ Autoupdate",
    route: [right, right, actionsKey, down],
    keys: [enter],
  },
  {
    title: "All scopes option",
    text: "( ) All",
    route: [...toFlips, enter],
    keys: [enter, enter],
    columns: 60,
  },
  { title: "Project scope option", text: "Project", route: toFlips, keys: [enter], columns: 60 },
  { title: "User scope option", text: "User", route: toFlips, keys: [enter, enter], columns: 60 },
  {
    title: "Local only option for marketplace declarations",
    text: "Local only",
    route: toFlips,
    keys: [down, enter],
  },
  {
    title: "marked bulk switch",
    text: "❯ Enable autoupdate (1)",
    route: [...toFlips, end],
    keys: [enter],
  },
  {
    title: "the update scopes",
    text: "Update marketplaces",
    route: [right, right, actionsKey],
    keys: [enter],
  },
  {
    title: "Add marketplace control",
    text: "Add marketplace ^N",
    route: [right, right],
    keys: [addKey],
  },
  {
    title: "Add marketplace control beside an open field",
    text: "Add marketplace ^N",
    route: [right, right, "t"],
    keys: [addKey],
  },
  { title: "source", text: "Source", route: [...toAdd, down], keys: [up] },
  { title: "scope of an Add", text: "( ) Project", route: toAdd, keys: [down, left] },
  {
    title: "configuration of an Add",
    text: "( ) Local",
    route: toAdd,
    keys: [down, down, right],
  },
  { title: "last row of an Add", text: "  Add marketplace", route: toAdd, keys: [down, end] },
  {
    title: "marked last row of an Add",
    text: "❯ Add marketplace",
    route: [...toAdd, down, end],
    keys: [enter],
  },
  { title: "search field", text: "⌕", route: ["a", enter], keys: [up] },
  { title: "plugin row", text: "lint", route: [], keys: [down] },
  { title: "marked plugin row", text: "app", route: [], keys: [enter] },
  { title: "box of a plugin", text: "[ ] ○ lint", route: [], keys: [down, " "] },
  { title: "box of a checked plugin", text: "[x]", route: [" "], keys: [" "] },
  {
    title: "plugin row beside its box",
    text: "○ lint",
    route: [right, right, enter, enter],
    keys: [down, down],
  },
  {
    title: "box in the catalog of a marketplace",
    text: "[ ] ○ lint",
    route: [right, right, enter, enter],
    keys: [down, down, " "],
  },
  { title: "page title", text: "‹ app", route: [enter], keys: [escape] },
  { title: "marked menu row", text: "❯ Install", route: [enter], keys: [enter] },
  { title: "menu row", text: "Info", route: [enter], keys: [down] },
  { title: "Fetch row", text: "Fetch", route: [down, enter], keys: [down] },
  { title: "marked Fetch row", text: "❯ Fetch", route: [down, enter, down], keys: [enter] },
  { title: "Actions control", text: "Actions ^A", route: [right], keys: [actionsKey] },
  { title: "marked action of Installed", text: "❯ Update", route: toActions, keys: [enter] },
  { title: "action of Installed", text: "Fetch plugins", route: toActions, keys: [down] },
  { title: "Reinstall plugins row", text: "Reinstall plugins", route: toActions, keys: [end, up] },
  {
    title: "marked autoupdate row of a marketplace",
    text: "❯ Enable autoupdate",
    route: [...toMarket, end, up],
    keys: [enter],
  },
  {
    title: "marked Reinstall plugins row of a marketplace",
    text: "❯ Reinstall plugins",
    route: [...toMarket, end, up, up],
    keys: [enter],
  },
  { title: "scope of a reinstall", text: "User\n", route: toReinstallAll, keys: [up, up] },
  { title: "marked box of a reinstall", text: "[ ] Keep data", route: toReinstallAll, keys: [" "] },
  { title: "Prune row", text: "Prune unused", route: toActions, keys: [end] },
  { title: "scope of a prune", text: "( ) User (all", route: toPrune, keys: [right] },
  { title: "box of a prune", text: "[ ] Dry run", route: toPrune, keys: [down, " "] },
  { title: "label of the box of a prune", text: "Dry run", route: toPrune, keys: [down] },
  { title: "last row of a prune", text: "  Prune", route: toPrune, keys: [end] },
  { title: "scope of an update", text: "User\n", route: toUpdate, keys: [down, down] },
  { title: "marked scope of an update", text: "❯ All", route: toUpdate, keys: [enter] },
  {
    title: "choice of the configurations",
    text: "( ) Local only",
    route: toUpdate,
    keys: [end, up, right],
  },
  {
    title: "box of an update of several plugins",
    text: "[ ] Partial",
    route: toUpdate,
    keys: [end, " "],
  },
  { title: "option of an update", text: "Partial", route: toUpdate, keys: [end] },
  { title: "scope of a fetch", text: "Project\n", route: toScopes, keys: [down] },
  { title: "marked scope of a fetch", text: "❯ All", route: toScopes, keys: [enter] },
  { title: "Remove marketplace row", text: "Remove marketplace", route: toMarket, keys: [end] },
  { title: "Update marketplace row", text: "Update marketplace", route: toMarket, keys: [down] },
  { title: "Fetch plugins row", text: "Fetch plugins", route: toMarket, keys: [down, down, down] },
  {
    title: "marked Fetch plugins row",
    text: "❯ Fetch plugins",
    route: [...toMarket, down, down, down],
    keys: [enter],
  },
  {
    title: "marketplace of a message",
    text: "❯ Open marketplace",
    route: toMarketMessage,
    keys: [enter],
  },
  { title: "form choice", text: "( ) Local", route: [enter, enter], keys: [home, right] },
  {
    title: "box of an option",
    text: "[ ] Partial",
    route: [enter, enter],
    keys: [home, down, " "],
  },
  { title: "option", text: "Partial", route: [enter, enter], keys: [home, down] },
  {
    title: "marked option",
    text: "❯ [ ] Partial",
    route: [enter, enter, up],
    keys: [" "],
  },
  { title: "Selected plugins row", text: "Selected plugins", route: [" ", "i"], keys: [up] },
  {
    title: "marked Selected plugins row",
    text: "❯ Selected plugins",
    route: [" ", "i", up],
    keys: [enter],
  },
  { title: "plugin of a batch", text: "lint", route: toSelected, keys: [down] },
  { title: "marked plugin of a batch", text: "❯ ○ app", route: toSelected, keys: [enter] },
  { title: "checkbox", text: "[ ] Unavailable", route: [filtersKey], keys: [down, down, " "] },
  { title: "checkbox label", text: "Unavailable", route: [filtersKey], keys: [down, down] },
  { title: "box of Keep data", text: "[ ] Keep data", route: toChoices, keys: [" "] },
  { title: "Prune option", text: "Prune unused", route: toChoices, keys: [down] },
  {
    title: "box of Keep data in a reinstall",
    text: "[ ] Keep data",
    route: toReinstall,
    keys: [" "],
  },
  {
    title: "marked Keep data of a reinstall",
    text: "Keep data",
    route: toReinstall,
    keys: [enter],
  },
  {
    title: "marked Reinstall on its form",
    text: "❯ Reinstall",
    route: [...toReinstall, end],
    keys: [enter],
  },
  { title: "Cancel button", text: "Cancel", route: toRemoval, keys: [enter] },
  { title: "Uninstall button", text: "Uninstall \n", route: toRemoval, keys: [right, enter] },
  {
    title: "marked item of Settings",
    text: "Reload now",
    route: [left, down, down, down],
    keys: [enter],
  },
  {
    title: "note of that item",
    text: "Reload Pi even",
    route: [left, down, down, down],
    keys: [enter],
  },
  {
    title: "number of messages in the compact strip",
    text: "Messages (1)",
    route: toReload,
    columns: 60,
    keys: [escape, right, right, right, right],
  },
  { title: "message row", text: "✓ Installed", route: toMessages, keys: [enter] },
  { title: "command of a message", text: "/claude:plugin", route: toMessages, keys: [enter] },
  { title: "marked action of a message", text: "❯ Open plugin", route: toMessage, keys: [enter] },
  { title: "action of a message", text: "Dismiss message", route: toMessage, keys: [down] },
  {
    title: "marked last action of a message",
    text: "Dismiss message",
    route: [...toMessage, down],
    keys: [enter],
  },
  { title: "Retry row", text: "Retry", route: toRetry, keys: [down], perform: failedFetch },
  {
    title: "marked Retry row",
    text: "❯ Retry",
    route: [...toRetry, down],
    keys: [enter],
    perform: failedFetch,
  },
  { title: "Clear control", text: "Clear messages ^L", route: toMessages, keys: [clearKey] },
  { title: "Cancel button before Clear", text: "Cancel", route: toClearing, keys: [enter] },
  { title: "Clear button", text: "Clear \n", route: toClearing, keys: [right, enter] },
  { title: "reload notice", text: reloadNotice, route: toReload, keys: [reloadKey] },
  {
    title: "reload notice at 60 columns",
    text: "now ^R",
    route: toReload,
    columns: 60,
    keys: [reloadKey],
  },
];

for (const { title, text, route, columns = 100, keys, perform } of pointerTargets) {
  test("TUI-S83: a click on a " + title + " does what its keys do", async () => {
    // arrange
    const clicked = await openRoute(route, columns, perform);
    const typed = await openRoute(route, columns, perform);
    const before = clicked.screen();

    // act
    click(clicked, text);
    await setImmediate();
    await typed.press(...keys);

    // assert
    assert.equal(clicked.screen(), typed.screen());
    assert.notEqual(clicked.screen(), before);
    assert.deepStrictEqual(clicked.calls, typed.calls);
  });

  for (const { name, cancel } of [
    {
      name: "a release beside it",
      cancel: (view: View, { y }: Cell) => point(view, "release", { x: 0, y }),
    },
    {
      name: "a drag",
      cancel: (view: View, { x, y }: Cell) => point(view, "drag", { x, y: y + 1 }),
    },
    {
      name: "a turn of the wheel",
      cancel: (view: View, cell: Cell) => point(view, "wheel", cell, { wheelDelta: 1 }),
    },
    {
      name: "a key",
      cancel: (view: View) => {
        view.browser.handleInput("\x1b[15~");
      },
    },
    {
      name: "a new size",
      cancel: (view: View) => {
        view.terminal.rows += 1;
        view.screen();
        view.terminal.rows -= 1;
        view.screen();
      },
    },
    {
      name: "a terminal that was too small for a moment",
      cancel: (view: View) => {
        const { columns: width } = view.terminal;
        view.terminal.columns = 59;
        view.screen();
        view.terminal.columns = width;
        view.screen();
      },
    },
  ]) {
    test("TUI-S81: " + name + " takes back a press on a " + title, async () => {
      // arrange
      const view = await openRoute(route, columns, perform);
      const cell = cellOf(view, text);
      const before = view.screen();
      const calls = view.calls.length;

      // act
      point(view, "press", cell);
      cancel(view, cell);
      view.screen();
      point(view, "release", cell);
      await setImmediate();

      // assert
      assert.equal(view.screen(), before);
      assert.equal(view.calls.length, calls);
    });
  }
}

for (const { title, keys, text, x } of [
  { title: "at the start of its row", keys: [enter], text: "Info", x: 2 },
  { title: "three spaces after the range", keys: [], text: "1\u20131 of 1   Changes", x: 13 },
]) {
  test("PBO-06: the whole reload notice is a target " + title, async () => {
    // arrange
    const cells = [x - 1, x, x + reloadNotice.length - 1, x + reloadNotice.length];

    // act
    const exits = [];
    for (const cell of cells) {
      const view = setup();
      view.session.changed();
      const screen = await view.press(...keys);
      assert.ok(screen.includes(text), screen);
      clickAt(view, { x: cell, y: cellOf(view, reloadNotice).y });
      exits.push([view.exits(), view.next()]);
    }

    // assert
    assert.deepStrictEqual(exits, [
      [0, undefined],
      [1, "reload"],
      [1, "reload"],
      [0, undefined],
    ]);
  });
}

test("PBO-06: the row of the reload notice takes no click before a change", () => {
  // arrange
  const view = setup();
  view.session.changed();
  const cell = cellOf(view, reloadNotice);
  const unchanged = setup();

  // act
  clickAt(unchanged, cell);

  // assert
  assert.equal(unchanged.exits(), 0);
});

test("PBO-06: a result of two rows does not move the target of the reload notice", async () => {
  // arrange
  const notes = ["requires pi-subagents. Install pi-subagents, then reload."];
  const view = setup(undefined, { perform: () => Promise.resolve(outcome({ notes })) });
  view.terminal.columns = 60;
  const result = await view.press(enter, enter, enter);

  // act
  click(view, reloadNotice);

  // assert
  assert.match(result, /✓ [^\n]+\n[^\n]+\nChanges applied/u);
  assert.equal(view.next(), "reload");
});

test("TUI-S35: the first click keeps the search and marks a plugin, the second opens it", async () => {
  // arrange
  const view = setup([names("app", "lib", "lint")], { perform: answer });
  view.key("l");
  view.key("i");

  // act
  const marked = click(view, "lint");
  click(view, "lint");
  await setImmediate();

  // assert
  assert.equal(focusedRow(marked), "❯ ○ lint (available)  @tools  [project]");
  assert.equal(fieldRow(marked), "⌕ li");
  assert.match(view.screen(), /‹ lint\n/u);
  assert.deepStrictEqual(view.calls.length, 1);
});

test("TUI-S88: other buttons, bare motion and an added click change and redraw nothing", () => {
  // arrange
  const view = setup([names("app", "lint")]);
  const cell = cellOf(view, "lint");
  const before = view.screen();

  // act
  const results = [
    point(view, "press", cell, { button: "middle" }),
    point(view, "release", cell, { button: "middle" }),
    point(view, "press", cell, { button: "right" }),
    point(view, "release", cell, { button: "right" }),
    point(view, "move", cell),
    point(view, "click", cell),
  ];

  // assert
  assert.deepStrictEqual(results, Array(6).fill({ handled: true }));
  assert.equal(view.frames(), 0);
  assert.equal(view.screen(), before);
});

test("asks Pi for the release of an open press, also from outside the browser", () => {
  // arrange
  const view = setup([names("app", "lint")]);
  const cell = cellOf(view, "lint");

  // act
  const pressed = point(view, "press", cell);
  const released = point(view, "release", { x: -4, y: 99 });
  const beside = point(view, "press", { x: 0, y: 0 });

  // assert
  assert.deepStrictEqual([pressed.capture, released.capture, beside.capture], [true, false, false]);
  assert.deepStrictEqual(released, { handled: true, capture: false, focus: true, render: true });
});

for (const { title, columns, rows } of [
  { title: "a terminal that is too small", columns: 59, rows: 20 },
  { title: "a size that no frame shows yet", columns: 90, rows: 30 },
]) {
  test("ignores the pointer in " + title, () => {
    // arrange
    const view = setup([names("app", "lint")]);
    const cell = cellOf(view, "lint");
    point(view, "press", cell);
    Object.assign(view.terminal, { columns, rows });

    // act
    const results = (["release", "press", "release"] as const).map((type) =>
      point(view, type, cell),
    );

    // assert
    assert.deepStrictEqual(results, Array(3).fill({ handled: true }));
    Object.assign(view.terminal, { columns: 100, rows: 32 });
    assert.equal(focusedRow(view.screen()), "❯ ○ app (available)  @tools  [project]");
  });
}

test("ignores the pointer after the browser closed", () => {
  // arrange
  const view = setup();
  const cell = cellOf(view, "Filters");
  view.key(escape);

  // act
  const pressed = point(view, "press", cell);
  const released = point(view, "release", cell);

  // assert
  assert.deepStrictEqual([pressed, released], [{ handled: true }, { handled: true }]);
  assert.equal(view.exits(), 1);
});

test("a press during an operation never runs the control that stands there afterwards", async () => {
  // arrange
  const pending = delayedCommand();
  const markets = [market([installed()])];
  const view = setup(markets, {
    refresh: () => Promise.resolve([names("new")]),
    perform: ({ action }) =>
      action === "uninstall" ? pending.promise : Promise.resolve(outcome()),
  });
  await view.press(...toRemoval);
  const cell = cellOf(view, "Uninstall \n");
  view.key(right);
  view.browser.handleInput(enter);

  // act
  const during = [point(view, "press", cell), point(view, "press", { x: 6, y: 8 })];
  pending.resolve(outcome());
  await setImmediate();
  const unpresented = point(view, "release", { x: 6, y: 8 });
  const after = view.screen();
  point(view, "release", { x: 6, y: 8 });

  // assert
  assert.deepStrictEqual([...during, unpresented], Array(3).fill({ handled: true }));
  assert.match(after, /✓ Uninstalled fmt/u);
  assert.equal(view.screen(), after);
  assert.deepStrictEqual(
    view.calls.map(({ action }) => action),
    ["info", "info", "uninstall"],
  );
});

test("a press clears the last result as a key does", async () => {
  // arrange
  const view = setup([market([installed()])]);
  await view.press(...toRemoval, right, enter);
  const before = view.screen();

  // act
  point(view, "press", { x: 0, y: 0 });

  // assert
  assert.match(before, /✓ Uninstalled fmt/u);
  assert.doesNotMatch(view.screen(), /✓ Uninstalled fmt/u);
});

test("TUI-S83: labels, gaps and headings take no click", async () => {
  // arrange
  const list = setup([names("app")]);
  const form = await openRoute([enter, enter]);
  const filters = setup([names("app")]);
  filters.key(filtersKey);
  const places: [View, string][] = [
    [list, "Scope ^S"],
    [form, "Configuration:"],
    [filters, "Status"],
  ];

  for (const [view, text] of places) {
    const before = view.screen();

    // act
    const after = click(view, text);

    // assert
    assert.equal(after, before, text);
  }
});

test("TUI-S83: a click on the chosen option only marks its row", async () => {
  // arrange
  const view = await openRoute([enter, enter]);

  // act
  const marked = click(view, "(x) Base");

  // assert
  assert.equal(focusedRow(marked), "❯ Configuration: (x) Base  ( ) Local");
});

test("takes a click on each row of a scope choice that needs two", async () => {
  // arrange
  const markets = [names("fmt"), market([plugin({ scope: "user" })], { scope: "user" })];
  const view = setup(markets);
  view.terminal.columns = 60;
  await view.press(enter, enter);

  // act
  click(view, "( ) Project");
  await setImmediate();
  const project = view.screen();
  click(view, "( ) User");
  await setImmediate();
  const user = view.screen();

  // assert
  assert.match(user, /❯ Scope: \( \) Project \(this repository\)\n\(x\) User \(all projects\)/u);
  assert.match(project, /❯ Scope: \(x\) Project \(this repository\)\n\( \) User/u);
});

test("a click on a tab leaves the pages above it and keeps the searches", async () => {
  // arrange
  const view = await openRoute(["l", enter]);
  for (const input of [filtersKey, "t", enter]) {
    view.key(input);
  }

  // act
  const list = click(view, " Browse ");
  const filters = view.key(filtersKey);
  click(view, " Browse ");
  view.key(escape);
  view.key(escape);

  // assert
  assert.equal(view.exits(), 1);
  assert.equal(fieldRow(list), "⌕ l");
  assert.equal(focusedRow(list), "❯ ○ lint (available)  @tools  [project]");
  assert.equal(fieldRow(filters), "⌕ t");
});

test("TUI-S96: a click that moves no caret keeps the chain of cuts", () => {
  // arrange
  const view = setup([names("app")]);
  for (const input of Array.from("one two")) {
    view.key(input);
  }

  view.key("\x17");

  // act
  const same = click(view, "⌕");
  view.key("\x17");
  const restored = view.key(restore);
  view.key(home);
  const moved = click(view, "⌕");

  // assert
  assert.equal(fieldRow(same), "❯ ⌕ one");
  assert.equal(fieldRow(restored), "❯ ⌕ one two");
  assert.equal(fieldRow(moved), "❯ ⌕ one two");
  assert.equal(fieldRow(view.key("x")), "❯ ⌕ one twox");
});

test("TUI-S16: the page keys go to the ends of a list that fits", () => {
  // arrange
  const view = setup([names("app", "lib", "lint")]);

  // act
  const last = view.key(pageDown);
  const first = view.key(pageUp);

  // assert
  assert.match(String(focusedRow(last)), /lint/u);
  assert.match(String(focusedRow(first)), /app/u);
});

test("a page key on a removal question that fits keeps Cancel selected", async () => {
  // arrange
  const view = await openRoute(toRemoval);
  const before = view.screen();

  // act
  const paged = view.key(pageDown);
  const after = await view.press(enter);

  // assert
  assert.equal(paged, before);
  assert.match(after, /‹ Uninstall · held/u);
  assert.deepStrictEqual(
    view.calls.map(({ action }) => action),
    ["info", "info"],
  );
});

test("PBC-03: a page key on an emptied list keeps the place in the full one", () => {
  // arrange
  const view = setup([names("app", "lib", "lint")]);
  view.key(down);
  for (const input of [scopeKey, scopeKey, pageDown, pageUp]) {
    view.key(input);
  }

  // act
  const full = view.key(scopeKey);

  // assert
  assert.match(String(focusedRow(full)), /lib/u);
});

describe("a list that does not fit", () => {
  test("TUI-S39: the page keys reach each plugin and both ends", () => {
    // arrange
    const view = longList();

    // act
    const pages = [pageDown, pageDown, pageDown, pageUp, pageUp, pageUp].map((input) => {
      const screen = view.key(input);
      return [rangeOf(screen), /lib-\d+/u.exec(String(focusedRow(screen)))?.[0]];
    });

    // assert
    assert.deepStrictEqual(pages, [
      ["15\u201328 of 40", "lib-15"],
      ["27\u201340 of 40", "lib-29"],
      ["27\u201340 of 40", "lib-40"],
      ["13\u201326 of 40", "lib-26"],
      ["1\u201314 of 40", "lib-12"],
      ["1\u201314 of 40", "lib-01"],
    ]);
  });

  for (const { key, start, ranges, marks } of [
    {
      key: pageDown,
      start: Array<string>(13).fill(down),
      ranges: [
        "1\u201314",
        "15\u201324",
        "25\u201331",
        "32\u201338",
        "39\u201350",
        "47\u201360",
        "47\u201360",
      ],
      marks: ["14", "24", "31", "38", "45", "57", "60"],
    },
    {
      key: pageUp,
      start: [end, ...Array<string>(13).fill(up)],
      ranges: [
        "47\u201360",
        "37\u201346",
        "30\u201336",
        "23\u201329",
        "11\u201322",
        "1\u201314",
        "1\u201314",
      ],
      marks: ["47", "37", "30", "23", "16", "04", "01"],
    },
  ]) {
    test(
      "TUI-S18: " + (key === pageUp ? "PgUp" : "PgDn") + " leaves out no plugin of a mixed list",
      () => {
        // arrange
        const offers = numbered(60).plugins.map((entry, i) =>
          i < 20 || i >= 40 ? entry : { ...entry, description: "Code formatter" },
        );
        const view = setup([market(offers)]);
        Object.assign(view.terminal, { columns: 80, rows: 24 });
        for (const input of start) {
          view.key(input);
        }

        // act
        const pages = [view.screen(), ...Array.from({ length: 6 }, () => view.key(key))];

        // assert
        assert.deepStrictEqual(
          pages.map(rangeOf),
          ranges.map((range) => range + " of 60"),
        );
        assert.deepStrictEqual(
          pages.map((screen) => /lib-(\d+)/u.exec(String(focusedRow(screen)))?.[1]),
          marks,
        );
        assert.equal(new Set(pages.join("\n").match(/lib-\d+/gu)).size, 60);
      },
    );
  }

  test("a page key does nothing before the new page has a frame", () => {
    // arrange
    const view = longList();

    // act
    view.browser.handleInput(right);
    view.browser.handleInput(left);
    view.browser.handleInput(pageDown);

    // assert
    assert.equal(rangeOf(view.screen()), "1\u201314 of 40");
  });

  for (const { title, keys, change } of [
    { title: "the end of a search", keys: [...Array.from("lib-01"), enter], change: escape },
    { title: "a change of scope", keys: [scopeKey, scopeKey], change: scopeKey },
  ]) {
    test(
      "TUI-S18: a page key does nothing before the longer list has a frame after " + title,
      () => {
        // arrange
        const view = longList();
        for (const input of keys) {
          view.key(input);
        }

        // act
        view.browser.handleInput(change);
        view.browser.handleInput(pageDown);

        // assert
        assert.match(String(focusedRow(view.screen())), /lib-01/u);
        assert.equal(rangeOf(view.screen()), "1\u201314 of 40");
      },
    );
  }

  test("the wheel does nothing before the shorter list has a frame", () => {
    // arrange
    const view = longList();
    view.browser.handleInput(scopeKey);
    view.browser.handleInput(scopeKey);
    view.browser.handleInput(down);

    // act
    const result = point(view, "wheel", { x: 8, y: 9 }, { wheelDelta: 1 });

    // assert
    assert.deepStrictEqual(result, { handled: true });
    assert.match(view.screen(), /No marketplaces in User scope/u);
  });

  test("the wheel does nothing before the new page has a frame", () => {
    // arrange
    const view = longList();
    view.browser.handleInput(right);

    // act
    const result = point(view, "wheel", { x: 8, y: 9 }, { wheelDelta: 1 });

    // assert
    assert.deepStrictEqual(result, { handled: true });
  });

  for (const { title, delta, range, marked } of [
    { title: "one step down", delta: 1, range: "2\u201315 of 40", marked: "lib-02" },
    { title: "a delta of three", delta: 3, range: "2\u201315 of 40", marked: "lib-02" },
    { title: "one step up at the top", delta: -1, range: "1\u201314 of 40", marked: "lib-01" },
    { title: "no delta", delta: undefined, range: "1\u201314 of 40", marked: "lib-01" },
  ]) {
    test("TUI-S16: the wheel moves one row at most: " + title, () => {
      // arrange
      const view = longList();

      // act
      frameOf(view);
      point(view, "wheel", { x: 8, y: 1 }, { wheelDelta: delta });

      // assert
      assert.equal(rangeOf(view.screen()), range);
      assert.match(String(focusedRow(view.screen())), new RegExp(marked, "u"));
    });
  }

  test("the wheel moves the cursor only to keep it in view", () => {
    // arrange
    const view = longList();
    view.key(down);
    view.key(down);

    // act
    const marks = [1, 1, 1].map((delta) => /lib-\d+/u.exec(focusedRow(wheel(view, delta))!)?.[0]);
    view.key(end);
    const above = focusedRow(wheel(view, -1));
    view.key(end);
    const atEnd = wheel(view, 1);

    // assert
    assert.deepStrictEqual(marks, ["lib-03", "lib-03", "lib-04"]);
    assert.match(String(above), /lib-39/u);
    assert.equal(rangeOf(atEnd), "27\u201340 of 40");
  });

  test("TUI-S18: an arrow of the scrollbar moves one row on the press", () => {
    // arrange
    const view = longList();

    // act
    const result = point(view, "press", barOf(view).at(-1));
    const lower = rangeOf(view.screen());
    point(view, "release", barOf(view).at(-1));
    point(view, "press", barOf(view).at(0));

    // assert
    assert.deepStrictEqual([result.capture, lower], [false, "2\u201315 of 40"]);
    assert.equal(rangeOf(view.screen()), "1\u201314 of 40");
  });

  test("TUI-S18: a dragged thumb keeps the grabbed cell and stops at both ends", () => {
    // arrange
    const view = longList();
    const { y, x } = barOf(view).thumb();

    // act
    const held = point(view, "press", { x, y: y + 1 });
    const unmoved = (point(view, "drag", { x: 0, y: y + 1 }), rangeOf(view.screen()));
    const last = (point(view, "drag", { x: 0, y: 99 }), rangeOf(view.screen()));
    const first = (point(view, "drag", { x: 0, y: -9 }), rangeOf(view.screen()));
    const released = point(view, "release", { x: 0, y: -9 });
    point(view, "drag", { x: 0, y: 99 });

    // assert
    assert.deepStrictEqual([held.capture, released.capture], [true, false]);
    assert.deepStrictEqual(
      [unmoved, last, first],
      ["1\u201314 of 40", "27\u201340 of 40", "1\u201314 of 40"],
    );
    assert.equal(rangeOf(view.screen()), "1\u201314 of 40");
    assert.match(String(focusedRow(view.screen())), /lib-14/u);
  });

  test("the wheel ends a drag of the thumb", () => {
    // arrange
    const view = longList();
    point(view, "press", barOf(view).thumb());
    frameOf(view);

    // act
    wheel(view, 1);
    point(view, "drag", { x: 0, y: 99 });

    // assert
    assert.equal(rangeOf(view.screen()), "2\u201315 of 40");
  });

  test("TUI-S18: a press on the track jumps there and starts a drag", () => {
    // arrange
    const view = longList();

    // act
    const jumped = point(view, "press", barOf(view).at(-2));
    const last = view.screen();
    point(view, "drag", { x: 0, y: -9 });

    // assert
    assert.equal(jumped.capture, true);
    assert.equal(rangeOf(last), "27\u201340 of 40");
    assert.match(String(focusedRow(last)), /lib-27/u);
    assert.equal(rangeOf(view.screen()), "1\u201314 of 40");
  });

  test("TUI-S18: a jump upwards marks the first visible row too", () => {
    // arrange
    const view = longList();
    view.key(end);

    // act
    point(view, "press", barOf(view).at(3));

    // assert
    const [, first] = /^(\d+)/u.exec(String(rangeOf(view.screen())))!;
    assert.ok(Number(first) > 1 && Number(first) < 27, first);
    assert.match(
      String(focusedRow(view.screen())),
      new RegExp("lib-0?" + String(first) + " ", "u"),
    );
  });

  test("the wheel moves nothing behind the message of a small terminal", () => {
    // arrange
    const view = longList();
    view.terminal.rows = 19;
    const message = view.screen();

    // act
    const result = point(view, "wheel", { x: 8, y: 9 }, { wheelDelta: 1 });

    // assert
    assert.deepStrictEqual(result, { handled: true });
    assert.equal(view.screen(), message);
    view.terminal.rows = 24;
    assert.equal(rangeOf(view.screen()), "1\u201314 of 40");
  });

  test("the scrollbar column takes no press beside a list that fits", () => {
    // arrange
    const view = setup([names("app", "lint")]);
    const { y } = cellOf(view, "lint");
    const before = view.screen();

    // act
    const after = clickAt(view, { x: 96, y });

    // assert
    assert.equal(after, before);
  });

  test("PBC-07: the pointer formats as many plugins in a long list as in a short one", () => {
    // arrange
    const lists = [100, 2000].map((count) => countedCatalog(count));
    type Bar = ReturnType<typeof barOf>;
    const actions: ((view: View, bar: Bar) => void)[] = [
      (view) => point(view, "wheel", { x: 8, y: 9 }, { wheelDelta: 1 }),
      (view, bar) => point(view, "press", bar.at(-1)),
      (view, bar) => {
        point(view, "press", bar.thumb());
        point(view, "drag", { x: 0, y: 99 });
      },
    ];

    for (const act of actions) {
      // act
      const [short, long] = lists.map(({ view, tally }) => {
        const bar = barOf(view);
        return tally(() => {
          act(view, bar);
        });
      });

      // assert
      assert.deepStrictEqual(long, short);
      assert.ok(short!.description > 0);
    }
  });
});

test("TUI-S18: the view of Filters scrolls over its heading, and Up shows it again", () => {
  // arrange
  const markets = Array.from({ length: 30 }, (_, i) =>
    market([plugin({ marketplace: "tools-" + String(i + 10) })], {
      name: "tools-" + String(i + 10),
    }),
  );
  const view = setup(markets);
  view.terminal.rows = 20;
  view.key(filtersKey);

  // act
  const scrolled = wheel(view, 1);
  const heading = view.key(up);
  const field = view.key(up);
  view.key(down);
  point(view, "press", barOf(view).at(-2));
  const last = view.screen();

  // assert
  assert.doesNotMatch(scrolled, /^Status/mu);
  assert.match(String(focusedRow(scrolled)), /^❯ \[ \] Installed/u);
  assert.match(heading, /^Status/mu);
  assert.equal(fieldRow(heading), "⌕ Search marketplaces…");
  assert.equal(fieldRow(field), "❯ ⌕ Search marketplaces…");
  assert.match(last, /tools-39/u);
});

describe("a text that does not fit", () => {
  const words = Array.from({ length: 200 }, (_, i) => "word-" + String(i + 100)).join(" ");
  async function openText(...keys: string[]) {
    const view = setup([names("app")], {
      perform: ({ plugin: name = "" }) =>
        Promise.resolve(
          outcome({
            info: {
              name,
              status: "available",
              description: words,
              componentsResolved: true,
              components: {},
            },
          }),
        ),
    });
    view.terminal.columns = 60;
    view.terminal.rows = 20;
    await view.press(enter, ...keys);
    return view;
  }

  test("TUI-S119: Info scrolls by wheel, scrollbar and page keys", async () => {
    // arrange
    const view = await openText(end, enter);
    const total = /of (\d+)/u.exec(view.screen())![1]!;

    // act
    const ranges = [
      wheel(view, 1),
      (point(view, "press", barOf(view).at(-1)), view.screen()),
      (point(view, "press", barOf(view).at(-2)), view.screen()),
      view.key(pageUp),
      (point(view, "press", barOf(view).at(1)), view.screen()),
      view.key(pageDown),
    ].map(rangeOf);

    // assert
    const shown = 12;
    const from = (first: number) =>
      String(first) + "\u2013" + String(first + shown - 1) + " of " + total;
    const last = Number(total) - shown + 1;
    assert.deepStrictEqual(ranges, [
      from(2),
      from(3),
      from(last),
      from(last - shown),
      from(1),
      from(1 + shown),
    ]);
  });

  test("TUI-S119: the wheel and page keys scroll the Info of the install form only", async () => {
    // arrange
    const view = await openText(enter);
    const before = view.screen();

    // act
    const wheeled = wheel(view, 1);
    const paged = view.key(pageUp);
    const choice = view.key(up);

    // assert
    assert.match(String(rangeOf(before)), /^Info 1\u2013/u);
    assert.match(String(rangeOf(wheeled)), /^Info 2\u2013/u);
    assert.equal(paged, before);
    assert.equal(focusedRow(wheeled), focusedRow(before));
    assert.notEqual(focusedRow(choice), focusedRow(before));
    assert.equal(rangeOf(choice), rangeOf(before));
  });
});

describe("a click while a notice of two rows shows", () => {
  // The page fits exactly without the notice.
  const small = { columns: 60, rows: 22 };
  async function openNotice() {
    const view = setup([market([installed()])], {
      perform: ({ action }) =>
        Promise.resolve(outcome(action === "uninstall" ? {} : { notes: [warning] })),
    });
    Object.assign(view.terminal, small);
    await view.press(right, enter, enter);
    return view;
  }

  test("TUI-S81: marks the action that the press was on", async () => {
    // arrange
    const view = await openNotice();
    const before = view.screen();

    // act
    const after = click(view, "Uninstall");

    // assert
    assert.match(before, /✓ Disabled fmt\. Running agents[^\n]*\n/u);
    assert.equal(focusedRow(after), "❯ Uninstall");
  });

  test("TUI-S81: marks the plugin that the press was on in a list at its end", async () => {
    // arrange
    const plugins = Array.from({ length: 40 }, (_, i) =>
      installed({ name: "lib-" + String(i + 1).padStart(2, "0"), description: undefined }),
    );
    const view = setup([market(plugins)], {
      perform: (result) =>
        result.action === "info" ? answer(result) : Promise.resolve(outcome({ notes: [warning] })),
    });
    Object.assign(view.terminal, small);
    const list = await view.press(right, end, " ");

    // act
    const after = click(view, "lib-38");

    // assert
    assert.match(list, /✓ Disabled lib-40\. Running agents/u);
    assert.match(String(focusedRow(after)), /lib-38/u);
  });

  test("keeps the notice that the action sets", async () => {
    // arrange
    const view = await openNotice();

    // act
    click(view, "Disable plugin");
    await setImmediate();
    const after = view.screen();

    // assert
    assert.equal(view.calls.filter(({ action }) => action === "disable").length, 2);
    assert.match(after, /✓ Disabled fmt\. Running agents/u);
  });

  for (const { title, end: finish } of [
    { title: "a release elsewhere", end: (view: View) => point(view, "release", { x: 4, y: 3 }) },
    {
      title: "a key",
      end: (view: View) => {
        view.browser.handleInput(down);
      },
    },
  ]) {
    test("gives the rows of the notice back after " + title, async () => {
      // arrange
      const view = await openNotice();
      const cell = cellOf(view, "Uninstall");

      // act
      point(view, "press", cell);
      const pressed = view.screen();
      const held = cellOf(view, "Uninstall");
      finish(view);
      const ended = cellOf(view, "Uninstall");

      // assert
      assert.doesNotMatch(pressed, /Disabled fmt|pi-subagents/u);
      assert.deepStrictEqual(held, cell);
      assert.ok(ended.y > cell.y);
    });
  }
});

describe("a control key in the search field", () => {
  for (const { title, keys, field } of [
    {
      title: "TUI-S92: ends a chain of cuts",
      keys: [...Array.from("lint app"), "\x17", scopeKey, "\x17", restore],
      field: "❯ ⌕ lint",
    },
    {
      title: "TUI-S94: leaves a restored cut as it is",
      keys: ["a", cutToStart, "b", cutToStart, restore, scopeKey, "\x1by"],
      field: "❯ ⌕ b",
    },
  ]) {
    test(title, () => {
      // arrange
      const view = setup();

      // act
      for (const input of keys) {
        view.key(input);
      }

      // assert
      assert.equal(fieldRow(view.screen()), field);
    });
  }
});

/** A result as `mutate` leaves it. */
function kept(line: string, changes: Partial<Omit<Message, "id">> = {}): Omit<Message, "id"> {
  return {
    lines: [line],
    isError: false,
    scopes: ["project"],
    commands: ["/claude:plugin enable fmt@tools --scope project"],
    selection: { action: "enable", plugin: "fmt", marketplace: "tools", scope: "project" },
    from: "project",
    mayRetry: false,
    unfinished: [],
    ...changes,
  };
}

/** The browser on the tab Messages. The last line is the newest message. */
function messagesView(messages: readonly Omit<Message, "id">[], markets = [market()]) {
  const view = setup(markets);
  for (const message of messages) {
    view.session.add(message);
  }

  for (const input of [right, right, right, right]) {
    view.key(input);
  }

  return view;
}

/** The screen below the logo. */
const bodyOf = (screen: string) => screen.split("\n").slice(3).join("\n");

describe("Messages", () => {
  test("TUI-S83: Settings takes a click behind the longest count at 80 columns", () => {
    // arrange
    const view = messagesView(Array.from({ length: 101 }, () => kept("Done.")));
    view.terminal.columns = 80;

    // act
    const screen = click(view, "Settings");

    // assert
    assert.match(screen, /Messages \(100\+\)[\s\S]*❯ Autoapply/u);
  });

  test("TUI-S27: says that there are none, without a control or a hint", () => {
    // arrange
    const view = messagesView([]);

    // act
    const screen = view.screen();
    const ignored = [scopeKey, filtersKey, "a", "/", " ", down, enter].map((input) =>
      view.key(input),
    );

    // assert
    assert.equal(
      bodyOf(screen),
      "No messages. Operation results appear here.\n← → tabs · Esc close · ? help",
    );
    assert.deepStrictEqual(ignored, Array(7).fill(screen));
  });

  test("TUI-S15: lists the newest result first, with its scope and command", () => {
    // arrange
    const view = messagesView([
      kept("Enabled fmt."),
      kept("Disable failed.", { isError: true, scopes: ["user"], commands: ["first", "second"] }),
    ]);

    // act
    const screen = view.screen();
    view.terminal.columns = 60;
    const narrow = view.screen();

    // assert
    assert.equal(
      bodyOf(screen),
      [
        "Scope ^S: (x) All  ( ) Project  ( ) User   Clear messages ^L",
        "❯ ⊘ Disable failed.  [user]",
        "first  +1 more",
        "✓ Enabled fmt.  [project]",
        "/claude:plugin enable fmt@tools --scope project",
        "1\u20132 of 2",
        "↑ ↓ navigate · Enter details",
        "← → tabs · Esc close · ? help",
      ].join("\n"),
    );
    assert.match(narrow, /‹ Messages \(2\) 5\/6 ›/u);
    assert.match(narrow, /↑↓ move · Enter open/u);
  });

  test("TUI-S15: the scope narrows the list, and the strip counts every message", () => {
    // arrange
    const view = messagesView([kept("Enabled fmt.")]);

    // act
    const project = view.key(scopeKey);
    const user = view.key(scopeKey);

    // assert
    assert.match(project, /❯ ✓ Enabled fmt/u);
    assert.match(user, /No messages in User scope\. Operation results appear here\./u);
    assert.match(user, /Messages \(1\)/u);
    assert.match(user, /\(x\) User/u);
  });

  test("the danger color is only on the mark of an error, also with the marker", () => {
    // arrange
    const codes: Record<string, number> = { accent: 36, error: 31, muted: 90 };
    const theme = {
      fg: (color: string, text: string) => `\x1b[${codes[color] ?? 39}m${text}\x1b[39m`,
      bold: (text: string) => text,
      inverse: (text: string) => text,
    };
    const view = setup(undefined, { theme });
    const long = "Enabled " + "word ".repeat(20).trim() + ".";
    for (const message of [
      kept(long, { commands: ["c"] }),
      kept("Failed.", { isError: true, commands: ["b"] }),
    ]) {
      view.session.add(message);
    }

    view.terminal.columns = 60;
    view.key(left);
    const first = view.key(left);

    // act
    const second = view.key(down);

    // assert
    const [accent, error, muted, plain] = [36, 31, 90, 39].map((code) => `\x1b[${code}m`);
    assert.ok(first.includes(`${accent}❯ ${plain}${error}⊘${plain}${accent} Failed.  [project]`));
    assert.ok(first.includes("\n✓ Enabled word"), first);
    assert.ok(second.includes(`${error}⊘${plain} Failed.  [project]\n`), second);
    assert.ok(second.includes(`${muted}b${plain}`), second);
    assert.ok(second.includes(`${accent}❯ ${plain}${accent}✓ Enabled word`), second);
    const rest = second
      .split("\n")
      .filter((row) => stripVTControlCharacters(row).startsWith("word"));
    assert.match(rest.at(-1)!, /^word .*\[project\]$/u);
  });

  test("PBO-04: a result that arrives leaves the marker on its message", () => {
    // arrange
    const view = messagesView(["first", "second", "third"].map((line) => kept(line)));
    view.key(down);

    // act
    view.session.add(kept("fourth"));
    const list = view.screen();
    const page = view.key(enter);
    view.session.add(kept("fifth"));
    const later = view.screen();

    // assert
    assert.equal(focusedRow(list), "❯ ✓ second  [project]");
    assert.equal(bodyOf(later), bodyOf(page));
    assert.match(page, /‹ Message\nsecond\n/u);
  });

  test("a list of messages leaves out an odd row only while each shown one has two", () => {
    // arrange
    const view = messagesView([
      kept("word ".repeat(18).trim()),
      ...Array.from({ length: 29 }, (_, i) => kept("result " + String(i))),
    ]);
    Object.assign(view.terminal, { columns: 80, rows: 24 });

    // act
    const pairs = { range: rangeOf(view.screen()), rows: barOf(view).glyphs.length };
    const odd = { range: rangeOf(view.key(end)), rows: barOf(view).glyphs.length };

    // assert
    assert.deepStrictEqual(pairs, { range: "1\u20137 of 30", rows: 14 });
    assert.deepStrictEqual(odd, { range: "24\u201330 of 30", rows: 15 });
  });

  for (const key of [down, pageDown, end]) {
    test("PBC-07: " + JSON.stringify(key) + " reads as many texts of 2,000 as of 100", () => {
      // arrange
      const counts = [100, 2000].map((count) => {
        const view = messagesView(Array.from({ length: count }, (_, i) => kept("r" + String(i))));
        let reads = 0;
        for (const message of view.session.messages) {
          const { lines } = message;
          Object.defineProperty(message, "lines", {
            get: () => {
              reads++;
              return lines;
            },
          });
        }

        // act
        view.browser.handleInput(key);
        const visible = view.screen().match(/✓ r\d/gu)?.length ?? 0;
        return { reads, visible };
      });

      // assert
      assert.deepStrictEqual(counts[1], counts[0]);
      assert.ok(counts[0]!.reads <= counts[0]!.visible + 2, JSON.stringify(counts[0]));
    });
  }
});

describe("the page of a message", () => {
  for (const [columns, rows] of [
    [80, 24],
    [60, 20],
  ] as const) {
    test(`PBO-04: draws each line from its own row at ${columns}x${rows}`, () => {
      // arrange
      const view = messagesView([
        kept("Enabled fmt.", {
          lines: [
            "Enabled fmt.",
            "❯ Uninstall is no control here",
            "one long line " + "word ".repeat(12).trim(),
            "⊘ Skipped lib",
          ],
        }),
      ]);
      Object.assign(view.terminal, { columns, rows });

      // act
      const page = view.key(enter);

      // assert
      const text = page.split("\n");
      const starts = [
        "‹ Message",
        "Enabled fmt.",
        "│ ❯ Uninstall is no control here",
        "one long line word",
        "│ ⊘ Skipped lib",
        "Scope: [project]",
        "/claude:plugin enable",
        "❯ Open plugin",
        "Dismiss message",
      ].map((start) => text.findIndex((row) => row.startsWith(start)));
      assert.ok(!starts.includes(-1), page);
      assert.deepStrictEqual(
        starts,
        [...starts].sort((a, b) => a - b),
      );
      assert.equal(text.filter((row) => row.startsWith("❯ ")).length, 1);
    });
  }

  test("PBC-07: wraps a long text once for each size and not for each key", () => {
    // arrange
    const view = messagesView([kept("word ".repeat(2000).trim())]);
    let reads = 0;
    const [message] = view.session.messages;
    const { lines } = message!;
    view.key(enter);
    Object.defineProperty(message, "lines", {
      get: () => {
        reads++;
        return lines;
      },
    });

    // act
    const moved = [down, down, pageDown, end, home, up].map((input) => view.key(input));
    const before = reads;
    view.terminal.columns = 80;
    view.key(down);
    view.key(down);

    // assert
    assert.equal(new Set(moved).size, 5);
    assert.equal(before, 0);
    assert.equal(reads, 1);
  });

  test("TUI-S39: scrolls its text to the actions and marks only one in view", () => {
    // arrange
    const view = messagesView([kept("word ".repeat(600).trim())]);
    Object.assign(view.terminal, { columns: 80, rows: 24 });
    const first = view.key(enter);

    // act
    const ignored = view.key(enter);
    const next = view.key(down);
    const last = view.key(end);
    const wheeled = [wheel(view, -3), wheel(view, -3)];
    view.terminal.columns = 60;
    const narrow = view.key(home);

    // assert
    assert.equal(ignored, first);
    assert.equal(focusedRow(first), undefined);
    assert.match(first, /^1\u2013\d+ of \d+$/mu);
    assert.match(first, /↑ ↓ scroll · Home\/End bounds/u);
    assert.match(next, /^2\u2013\d+ of \d+$/mu);
    assert.match(last, /Open plugin +┃\n❯ Dismiss message/u);
    assert.match(last, /Enter select/u);
    assert.match(focusedRow(wheeled[0]!)!, /^❯ Open plugin/u);
    assert.equal(focusedRow(wheeled[1]!), undefined);
    assert.match(narrow, /↑↓ scroll · Home\/End/u);
  });
});

describe("Open plugin", () => {
  const both = ["project", "user"] as const;
  const entryIn = (scope: "project" | "user") => plugin({ scope, description: "from " + scope });
  const about = { action: "install", plugin: "fmt", marketplace: "tools" } as const;

  for (const { title, offered, scope, from, opened } of [
    { title: "in the scope of the operation", offered: both, scope: "user", from: "project" },
    {
      title: "where the user started when its scope has no entry",
      offered: ["project"],
      scope: "user",
      from: "project",
      opened: "project",
    },
  ] as const) {
    test("PBO-04: opens the entry " + title, async () => {
      // arrange
      const markets = offered.map((name) => market([entryIn(name)], { scope: name }));
      const view = messagesView([kept("Done.", { selection: { ...about, scope }, from })], markets);

      // act
      const page = await view.press(enter, enter);
      const back = await view.press(escape);

      // assert
      assert.ok(page.includes("from " + (opened ?? scope)), page);
      assert.match(back, /‹ Message\nDone\.[\s\S]*❯ Open plugin\nDismiss message/u);
    });
  }

  test("PBO-04: is not there for a plugin that no catalog has", () => {
    // arrange
    const elsewhere = market([entryIn("project")], { name: "other" });
    const markets = [market([plugin({ name: "lib" })]), elsewhere];
    const view = messagesView([kept("Done.")], markets);

    // act
    const page = view.key(enter);

    // assert
    assert.doesNotMatch(page, /Open plugin/u);
    assert.match(page, /❯ Dismiss message/u);
  });

  test("a change made from there keeps the message under the page of the plugin", async () => {
    // arrange
    const held = [market([installed()])];
    let markets = held;
    const view = setup(held, { refresh: () => Promise.resolve(markets) });
    view.session.add(kept("Done."));
    await view.press(right, right, right, right, enter, enter);

    // act
    const disabled = await view.press(enter);
    const message = await view.press(escape);
    const list = await view.press(escape);
    markets = [market([plugin({ name: "lib" })])];
    const gone = await view.press(enter, enter, end, up, enter, end, enter, right, enter);

    // assert
    assert.match(disabled, /‹ fmt\n/u);
    assert.match(message, /‹ Message\nDone\.\n[\s\S]*❯ Open plugin/u);
    assert.match(list, /✓ Disabled fmt\.[\s\S]*❯ ✓ Done\./u);
    assert.match(gone, /‹ Message\nDone\.\n[\s\S]*❯ Dismiss message/u);
    assert.doesNotMatch(gone, /Open plugin/u);
  });
});

describe("a change of a plugin that a message led to over its marketplace", () => {
  const about = { action: "fetch", marketplace: "tools", scope: "project" } as const;
  const toPlugin = [right, right, right, right, enter, enter, enter, enter];
  const toUninstall = [down, down, down, enter, end, enter, right, enter];

  /** The pages that Escape leads through, by their title or their marked row. */
  async function wayBack(view: View): Promise<string[]> {
    const titles: string[] = [];
    while (!view.exits()) {
      const page = view.screen();
      titles.push(/^‹ .*$/mu.exec(page)?.[0] ?? String(focusedRow(page)));
      await view.press(escape);
    }

    return titles;
  }

  for (const { title, act, success, after, marked, notice, way } of [
    {
      title: "stays on its page after a success",
      act: [enter],
      success: true,
      after: installed({ status: "disabled" }),
      marked: "❯ Enable plugin",
      notice: "✓ Disabled fmt.",
      way: ["‹ fmt", "‹ tools [project]", "‹ tools [project]", "‹ Message", "❯ ✓ Done.  [project]"],
    },
    {
      title: "stays on its page after a failure, with the marker on the action",
      act: toUninstall,
      success: false,
      after: installed(),
      marked: "❯ Uninstall",
      notice: "⊘ Uninstall failed for fmt: lock held. See Messages.",
      way: ["‹ fmt", "‹ tools [project]", "‹ tools [project]", "‹ Message", "❯ ✓ Done.  [project]"],
    },
    {
      title: "goes back to the catalog after a removal",
      act: toUninstall,
      success: true,
      after: plugin(),
      marked: "❯ ○ fmt (available)  [project]",
      notice: "✓ Uninstalled fmt.",
      way: ["‹ tools [project]", "‹ tools [project]", "‹ Message", "❯ ✓ Done.  [project]"],
    },
  ]) {
    test("TUI-S71: " + title, async () => {
      // arrange
      const failure = { reason: "lock held", causes: [] };
      const view = setup([market([installed()])], {
        refresh: () => Promise.resolve([market([after])]),
        perform: answerAll({ success, reload: false, ...(!success && { failure }) }),
      });
      view.session.add(kept("Done.", { selection: about }));
      await view.press(...toPlugin);

      // act
      const page = await view.press(...act);

      // assert
      assert.equal(focusedRow(page), marked);
      assert.ok(page.includes("\n" + notice + "\n"), page);
      assert.deepStrictEqual(await wayBack(view), way);
    });
  }
});

for (const { title, others, range } of [
  { title: "alone", others: [], range: "1\u20131 of 1" },
  { title: "above other messages", others: [kept("first")], range: "1\u20131 of 2" },
]) {
  test(
    "TUI-S15: a message taller than the list leaves the range and the keys in view, " + title,
    () => {
      // arrange
      const view = messagesView([...others, kept("Skipped lib. ".repeat(80) + "Last word.")]);
      Object.assign(view.terminal, { columns: 60, rows: 20 });

      // act
      const list = view.screen();
      const height = view.browser.render(60).length;
      const page = view.key(enter);
      const last = view.key(end);

      // assert
      assert.equal(rangeOf(list), range);
      assert.match(list, /\n↑↓ move · Enter open\n[^\n]*Esc close · \? help$/u);
      assert.equal(height, 20);
      assert.doesNotMatch(list + page, /Last word/u);
      assert.match(last, /Last word\./u);
    },
  );
}

test("PBO-04: Dismiss message leaves the marker on the next message or on the last one", () => {
  // arrange
  const view = messagesView(["first", "second", "third"].map((line) => kept(line)));

  // act
  const lists = [
    [down, enter, end, enter],
    [enter, end, enter],
    [enter, end, enter],
  ].map((keys) => keys.map((input) => view.key(input)).at(-1)!);

  // assert
  assert.deepStrictEqual(lists.map(focusedRow), [
    "❯ ✓ first  [project]",
    "❯ ✓ third  [project]",
    undefined,
  ]);
  assert.match(lists[2]!, /No messages\. Operation results appear here\./u);
});

describe("Clear messages", () => {
  const cleared = "No messages. Operation results appear here.";
  const history = () =>
    messagesView([kept("first"), kept("second", { scopes: ["user"] }), kept("third")]);

  test("TUI-S44: asks first and starts on Cancel", () => {
    // arrange
    const view = history();
    const list = view.screen();

    // act
    const question = view.key(clearKey);

    // assert
    assert.match(list, /User {3}Clear messages \^L\n/u);
    assert.match(
      question,
      new RegExp(
        "\n‹ Clear all messages\\?\nDelete all 3 messages of the history\\.\n" +
          "Plugins, marketplaces and their configuration stay as they are\\.\n" +
          "❯ Cancel {4}Clear\n" +
          "Tab/←→ choose · Enter select · Esc back · \\? help$",
        "u",
      ),
    );
  });

  for (const { title, keys } of [
    { title: "Enter", keys: [enter] },
    { title: "Escape", keys: [escape] },
    { title: "Escape on Clear", keys: [right, escape] },
    { title: "Enter after Right and Left", keys: [right, left, enter] },
    { title: "Enter after Tab twice", keys: [tab, tab, enter] },
    { title: "Enter after Shift+Tab twice", keys: [shiftTab, shiftTab, enter] },
  ]) {
    test("TUI-S44: " + title + " keeps every message and the marker", () => {
      // arrange
      const view = history();
      const before = view.key(down);

      // act
      const after = [clearKey, ...keys].map((input) => view.key(input)).at(-1);

      // assert
      assert.equal(after, before);
      assert.equal(view.session.messages.length, 3);
    });
  }

  for (const [title, choose] of [
    ["Right", right],
    ["Tab", tab],
    ["Shift+Tab", shiftTab],
  ] as const) {
    test("PBO-04: Clear, chosen with " + title + ", empties every scope and runs nothing", () => {
      // arrange
      const view = history();
      view.key(scopeKey);
      view.session.changed();

      // act
      const after = [clearKey, choose, enter].map((input) => view.key(input)).at(-1)!;

      // assert
      assert.ok(after.includes("Messages  Settings"), after);
      assert.ok(after.includes(cleared + "\n" + reloadNotice), after);
      assert.doesNotMatch(after, /Scope|Clear|[✓⊘]/u);
      assert.deepStrictEqual([view.session.messages, view.calls], [[], []]);
    });
  }

  test("offers the control while the scope hides every message, and not without one", () => {
    // arrange
    const view = messagesView([kept("first", { scopes: ["user"] })]);
    const empty = messagesView([]);

    // act
    const hidden = view.key(scopeKey);
    const question = view.key(clearKey);
    const ignored = empty.key(clearKey);

    // assert
    assert.match(hidden, /Clear messages \^L\n[\s\S]*No messages in Project scope\./u);
    assert.match(question, /Delete the one message of the history\./u);
    assert.ok(ignored.includes(cleared), ignored);
    assert.doesNotMatch(ignored, /Clear/u);
  });
});

describe("the messages of a session", () => {
  const notInstalled = { success: false, reload: false };
  const secret = "Cannot clone https://alice:demo@example.test/m.git into /home/alice/m";
  const results: {
    title: string;
    perform: () => Promise<BrowserResult>;
    line: string;
    isError?: boolean;
  }[] = [
    {
      title: "a success",
      perform: () => Promise.resolve(outcome()),
      line: "Installed fmt.",
    },
    {
      title: "a success with notes",
      perform: () => Promise.resolve(outcome({ notes: ["first\n\nsecond", "third"] })),
      line: "Installed fmt. first second third",
    },
    {
      title: "another declaration",
      perform: () =>
        Promise.resolve(outcome({ ...notInstalled, declaration: "added", text: "Added Base." })),
      line: "Added Base.",
    },
    {
      title: "no change",
      perform: () => Promise.resolve(outcome({ ...notInstalled, text: "Nothing to change." })),
      line: "Nothing to change.",
      isError: true,
    },
    {
      title: "a refusal with credentials and paths",
      perform: () =>
        Promise.resolve(outcome({ ...notInstalled, text: secret, notes: ["see /home/alice/log"] })),
      line: "Cannot clone https://***@example.test/m.git into m see log",
      isError: true,
    },
    {
      title: "a failure of our own code",
      perform: () => Promise.reject(new Error("broken")),
      line: "Command failed unexpectedly.",
      isError: true,
    },
  ];
  for (const { title, perform, line, isError = false } of results) {
    for (const isClosed of [false, true]) {
      const state = isClosed ? "a closed" : "an open";
      test(`PBO-04: ${title} in ${state} browser adds one message`, async () => {
        // arrange
        const go = delayedCommand();
        const view = setup(undefined, {
          perform: ({ action }) =>
            action === "install" ? go.promise.then(perform) : Promise.resolve(outcome()),
        });
        await view.press(enter, enter, enter);
        if (isClosed) {
          view.browser.handleInput("\x03");
        }

        // act
        go.resolve(outcome());
        await view.browser.settle();

        // assert
        const [message, ...others] = view.session.messages;
        assert.ok(message);
        assert.deepStrictEqual(others, []);
        const { confirmed, ...rest } = message;
        assert.deepStrictEqual(
          [confirmed?.info?.name, confirmed?.scope, confirmed?.sourceKey],
          ["fmt", "project", "/tools"],
        );
        assert.deepStrictEqual(rest, {
          id: message.id,
          lines: [line],
          isError,
          scopes: ["project"],
          commands: ["/claude:plugin install fmt@tools --scope project"],
          selection: {
            action: "install",
            plugin: "fmt",
            marketplace: "tools",
            scope: "project",
            local: false,
          },
          from: "project",
          mayRetry: isError,
          unfinished: [],
          needing: undefined,
        });
        assert.equal(view.exits(), Number(isClosed));
      });
    }
  }

  test("PBO-04: an Info or an offer that cannot be read adds no message", async () => {
    // arrange
    const failed = { ...notInstalled, info: undefined, text: "Cannot read fmt." };
    const info = setup(undefined, { perform: () => Promise.resolve(outcome(failed)) });
    const offer = setup(undefined, {
      perform: () => Promise.resolve(outcome(offer.calls.length > 1 ? failed : {})),
    });

    // act
    const screens = [await info.press(enter), await offer.press(enter, enter)];

    // assert
    assert.ok(
      screens.every((screen) => screen.includes("Cannot read fmt.")),
      screens.join("\n"),
    );
    assert.deepStrictEqual([info.session.messages, offer.session.messages], [[], []]);
  });

  test("PBO-04: a request to reload adds no message", async () => {
    // arrange
    const view = setup();
    view.session.changed();

    // act
    await view.press(reloadKey);

    // assert
    assert.equal(view.next(), "reload");
    assert.deepStrictEqual(view.session.messages, []);
  });
});

describe("a refresh that fails after an operation", () => {
  const sentence = "Could not refresh the browser. Close it and try again.";
  const refresh = () => Promise.reject(new Error("private"));
  const rowsOf = (screen: string) => screen.split("\n").filter((line) => /[○●◍] /u.test(line));

  test("PBO-04: keeps the pages, the search and the marker under one message", async () => {
    // arrange
    const markets = mixed(["app", "lib", "lint"], []);
    const view = setup(markets, { refresh, perform: answer });
    const list = await view.press("l", down, down);

    // act
    const detail = await view.press(enter);
    const installed = await view.press(enter, enter);
    const back = view.key(escape);

    // assert
    assert.equal(
      bodyOf(installed),
      bodyOf(detail).replace(
        "\nInfo\n",
        "\nInfo\n✓ Installed lint. " + sentence + "\n" + reloadNotice + "\n",
      ),
    );
    assert.deepStrictEqual(rowsOf(back), rowsOf(list));
    assert.equal(focusedRow(back), focusedRow(list));
    assert.match(String(focusedRow(back)), /❯ ○ lint /u);
    assert.doesNotMatch(installed + back, /private/u);
    assert.deepStrictEqual(
      view.session.messages.map(({ lines, isError }) => [lines, isError]),
      [[["Installed lint. " + sentence], false]],
    );
  });

  test("PBO-04: keeps the list under a change that it started", async () => {
    // arrange
    const view = setup(mixed([], ["app", "lib"]), { refresh, perform: answer });
    const before = await view.press(right, down);

    // act
    const after = await view.press(" ");

    // assert
    assert.deepStrictEqual(rowsOf(after), rowsOf(before));
    assert.ok(after.includes("\n✓ Disabled lib. " + sentence + "\n"), after);
  });

  test("PBO-04: keeps the mark of an operation that failed too", async () => {
    // arrange
    const view = setup(mixed([], ["app"]), {
      refresh,
      perform: (selection) =>
        selection.action === "info"
          ? answer(selection)
          : Promise.resolve(outcome({ success: false, reload: false, text: "No." })),
    });

    // act
    const after = await view.press(right, enter, end, up, enter, end, enter, right, enter);

    // assert
    assert.match(after, /‹ app\n[\s\S]*❯ Uninstall\n/u);
    assert.ok(after.includes("\n⊘ No. " + sentence + " See Messages.\n"), after);
    assert.equal(view.session.messages[0]?.isError, true);
  });
});

describe("an install that finds its plugin unavailable", () => {
  const sentence = "This plugin is unavailable and cannot be installed.";
  const barred = {
    success: false,
    reload: false,
    outcome: { kind: "unavailable" },
    text: sentence,
    failure: { reason: "malformed mcp", causes: ["malformed mcp"] },
  } as const;
  const broken = {
    name: "fmt",
    status: "unavailable",
    componentsResolved: false,
    version: "2",
    reasons: ["malformed mcp"],
  } as const;
  /** Ends an install of fmt that way. Without a catalog, the refresh after it fails. */
  function brokenBrowser(after?: MarketplaceEntry[]) {
    let ended = false;
    return setup(undefined, {
      refresh: () => (after ? Promise.resolve(after) : Promise.reject(new Error("private"))),
      perform: ({ action }) => {
        if (action === "install") {
          ended = true;
          return Promise.resolve(outcome(barred));
        }

        return Promise.resolve(outcome(ended ? { info: broken } : {}));
      },
    });
  }

  test("PBL-01: shows its Info in the place of the form, and Escape goes to its page", async () => {
    // arrange
    const view = brokenBrowser([market([plugin({ status: "unavailable" })])]);

    // act
    const info = await view.press(enter, enter, enter);
    const page = view.key(escape);
    const list = view.key(escape);

    // assert
    assert.ok(
      info.includes(
        [
          "‹ Info",
          "⊘ fmt@tools [project]",
          "Version: 2",
          "Status: unavailable",
          "No description provided.",
          "⊘ malformed mcp",
          "Partial cannot override this unavailable result.",
          "⊘ " + sentence,
        ].join("\n"),
      ),
      info,
    );
    assert.doesNotMatch(info, /See Messages|❯ Install/u);
    assert.match(page, /‹ fmt\nStatus: +⊘ unavailable\n[\s\S]*❯ Info/u);
    assert.doesNotMatch(page, /This plugin is unavailable|Install\n/u);
    assert.match(list, /No plugins to install/u);
  });

  test("PBL-01: keeps the reason in its message, which offers no Retry", async () => {
    // arrange
    const view = brokenBrowser([market([plugin({ status: "unavailable" })])]);

    // act
    await view.press(enter, enter, enter);
    const page = await view.press(escape, escape, right, right, right, right, enter);

    // assert
    assert.deepStrictEqual(
      view.session.messages.map(({ lines, isError, mayRetry }) => ({ lines, isError, mayRetry })),
      [{ lines: [sentence, "malformed mcp"], isError: true, mayRetry: false }],
    );
    assert.match(page, /‹ Message\nThis plugin is unavailable[^\n]*\nmalformed mcp\n/u);
    assert.doesNotMatch(page, /Retry/u);
  });

  test("PBL-01: leaves the page of the plugin there when the lists cannot be read", async () => {
    // arrange
    const view = brokenBrowser();

    // act
    const page = await view.press(enter, enter, enter);

    // assert
    assert.match(page, /‹ fmt\nStatus: +○ available\n[\s\S]*❯ Install\nInfo\n/u);
    assert.match(
      page,
      /\n⊘ This plugin is unavailable and cannot be installed\. Could not refresh the browser\. Close it and\ntry again\.\n/u,
    );
  });
});

describe("how long a result stays", () => {
  const success = "✓ Disabled fmt.";
  const failure = "⊘ Refused.";
  /** The page of an installed plugin after Disable. */
  async function resultOf(changes: Partial<BrowserResult> = {}, before: readonly string[] = []) {
    const view = setup(mixed([], ["fmt", "lint"]), {
      perform: (selection) =>
        selection.action === "info" ? answer(selection) : Promise.resolve(outcome(changes)),
    });
    await view.press(right, ...before, enter, enter);
    return view;
  }

  const refused = { success: false, reload: false, text: "Refused." };
  const useTimers = (t: TestContext) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
  };

  test("TUI-S61: a success goes ten seconds after its first frame", async (t) => {
    // arrange
    useTimers(t);
    const view = await resultOf();
    const first = view.screen();

    // act
    t.mock.timers.tick(9_900);
    const before = view.screen();
    const frames = view.frames();
    t.mock.timers.tick(100);
    const drawn = view.frames() - frames;
    const after = view.screen();

    // assert
    assert.ok(first.includes(success), first);
    assert.equal(before, first);
    assert.equal(drawn, 1);
    assert.equal(after, first.replace(success + "\n", ""));
  });

  test("TUI-S61: the time of a success starts when the terminal can show it", async (t) => {
    // arrange
    useTimers(t);
    const view = setup([market([installed()])]);
    await view.press(right, enter);
    view.browser.handleInput(enter);
    view.terminal.columns = 59;
    await setImmediate();
    view.screen();

    // act
    t.mock.timers.tick(30_000);
    view.terminal.columns = 100;
    const first = view.screen();
    t.mock.timers.tick(9_900);
    const before = view.screen();
    t.mock.timers.tick(100);
    const after = view.screen();

    // assert
    assert.ok(first.includes(success), first);
    assert.equal(before, first);
    assert.ok(!after.includes(success), after);
  });

  test("TUI-S61: an error has no time limit", async (t) => {
    // arrange
    useTimers(t);
    const view = await resultOf(refused);
    const first = view.screen();
    const frames = view.frames();

    // act
    t.mock.timers.tick(30_000);

    // assert
    assert.ok(first.includes(failure), first);
    assert.equal(view.screen(), first);
    assert.equal(view.frames(), frames);
  });

  test("TUI-S61: a new result has its own ten seconds", async (t) => {
    // arrange
    useTimers(t);
    const view = await resultOf();
    t.mock.timers.tick(9_000);

    // act
    const second = await view.press(enter);
    t.mock.timers.tick(9_900);
    const before = view.screen();
    t.mock.timers.tick(100);
    const after = view.screen();

    // assert
    assert.ok(second.includes(success), second);
    assert.equal(before, second);
    assert.ok(!after.includes(success), after);
  });

  test("TUI-S61: a closed browser draws nothing when the time is over", async (t) => {
    // arrange
    useTimers(t);
    const view = await resultOf();
    view.browser.dispose();
    const frames = view.frames();

    // act
    t.mock.timers.tick(30_000);

    // assert
    assert.equal(view.frames(), frames);
    assert.equal(view.screen(), "");
  });

  const cell = { x: 8, y: 9 };
  for (const [name, act] of [
    ["a key", (view: View) => view.key(up)],
    ["a paste", (view: View) => view.key("\x1b[200~lint\x1b[201~")],
    ["a click", (view: View) => click(view, "Info")],
    [
      "a turn of the wheel",
      (view: View) => {
        point(view, "wheel", cell, { wheelDelta: 1 });
        return view.screen();
      },
    ],
  ] as const) {
    test("TUI-S61: " + name + " ends a success and leaves an error", async () => {
      // arrange
      const done = await resultOf();
      const failed = await resultOf(refused);
      const shown = [done.screen(), failed.screen()];

      // act
      const after = [act(done), act(failed)];

      // assert
      assert.deepStrictEqual(
        [shown[0]?.includes(success), shown[1]?.includes(failure)],
        [true, true],
      );
      assert.deepStrictEqual(
        [after[0]?.includes(success), after[1]?.includes(failure)],
        [false, true],
      );
    });
  }

  for (const [name, input] of [
    ["another page", [end, enter]],
    ["Back", [escape]],
  ] as const) {
    test("TUI-S61: " + name + " ends an error", async () => {
      // arrange
      const view = await resultOf(refused);
      const first = view.screen();

      // act
      const after = await view.press(...input);
      const back = await view.press(escape);

      // assert
      assert.ok(first.includes(failure), first);
      assert.doesNotMatch(after + back, /Refused/u);
    });
  }

  test("TUI-S61: another tab ends an error, and scope and typing keep it", async () => {
    // arrange
    const view = setup(mixed([], ["fmt", "lint"]), {
      perform: (selection) =>
        selection.action === "info" ? answer(selection) : Promise.resolve(outcome(refused)),
    });
    const list = await view.press(right, " ");

    // act
    const kept = ["l", escape, scopeKey, scopeKey, scopeKey].map((input) => view.key(input));
    const other = view.key(right);
    const back = view.key(left);

    // assert
    assert.ok(list.includes(failure), list);
    assert.ok(
      kept.every((screen) => screen.includes(failure)),
      kept.join("\n"),
    );
    assert.doesNotMatch(other + back, /Refused/u);
  });

  test("TUI-S61: a success takes the place of an error", async () => {
    // arrange
    let works = false;
    const view = setup(mixed([], ["fmt"]), {
      perform: (selection) =>
        selection.action === "info"
          ? answer(selection)
          : Promise.resolve(outcome(works ? {} : refused)),
    });
    const first = await view.press(right, enter, enter);

    // act
    works = true;
    const second = await view.press(enter);

    // assert
    assert.ok(first.includes(failure), first);
    assert.ok(second.includes(success), second);
    assert.doesNotMatch(second, /Refused/u);
  });
});

/**
 * A browser with the offers app, lib and lint, and the installed plugin held.
 * Its commands wait for `finish`. The Info reads that `reads` names wait too.
 */
function heldBrowser(
  overrides: Partial<PluginBrowserOptions> = {},
  reads: Record<string, Promise<BrowserResult>> = {},
) {
  const go = delayedCommand();
  const markets = mixed(["app", "lib", "lint"], ["held", "kept"]);
  let fresh: MarketplaceEntry[] | undefined;
  const view = setup(markets, {
    refresh: () => (fresh ? Promise.resolve(fresh) : Promise.reject(new Error("private"))),
    perform: (selection) =>
      selection.action === "info" ? (reads[selection.plugin] ?? answer(selection)) : go.promise,
    ...overrides,
  });

  /** Ends the command. Without lists the refresh after it fails. */
  async function finish(after?: MarketplaceEntry[], changes: Partial<BrowserResult> = {}) {
    fresh = after;
    go.resolve(outcome(changes));
    await setImmediate();
  }

  return { view, finish };
}

const toInstall = [enter, enter, enter];
const afterInstall = () => mixed(["lib", "lint"], ["app", "held", "kept"]);

test("a change that ends on Pending refreshes that plan without moving the browser", async () => {
  // arrange
  let reads = 0;
  const { view, finish } = heldBrowser({
    readPending: () =>
      Promise.resolve([pending("project", reads++ === 0 ? ["Install app@tools"] : [])]),
  });

  // act
  const before = await view.press(...toInstall, escape, escape, right, right, right);
  await finish(afterInstall(), { reload: false });

  // assert
  assert.match(before, /Install app@tools/u);
  assert.match(view.screen(), /No pending changes\. Configuration edits appear here\./u);
  assert.equal(reads, 2);
});
const linesOf = ({ session }: View) => session.messages.map(({ lines }) => lines);
const actionsOf = (view: View) => view.calls.map(({ action }) => action);
const closeInput = "\x03";

test("PBO-04: an open message shows what a failed refresh adds to it", async () => {
  // arrange
  const lists = delayedCommand<MarketplaceEntry[]>();
  const { view, finish } = heldBrowser({ refresh: () => lists.promise });
  await view.press(...toInstall, escape, escape, right, right, right, right);
  await finish();
  const opened = await view.press(enter);

  // act
  lists.reject(new Error("private"));
  await setImmediate();
  const page = view.screen();

  // assert
  assert.match(opened, /‹ Message\nInstalled app\.\nScope: /u);
  assert.match(
    page,
    /‹ Message\nInstalled app\. Could not refresh the browser\. Close it and try again\.\nScope: /u,
  );
});

test("PBO-04: an open message stays when another browser cleared it", async () => {
  // arrange
  const view = messagesView([kept("Done.")]);
  await view.press(enter);

  // act
  view.session.clear();
  const page = view.screen();

  // assert
  assert.match(page, /‹ Message\nDone\.\n/u);
});

test("TUI-S61: quotes a catalog name on the second row of its error", () => {
  // arrange
  const name = "❯" + "x".repeat(50);
  const view = setup([market([plugin()]), market([], { name, pluginCount: undefined })]);

  // act
  const rows = view.browser.render(60).map(stripVTControlCharacters);

  // assert
  const first = rows.findIndex((row) => row.includes("⊘ Cannot read"));
  assert.deepStrictEqual(
    rows.slice(first, first + 3).map((row) => row.trimEnd()),
    ["  ⊘ Cannot read", "  │ " + name, "  [project]."],
  );
});

describe("free use while an operation runs", () => {
  test("PBO-02: its name stands above the hints on every page, in no error color", async () => {
    // arrange
    const { view } = heldBrowser({
      theme: {
        fg: (color, text) => (color === "error" ? "<" + text + ">" : text),
        bold: (text) => text,
        inverse: (text) => text,
      },
    });
    const pages = [await view.press(...toInstall)];

    // act
    for (const input of [
      escape,
      escape,
      "l",
      down,
      enter,
      escape,
      right,
      right,
      right,
      right,
      right,
    ]) {
      pages.push(await view.press(input));
    }

    // assert
    const titles = [/‹ Install · app/u, /‹ app/u, /○ app/u, /⌕ l\n/u, /❯ ○ lib/u, /‹ lib/u];
    for (const [index, page] of pages.entries()) {
      assert.match(page, titles[index] ?? /./u);
      assert.ok(page.includes("\nInstalling app…\n"), page);
    }

    assert.match(String(pages.at(-1)), /❯ Autoapply/u);
    assert.equal(view.exits(), 0);
  });

  test("PBO-02: a page that is read meanwhile opens with the new data and the result", async () => {
    // arrange
    const read = delayedCommand();
    const { view, finish } = heldBrowser({}, { lib: read.promise });
    const reading = await view.press(...toInstall, escape, escape, down, enter);

    // act
    await finish(mixed(["lint"], ["app", "held", "kept", "lib"]));
    const ended = view.screen();
    read.resolve(await answer({ ...plugin(), plugin: "lib", action: "info" }));
    await setImmediate();
    const opened = view.screen();

    // assert
    assert.ok(reading.includes("\nInstalling app…\n"), reading);
    assert.ok(ended.includes("\nWorking…\n"), ended);
    assert.doesNotMatch(ended, /Installed app/u);
    assert.match(opened, /‹ lib\n[\s\S]*Disable plugin[\s\S]*\n✓ Installed app\.\n/u);
  });

  test("PBO-02: a page that is read meanwhile opens for a plugin that is gone from the lists", async () => {
    // arrange
    const read = delayedCommand();
    const { view, finish } = heldBrowser({}, { lib: read.promise });
    await view.press(...toInstall, escape, escape, down, enter);
    await finish(mixed(["lint"], ["app"]));

    // act
    read.resolve(await answer({ ...plugin(), plugin: "lib", action: "info" }));
    await setImmediate();

    // assert
    assert.match(view.screen(), /‹ lib\n[\s\S]*\n✓ Installed app\.\n/u);
  });

  test("PBO-02: Install works on a page whose marketplace left its scope meanwhile", async () => {
    // arrange
    const other = market([installed({ name: "held", marketplace: "other" })], { name: "other" });
    const ofUser = market([installed({ scope: "user" })], { scope: "user" });
    const { view, finish } = heldBrowser({
      marketplaces: [other, market([plugin()]), ofUser],
    });
    await view.press(right, down, " ", right, down, enter, enter, enter);
    await finish([other, ofUser]);
    const page = view.screen();

    // act
    const form = await view.press(enter);

    // assert
    assert.match(page, /‹ fmt\n[\s\S]*❯ Install\nInfo\n✓ Disabled held\./u);
    assert.match(
      form,
      /‹ Install · fmt\n[\s\S]*Scope: Project \(this repository\)\n[\s\S]*❯ Install\n/u,
    );
    assert.deepStrictEqual(view.calls.at(-1), {
      action: "info",
      plugin: "fmt",
      marketplace: "tools",
      scope: "user",
    });
  });

  test("PBO-02: Ctrl+C on any page and Escape on a tab close the browser", async () => {
    // arrange
    const first = heldBrowser().view;
    const second = heldBrowser().view;
    await first.press(...toInstall);
    await second.press(...toInstall, escape, escape);

    // act
    first.key(closeInput);
    second.key(escape);

    // assert
    assert.deepStrictEqual([first.exits(), second.exits()], [1, 1]);
  });

  for (const { title, after, changes, notice, message } of [
    {
      title: "a success",
      after: afterInstall(),
      changes: {},
      notice: "✓ Installed app.",
      message: "Installed app.",
    },
    {
      title: "an error",
      after: afterInstall(),
      changes: { success: false, reload: false, text: "Refused." },
      notice: "⊘ Refused.",
      message: "Refused.",
    },
    {
      title: "a success before a failed refresh",
      after: undefined,
      changes: {},
      notice: "✓ Installed app. Could not refresh the browser. Close it and try again.",
      message: "Installed app. Could not refresh the browser. Close it and try again.",
    },
  ]) {
    test("PBO-02: " + title + " leaves the open page, its field and its marker alone", async () => {
      // arrange
      const { view, finish } = heldBrowser();
      const field = await view.press(...toInstall, escape, escape, ...Array.from("lin"), left);

      // act
      await finish(after, changes);
      const ended = view.screen();
      const typed = view.key("t");

      // assert
      assert.ok(ended.includes("\n" + notice + "\n"), ended);
      assert.equal(fieldRow(ended), fieldRow(field));
      assert.match(ended, /○ lint /u);
      assert.equal(fieldRow(typed), "❯ ⌕ litn");
      assert.deepStrictEqual(linesOf(view), [[message]]);
      assert.deepStrictEqual(actionsOf(view), ["info", "info", "install"]);
    });

    test("PBO-02: " + title + " does not close the page of another plugin", async () => {
      // arrange
      const { view, finish } = heldBrowser();
      const before = await view.press(...toInstall, escape, escape, down, enter, down);

      // act
      await finish(after, changes);
      const ended = view.screen();
      const back = await view.press(escape);

      // assert
      assert.match(before, /‹ lib\n[\s\S]*❯ Info\n/u);
      assert.match(ended, /‹ lib\n[\s\S]*❯ Info\n/u);
      assert.ok(ended.includes("\n" + notice + "\n"), ended);
      assert.match(String(focusedRow(back)), /❯ ○ lib /u);
      // The page is read again only when the lists are new.
      const renewed = after ? ["info"] : [];
      assert.deepStrictEqual(actionsOf(view), ["info", "info", "install", "info", ...renewed]);
    });
  }

  test("PBO-02: an input in the open field right after a result is not lost", async () => {
    // arrange
    const { view, finish } = heldBrowser();
    await view.press(...toInstall, escape, escape, ...Array.from("li"));
    await finish(afterInstall());

    // act
    view.browser.handleInput("n");

    // assert
    assert.equal(fieldRow(view.screen()), "❯ ⌕ lin");
  });

  test("PBO-02: an open field keeps its text over a list that is empty now", async () => {
    // arrange
    const { view, finish } = heldBrowser();
    await view.press(...toInstall, escape, escape, ...Array.from("li"));
    await finish([]);

    // act
    const typed = view.key("b");
    const cleared = view.key(escape);
    const list = view.key(escape);

    // assert
    assert.equal(fieldRow(typed), "❯ ⌕ lib");
    assert.equal(fieldRow(cleared), "❯ ⌕ Search plugins…");
    assert.equal(fieldRow(list), undefined);
    assert.equal(view.exits(), 0);
  });

  test("PBO-02: an open field of a catalog keeps its text when the catalog is empty now", async () => {
    // arrange
    const { view, finish } = heldBrowser();
    await view.press(...toInstall, escape, escape, right, right, enter, enter, ...Array.from("li"));
    await finish([market([])]);

    // act
    const typed = view.key("b");

    // assert
    assert.equal(fieldRow(typed), "❯ ⌕ lib");
  });

  test("PBO-02: Enter runs nothing on a row that came under the marker unseen", async () => {
    // arrange
    const { view, finish } = heldBrowser();
    await view.press(...toInstall, escape, escape);
    await finish(afterInstall());

    // act
    view.browser.handleInput(enter);
    const calls = actionsOf(view);
    const list = view.screen();
    const opened = await view.press(enter);

    // assert
    assert.deepStrictEqual(calls, ["info", "info", "install"]);
    assert.match(String(focusedRow(list)), /❯ ○ lib /u);
    assert.match(opened, /‹ lib/u);
  });

  test("PBO-02: Enter opens the marked plugin at once when the marker stayed on it", async () => {
    // arrange
    const { view, finish } = heldBrowser();
    await view.press(...toInstall, escape, escape, down);
    await finish(afterInstall());

    // act
    view.browser.handleInput(enter);
    await setImmediate();

    // assert
    assert.match(view.screen(), /‹ lib/u);
  });

  for (const [title, keys, offers, mark] of [
    ["finds its action again", [down], ["lib"], "Info"],
    ["falls back to Info", [], ["lib"], "Info"],
    ["stays on an action that is still there", [], ["app", "lib"], "Install"],
  ] as const) {
    test("PBO-02: the marker on the page of the plugin " + title, async () => {
      // arrange
      const { view, finish } = heldBrowser();
      await view.press(...toInstall, escape, ...keys);

      // act
      await finish(mixed([...offers], offers.length === 1 ? ["app"] : []));

      // assert
      const page = view.screen();
      assert.match(page, /‹ app\n/u);
      assert.ok(page.includes("\n❯ " + mark + "\n"), page);
      assert.equal(page.includes("Uninstall"), offers.length === 1);
    });
  }

  test("PBO-02: a result ends a press, so that no other row takes its release", async () => {
    // arrange
    const { view, finish } = heldBrowser();
    await view.press(...toInstall, escape, escape, down);
    const cell = cellOf(view, "○ lib");
    point(view, "press", cell);

    // act
    await finish(afterInstall());
    view.screen();
    point(view, "release", cell);
    await setImmediate();

    // assert
    assert.deepStrictEqual(actionsOf(view), ["info", "info", "install"]);
    assert.doesNotMatch(view.screen(), /‹/u);
  });

  for (const [title, keys] of [
    ["Clear messages", [clearKey, right, enter]],
    ["Dismiss message", [enter, enter]],
  ] as const) {
    test(
      "PBO-04: " + title + " works meanwhile, and the result still gets its message",
      async () => {
        // arrange
        const { view, finish } = heldBrowser();
        view.session.add(kept("Before."));
        await view.press(...toInstall, escape, escape, right, right, right, right);

        // act
        const after = await view.press(...keys);
        const between = linesOf(view);
        await finish(afterInstall());

        // assert
        assert.match(after, /No messages[\s\S]*\nInstalling app…\n/u);
        assert.deepStrictEqual(between, []);
        assert.deepStrictEqual(linesOf(view), [["Installed app."]]);
        assert.match(view.screen(), /\n✓ Installed app\.\n/u);
      },
    );
  }

  test("PBO-04: a message that the user clears before a failed refresh stays away", async () => {
    // arrange
    const lists = delayedCommand<MarketplaceEntry[]>();
    const { view, finish } = heldBrowser({ refresh: () => lists.promise });
    await view.press(...toInstall, escape, escape, right, right, right, right);
    await finish();
    const counted = view.screen();

    // act
    await view.press(clearKey, right, enter);
    lists.reject(new Error("private"));
    await setImmediate();

    // assert
    assert.match(counted, /Messages \(1\)[\s\S]*\nInstalling app…\n[^\n]*Changes applied/u);
    assert.deepStrictEqual(linesOf(view), []);
    assert.match(view.screen(), /\n✓ Installed app\. Could not refresh/u);
  });

  test("PBO-04: a browser that closes before the lists are read has the message", async () => {
    // arrange
    const lists = delayedCommand<MarketplaceEntry[]>();
    const { view, finish } = heldBrowser({ refresh: () => lists.promise });
    await view.press(...toInstall);
    await finish();
    view.key(closeInput);
    const frames = view.frames();

    // act
    lists.resolve(afterInstall());
    await view.browser.settle();

    // assert
    assert.deepStrictEqual(linesOf(view), [["Installed app."]]);
    assert.equal(view.session.reloadDue, true);
    assert.equal(view.frames(), frames);
    assert.equal(view.exits(), 1);
  });

  test("TUI-S61: the time of an earlier success cannot end a later result", async (t) => {
    // arrange
    t.mock.timers.enable({ apis: ["setTimeout"] });
    let go = delayedCommand();
    const view = setup(mixed([], ["held", "kept"]), {
      perform: (selection) => (selection.action === "info" ? answer(selection) : go.promise),
    });
    await view.press(right, " ");
    go.resolve(outcome());
    await setImmediate();
    const first = view.screen();
    go = delayedCommand();
    t.mock.timers.tick(9_000);
    await view.press(down, " ");
    go.resolve(outcome());
    await setImmediate();
    const second = view.screen();

    // act
    t.mock.timers.tick(9_900);
    const before = view.screen();
    t.mock.timers.tick(100);
    const after = view.screen();

    // assert
    assert.match(first, /\n✓ Disabled held\.\n/u);
    assert.match(second, /\n✓ Disabled kept\.\n/u);
    assert.equal(before, second);
    assert.doesNotMatch(after, /✓ Disabled/u);
  });

  test("PBO-02: Escape during the read behind a result shows the result on the page before", async () => {
    // arrange
    const read = delayedCommand();
    const reads: Record<string, Promise<BrowserResult>> = {};
    const { view, finish } = heldBrowser({}, reads);
    await view.press(...toInstall);
    reads.app = read.promise;
    await finish(afterInstall());
    const reading = view.screen();

    // act
    const back = view.key(escape);
    read.resolve(outcome());
    await setImmediate();

    // assert
    assert.ok(reading.includes("\nInstalling app…\n"), reading);
    assert.match(back, /\n✓ Installed app\.\n/u);
    assert.doesNotMatch(back, /Installing/u);
    assert.equal(view.screen(), back);
  });
});

describe("a change with Space", () => {
  test("TUI-S31: keeps the list and its keys while the plugin is read", async () => {
    // arrange
    const read = delayedCommand();
    const { view, finish } = heldBrowser({}, { held: read.promise });
    const list = await view.press(right);

    // act
    const started = await view.press(" ");
    const moved = view.key(down);
    read.resolve(await answer({ ...plugin(), plugin: "held", action: "info" }));
    await setImmediate();
    const calls = actionsOf(view);
    await finish([
      market([
        installed({ name: "kept" }),
        installed({ name: "held", status: "disabled" }),
        installed({ name: "app" }),
      ]),
    ]);

    // assert
    const feedback = "\nClosing stops this change before it starts.\nDisabling held…";
    assert.equal(bodyOf(started).replace(feedback, ""), bodyOf(list));
    assert.match(String(focusedRow(moved)), /● kept /u);
    assert.deepStrictEqual(calls, ["info", "disable"]);
    const ended = view.screen();
    assert.match(ended, /● app [\s\S]*◍ held [\s\S]*\n✓ Disabled held\.\n/u);
    assert.match(String(focusedRow(ended)), /● kept /u);
  });

  test("TUI-S31: leaves a user on another tab there", async () => {
    // arrange
    const { view, finish } = heldBrowser();
    await view.press(right, " ", right, enter);

    // act
    await finish(mixed(["app", "lib", "lint"], ["held", "kept"]));

    // assert
    assert.match(view.screen(), /‹ tools \[project\][\s\S]*\n✓ Disabled held\.\n/u);
  });

  for (const { title, read, lines } of [
    {
      title: "has the status failed",
      read: () =>
        Promise.resolve(
          outcome({
            text: "Cannot read held.\nBroken.",
            info: {
              name: "held",
              status: "failed",
              reasons: ["unreadable"],
              componentsResolved: false,
            },
          }),
        ),
      lines: ["Cannot read held.", "Broken."],
    },
    {
      title: "names another plugin",
      read: () => Promise.resolve(outcome({ text: "Not found." })),
      lines: ["Not found."],
    },
    { title: "breaks", read: () => Promise.reject(new Error("private")), lines: [] },
  ] satisfies { title: string; read: () => Promise<BrowserResult>; lines: string[] }[]) {
    test("TUI-S31: runs no command when the Info of the plugin " + title, async () => {
      // arrange
      let refreshes = 0;
      const view = setup(mixed([], ["held", "kept"]), {
        perform: read,
        refresh: () => {
          refreshes++;
          return Promise.resolve([]);
        },
      });
      const list = await view.press(right);

      // act
      const after = await view.press(" ");

      // assert
      const sentence = "Disable failed for held [project]. Cannot inspect this plugin.";
      assert.equal(bodyOf(after).replace("\n⊘ " + sentence + " See Messages.", ""), bodyOf(list));
      assert.deepStrictEqual(actionsOf(view), ["info"]);
      assert.equal(refreshes, 0);
      assert.equal(view.session.reloadDue, false);
      assert.deepStrictEqual(linesOf(view), [[sentence, ...lines]]);
      assert.equal(view.session.messages[0]?.isError, true);
    });
  }

  test("PBO-03: closing during the read of the plugin drops the change", async () => {
    // arrange
    const read = delayedCommand();
    const { view } = heldBrowser({}, { held: read.promise });
    const progress = await view.press(right, " ");
    view.key(closeInput);
    let isSettled = false;
    const settled = view.browser.settle().then(() => {
      isSettled = true;
    });
    await setImmediate();
    const before = isSettled;

    // act
    read.resolve(await answer({ ...plugin(), plugin: "held", action: "info" }));
    await settled;

    // assert
    assert.match(progress, /Closing stops this change before it starts\./u);
    assert.equal(before, false);
    assert.deepStrictEqual(actionsOf(view), ["info"]);
    assert.deepStrictEqual(linesOf(view), []);
    assert.equal(view.session.reloadDue, false);
  });

  test("PBO-03: closing after the command started waits for its result", async () => {
    // arrange
    const { view, finish } = heldBrowser();
    await view.press(right, " ");
    view.key(closeInput);
    let isSettled = false;
    const settled = view.browser.settle().then(() => {
      isSettled = true;
    });
    await setImmediate();
    const before = isSettled;

    // act
    await finish();
    await settled;

    // assert
    assert.equal(before, false);
    assert.deepStrictEqual(linesOf(view), [["Disabled held."]]);
    assert.equal(view.session.reloadDue, true);
    assert.equal(view.exits(), 1);
  });
});

describe("a second operation while one runs", () => {
  const still = (row: string) =>
    row
      .replace(
        /^(I)nstalling|^(U)ninstalling|^(D)isabling/u,
        (verb) => "Still " + verb.toLowerCase(),
      )
      .replace("…", ". Wait for it to finish.");
  const both = { layer: "both" } as const;
  const markets = [
    market([
      plugin({ name: "app" }),
      plugin({ name: "lib" }),
      plugin({ name: "solo" }),
      installed({ name: "held", ...both }),
      installed({ name: "off", status: "disabled" }),
    ]),
    market([plugin({ name: "app", scope: "user" }), installed({ name: "solo", scope: "user" })], {
      scope: "user",
    }),
  ];
  const toLists = [escape, escape];
  const toHeld = [right, enter];
  const inert = "\x1b[24~";
  const running = {
    install: { start: toInstall, row: "Installing app…" },
    disable: { start: [...toHeld, enter, down, enter], row: "Disabling held…" },
    uninstall: {
      start: [...toHeld, down, down, down, enter, down, enter, right, enter],
      row: "Uninstalling held…",
    },
  };
  const press = (input: string) => (view: View) => {
    view.browser.handleInput(input);
  };

  const pressOn = (text: string) => (view: View) => {
    click(view, text);
  };

  for (const { name, during = "install", keys = [], act } of [
    { name: "Install on the form", act: press(enter) },
    { name: "Install on the form by click", act: pressOn("❯ Install") },
    { name: "Scope", keys: [home], act: press(enter) },
    { name: "Scope by click", keys: [home], act: pressOn("( ) Project") },
    { name: "Configuration", keys: [home, down], act: press(enter) },
    { name: "Configuration by click", keys: [home, down], act: pressOn("( ) Local") },
    { name: "Partial", keys: [up], act: press(" ") },
    { name: "Partial by click", keys: [up], act: pressOn("[ ] Partial") },
    { name: "Install", keys: [...toLists, ...Array.from("lib"), enter, enter], act: press(enter) },
    {
      name: "Install in another scope",
      keys: [...toLists, right, end, enter, down, down],
      act: press(enter),
    },
    { name: "Disable plugin", keys: [...toLists, ...toHeld], act: press(enter) },
    { name: "Uninstall", keys: [...toLists, ...toHeld, down, down, down], act: press(enter) },
    {
      name: "Uninstall by click",
      keys: [...toLists, ...toHeld, down, down, down],
      act: pressOn("Uninstall"),
    },
    { name: "Reinstall", keys: [...toLists, ...toHeld, down, down], act: press(enter) },
    { name: "Enable plugin", keys: [...toLists, right, down, enter], act: press(enter) },
    { name: "Space on Installed", keys: [...toLists, right], act: press(" ") },
    { name: "Reload now by key", act: press(reloadKey) },
    { name: "Reload now by click", act: pressOn("Changes applied") },
    { name: "Autoapply in Settings", keys: [...toLists, left], act: press(enter) },
    { name: "Reset in Settings", keys: [...toLists, left, down, down], act: press(enter) },
    {
      name: "Reload now in Settings",
      keys: [...toLists, left, down, down, down],
      act: press(enter),
    },
    {
      name: "Reload now in Settings by click",
      keys: [...toLists, left, down, down, down],
      act: pressOn("❯ Reload"),
    },
    { name: "Disable on its form", during: "disable", act: press(enter) },
    { name: "Configuration of Disable", during: "disable", keys: [up], act: press(right) },
    { name: "Cancel", during: "uninstall", keys: [left], act: press(enter) },
    { name: "Cancel by click", during: "uninstall", keys: [left], act: pressOn("Cancel") },
    { name: "Uninstall after the question", during: "uninstall", act: press(enter) },
    { name: "Uninstall on its form", during: "uninstall", keys: [escape], act: press(enter) },
    {
      name: "Configuration of Uninstall",
      during: "uninstall",
      keys: [escape, up],
      act: press(enter),
    },
  ] satisfies {
    name: string;
    during?: keyof typeof running;
    keys?: string[];
    act: (view: View) => void;
  }[]) {
    test("PBO-02: " + name + " only says what still runs", async () => {
      // arrange
      const { start, row } = running[during];
      const go = delayedCommand();
      const view = setup(markets, {
        perform: (selection) => (selection.action === "info" ? answer(selection) : go.promise),
      });
      view.session.changed();
      const before = await view.press(...start, ...keys);
      const { length } = view.calls;

      // act
      act(view);
      await setImmediate();
      const refused = view.screen();
      const after = view.key(inert);

      // assert
      assert.ok(before.includes("\n" + row + "\n"), before);
      assert.equal(refused, before.replace("\n" + row + "\n", "\n" + still(row) + "\n"));
      assert.equal(after, before);
      assert.equal(view.calls.length, length);
      assert.equal(view.exits(), 0);
      assert.deepStrictEqual(linesOf(view), []);
    });
  }

  const ended = (name: string): BulkMember => ({
    name,
    kind: "done",
    reasons: [],
    isPartial: false,
    lines: ["held@tools [project]: done."],
  });
  for (const [verb, start, partial, lines] of [
    ["enable", [right, down, enter, enter], {}, ["Enabled off."]],
    ["disable", running.disable.start, {}, ["Disabled held in Base."]],
    ["uninstall", running.uninstall.start, {}, ["Uninstalled held."]],
    [
      "update",
      [...toHeld, down, enter, enter],
      {
        change: { kind: "updated", from: "1.0.0", to: "2.0.0" },
        notes: ["Omitted: unsupported hooks."],
      },
      ["Updated held: 1.0.0 \u2192 2.0.0. Omitted: unsupported hooks."],
    ],
    [
      "reinstall",
      [...toHeld, down, down, enter, end, enter],
      { change: { kind: "reinstalled" }, notes: ["Data kept."] },
      ["Reinstalled held. Data kept."],
    ],
    [
      "reinstalling plugins",
      [...toReinstallAll, home, enter],
      { bulk: { members: [ended("held")], notes: [] } },
      ["Reinstalled 1 plugin.", "held@tools [project]: done."],
    ],
    [
      "prune",
      [...toPrune, end, enter],
      { bulk: { members: [ended("held@tools")], notes: [] } },
      ["Pruned 1 unused dependency: held@tools", "held@tools [project]: done."],
    ],
  ] satisfies [string, string[], Partial<BrowserResult>, string[]][]) {
    test("PBO-03: " + verb + " has no Cancel, and it ends after the browser closes", async () => {
      // arrange
      const go = delayedCommand();
      const given: unknown[] = [];
      const view = setup(markets, {
        perform(selection, _check, control) {
          given.push(control);
          return selection.action === "info" ? answer(selection) : go.promise;
        },
      });
      const working = await view.press(...start);
      const { length } = view.calls;

      // act
      const after = await view.press("\x18");
      const refused = await view.press(enter);
      view.key(closeInput);
      const settled = view.browser.settle();
      go.resolve(outcome(partial));
      await settled;

      // assert
      assert.match(
        working,
        /\n(?:Enabling|Disabling|Uninstalling|Updating|Reinstalling|Pruning) (?:off|held|plugins|unused dependencies)…\n/u,
      );
      assert.equal(after, working);
      assert.doesNotMatch(working, /\^X/u);
      assert.match(refused, new RegExp("\nStill " + verb.slice(0, -1), "u"));
      assert.deepStrictEqual([...new Set(given)], [undefined]);
      assert.equal(view.calls.length, length);
      assert.deepStrictEqual(linesOf(view), [lines]);
      assert.equal(view.session.reloadDue, true);
      assert.equal(view.exits(), 1);
    });
  }

  test("PBO-02: nothing that was refused runs later, and the result names the submit", async () => {
    // arrange
    const { view, finish } = heldBrowser();
    await view.press(...toInstall, up, enter, down, enter, enter, reloadKey);

    // act
    await finish(afterInstall());
    const ended = await view.press(inert);

    // assert
    assert.deepStrictEqual(actionsOf(view), ["info", "info", "install", "info"]);
    assert.equal(view.exits(), 0);
    assert.deepStrictEqual(linesOf(view), [["Installed app."]]);
    assert.deepStrictEqual(view.session.messages[0]?.commands, [
      "/claude:plugin install app@tools --scope project",
    ]);
    assert.doesNotMatch(ended, /Still|Installing/u);
  });

  test("PBO-06: Ctrl+R without a due reload does nothing during an operation either", async () => {
    // arrange
    const { view } = heldBrowser();
    const before = await view.press(...toInstall);

    // act
    const after = view.key(reloadKey);

    // assert
    assert.equal(after, before);
  });
});

describe("Fetch", () => {
  const remote = (more: Partial<PluginEntry> = {}) =>
    plugin({ status: "remote", version: undefined, fetchable: true, ...more });
  const inUser = (entry: PluginEntry) => market([{ ...entry, scope: "user" }], { scope: "user" });
  /** The controls of a plugin page, with the marker. */
  const menuOf = (screen: string) =>
    screen.match(
      /^(?:❯ )?(?:Install|Disable plugin|Update now|Reinstall|Uninstall|Fetch|Info)(?=$| in )/gmu,
    );

  /** A browser whose lists are `after` when the fetch has ended with `changes`. */
  const fetching = (
    before: MarketplaceEntry[],
    after: MarketplaceEntry[] = before,
    changes: Partial<BrowserResult> = {},
  ) =>
    setup(before, {
      refresh: () => Promise.resolve(after),
      perform: (selection) =>
        selection.action === "info"
          ? answer(selection)
          : Promise.resolve(outcome({ reload: false, ...changes })),
    });

  for (const { title, entry, keys, expected } of [
    {
      title: "a remote plugin",
      entry: remote(),
      keys: [enter],
      expected: ["❯ Install", "Fetch", "Info"],
    },
    {
      title: "an available plugin that can change",
      entry: plugin({ fetchable: true }),
      keys: [enter],
      expected: ["❯ Install", "Fetch", "Info"],
    },
    {
      title: "an installed plugin that can change",
      entry: installed({ fetchable: true }),
      keys: [right, enter],
      expected: ["❯ Disable plugin", "Update now", "Reinstall", "Uninstall", "Fetch", "Info"],
    },
    {
      title: "a plugin with nothing to fetch",
      entry: plugin(),
      keys: [enter],
      expected: ["❯ Install", "Info"],
    },
  ]) {
    test("PBC-05: the page of " + title + " offers " + expected.join(", "), async () => {
      // arrange
      const view = setup([market([entry])], { perform: answer });

      // act
      const page = await view.press(...keys);

      // assert
      assert.deepStrictEqual(menuOf(page), expected, page);
    });
  }

  test("PBC-05: a page offers no Fetch when only the other scope can fetch", async () => {
    // arrange
    const view = setup([market([installed()]), inUser(plugin({ fetchable: true }))], {
      perform: answer,
    });

    // act
    const page = await view.press(right, enter);

    // assert
    assert.deepStrictEqual(menuOf(page), [
      "❯ Disable plugin",
      "Update now",
      "Reinstall",
      "Uninstall",
      "Install",
      "Info",
    ]);
  });

  test("PBC-05: one press fetches, and the page and the list show what is there now", async () => {
    // arrange
    const view = fetching([market([remote()])], [market([plugin({ fetchable: true })])]);
    await view.press(enter);

    // act
    const page = await view.press(down, enter);
    const list = await view.press(escape);

    // assert
    assert.match(page, /Status: +○ available[\s\S]*Version: +1\n[\s\S]*✓ Fetched fmt\.\n/u);
    assert.deepStrictEqual(menuOf(page), ["Install", "❯ Fetch", "Info"]);
    assert.doesNotMatch(page, /Reload now/u);
    assert.equal(focusedRow(list), "❯ ○ fmt (available)  @tools  [project]");
    assert.deepStrictEqual(actionsOf(view), ["info", "fetch", "info"]);
    const selection = {
      action: "fetch",
      plugin: "fmt",
      marketplace: "tools",
      scope: "project",
      local: false,
    };
    assert.deepStrictEqual(view.calls[1], selection);
    assert.deepStrictEqual(view.session.messages, [
      {
        id: 0,
        lines: ["Fetched fmt."],
        isError: false,
        scopes: ["project"],
        commands: ["/claude:plugin fetch fmt@tools --scope project"],
        selection,
        from: "project",
        mayRetry: false,
        unfinished: [],
        needing: undefined,
        confirmed: undefined,
      },
    ]);
  });

  test("PBC-05: the marker goes to Info when nothing is left to fetch", async () => {
    // arrange
    const view = fetching([market([remote()])], [market([plugin()])]);

    // act
    const page = await view.press(enter, down, enter);

    // assert
    assert.deepStrictEqual(menuOf(page), ["Install", "❯ Info"]);
  });

  test("PBO-02: the row names the fetch, and a second one waits", async () => {
    // arrange
    const go = delayedCommand();
    const view = setup([market([remote()])], {
      perform: (selection) => (selection.action === "info" ? answer(selection) : go.promise),
    });

    // act
    const running = await view.press(enter, down, enter);
    const refused = await view.press(enter);

    // assert
    assert.match(running, /\nFetching fmt… {3}Cancel \^X\n/u);
    assert.match(refused, /\nStill fetching\. Wait for it to finish\. {3}Cancel \^X\n/u);
    assert.deepStrictEqual(actionsOf(view), ["info", "fetch"]);
  });

  for (const { title, keys, scope, place } of [
    { title: "the scope of the page", keys: [end, enter], scope: "project", place: "Project" },
    {
      title: "the scope that the user chooses",
      keys: [up, right, end, enter],
      scope: "user",
      place: "User",
    },
  ]) {
    test("PBC-05: a fetch in one of two scopes runs in " + title, async () => {
      // arrange
      const held = installed({ fetchable: true });
      const view = fetching([market([held]), inUser(held)]);
      await view.press(right, enter, end, up);
      const form = await view.press(enter);

      // act
      const page = await view.press(...keys);

      // assert
      assert.match(form, /‹ Fetch · fmt\n/u);
      assert.match(
        form,
        /Scope: \(x\) Project \(this repository\) {2}\( \) User \(all projects\)/u,
      );
      assert.doesNotMatch(form, /Configuration/u);
      assert.equal(view.calls.at(-2)?.scope, scope);
      assert.equal(view.calls.filter(({ action }) => action === "fetch").length, 1);
      assert.ok(page.includes("✓ Fetched fmt in " + place + " scope."), page);
    });
  }

  test("PBO-04: a failed fetch says why, without a credential or a private path", async () => {
    // arrange
    const view = fetching([market([plugin({ fetchable: true })])], undefined, {
      success: false,
      text: "unused",
      failure: {
        reason: "source missing",
        causes: [
          "git clone failed: not-found, exit code 128",
          "fatal: https://alice:demo@example.test/fmt.git not found in /home/alice/clones/fmt",
        ],
      },
    });

    // act
    const page = await view.press(enter, down, enter);

    // assert
    assert.match(page, /⊘ Fetch failed for fmt: source missing\. See Messages\.$/mu);
    assert.match(page, /Version: +1\n/u);
    assert.deepStrictEqual(menuOf(page), ["Install", "❯ Fetch", "Info"]);
    assert.equal(view.session.messages[0]?.isError, true);
    assert.deepStrictEqual(linesOf(view), [
      [
        "Fetch failed for fmt: source missing.",
        "git clone failed: not-found, exit code 128",
        "fatal: https://***@example.test/fmt.git not found in fmt",
      ],
    ]);
  });

  test("PBO-04: a failed fetch keeps its causes when the lists cannot be read after it", async () => {
    // arrange
    const failure = { reason: "network unreachable", causes: ["git clone failed: network"] };
    const view = setup([market([remote()])], {
      refresh: () => Promise.reject(new Error("private")),
      perform: (selection) =>
        selection.action === "info"
          ? answer(selection)
          : Promise.resolve(outcome({ success: false, reload: false, failure })),
    });

    // act
    await view.press(enter, down, enter);

    // assert
    assert.deepStrictEqual(linesOf(view), [
      [
        "Fetch failed for fmt: network unreachable. Could not refresh the browser. Close it and try again.",
        "git clone failed: network",
      ],
    ]);
  });

  test("PBC-05: a plugin that is up to date is a result and no error", async () => {
    // arrange
    const text = "Nothing to fetch: fmt is up to date.";
    const view = fetching([market([plugin({ fetchable: true })])], undefined, {
      success: false,
      text,
      unchanged: true,
    });

    // act
    const page = await view.press(enter, down, enter);

    // assert
    assert.ok(page.includes("✓ " + text), page);
    assert.equal(view.session.messages[0]?.isError, false);
  });

  const cancelKey = "\x18";
  const report = { fetched: [], failed: [], canceled: [], notStarted: [], unread: [] };
  const of = (name: string): FetchedSource => ({
    scope: "project",
    marketplace: "tools",
    plugin: name,
  });
  /** The rows of a marketplace that a key can choose. */
  const marketMenuOf = (screen: string) =>
    screen.match(/^(?:❯ )?(?:Browse plugins \(\d+\)|Info|Fetch plugins)$/gmu);

  /** A browser whose fetch waits for `finish` and reports through `follow`. */
  function heldFetch(
    markets: MarketplaceEntry[],
    overrides: Partial<PluginBrowserOptions> = {},
    reads: Record<string, Promise<BrowserResult>> = {},
  ) {
    const go = delayedCommand();
    let control: FetchControl | undefined;
    let aborts = 0;
    const view = setup(markets, {
      perform(selection, _offer, given) {
        if (selection.action === "info") {
          return reads[selection.plugin] ?? answer(selection);
        }

        control = given;
        given?.signal.addEventListener("abort", () => {
          aborts++;
        });
        return go.promise;
      },
      ...overrides,
    });
    const follow = (event: FetchProgress) => {
      control?.onProgress(event);
      return view.screen();
    };

    const finish = async (changes: Partial<BrowserResult> = {}) => {
      go.resolve(outcome({ success: false, reload: false, ...changes }));
      await setImmediate();
      return view.screen();
    };

    return { view, aborts: () => aborts, follow, finish };
  }

  for (const { title, plugins, expected } of [
    {
      title: "with a source to fetch offers it last",
      plugins: [plugin(), remote({ name: "far" })],
      expected: ["❯ Browse plugins (2)", "Fetch plugins"],
    },
    {
      title: "without a source offers no fetch",
      plugins: [plugin()],
      expected: ["❯ Browse plugins (1)"],
    },
  ]) {
    test("PBC-05: a marketplace " + title, async () => {
      // arrange
      const view = setup([market(plugins)]);

      // act
      const page = await view.press(...toMarket);

      // assert
      assert.deepStrictEqual(marketMenuOf(page), expected, page);
    });
  }

  test("PBC-05: a fetch of a marketplace runs in its scope and leaves the marker on it", async () => {
    // arrange
    const view = fetching([market([remote()])], undefined, {
      success: false,
      report: { ...report, fetched: [of("fmt")] },
    });

    // act
    const page = await view.press(...toMarket, down, down, enter);
    const message = await view.press(escape, right, right, enter);
    const opened = await view.press(enter);

    // assert
    const selection = { action: "fetch", marketplace: "tools", scope: "project" };
    assert.deepStrictEqual(view.calls, [selection]);
    assert.ok(page.includes("✓ Fetched 1 plugin of tools."), page);
    assert.deepStrictEqual(marketMenuOf(page), ["Browse plugins (1)", "❯ Fetch plugins"]);
    assert.match(
      message,
      /‹ Message\nFetched 1 plugin of tools\.\nScope: \[project\]\n\/claude:plugin fetch @tools --scope project\n❯ Open marketplace\nDismiss message\n/u,
    );
    assert.match(opened, /‹ tools \[project\]\n/u);
    assert.deepStrictEqual(view.session.messages[0]?.selection, selection);
  });

  test("PBC-05: a fetch names the scope when the other scope has the marketplace too", async () => {
    // arrange
    const view = fetching([market([remote()]), inUser(remote())], undefined, {
      success: false,
      report: { ...report, fetched: [of("fmt")] },
    });

    // act
    const page = await view.press(right, right, down, enter, end, up, up, enter);

    // assert
    assert.ok(page.includes("✓ Fetched 1 plugin of tools in User scope."), page);
    assert.equal(view.calls[0]?.scope, "user");
  });

  test("PBC-05: a message offers no marketplace that is gone", async () => {
    // arrange
    const view = fetching([market([remote()])], [market([plugin()], { name: "else" })], {
      success: false,
      report,
    });

    // act
    const message = await view.press(...toMarket, down, down, enter, escape, right, right, enter);

    // assert
    assert.match(message, /fetch @tools --scope project\n❯ Dismiss message\n/u);
    assert.doesNotMatch(message, /Open/u);
  });

  for (const columns of [60, 61, 79, 80, 100]) {
    test("PBO-02: the count and Cancel show at " + String(columns) + " columns", async () => {
      // arrange
      const name = "a-plugin-with-a-very-long-name-that-goes-on-and-on-over-the-whole-row-and-more";
      const { view, follow } = heldFetch([market([remote({ name })])]);
      view.terminal.columns = columns;
      await view.press(...toMarket, down, down, enter);
      follow({ kind: "started", sources: Array.from({ length: 12 }, () => of(name)) });

      // act
      follow({ kind: "begun", source: of(name) });

      // assert
      const row = frameOf(view).find((line) => line.includes("Fetching a-plugin"));
      assert.match(String(row), /^ {2}Fetching a-plugin.*…: 0 of 12 done {3}Cancel \^X *$/u);
      assert.ok(visibleWidth(String(row).trimEnd()) <= columns - 1, row);
    });
  }

  test("PBO-02: the row of a fetch follows its events, and the fetch of one plugin does not", async () => {
    // arrange
    const several = heldFetch([market([remote()])]);
    const single = heldFetch([market([remote()])]);
    await several.view.press(...toMarket, down, down, enter);
    await single.view.press(enter, down, enter);
    const events: FetchProgress[] = [
      { kind: "started", sources: [of("one"), of("two")] },
      { kind: "begun", source: of("one") },
      { kind: "settled", source: of("one"), outcome: "fetched" },
    ];

    // act
    const frames = several.view.frames();
    const rows = events.map((event) => /^.*Cancel \^X$/mu.exec(several.follow(event))?.[0]);
    const drawn = several.view.frames() - frames;
    const one = events.map((event) => single.follow(event)).at(-1);

    // assert
    assert.deepStrictEqual(rows, [
      "Fetching tools…   Cancel ^X",
      "Fetching one@tools: 0 of 2 done   Cancel ^X",
      "Fetching one@tools: 1 of 2 done   Cancel ^X",
    ]);
    assert.equal(drawn, 3);
    assert.match(String(one), /\nFetching fmt… {3}Cancel \^X\n/u);
  });

  for (const { title, cancel } of [
    {
      title: "Ctrl+X",
      cancel: (view: View) => {
        view.browser.handleInput(cancelKey);
      },
    },
    { title: "a click on Cancel", cancel: (view: View, cell: Cell) => void clickAt(view, cell) },
  ]) {
    test("PBO-03: " + title + " stops a fetch once and waits for its result", async () => {
      // arrange
      const { view, aborts, finish } = heldFetch([market([remote()])]);
      await view.press(...toMarket, down, down, enter);
      const cell = cellOf(view, "Cancel ^X");
      const frames = view.frames();

      // act
      cancel(view, cell);
      const canceling = view.screen();
      const drawn = view.frames() - frames;
      cancel(view, cell);
      const refused = await view.press(enter);
      const ended = await finish({
        report: { ...report, canceled: [of("one")], notStarted: [of("two")] },
      });

      // assert
      assert.match(canceling, /\nCanceling…\n/u);
      assert.doesNotMatch(canceling, /Cancel \^X/u);
      assert.ok(drawn > 0);
      assert.equal(aborts(), 1);
      assert.match(refused, /\nCanceling…\n/u);
      assert.ok(ended.includes("⊘ Fetch canceled: 1 canceled, 1 not started."), ended);
      assert.equal(view.session.messages[0]?.isError, true);
    });

    test("PBO-03: " + title + " stops a fetch while a page is read, which then opens", async () => {
      // arrange
      const read = delayedCommand();
      const markets = [market([plugin({ name: "app" }), remote({ name: "far" })])];
      const { view, aborts, finish } = heldFetch(markets, {}, { app: read.promise });
      await view.press(...toMarket, down, down, enter, escape, left, left, enter);
      const reading = view.screen();
      const cell = cellOf(view, "Cancel ^X");
      const tabCell = cellOf(view, " Marketplaces ");

      // act
      clickAt(view, tabCell);
      point(view, "wheel", { x: 8, y: 9 }, { wheelDelta: 1 });
      view.browser.handleInput("\t");
      const held = view.screen();
      cancel(view, cell);
      cancel(view, cell);
      const canceling = view.screen();
      read.resolve(await answer({ ...plugin(), plugin: "app", action: "info" }));
      await setImmediate();
      const opened = view.screen();
      const ended = await finish({ report: { ...report, canceled: [of("far")] } });

      // assert
      assert.equal(held, reading);
      assert.equal(aborts(), 1);
      assert.match(canceling, /\nCanceling…\n/u);
      assert.match(opened, /‹ app\n[\s\S]*❯ Install\n/u);
      assert.match(ended, /‹ app\n[\s\S]*⊘ Fetch canceled: 1 canceled\./u);
    });
  }

  test("PBO-03: Ctrl+X without a fetch does nothing", async () => {
    // arrange
    const view = setup([market([installed()])], { perform: answer });
    const before = await view.press(right, enter);

    // act
    const after = await view.press(cancelKey);

    // assert
    assert.equal(after, before);
  });

  test("PBO-03: an installation change has no Cancel, no control and no key for it", async () => {
    // arrange
    const go = delayedCommand();
    const given: unknown[] = [];
    const markets = [market([plugin(), installed({ name: "held" })])];
    const view = setup(markets, {
      perform(selection, _offer, control) {
        given.push(control);
        return selection.action === "info" ? answer(selection) : go.promise;
      },
    });
    const running = [await view.press(enter, enter, enter)];

    // act
    running.push(await view.press(cancelKey));

    // assert
    assert.match(String(running[0]), /\nInstalling fmt…\n/u);
    assert.equal(running[1], running[0]);
    assert.doesNotMatch(running.join("\n"), /\^X/u);
    assert.deepStrictEqual([...new Set(given)], [undefined]);
  });

  for (const { title, close } of [
    {
      title: "Ctrl+C",
      close: (view: View) => {
        view.browser.handleInput(closeInput);
      },
    },
    {
      title: "Pi",
      close: (view: View) => {
        view.browser.dispose();
      },
    },
  ]) {
    test(
      "PBO-03: a fetch stops when " + title + " closes the browser, and keeps its message",
      async () => {
        // arrange
        const { view, aborts, follow, finish } = heldFetch([market([remote()])]);
        await view.press(...toMarket, down, down, enter);

        // act
        close(view);
        view.browser.dispose();
        const frames = view.frames();
        follow({ kind: "started", sources: [of("one")] });
        await finish({ report: { ...report, canceled: [of("one")] } });

        // assert
        assert.equal(aborts(), 1);
        assert.equal(view.frames(), frames);
        assert.deepStrictEqual(linesOf(view), [
          ["Fetch canceled: 1 canceled.", "Canceled: one@tools"],
        ]);
      },
    );
  }

  test("PBO-03: a fetch whose command ended cannot be canceled while the lists are read", async () => {
    // arrange
    const lists = delayedCommand<MarketplaceEntry[]>();
    const markets = [market([remote()])];
    const { view, aborts, finish } = heldFetch(markets, { refresh: () => lists.promise });
    await view.press(...toMarket, down, down, enter);

    // act
    const refreshing = await finish({ report: { ...report, fetched: [of("fmt")] } });
    const after = await view.press(cancelKey);
    lists.resolve(markets);
    await setImmediate();
    const ended = view.screen();

    // assert
    assert.match(refreshing, /\nFetching tools…\n/u);
    assert.equal(after, refreshing);
    assert.equal(aborts(), 0);
    assert.ok(ended.includes("✓ Fetched 1 plugin of tools."), ended);
  });

  test("PBO-03: a fetch that finished before the stop keeps its result", async () => {
    // arrange
    const { view, finish } = heldFetch([market([remote()])]);
    await view.press(...toMarket, down, down, enter, cancelKey);

    // act
    const ended = await finish({ report: { ...report, fetched: [of("fmt")] } });

    // assert
    assert.ok(ended.includes("✓ Fetched 1 plugin of tools."), ended);
    assert.doesNotMatch(ended, /cancel/iu);
  });

  test("PBO-03: the canceled fetch of one plugin names it and is no success", async () => {
    // arrange
    const { view, finish } = heldFetch([market([remote()])]);
    await view.press(enter, down, enter, cancelKey);

    // act
    const ended = await finish({ canceled: true });

    // assert
    assert.ok(ended.includes("⊘ Fetch canceled for fmt."), ended);
    assert.deepStrictEqual(linesOf(view), [["Fetch canceled for fmt."]]);
  });

  const noSource = "No sources need fetching in this scope";
  const held = installed({ name: "held" });
  const far = { app: remote({ name: "app" }), web: remote({ name: "web" }) };
  const everyFetched = { success: false, report: { ...report, fetched: [of("app")] } };
  const actions = "‹ Plugin actions\nUpdate plugins\n❯ Fetch plugins\n";
  const rest = "Reinstall plugins\nPrune unused dependencies\n↑";
  const updateAlone = "‹ Plugin actions\n❯ Update plugins\n" + rest;

  for (const { title, markets, expected } of [
    {
      title: "a source in its own scope",
      markets: [market([held, far.app])],
      expected: "‹ Plugin actions\n❯ Update plugins\nFetch plugins\n" + rest,
    },
    {
      title: "a source in the other scope alone",
      markets: [market([held]), inUser(far.app)],
      expected: "‹ Plugin actions\n❯ Update plugins\nFetch plugins\n" + rest,
    },
    { title: "no source", markets: [market([held, plugin()])], expected: updateAlone },
    { title: "a source and no plugin", markets: [market([far.app])], expected: undefined },
  ]) {
    test("PBC-05: the actions of Installed with " + title, async () => {
      // arrange
      const view = setup(markets);

      // act
      const page = await view.press(right);
      const opened = await view.press(actionsKey);

      // assert
      assert.equal(page.includes("Actions ^A"), expected !== undefined, page);
      assert.ok(opened.includes(expected ?? "No plugins installed."), opened);
    });
  }

  test("PBC-05: Ctrl+A moves the caret until the search ends", async () => {
    // arrange
    const inInstalled = setup([market([held])]);
    const inBrowse = setup([market([plugin()])]);
    await inInstalled.press(right, "e", "l");
    await inBrowse.press("h", "e");

    // act
    const edited = await inInstalled.press(actionsKey, "h");
    const opened = await inInstalled.press(down, actionsKey);
    const closed = await inInstalled.press(escape);
    const moved = await inBrowse.press(actionsKey, "x");

    // assert
    assert.equal(fieldRow(edited), "❯ ⌕ hel");
    assert.ok(opened.includes(updateAlone), opened);
    assert.equal(fieldRow(closed), "⌕ hel");
    assert.equal(fieldRow(moved), "❯ ⌕ xhe");
  });

  test("PBC-05: Ctrl+A keeps an empty marketplace search open across a resize", async () => {
    // arrange
    const view = setup([market([held])]);
    await view.press(right, right, "/", actionsKey, "東", "京");
    view.terminal.columns = 50;
    view.key(actionsKey);
    view.terminal.columns = 80;

    // act
    const after = await view.press("\x1b[97;5:3u", "x");
    const prefixed = await view.press(actionsKey, "y");

    // assert
    assert.equal(fieldRow(after), "❯ ⌕ 東京x");
    assert.equal(fieldRow(prefixed), "❯ ⌕ y東京x");
    assert.deepStrictEqual(view.calls, []);
  });

  for (const { title, markets, rows, stops } of [
    {
      title: "both scopes",
      markets: [market([held, far.app]), inUser(far.web)],
      rows: ["Scope", "❯ All", "Project", "User"],
      stops: ["❯ All", "❯ Project", "❯ User", "❯ User"],
    },
    {
      title: "Project alone",
      markets: [market([held, far.app]), inUser(plugin())],
      rows: ["Scope", "❯ All", "Project", "User", noSource],
      stops: ["❯ All", "❯ Project", "❯ Project", "❯ Project"],
    },
    {
      title: "User alone",
      markets: [market([held]), inUser(far.web)],
      rows: ["Scope", "❯ All", "Project", noSource, "User"],
      stops: ["❯ All", "❯ User", "❯ User", "❯ User"],
    },
  ]) {
    test("PBC-05: a fetch of every plugin with sources in " + title, async () => {
      // arrange
      const view = setup(markets);

      // act
      const page = await view.press(...toScopes);
      const seen = [focusedRow(page)];
      for (let step = 0; step < 3; step++) {
        seen.push(focusedRow(view.key(down)));
      }

      // assert
      const lines = page.split("\n");
      const start = lines.indexOf("‹ Fetch plugins") + 1;
      assert.deepStrictEqual(lines.slice(start, start + rows.length), rows);
      assert.equal(lines.at(-2), "↑ ↓ navigate · Enter fetch");
      assert.deepStrictEqual(seen, stops);
    });
  }

  for (const { title, steps, selection, command, scopes } of [
    {
      title: "of both scopes",
      steps: [],
      selection: {},
      command: "/claude:plugin fetch",
      scopes: "[project] [user]",
    },
    {
      title: "of Project",
      steps: [down],
      selection: { scope: "project" },
      command: "/claude:plugin fetch --scope project",
      scopes: "[project]",
    },
    {
      title: "of User",
      steps: [end],
      selection: { scope: "user" },
      command: "/claude:plugin fetch --scope user",
      scopes: "[user]",
    },
  ]) {
    test("PBC-05: a fetch " + title + " returns to its action and leaves one message", async () => {
      // arrange
      const view = fetching([market([held, far.app]), inUser(far.web)], undefined, everyFetched);

      // act
      const page = await view.press(...toScopes, ...steps, enter);
      const message = await view.press(escape, right, right, right, enter);

      // assert
      const [call = {}] = view.calls;
      const given = Object.fromEntries(Object.entries(call).filter(([, value]) => value));
      assert.deepStrictEqual(given, { action: "fetch", ...selection });
      assert.ok(page.includes(actions), page);
      assert.ok(page.includes("✓ Fetched 1 plugin."), page);
      assert.equal(view.session.messages.length, 1);
      const lines = message.split("\n");
      const start = lines.indexOf("‹ Message") + 1;
      assert.deepStrictEqual(lines.slice(start, start + 4), [
        "Fetched 1 plugin.",
        "Scope: " + scopes,
        command,
        "❯ Dismiss message",
      ]);
    });
  }

  test("PBC-05: a fetch that leaves nothing to fetch returns to the actions that are left", async () => {
    // arrange
    const after = [market([held, plugin({ name: "app" })])];
    const view = fetching([market([held, far.app])], after, everyFetched);

    // act
    const page = await view.press(...toScopes, enter);

    // assert
    const actionsLeft =
      "‹ Plugin actions\nUpdate plugins\n❯ Reinstall plugins\nPrune unused dependencies\n";
    assert.ok(page.includes(actionsLeft + "✓ Fetched 1 plugin."), page);
  });

  test("PBO-02: a second fetch from the actions is refused while the first runs", async () => {
    // arrange
    const { view, follow } = heldFetch([market([held, far.app, far.web])]);
    await view.press(...toScopes, enter);
    const running = [view.screen(), follow({ kind: "started", sources: [of("app"), of("web")] })];

    // act
    running.push(await view.press(escape, enter));

    // assert
    assert.match(String(running[0]), /\nFetching plugins… {3}Cancel \^X\n/u);
    assert.match(String(running[2]), /‹ Plugin actions\n[\s\S]*\nStill fetching\. Wait/u);
    assert.equal(view.calls.length, 1);
  });
});

describe("Reinstall of several plugins", () => {
  const held = installed({ name: "held" });
  const inUser = (entry: PluginEntry) => market([{ ...entry, scope: "user" }], { scope: "user" });
  const twice = [market([held]), inUser(held)];
  const toMarketReinstall = [...toMarket, end, up, up, enter];
  const configurations = "Configurations: (x) All  ( ) Local only";
  const warning = "Without it, the plugins' saved data is deleted.";
  const member = (kind: BulkMember["kind"], ...reasons: string[]): BulkMember => ({
    name: "held",
    kind,
    reasons,
    isPartial: false,
    lines: ["held@tools [user]: " + kind + "."],
  });
  const endedAs = (...members: BulkMember[]): Partial<BrowserResult> => ({
    success: false,
    bulk: { members, notes: [] },
  });
  /** A browser whose reinstall ends as `changes` say. */
  const reinstalling = (changes = endedAs(member("done")), markets = twice) =>
    setup(markets, { perform: () => Promise.resolve(outcome({ reload: false, ...changes })) });

  for (const { title, keys, rows } of [
    {
      title: "both scopes",
      keys: toReinstallAll,
      rows: [
        "‹ Reinstall plugins",
        "Scope",
        "All",
        "Project",
        "User",
        configurations,
        "❯ [ ] Keep data",
        warning,
      ],
    },
    {
      title: "a marketplace",
      keys: toMarketReinstall,
      rows: [
        "‹ Reinstall plugins · tools",
        "Scope: Project (this repository)",
        configurations,
        "❯ [ ] Keep data",
        warning,
        "Reinstall",
      ],
    },
  ]) {
    test("D-RG17-17: the form for " + title + " opens on Keep data, which is off", async () => {
      // arrange
      const view = setup(twice);
      const first = await view.press(...keys);
      await view.press(" ", up, " ", escape);

      // act
      const again = await view.press(enter);

      // assert
      const lines = first.split("\n");
      const start = lines.indexOf(rows[0] ?? "");
      assert.deepStrictEqual(lines.slice(start, start + rows.length), rows);
      assert.equal(again, first);
    });

    test("D-RG17-17: the key that opens the form for " + title + " cannot start it", async () => {
      // arrange
      const view = setup(twice);

      // act
      const page = await view.press(...keys, enter, enter, enter);

      // assert
      assert.ok(page.includes("❯ [x] Keep data"), page);
      assert.equal(view.calls.length, 0);
    });
  }

  for (const { title, keys, selection, command, from } of [
    {
      title: "both scopes",
      keys: [...toReinstallAll, home, enter],
      selection: {},
      command: "/claude:plugin reinstall",
      from: "‹ Plugin actions\nUpdate plugins\n❯ Reinstall plugins\nPrune unused dependencies\n",
    },
    {
      title: "User with every choice",
      keys: [...toReinstallAll, " ", up, " ", up, enter],
      selection: { scope: "user", local: true, keepData: true },
      command: "/claude:plugin reinstall --scope user --local --keep-data",
      from: "‹ Plugin actions\nUpdate plugins\n❯ Reinstall plugins\nPrune unused dependencies\n",
    },
    {
      title: "a marketplace",
      keys: [...toMarketReinstall, end, enter],
      selection: { marketplace: "tools", scope: "project" },
      command: "/claude:plugin reinstall @tools --scope project",
      from: "Browse plugins (1)\nUpdate marketplace\nUpdate plugins\n❯ Reinstall plugins\n",
    },
  ] as const) {
    test("PBL-07: a reinstall of " + title + " is one command", async () => {
      // arrange
      const view = reinstalling();

      // act
      const page = await view.press(...keys);

      // assert
      const [message] = view.session.messages;
      assert.deepStrictEqual(view.calls, [{ action: "reinstall", ...selection }]);
      assert.ok(page.includes(from), page);
      assert.equal(view.session.messages.length, 1);
      assert.deepStrictEqual(message?.commands, [command]);
    });
  }

  for (const { title, changes, text, page } of [
    {
      title: "that kept the data says so",
      changes: endedAs(member("done", "data kept")),
      text: "\u2713 Reinstalled 1 plugin. Data kept.",
      page: "‹ Plugin actions",
    },
    {
      title: "with only disabled plugins is no error",
      changes: endedAs(member("disabled")),
      text: "\u2713 Every installed plugin is disabled: nothing reinstalled.",
      page: "‹ Plugin actions",
    },
    {
      title: "that failed keeps its form",
      changes: endedAs(member("failed", "lock held")),
      text: "\u2298 Reinstall failed: lock held. See Messages.",
      page: "‹ Reinstall plugins",
    },
  ]) {
    test("PBL-07: a reinstall " + title, async () => {
      // arrange
      const view = reinstalling(changes);

      // act
      const shown = await view.press(...toReinstallAll, home, enter);

      // assert
      const lines = shown.split("\n");
      assert.ok(lines.includes(page), shown);
      assert.ok(lines.includes(text), shown);
    });
  }

  test("PBO-02: the choices stay while the reinstall runs, and nothing else starts", async () => {
    // arrange
    const go = delayedCommand();
    const view = setup(twice, { perform: () => go.promise });
    const running = await view.press(...toReinstallAll, home, enter);

    // act
    const refused = await view.press(end, " ", "\x18", escape, enter);

    // assert
    assert.match(running, /‹ Reinstall plugins\n[\s\S]*\nReinstalling plugins…\n/u);
    assert.match(
      refused,
      /‹ Plugin actions\n[\s\S]*\nStill reinstalling plugins\. Wait for it to finish\.\n/u,
    );
    assert.equal(view.calls.length, 1);
    go.resolve(outcome({ reload: false, ...endedAs(member("done")) }));
    await setImmediate();
  });

  test("PBL-07: a reinstall that an error ended runs again whole, with the same words", async () => {
    // arrange
    const view = reinstalling({ success: false, text: "It stopped." });
    await view.press(...toMarketReinstall, home, " ", down, " ", end, enter);
    const message = await view.press(escape, right, right, enter);

    // act
    await view.press(down, enter);

    // assert
    const local = { local: true, keepData: true };
    const command = { action: "reinstall", marketplace: "tools", scope: "project", ...local };
    assert.deepStrictEqual(messageMenuOf(message), [
      "❯ Open marketplace",
      "Retry",
      "Dismiss message",
    ]);
    assert.deepStrictEqual(view.calls, [command, command]);
  });
});

describe("Prune", () => {
  const held = installed({ name: "held" });
  const inUser = (entry: PluginEntry) => market([{ ...entry, scope: "user" }], { scope: "user" });
  const formOf = (project: string, user: string, box = "[ ]") => [
    "‹ Prune",
    `❯ Scope: ${project} Project (this repository)  ${user} User (all projects)`,
    box + " Dry run",
    "The saved data of what it removes is deleted.",
    "Prune",
  ];
  const member: BulkMember = {
    name: "lib@tools",
    kind: "done",
    reasons: [],
    isPartial: false,
    lines: ["lib@tools [user]: removed."],
  };
  const endedAs = (...members: BulkMember[]): Partial<BrowserResult> => ({
    success: false,
    bulk: { members, notes: [] },
  });
  /** A browser whose prune ends as `changes` say. */
  const pruning = (changes: Partial<BrowserResult>, markets = [inUser(held)]) =>
    setup(markets, { perform: () => Promise.resolve(outcome({ reload: false, ...changes })) });
  const pageOf = (screen: string, title: string) => {
    const lines = screen.split("\n");
    return lines.slice(lines.indexOf(title));
  };

  test("PBL-09: an empty preview survives closing and applies only to its scope until success", async () => {
    // arrange
    const first = pruning(endedAs());
    await first.press(...toPrune, down, " ", end, enter, escape, escape);
    const view = setup([inUser(held)], {
      session: first.session,
      perform: () => Promise.resolve(outcome({ reload: false, ...endedAs() })),
    });

    // act
    await view.press(...toPrune, " ", end, enter);
    await view.press(enter, end, enter);
    await view.press(enter, end, enter);

    // assert
    const user = { action: "prune", scope: "user" };
    assert.deepStrictEqual(view.calls, [
      { action: "prune", scope: "project" },
      { ...user, expectedOrphans: new Set<string>() },
      user,
    ]);
  });

  test("PBL-09: a failed prune keeps its own preview on Retry", async () => {
    // arrange
    const view = pruning(endedAs({ ...member, kind: "failed", reasons: ["lock held"] }));
    view.session.prunePreviews.set("user", new Set(["lib@tools", "old@tools"]));
    await view.press(...toPrune, end, enter, escape, escape, right, right, right, enter);
    view.session.prunePreviews.set("user", new Set(["lib@tools", "fresh@tools"]));

    // act
    await view.press(enter);

    // assert
    const user = { action: "prune", scope: "user" };
    assert.deepStrictEqual(view.calls, [
      { ...user, expectedOrphans: new Set(["lib@tools", "old@tools"]) },
      { ...user, expectedOrphans: new Set(["lib@tools"]) },
    ]);
  });

  for (const { title, markets, rows } of [
    { title: "both scopes", markets: [market([held]), inUser(held)], rows: formOf("( )", "(x)") },
    {
      title: "User alone",
      markets: [market([plugin()]), inUser(held)],
      rows: formOf("( )", "(x)"),
    },
    {
      title: "Project alone",
      markets: [market([held]), inUser(plugin())],
      rows: formOf("(x)", "( )"),
    },
  ]) {
    test("PBL-09: the form starts without a dry run with plugins in " + title, async () => {
      // arrange
      const view = setup(markets);
      const first = await view.press(...toPrune);
      await view.press(" ", down, " ", escape);

      // act
      const again = await view.press(enter);

      // assert
      assert.deepStrictEqual(pageOf(first, "‹ Prune").slice(0, rows.length), rows);
      assert.equal(again, first);
      assert.equal(view.calls.length, 0);
    });
  }

  for (const { title, keys, selection, command, scopes } of [
    {
      title: "User",
      keys: [end, enter],
      selection: { scope: "user" },
      command: "/claude:plugin prune --scope user",
      scopes: ["user"],
    },
    {
      title: "Project without a change",
      keys: [" ", down, " ", down, enter],
      selection: { scope: "project", dryRun: true },
      command: "/claude:plugin prune --scope project --dry-run",
      scopes: ["project"],
    },
  ] as const) {
    test("PBL-09: a prune of " + title + " is one command with its own scope", async () => {
      // arrange
      const view = pruning(endedAs(member));

      // act
      const page = await view.press(...toPrune, ...keys);

      // assert
      const [message] = view.session.messages;
      assert.deepStrictEqual(view.calls, [{ action: "prune", ...selection }]);
      assert.ok(page.includes("Update plugins\nReinstall plugins\n❯ Prune unused"), page);
      assert.equal(view.session.messages.length, 1);
      assert.deepStrictEqual(message?.commands, [command]);
      assert.deepStrictEqual(message.scopes, scopes);
    });
  }

  for (const { title, changes, text, page } of [
    {
      title: "that removed something goes back",
      changes: endedAs(member),
      text: "\u2713 Pruned 1 unused dependency: lib@tools",
      page: "‹ Plugin actions",
    },
    {
      title: "with nothing to remove goes back",
      changes: endedAs(),
      text: "\u2713 No unused dependencies to prune.",
      page: "‹ Plugin actions",
    },
    {
      title: "that would remove more asks for another dry run",
      changes: endedAs({ ...member, kind: "failed", reasons: ["concurrently updated"] }),
      text: "⊘ More dependencies are unused. Run Dry run again. See Messages.",
      page: "‹ Prune",
    },
    {
      title: "that failed keeps its form",
      changes: endedAs({ ...member, kind: "failed", reasons: ["lock held"] }),
      text: "\u2298 Prune failed: lock held. See Messages.",
      page: "‹ Prune",
    },
    {
      title: "that nobody can read shows its text as an error",
      changes: { success: false, text: "A gate refused it." },
      text: "\u2298 A gate refused it. See Messages.",
      page: "‹ Plugin actions",
    },
  ]) {
    test("PBL-09: a prune " + title, async () => {
      // arrange
      const view = pruning(changes);

      // act
      const shown = await view.press(...toPrune, end, enter);

      // assert
      const lines = shown.split("\n");
      assert.ok(lines.includes(page), shown);
      assert.ok(lines.includes(text), shown);
    });
  }

  for (const { title, keys, row } of [
    { title: "a prune", keys: [end, enter], row: "Pruning unused dependencies…" },
    {
      title: "a dry run",
      keys: [down, " ", down, enter],
      row: "Pruning unused dependencies (dry run)…",
    },
  ]) {
    test("PBO-02: the choices stay while " + title + " runs, and nothing else starts", async () => {
      // arrange
      const go = delayedCommand();
      const view = setup([inUser(held)], { perform: () => go.promise });
      const running = await view.press(...toPrune, ...keys);

      // act
      const refused = await view.press(home, " ", escape, enter);

      // assert
      assert.ok(running.split("\n").includes(row), running);
      assert.match(refused, /‹ Plugin actions\n[\s\S]*\nStill pruning unused dependencies/u);
      assert.equal(view.calls.length, 1);
      go.resolve(outcome({ reload: false, ...endedAs(member) }));
      await setImmediate();
    });
  }

  for (const { title, keys, selection } of [
    { title: "a prune", keys: [end, enter], selection: { scope: "user" } },
    {
      title: "a dry run",
      keys: [down, " ", down, enter],
      selection: { scope: "user", dryRun: true },
    },
  ]) {
    test("PBL-09: Retry repeats " + title + " that failed, in the same scope", async () => {
      // arrange
      const view = pruning({ success: false, text: "A gate refused it." });
      await view.press(...toPrune, ...keys);
      const message = await view.press(escape, right, right, right, enter);

      // act
      const list = await view.press(enter);

      // assert
      const command = { action: "prune", ...selection };
      const [first, second] = view.session.messages;
      assert.deepStrictEqual(messageMenuOf(message), ["❯ Retry", "Dismiss message"]);
      assert.deepStrictEqual(view.calls, [command, command]);
      assert.deepStrictEqual(first?.commands, second?.commands);
      assert.match(list, /❯ ⊘ A gate refused it\.[\s\S]*\n1\u20132 of 2/u);
    });
  }
});

describe("Update of several plugins", () => {
  const held = installed({ name: "held" });
  const inUser = (entry: PluginEntry) => market([{ ...entry, scope: "user" }], { scope: "user" });
  const twice = [market([held]), inUser(held)];
  const toMarketUpdate = [...toMarket, down, down, enter];
  const all = "Configurations: (x) All  ( ) Local only";
  const boxes = ["[ ] Partial (omit unsupported components)"];
  const ended = (name: string, kind: BulkMember["kind"]): BulkMember => ({
    name,
    kind,
    reasons: kind === "failed" ? ["network error"] : [],
    isPartial: false,
    lines: kind === "current" ? [] : [name + ": " + kind + "."],
  });
  const endedAs = (...members: BulkMember[]) => ({
    success: false,
    bulk: { members, notes: ["A notice."] },
  });
  const done = endedAs(ended("held", "current"));
  /** A browser whose command ends as `changes` say. */
  const updating = (markets: MarketplaceEntry[], changes: Partial<BrowserResult> = done) =>
    setup(markets, { perform: () => Promise.resolve(outcome({ reload: false, ...changes })) });

  for (const { title, markets = twice, keys, rows, hint } of [
    {
      title: "both scopes",
      keys: toUpdate,
      rows: ["‹ Update plugins", "Scope", "❯ All", "Project", "User", all, ...boxes],
      hint: "↑ ↓ navigate · Enter update",
    },
    {
      title: "a marketplace",
      keys: toMarketUpdate,
      rows: [
        "‹ Update plugins · tools",
        "Scope: Project (this repository)",
        "❯ " + all,
        ...boxes,
        "Update",
      ],
      hint: "↑ ↓ navigate · ← → choose · Space/Enter next",
    },
    {
      title: "a marketplace of User",
      markets: [inUser(held)],
      keys: toMarketUpdate,
      rows: [
        "‹ Update plugins · tools",
        "Scope: User (all projects)",
        "❯ " + all,
        ...boxes,
        "Update",
      ],
      hint: "↑ ↓ navigate · ← → choose · Space/Enter next",
    },
  ]) {
    test("PBL-07: the form for " + title + " starts with every choice off", async () => {
      // arrange
      const view = setup(markets);
      const first = await view.press(...keys);
      await view.press(end, ...(keys === toUpdate ? [] : [up]), " ", up, " ", escape);

      // act
      const again = await view.press(enter);

      // assert
      const lines = first.split("\n");
      const start = lines.indexOf(rows[0] ?? "");
      assert.deepStrictEqual(lines.slice(start, start + rows.length), rows);
      assert.equal(lines.at(-2), hint);
      assert.equal(again, first);
    });
  }

  for (const { title, keys, selection, command, scopes, from } of [
    {
      title: "both scopes",
      keys: [...toUpdate, enter],
      selection: {},
      command: "/claude:plugin update",
      scopes: "[project] [user]",
      from: "‹ Plugin actions\n❯ Update plugins\n",
    },
    {
      title: "Project",
      keys: [...toUpdate, down, enter],
      selection: { scope: "project" },
      command: "/claude:plugin update --scope project",
      scopes: "[project]",
      from: "‹ Plugin actions\n❯ Update plugins\n",
    },
    {
      title: "User with every choice",
      keys: [...toUpdate, end, " ", up, " ", up, enter],
      selection: { scope: "user", local: true, partial: true },
      command: "/claude:plugin update --scope user --local --partial",
      scopes: "[user]",
      from: "‹ Plugin actions\n❯ Update plugins\n",
    },
    {
      title: "a marketplace",
      keys: [...toMarketUpdate, right, end, enter],
      selection: { marketplace: "tools", scope: "project", local: true },
      command: "/claude:plugin update @tools --scope project --local",
      scopes: "[project]",
      from: "Browse plugins (1)\nUpdate marketplace\n❯ Update plugins\n",
    },
  ] as const) {
    test("PBL-07: an update of " + title + " is one command", async () => {
      // arrange
      const view = updating(twice);

      // act
      const page = await view.press(...keys);

      // assert
      const [message] = view.session.messages;
      assert.deepStrictEqual(view.calls, [{ action: "update", ...selection }]);
      assert.ok(page.includes(from), page);
      assert.equal(view.session.messages.length, 1);
      assert.deepStrictEqual(message?.commands, [command]);
      assert.equal(message.scopes.map((scope) => "[" + scope + "]").join(" "), scopes);
    });
  }

  for (const { title, markets, text } of [
    {
      title: "a marketplace of one scope",
      markets: [market([held])],
      text: "The plugins of tools are already up to date.",
    },
    {
      title: "a marketplace of both scopes",
      markets: twice,
      text: "The plugins of tools in Project scope are already up to date.",
    },
  ]) {
    test("PBL-07: the result names " + title, async () => {
      // arrange
      const view = updating(markets);

      // act
      const page = await view.press(...toMarketUpdate, end, enter);

      // assert
      assert.ok(page.includes("✓ " + text), page);
      assert.equal(view.session.reloadDue, false);
    });
  }

  test("PBL-07: a command that nobody can read shows its text as an error", async () => {
    // arrange
    const view = updating([market([held])], { success: false, text: "A gate refused it." });

    // act
    const page = await view.press(...toUpdate, enter);

    // assert
    assert.ok(page.includes("⊘ A gate refused it."), page);
  });

  for (const { title, keys = toUpdate, members, text, page } of [
    {
      title: "that moved something goes back",
      members: [ended("app", "done"), ended("lib", "failed"), ended("web", "not-started")],
      text: "\u2298 Updated 1 plugin. Failed: lib. Not started: web. See Messages.",
      page: "\u2039 Plugin actions",
    },
    {
      title: "that only another plugin holds back goes back",
      members: [ended("dep", "held")],
      text: "\u2298 Nothing updated. Held: dep. See Messages.",
      page: "\u2039 Plugin actions",
    },
    {
      title: "that failed keeps its form",
      members: [ended("lib", "failed")],
      text: "\u2298 Update failed: network error. See Messages.",
      page: "\u2039 Update plugins",
    },
    {
      title: "of a marketplace that failed keeps its form",
      keys: [...toMarketUpdate, end],
      members: [ended("lib", "failed"), ended("web", "not-started")],
      text: "\u2298 Update failed for tools in Project scope: network error. See Messages.",
      page: "\u2039 Update plugins \u00b7 tools",
    },
    {
      title: "that needs Partial goes back",
      members: [ended("lib", "needs-partial")],
      text: "\u2713 Nothing updated. Needs Partial: lib.",
      page: "\u2039 Plugin actions",
    },
  ] satisfies {
    title: string;
    keys?: string[];
    members: BulkMember[];
    text: string;
    page: string;
  }[]) {
    test("PBL-07: an update " + title, async () => {
      // arrange
      const view = updating(twice, endedAs(...members));

      // act
      const shown = await view.press(...keys, enter);

      // assert
      const lines = shown.split("\n");
      assert.ok(lines.includes(page), shown);
      assert.ok(lines.includes(text), shown);
      assert.deepStrictEqual(view.session.messages[0]?.lines, [
        text.slice(2).replace(" See Messages.", ""),
        ...members.flatMap(({ lines: own }) => own),
        "A notice.",
      ]);
    });
  }

  test("PBL-07: a long error of several plugins still ends with See Messages", async () => {
    // arrange
    const names = ["one", "two", "three"].map((name) => name + "-with-a-long-name");
    const members = names.map((name) => ended(name, "held"));
    const view = updating([market([held])], endedAs(...members));

    // act
    const shown = await view.press(...toUpdate, enter);

    // assert
    assert.match(
      shown,
      /\n\u2298 Nothing updated\. Held: [^\n]*\n?[^\n]*\sSee\sMessages\.\n\u2191/u,
    );
  });

  /** An update that runs, and what sends its events. */
  function following() {
    const go = delayedCommand();
    let follow: ((event: UpdateProgress) => void) | undefined;
    const view = setup(twice, {
      perform: (_selection, check, control) => {
        assert(check?.kind === "bulk");
        assert.equal(control, undefined);
        follow = check.onProgress;
        return go.promise;
      },
    });
    const send = (...events: UpdateProgress[]) => {
      assert(follow);
      const before = view.frames();
      events.forEach(follow);
      return { screen: view.screen(), drawn: view.frames() > before };
    };

    return { view, go, send };
  }

  const inProject = (name: string): UpdateTarget => ({
    scope: "project",
    marketplace: "tools",
    plugin: name,
  });

  test("PBO-02: the row of an update counts its plugins and nothing stops it", async () => {
    // arrange
    const { view, go, send } = following();
    await view.press(...toUpdate, enter);

    // act
    const { screen, drawn } = send(
      { kind: "started", targets: [inProject("app"), inProject("held")] },
      { kind: "begun", target: inProject("app") },
      { kind: "settled", target: inProject("app"), outcome: "updated" },
      { kind: "begun", target: inProject("held") },
    );
    const after = await view.press("\x18");

    // assert
    const row = "Updating held@tools: 1 of 2 done";
    assert.ok(drawn);
    assert.ok(screen.split("\n").includes(row), screen);
    assert.ok(after.split("\n").includes(row), after);
    go.resolve(outcome({ reload: false, ...done }));
    await setImmediate();
  });

  test("PBO-02: an update goes on after its browser closed", async () => {
    // arrange
    const { view, go, send } = following();
    await view.press(...toUpdate, enter, escape, escape, escape);

    // act
    const { drawn } = send({ kind: "started", targets: [inProject("held")] });

    // assert
    assert.equal(drawn, false);
    assert.equal(view.exits(), 1);
    go.resolve(outcome({ reload: false, ...done }));
    await setImmediate();
    assert.equal(view.session.messages.length, 1);
  });

  test("PBO-05: an update that named no plugin runs again whole", async () => {
    // arrange
    const view = updating([market([held])], { success: false, text: "A gate refused it." });
    await view.press(...toMarketUpdate, end, enter);
    const message = await view.press(escape, right, right, enter);

    // act
    await view.press(down, enter);

    // assert
    const command = { action: "update", marketplace: "tools", scope: "project" };
    assert.deepStrictEqual(messageMenuOf(message), [
      "❯ Open marketplace",
      "Retry",
      "Dismiss message",
    ]);
    assert.deepStrictEqual(view.calls, [command, command]);
  });

  test("PBO-02: the choices stay while the update runs, and nothing else starts", async () => {
    // arrange
    const go = delayedCommand();
    const view = setup(twice, { perform: () => go.promise });
    const running = await view.press(...toUpdate, enter);

    // act
    const refused = await view.press(end, " ", "\x18", escape, enter);

    // assert
    assert.match(running, /‹ Update plugins\n[\s\S]*\nUpdating plugins…\n/u);
    assert.match(
      refused,
      /‹ Plugin actions\n[\s\S]*\nStill updating plugins\. Wait for it to finish\.\n/u,
    );
    assert.equal(view.calls.length, 1);
    go.resolve(outcome({ reload: false, ...done }));
    await setImmediate();
  });

  test("PBL-07: a marketplace without an installed plugin offers no update", async () => {
    // arrange
    const view = setup();

    // act
    const page = await view.press(...toMarket);

    // assert
    assert.doesNotMatch(page, /Update plugins/u);
  });
});

/** A failed operation of `selection`, which its message offers again while the lists allow it. */
const failedTo = (
  selection: Message["selection"],
  changes: Partial<Omit<Message, "id">> = {},
): Omit<Message, "id"> =>
  kept("Failed.", {
    isError: true,
    mayRetry: true,
    commands: ["/typed text"],
    selection,
    ...changes,
  });
const toFirstMessage = [right, right, right, right, enter];

/** A browser with one failed message, whose next lists a test can replace. */
function failedView(
  message: Omit<Message, "id">,
  markets: MarketplaceEntry[],
  perform: PluginBrowserOptions["perform"] = answerAll(),
) {
  let fresh: MarketplaceEntry[] | undefined = markets;
  let reads = 0;
  const controls: (FetchControl | undefined)[] = [];
  const view = setup(markets, {
    refresh: () => {
      reads++;
      return fresh ? Promise.resolve(fresh) : Promise.reject(new Error("private"));
    },
    perform(selection, offer, control) {
      controls.push(control);
      return perform(selection, offer, control);
    },
  });
  view.session.add(message);
  return {
    view,
    controls,
    reads: () => reads,
    /** What the next read gives. Without lists it fails. */
    next: (after?: MarketplaceEntry[]) => {
      fresh = after;
    },
  };
}

/** Answers an Info with the plugin as offered, and any other command with `changes`. */
function answerAll(changes: Partial<BrowserResult> = {}): PluginBrowserOptions["perform"] {
  return (selection) =>
    selection.action === "info" ? answer(selection) : Promise.resolve(outcome(changes));
}

describe("the options of an installation", () => {
  const partialRow = "[ ] Partial (omit unsupported components)";
  const partial = plugin({ status: "partially-available" });
  /** The commands of an install, without the reads before them. */
  const installsOf = ({ calls }: View) => calls.filter(({ action }) => action === "install");
  /** The offer in part, and what each install gives. */
  const partly =
    (install: Partial<BrowserResult> = {}): PluginBrowserOptions["perform"] =>
    ({ action }) =>
      Promise.resolve(action === "info" ? inPart("partially-available") : outcome(install));
  const needs = {
    success: false,
    reload: false,
    outcome: { kind: "needs-partial" },
    text: "raw",
  } as const;
  const scopes = (entry = plugin()) => [
    market([entry]),
    market([{ ...entry, scope: "user" }], { scope: "user" }),
  ];
  /** The rows of the form from Scope to its action. */
  const choicesOf = (screen: string) =>
    screen
      .slice(screen.search(/^(?:❯ )?Scope: /mu))
      .split("\n")
      .slice(0, 4);

  for (const { title, use } of [
    { title: "Space", use: (view: View) => view.key(" ") },
    { title: "Enter", use: (view: View) => view.key(enter) },
    { title: "a click on its box", use: (view: View) => click(view, "[ ] Partial") },
    {
      title: "a second click on its row",
      use: (view: View) => clickAt(view, cellOf(view, "omit unsupported")),
    },
  ]) {
    test("PBL-01: " + title + " changes a marked option and leaves the marker there", async () => {
      // arrange
      const view = setup();
      const before = await view.press(enter, enter, up);

      // act
      const after = use(view);

      // assert
      assert.ok(before.includes("❯ " + partialRow + "\n"), before);
      assert.equal(after, before.replace("❯ [ ] Partial", "❯ [x] Partial"));
      assert.match(after, /↑ ↓ navigate · Space toggle\n/u);
    });
  }

  test("PBL-01: a click on the box of another option marks and changes it at once", async () => {
    // arrange
    const view = setup();
    await view.press(enter, enter);

    // act
    const after = click(view, "[ ] Partial");

    // assert
    assert.deepStrictEqual(choicesOf(after).slice(2), [
      "❯ [x] Partial (omit unsupported components)",
      "Install",
    ]);
  });

  for (const { title, keys, chosen } of [
    { title: "no option", keys: [], chosen: {} },
    { title: "Partial", keys: [up, " "], chosen: { partial: true } },
    { title: "an option that is off again", keys: [up, " ", " "], chosen: {} },
  ]) {
    test("PBL-01: an install with " + title + " asks its command for it", async () => {
      // arrange
      const view = setup();
      const command = { action: "install", plugin: "fmt", marketplace: "tools", scope: "project" };

      // act
      await view.press(enter, enter, ...keys, end, enter);

      // assert
      const [message] = view.session.messages;
      assert.deepStrictEqual(installsOf(view), [{ ...command, local: false, ...chosen }]);
      assert.deepStrictEqual(message?.selection, { ...command, local: false, ...chosen });
    });
  }

  for (const { title, markets, rows } of [
    {
      title: "two choices",
      markets: scopes(partial),
      rows: [
        "❯ Scope: ( ) Project (this repository)  (x) User (all projects)",
        "Configuration: (x) Base  ( ) Local",
      ],
    },
    {
      title: "one scope",
      markets: [market([partial])],
      rows: ["Scope: Project (this repository)", "❯ Configuration: (x) Base  ( ) Local"],
    },
    {
      title: "one scope with only a Local configuration",
      markets: [market([partial], { layer: "local" })],
      rows: ["Scope: Project (this repository)", "Configuration: Local"],
    },
    {
      title: "a scope with only a Local configuration",
      markets: [
        market([partial]),
        market([{ ...partial, scope: "user" }], { scope: "user", layer: "local" }),
      ],
      rows: [
        "❯ Scope: ( ) Project (this repository)  (x) User (all projects)",
        "Configuration: Local",
      ],
    },
  ]) {
    test("PBL-03: a plugin in part opens the form on its first choice, " + title, async () => {
      // arrange
      const view = setup(markets, { perform: partly() });

      // act
      const page = await view.press(enter);
      const form = await view.press(enter);

      // assert
      const isMarked = rows.some((row) => row.startsWith("❯ "));
      assert.match(page, /Install shows what Partial will omit\.\n[\s\S]*❯ Install\nInfo\n/u);
      assert.deepStrictEqual(choicesOf(form), [
        ...rows,
        (isMarked ? "" : "❯ ") + partialRow,
        "Install",
      ]);
    });
  }

  test("PBL-01: another scope keeps the options and the marker", async () => {
    // arrange
    const view = setup(scopes());
    await view.press(enter, enter, up, " ", home);

    // act
    const form = await view.press(left);

    // assert
    assert.deepStrictEqual(choicesOf(form), [
      "❯ Scope: (x) Project (this repository)  ( ) User (all projects)",
      "Configuration: (x) Base  ( ) Local",
      partialRow.replace("[ ]", "[x]"),
      "Install",
    ]);
  });

  test("PBL-03: an install without the consent that it needs runs no command", async () => {
    // arrange
    const view = setup([market([partial])], { perform: partly() });
    view.terminal.columns = 60;
    view.terminal.rows = 20;
    const form = await view.press(enter, enter, end);
    await view.press(pageDown);
    const reads = view.calls.length;

    // act
    const refused = await view.press(enter);

    // assert
    assert.match(form, /\n⊖ MCP server: live · unsupported \u2014 ws\n/u);
    assert.match(refused, /\n⊖ MCP server: live · unsupported \u2014 ws\n/u);
    assert.match(refused, /❯ Install\n⊘ fmt needs Partial\.\n/u);
    assert.equal(view.calls.length, reads);
    assert.equal(view.session.reloadDue, false);
    assert.deepStrictEqual(
      view.session.messages.map(({ lines, commands, isError, mayRetry }) => ({
        lines,
        commands,
        isError,
        mayRetry,
      })),
      [
        {
          lines: ["fmt needs Partial."],
          commands: ["/claude:plugin install fmt@tools --scope project"],
          isError: true,
          mayRetry: false,
        },
      ],
    );
  });

  /** An offer whose left-out servers take more rows than Info has at 60 columns and 20 rows. */
  const longInfo = {
    name: "fmt",
    status: "partially-available",
    componentsResolved: true,
    components: {
      mcp: Array.from({ length: 12 }, (_, index) => ({
        name: "plugin:fmt:s" + String(index),
        unsupportedFeature: "ws",
      })),
    },
  } as const;

  test("TUI-S83: a click still finds the options after a page key moved a long Info", async () => {
    // arrange
    const view = setup([market([partial])], {
      perform: () => Promise.resolve(outcome({ info: longInfo })),
    });
    view.terminal.columns = 60;
    view.terminal.rows = 20;
    const before = await view.press(enter, enter);
    click(view, "[ ] Partial");

    // act
    const moved = view.key(pageDown);
    const after = click(view, "[x] Partial");

    // assert
    assert.match(before, /\nInfo 1\u2013\d+ of 15/u);
    assert.doesNotMatch(moved, /\nInfo 1\u2013/u);
    assert.deepStrictEqual(choicesOf(after).slice(2), ["❯ " + partialRow, "Install"]);
  });

  test("PBL-01: the first choice of a form keeps the place in a long Info", async () => {
    // arrange
    const view = setup([market([partial])], {
      perform: () => Promise.resolve(outcome({ info: longInfo })),
    });
    view.terminal.columns = 60;
    view.terminal.rows = 20;
    await view.press(enter, enter);
    const moved = view.key(pageDown);

    // act
    view.key(down);
    const first = view.key(up);

    // assert
    assert.match(first, /\n❯ Configuration: /u);
    assert.doesNotMatch(moved, /\nInfo 1\u2013/u);
    assert.equal(/\nInfo .+/u.exec(first)?.[0], /\nInfo .+/u.exec(moved)?.[0]);
  });

  test("PBL-03: the install runs once Partial is on", async () => {
    // arrange
    const view = setup([market([partial])], { perform: partly() });
    await view.press(enter, enter, end, enter);

    // act
    await view.press(up, " ", end, enter);

    // assert
    assert.deepStrictEqual(
      installsOf(view).map((command) => "partial" in command && command.partial),
      [true],
    );
  });

  test("PBL-03: an offer that lost a part stays on the form with the choices", async () => {
    // arrange
    let isOld = true;
    const view = setup(scopes(), {
      perform: ({ action }) => {
        if (action === "install") {
          isOld = false;
          return Promise.resolve(outcome(needs));
        }

        return Promise.resolve(isOld ? outcome() : inPart("partially-available"));
      },
    });
    await view.press(enter, enter, home, down, right, end);

    // act
    const form = await view.press(enter);

    // assert
    assert.match(form, /\n⊖ MCP server: live · unsupported \u2014 ws\n/u);
    assert.deepStrictEqual(choicesOf(form), [
      "Scope: ( ) Project (this repository)  (x) User (all projects)",
      "Configuration: ( ) Base  (x) Local",
      partialRow,
      "❯ Install",
    ]);
    assert.match(form, /❯ Install\n⊘ fmt needs Partial\.\n/u);
    assert.deepStrictEqual(
      view.session.messages.map(({ lines, mayRetry }) => ({ lines, mayRetry })),
      [{ lines: ["fmt needs Partial."], mayRetry: false }],
    );
  });

  for (const { title, source, keys, notice, components } of [
    {
      title: "the new omissions as soon as the form asks for Partial",
      source: market(),
      keys: [enter, enter],
      notice: "fmt needs Partial.",
      components: "Skills · unsupported: MCP server: live",
    },
    {
      title: "the User installation when the Project offer needs Partial",
      source: market([installed({ scope: "user" })], { scope: "user" }),
      keys: [right, enter, end, up, enter],
      notice: "fmt in Project scope needs Partial.",
      components: "Skills, MCP servers",
    },
  ]) {
    test("PBC-05: Escape shows " + title, async () => {
      // arrange
      const behind = delayedCommand();
      const changed = inPart("partially-available");
      let isOld = true;
      const view = setup([source], {
        perform: ({ action }, check) => {
          if (action === "install") {
            isOld = false;
            return Promise.resolve(outcome(needs));
          }

          if (isOld) {
            return Promise.resolve(outcome());
          }

          return check ? Promise.resolve(changed) : behind.promise;
        },
      });
      await view.press(...keys, end);

      // act
      const form = await view.press(enter);
      const page = view.key(escape);
      behind.resolve(changed);

      // assert
      assert.match(form, /\n⊖ MCP server: live · unsupported \u2014 ws\n/u);
      assert.ok(form.includes("\n❯ Install\n⊘ " + notice + "\n"), form);
      assert.match(page, /‹ fmt\n/u);
      assert.ok(page.includes("\nComponents: " + components + "\n"), page);
    });
  }

  test("PBL-03: an offer that became unavailable shows Info in the place of the form", async () => {
    // arrange
    let isOld = true;
    const broken = { name: "fmt", status: "unavailable", componentsResolved: false } as const;
    const view = setup(undefined, {
      perform: ({ action }) => {
        if (action === "install") {
          isOld = false;
          return Promise.resolve(outcome(needs));
        }

        return Promise.resolve(outcome(isOld ? {} : { info: broken }));
      },
    });

    // act
    const page = await view.press(enter, enter, enter);

    // assert
    assert.match(page, /‹ Info\n⊘ fmt@tools \[project\]\n/u);
    assert.doesNotMatch(page, /Partial \(omit/u);
  });

  test("PBL-03: a form whose source is gone gives way to the page of the plugin", async () => {
    // arrange
    const view = setup(undefined, {
      refresh: () => Promise.resolve([]),
      perform: ({ action }) => Promise.resolve(outcome(action === "info" ? {} : needs)),
    });

    // act
    const page = await view.press(enter, enter, enter);

    // assert
    assert.doesNotMatch(page, /Partial \(omit/u);
    assert.match(page, /⊘ fmt needs Partial\./u);
  });

  test("PBL-03: a user who left the form gets only the notice and the message", async () => {
    // arrange
    const { view, finish } = heldBrowser();
    await view.press(...toInstall, escape, escape);

    // act
    await finish(mixed(["app", "lib", "lint"], ["held", "kept"]), needs);

    // assert
    assert.match(view.screen(), /⌕[\s\S]*\n⊘ app needs Partial\.\n/u);
    assert.deepStrictEqual(linesOf(view), [["app needs Partial."]]);
  });
});

describe("the installation of a remote plugin", () => {
  const remote = plugin({ status: "remote", version: undefined, fetchable: true });
  const read = (info: PluginInfoRow) => outcome({ success: false, reload: false, info });
  const unknown = read({ name: "fmt", status: "remote", componentsResolved: false });
  const whole = read({
    name: "fmt",
    status: "available",
    componentsResolved: true,
    components: {},
  });
  const broken = read({
    name: "fmt",
    status: "unavailable",
    componentsResolved: false,
    reasons: ["malformed mcp"],
  });
  const stopKey = "\x18";
  /** One turn for each step that waits for the one before it. */
  const settled = async (view: View) => {
    await setImmediate();
    await setImmediate();
    return view.screen();
  };

  /**
   * A browser whose three steps wait. `found` is what the read after the download
   * gives, and every later one. `behind` holds the later reads of a page.
   */
  function remoteBrowser(
    found: BrowserResult = whole,
    markets: MarketplaceEntry[] = [market([remote])],
    behind?: Promise<BrowserResult>,
  ) {
    const steps = { fetch: delayedCommand(), read: delayedCommand(), install: delayedCommand() };
    const given: Record<string, unknown>[] = [];
    let now = unknown;
    let isDownloaded = false;
    const status = found.info?.status === "failed" ? "available" : found.info?.status;
    const fetched = { version: "1", ...(status && { status }) };
    const fresh = markets.map((entry) => ({
      ...entry,
      plugins: entry.plugins.map((offer) => ({ ...offer, ...fetched })),
    }));
    const view = setup(markets, {
      refresh: () => Promise.resolve(now === unknown ? markets : fresh),
      perform({ action, scope, partial }, check, control) {
        assert.ok(check?.kind === undefined);
        const offer = check;
        if (action === "info" && now === unknown && isDownloaded && offer?.target) {
          given.push({ action, scope, target: offer.target, confirmed: offer.confirmed?.status });
          return steps.read.promise;
        }

        if (action === "info") {
          const isHeld = behind && now !== unknown && !offer;
          return isHeld ? behind : Promise.resolve(now);
        }

        const isStopped = control && (() => control.signal.aborted);
        const confirmed = offer?.confirmed?.status;
        given.push({ action, scope, partial, target: offer?.target, confirmed, isStopped });
        return action === "fetch" ? steps.fetch.promise : steps.install.promise;
      },
    });
    const download = (changes: Partial<BrowserResult> = {}) => {
      isDownloaded = changes.success !== false || changes.unchanged === true;
      steps.fetch.resolve(outcome({ reload: false, ...changes }));
      return settled(view);
    };

    const readOffer = () => {
      now = found;
      steps.read.resolve(found);
      return settled(view);
    };

    const install = (changes: Partial<BrowserResult> = {}) => {
      steps.install.resolve(outcome(changes));
      return settled(view);
    };

    const ran = () => given.map(({ action }) => action);
    return { view, steps, given, ran, download, readOffer, install };
  }

  const canceled = "Install canceled for fmt.";
  const messagesOf = ({ session }: View) =>
    session.messages.map(({ lines, commands, isError, mayRetry }) => ({
      lines,
      commands,
      isError,
      mayRetry,
    }));
  const typed = "/claude:plugin install fmt@tools --scope project";

  test("PBL-01: its form says what is unknown and runs nothing", async () => {
    // arrange
    const { view, ran } = remoteBrowser();

    // act
    const form = await view.press(enter, enter);

    // assert
    assert.match(
      form,
      /‹ Install · fmt\n◌ fmt@tools\nStatus: remote · Version: unknown\nCompatibility unknown until the source is fetched\.\n/u,
    );
    assert.equal(focusedRow(form), "❯ Install");
    assert.deepStrictEqual(ran(), []);
  });

  test("PBL-05: a checked one downloads, is decided and installs as from its own page", async () => {
    // arrange
    const { view, ran, download, readOffer, install } = remoteBrowser();

    // act
    const form = await view.press(" ", "i");
    const downloading = await view.press(enter);
    const reading = await download();
    const installing = await readOffer();
    const page = await install();

    // assert
    assert.match(form, /‹ Install · 1 plugin\n◌ fmt@tools\n/u);
    assert.match(downloading, /Closing cancels the fetch\.\nFetching fmt… {3}Cancel \^X\n/u);
    assert.match(reading, /Closing stops this change before it starts\.\nInstalling fmt…/u);
    assert.match(installing, /Work continues after close\. See Messages\.\nInstalling fmt…\n/u);
    assert.deepStrictEqual(ran(), ["fetch", "info", "install"]);
    assert.match(page, /⌕ Search plugins…\n[\s\S]*✓ Installed fmt\.\n/u);
    assert.doesNotMatch(page, /i install/u);
  });

  test("PBL-05: Cancel leaves a checked one checked", async () => {
    // arrange
    const { view, ran, download } = remoteBrowser();
    await view.press(" ", "i", enter, stopKey);

    // act
    const page = await download({ success: false, canceled: true });

    // assert
    assert.deepStrictEqual(ran(), ["fetch"]);
    assert.match(page, /⊘ Install canceled for fmt\. See Messages\.\n/u);
    assert.match(page, /❯ \[x\] ◌ fmt/u);
    assert.match(page, /i install 1/u);
  });

  test("PBL-05: a checked one that needs Partial after its download asks in its form", async () => {
    // arrange
    const some = read({
      name: "fmt",
      status: "partially-available",
      componentsResolved: true,
      components: {},
    });
    const { view, ran, download, readOffer } = remoteBrowser(some);
    await view.press(" ", "i", enter);

    // act
    await download();
    const form = await readOffer();
    const list = await view.press(escape);

    // assert
    assert.deepStrictEqual(ran(), ["fetch", "info"]);
    assert.match(form, /‹ Install · 1 plugin\n⊖ fmt@tools\n[\s\S]*⊘ fmt needs Partial\.\n/u);
    assert.equal(focusedRow(form), "❯ Install 1 plugin");
    assert.match(list, /❯ \[x\] ⊖ fmt/u);
  });

  test("PBL-05: a checked one that is unavailable after its download shows why", async () => {
    // arrange
    const { view, ran, download, readOffer } = remoteBrowser(broken);
    await view.press(" ", "i", enter);

    // act
    await download();
    const page = await readOffer();
    const list = await view.press(escape);

    // assert
    assert.deepStrictEqual(ran(), ["fetch", "info"]);
    assert.match(page, /‹ Info\n⊘ fmt@tools/u);
    assert.match(list, /⌕ Search plugins…/u);
    assert.doesNotMatch(list, /i install/u);
  });

  test("an unfetchable remote source installs directly", async () => {
    const offer = plugin({ status: "remote", version: undefined, fetchable: false });
    const { view, ran, install } = remoteBrowser(undefined, [market([offer])]);

    await view.press(...toInstall);
    assert.deepStrictEqual(ran(), ["install"]);
    await install();
  });

  test("PBO-03: downloads with Cancel, reads the offer and installs without Cancel", async () => {
    // arrange
    const { view, given, download, readOffer, install } = remoteBrowser();

    // act
    const downloading = await view.press(...toInstall);
    const reading = await download();
    const kept = await view.press(stopKey);
    const installing = await readOffer();
    const inert = await view.press(stopKey);
    const page = await install();

    // assert
    const scope = "project";
    assert.deepStrictEqual(
      given.map(({ isStopped, ...step }) => ({
        ...step,
        aborted: typeof isStopped === "function" ? (isStopped as () => boolean)() : undefined,
      })),
      [
        {
          action: "fetch",
          scope,
          partial: undefined,
          target: undefined,
          confirmed: undefined,
          aborted: false,
        },
        { action: "info", scope, target: scope, confirmed: undefined, aborted: undefined },
        {
          action: "install",
          scope,
          partial: undefined,
          target: scope,
          confirmed: "available",
          aborted: undefined,
        },
      ],
    );
    assert.match(downloading, /\nFetching fmt… {3}Cancel \^X\n/u);
    assert.match(reading, /\nInstalling fmt…\n/u);
    assert.equal(kept, reading);
    assert.match(installing, /\nInstalling fmt…\n/u);
    assert.equal(inert, installing);
    assert.match(page, /‹ fmt\n[\s\S]*❯ Info\n✓ Installed fmt\.\n/u);
    assert.deepStrictEqual(messagesOf(view), [
      { lines: ["Installed fmt."], commands: [typed], isError: false, mayRetry: false },
    ]);
  });

  test("PBL-01: gets the source where the marketplace is, for an install in Project", async () => {
    // arrange
    const markets = [market([{ ...remote, scope: "user" }], { scope: "user" })];
    const { view, given, download } = remoteBrowser(whole, markets);

    // act
    await view.press(enter, enter, home, left, end, enter);
    await download();

    // assert
    assert.deepStrictEqual(
      given.map(({ action, scope, target }) => ({ action, scope, target })),
      [
        { action: "fetch", scope: "user", target: undefined },
        { action: "info", scope: "user", target: "project" },
      ],
    );
  });

  test("PBL-01: goes on when another Pi got the source first", async () => {
    // arrange
    const { view, ran, download, readOffer, install } = remoteBrowser();
    await view.press(...toInstall);

    // act
    await download({ success: false, unchanged: true });
    await readOffer();
    const page = await install();

    // assert
    assert.deepStrictEqual(ran(), ["fetch", "info", "install"]);
    assert.ok(page.includes("✓ Installed fmt."), page);
  });

  for (const { title, stop, steps } of [
    {
      title: "Cancel ends the download",
      stop: async ({ view, download }: ReturnType<typeof remoteBrowser>) => {
        view.browser.handleInput(stopKey);
        await download({ success: false, canceled: true });
      },
      steps: ["fetch"],
    },
    {
      title: "Cancel comes before a download that ends well",
      stop: async ({ view, download }: ReturnType<typeof remoteBrowser>) => {
        view.browser.handleInput(stopKey);
        await download();
      },
      steps: ["fetch"],
    },
    {
      title: "Cancel comes in the moment in which the download ended",
      stop: async ({ view, download }: ReturnType<typeof remoteBrowser>) => {
        const ended = download();
        view.browser.handleInput(stopKey);
        await ended;
      },
      steps: ["fetch"],
    },
    {
      title: "the browser closes during the download",
      stop: async ({ view, download }: ReturnType<typeof remoteBrowser>) => {
        view.browser.handleInput(closeInput);
        await download();
      },
      steps: ["fetch"],
    },
    {
      title: "the browser closes while the offer is read",
      stop: async ({ view, download, readOffer }: ReturnType<typeof remoteBrowser>) => {
        await download();
        view.browser.handleInput(closeInput);
        await readOffer();
      },
      steps: ["fetch", "info"],
    },
  ]) {
    test("PBO-03: installs nothing when " + title, async () => {
      // arrange
      const held = remoteBrowser();
      await held.view.press(...toInstall);

      // act
      await stop(held);
      await settled(held.view);

      // assert
      assert.deepStrictEqual(held.ran(), steps);
      assert.deepStrictEqual(messagesOf(held.view), [
        { lines: [canceled], commands: [typed], isError: true, mayRetry: true },
      ]);
      assert.equal(held.view.session.reloadDue, false);
      assert.equal(held.view.session.work, undefined);
    });
  }

  test("PBO-03: Cancel leads to the page of the plugin, with the marker on Install", async () => {
    // arrange
    const { view, download } = remoteBrowser();
    await view.press(...toInstall, stopKey);

    // act
    const page = await download({ success: false, canceled: true });

    // assert
    assert.match(
      page,
      /‹ fmt\n[\s\S]*❯ Install\nFetch\nInfo\n⊘ Install canceled for fmt\. See Messages\.\n/u,
    );
  });

  test("PBO-05: a failed download names its causes, and Retry downloads again", async () => {
    // arrange
    const failure = { reason: "source missing", causes: ["git clone failed"] };
    const { view, ran, download } = remoteBrowser();
    await view.press(...toInstall);

    // act
    const page = await download({ success: false, failure });
    const [message] = messagesOf(view);
    await view.press(escape, ...toFirstMessage, down, enter);
    const list = await settled(view);

    // assert
    assert.match(page, /❯ Install\nFetch\nInfo\n⊘ Install failed for fmt: source missing\./u);
    assert.deepStrictEqual(message, {
      lines: ["Install failed for fmt: source missing.", "git clone failed"],
      commands: [typed],
      isError: true,
      mayRetry: true,
    });
    assert.deepStrictEqual(ran(), ["fetch", "fetch"]);
    assert.doesNotMatch(list, /The offer changed/u);
  });

  for (const { title, end, text } of [
    {
      title: "breaks",
      end: ({ steps }: ReturnType<typeof remoteBrowser>) => {
        steps.read.reject(new Error("private"));
      },
      text: "Command failed unexpectedly.",
    },
    {
      title: "finds another marketplace",
      end: ({ steps }: ReturnType<typeof remoteBrowser>) => {
        steps.read.resolve({ ...whole, info: undefined, text: "The marketplace changed." });
      },
      text: "The marketplace changed.",
    },
    {
      title: "fails",
      end: ({ steps }: ReturnType<typeof remoteBrowser>) => {
        const info = { name: "fmt", status: "failed", componentsResolved: false } as const;
        steps.read.resolve({ ...read(info), text: "Cannot read fmt." });
      },
      text: "Cannot read fmt.",
    },
  ]) {
    test("PBL-01: installs nothing when the read after the download " + title, async () => {
      // arrange
      const held = remoteBrowser();
      await held.view.press(...toInstall);
      await held.download();

      // act
      end(held);
      const page = await settled(held.view);

      // assert
      assert.deepStrictEqual(held.ran(), ["fetch", "info"]);
      assert.ok(page.includes("⊘ " + text), page);
      assert.deepStrictEqual(linesOf(held.view), [[text]]);
    });
  }

  test("PBL-03: a plugin that needs nothing is installed without the earlier Partial", async () => {
    // arrange
    const { view, given, download, readOffer, install } = remoteBrowser();
    await view.press(enter, enter, up, " ", end, enter);
    await download();
    await readOffer();

    // act
    await install({ success: false, failure: { reason: "lock held", causes: [] } });

    // assert
    const [message] = view.session.messages;
    assert.equal(given.at(-1)?.partial, undefined);
    assert.deepStrictEqual(message?.commands, [typed]);
    assert.equal(message.selection.partial, undefined);
    assert.equal(message.confirmed?.info?.status, "available");
  });

  for (const { title, keys, box, notice, command } of [
    {
      title: "asks for Partial",
      keys: [],
      box: "[ ] Partial",
      notice: "fmt needs Partial.",
      command: typed + " --local",
    },
    {
      title: "asks again when Partial was on before the download",
      keys: [up, " "],
      box: "[x] Partial",
      notice: "Check what Partial omits, then install again.",
      command: typed + " --local --partial",
    },
  ]) {
    test("PBL-03: a download that finds omissions " + title, async () => {
      // arrange
      const { view, ran, download, readOffer } = remoteBrowser(inPart("partially-available"));
      await view.press(enter, enter, home, right, end, ...keys, end, enter);
      await download();

      // act
      const form = await readOffer();

      // assert
      assert.deepStrictEqual(ran(), ["fetch", "info"]);
      assert.match(form, /\n⊖ fmt@tools\nStatus: partially available · Version: 1\n⊖ MCP server/u);
      assert.ok(
        form.includes(
          [
            "Configuration: ( ) Base  (x) Local",
            box + " (omit unsupported components)",
            "❯ Install",
            "⊘ " + notice,
          ].join("\n"),
        ),
        form,
      );
      assert.deepStrictEqual(messagesOf(view), [
        { lines: [notice], commands: [command], isError: true, mayRetry: false },
      ]);
    });
  }

  test("PBC-05: the page behind the form shows what the download found", async () => {
    // arrange
    const { view, download, readOffer } = remoteBrowser(inPart("partially-available"));
    await view.press(...toInstall);
    await download();
    await readOffer();

    // act
    const page = view.key(escape);

    // assert
    assert.match(page, /‹ fmt\n[\s\S]*Components: Skills · unsupported: MCP server: live\n/u);
    assert.match(page, /❯ Install\nFetch\nInfo\n/u);
  });

  test("PBC-05: the read of the page behind the form loses no key", async () => {
    // arrange
    const behind = delayedCommand();
    const found = inPart("partially-available");
    const { view, download, readOffer } = remoteBrowser(found, undefined, behind.promise);
    await view.press(...toInstall);
    await download();
    await readOffer();
    await view.press(up);

    // act
    behind.resolve(found);
    await setImmediate();
    // The key comes before the next frame.
    view.browser.handleInput(" ");

    // assert
    assert.equal(focusedRow(view.screen()), "❯ [x] Partial (omit unsupported components)");
  });

  test("PBL-03: a download that finds omissions keeps the scope", async () => {
    // arrange
    const inUser = market([{ ...remote, scope: "user" }], { scope: "user" });
    const markets = [market([remote]), inUser];
    const { view, download, readOffer } = remoteBrowser(inPart("partially-available"), markets);
    await view.press(enter, enter, home, left, end, enter);
    await download();

    // act
    const form = await readOffer();

    // assert
    assert.match(form, /\nScope: \(x\) Project \(this repository\) {2}\( \) User/u);
    assert.match(form, /❯ Install\n⊘ fmt needs Partial\.\n/u);
  });

  test("PBL-03: the consent to what the download found installs without another one", async () => {
    // arrange
    const { view, given, download, readOffer } = remoteBrowser(inPart("partially-available"));
    await view.press(...toInstall);
    await download();
    await readOffer();

    // act
    await view.press(up, " ", end, enter);

    // assert
    assert.deepStrictEqual(
      given.map(({ action, partial }) => ({ action, partial })),
      [
        { action: "fetch", partial: undefined },
        { action: "info", partial: undefined },
        { action: "install", partial: true },
      ],
    );
  });

  test("PBL-01: a download that finds an unavailable plugin shows its Info", async () => {
    // arrange
    const { view, ran, download, readOffer } = remoteBrowser(broken);
    await view.press(...toInstall);
    await download();

    // act
    const info = await readOffer();
    const page = view.key(escape);

    // assert
    const sentence = "This plugin is unavailable and cannot be installed.";
    assert.deepStrictEqual(ran(), ["fetch", "info"]);
    assert.match(info, /‹ Info\n⊘ fmt@tools[\s\S]*Status: unavailable\n[\s\S]*⊘ malformed mcp\n/u);
    assert.ok(info.includes("⊘ " + sentence), info);
    assert.match(
      page,
      /‹ fmt\nStatus: +⊘ unavailable\n[\s\S]*malformed mcp\n[\s\S]*❯ Fetch\nInfo\n/u,
    );
    assert.deepStrictEqual(messagesOf(view), [
      { lines: [sentence, "malformed mcp"], commands: [typed], isError: true, mayRetry: false },
    ]);
  });

  test("PBL-01: an unavailable plugin without a reason has only the sentence", async () => {
    // arrange
    const info = { name: "fmt", status: "unavailable", componentsResolved: false } as const;
    const { view, download, readOffer } = remoteBrowser(read(info));
    await view.press(...toInstall);
    await download();

    // act
    await readOffer();

    // assert
    assert.deepStrictEqual(linesOf(view), [
      ["This plugin is unavailable and cannot be installed."],
    ]);
  });

  test("PBO-02: goes on when the user leaves, and says the result where the user is", async () => {
    // arrange
    const { view, ran, download, readOffer, install } = remoteBrowser();
    const left = await view.press(...toInstall, escape, escape);
    await download();
    await readOffer();

    // act
    const list = await install();

    // assert
    assert.match(left, /⌕[\s\S]*\nFetching fmt… {3}Cancel \^X\n/u);
    assert.deepStrictEqual(ran(), ["fetch", "info", "install"]);
    assert.match(list, /⌕[\s\S]*\n✓ Installed fmt\.\n/u);
  });
});

describe("Retry of a fetch", () => {
  const far = (name: string) => plugin({ name, status: "remote", fetchable: true });
  const of = (name: string): FetchedSource => ({
    scope: "project",
    marketplace: "tools",
    plugin: name,
  });
  const one = { action: "fetch", plugin: "fmt", marketplace: "tools", scope: "project" } as const;
  const many = { action: "fetch", marketplace: "tools", scope: "project" } as const;

  test("PBO-05: runs what the first attempt ran, and its result is the first message", async () => {
    // arrange
    let isFixed = false;
    const failure = { reason: "source missing", causes: [] };
    const view = setup([market([far("fmt")])], {
      perform: (selection) => {
        if (selection.action === "info") {
          return answer(selection);
        }

        return Promise.resolve(outcome({ reload: false, success: isFixed, failure }));
      },
    });
    const page = await view.press(enter, down, enter);
    const opened = await view.press(escape, ...toFirstMessage);
    isFixed = true;

    // act
    const list = await view.press(down, enter);

    // assert
    assert.match(page, /⊘ Fetch failed for fmt: source missing\. See Messages\.$/mu);
    assert.deepStrictEqual(messageMenuOf(opened), ["❯ Open plugin", "Retry", "Dismiss message"]);
    const [first, second] = view.calls.filter(({ action }) => action === "fetch");
    assert.deepStrictEqual(second, { ...first, local: false });
    assert.match(
      list,
      /❯ ✓ Fetched fmt\.[\s\S]*\n⊘ Fetch failed for fmt[\s\S]*\n✓ Fetched fmt\.\n/u,
    );
    assert.equal(view.session.messages.length, 2);
  });

  test("PBO-05: Retry repeats a fetch that failed before it named a source", async () => {
    // arrange
    const failure = { reason: "unreadable", causes: [] };
    const view = setup([market([far("a")])], {
      perform: () => Promise.resolve(outcome({ reload: false, success: false, failure })),
    });
    await view.press(right, right, enter, down, down, enter);

    // act
    const opened = await view.press(escape, right, right, enter);
    await view.press(down, enter);

    // assert
    assert.match(opened, /Retry repeats the entire batch\./u);
    assert.deepStrictEqual(messageMenuOf(opened), [
      "❯ Open marketplace",
      "Retry",
      "Dismiss message",
    ]);
    assert.deepStrictEqual(view.calls, [many, many]);
  });

  test("PBO-05: keeps what is left when a retry fails before it names a source", async () => {
    // arrange
    const markets = [market([far("a"), far("b")])];
    const message = failedTo(many, { unfinished: [of("b")] });
    const { view } = failedView(message, markets, () =>
      Promise.resolve(outcome({ success: false, reload: false })),
    );

    // act
    await view.press(...toFirstMessage, down, enter);

    // assert
    assert.deepStrictEqual(view.session.messages[0]?.unfinished, [of("b")]);
  });

  test("PBO-05: fetches only the sources that are left, and says so of them", async () => {
    // arrange
    const markets = [market([far("a"), far("b"), far("c"), far("d")])];
    const message = failedTo(many, { unfinished: [of("a"), of("b"), of("gone")] });
    const report = {
      fetched: [of("a")],
      failed: [],
      canceled: [of("b")],
      notStarted: [],
      unread: [],
    };
    const { view, controls } = failedView(message, markets, (_selection, _offer, control) => {
      control?.onProgress({ kind: "started", sources: control.only ?? [] });
      control?.onProgress({ kind: "settled", source: of("a"), outcome: "fetched" });
      control?.onProgress({ kind: "settled", source: of("b"), outcome: "canceled" });
      return Promise.resolve(outcome({ success: false, reload: false, report }));
    });
    const opened = await view.press(...toFirstMessage);

    // act
    const list = await view.press(down, enter);
    await view.press(enter, down, enter);

    // assert
    assert.deepStrictEqual(messageMenuOf(opened), [
      "❯ Open marketplace",
      "Retry",
      "Dismiss message",
    ]);
    assert.ok(list.includes("⊘ Fetch canceled: 1 fetched, 1 canceled. See Messages."), list);
    assert.deepStrictEqual(
      controls.map((control) => control?.only),
      [[of("a"), of("b")], [of("b")]],
    );
    const [first] = view.calls;
    assert.deepStrictEqual(
      [first?.action, first?.marketplace, first?.scope],
      ["fetch", "tools", "project"],
    );
  });

  test("PBO-05: a fetch in which only a catalog failed offers no new attempt", async () => {
    // arrange
    const unread = [{ marketplace: "tools", scope: "project", reason: "unparseable" }] as const;
    const report = { fetched: [], failed: [], canceled: [], notStarted: [], unread };
    const view = setup([market([far("fmt")])], {
      perform: (_selection, _offer, control) => {
        control?.onProgress({ kind: "started", sources: [] });
        return Promise.resolve(outcome({ success: false, reload: false, report }));
      },
    });

    // act
    const page = await view.press(...toMarket, down, down, enter);
    const opened = await view.press(escape, right, right, enter);

    // assert
    assert.match(page, /⊘ Fetch failed for tools: unparseable\.$/mu);
    assert.deepStrictEqual(messageMenuOf(opened), ["❯ Open marketplace", "Dismiss message"]);
  });

  test("PBO-05: reads the lists when the message opens, and offers what they allow", async () => {
    // arrange
    const { view, next, reads } = failedView(failedTo(one), [market([far("fmt")])]);
    next([market([plugin()])]);
    await view.press(right, right, right, right);

    // act
    const pending = view.key(enter);
    await setImmediate();
    const opened = view.key(down);

    // assert
    assert.match(pending, /‹ Message\nFailed\.[\s\S]*\nWorking…\n/u);
    assert.deepStrictEqual(messageMenuOf(opened), ["Open plugin", "❯ Dismiss message"]);
    assert.equal(reads(), 1);
  });

  test("PBO-05: reads the lists again before it runs, and says when nothing is left", async () => {
    // arrange
    const { view, next, reads } = failedView(failedTo(one), [market([far("fmt")])]);
    const opened = await view.press(...toFirstMessage, down);
    next([market([plugin()])]);

    // act
    const list = await view.press(enter);
    const again = await view.press(enter);

    // assert
    assert.match(opened, /❯ Retry/u);
    assert.match(list, /❯ ⊘ Failed\.[\s\S]*\n✓ Nothing left to retry\.\n/u);
    assert.deepStrictEqual(messageMenuOf(again), ["❯ Open plugin", "Dismiss message"]);
    assert.equal(reads(), 3);
    assert.deepStrictEqual(view.calls, []);
    assert.equal(view.session.messages.length, 1);
  });

  test("PBO-05: starts nothing while a catalog cannot be read, and stays on offer", async () => {
    // arrange
    const broken = [market([], { pluginCount: undefined })];
    const { view, next } = failedView(failedTo(one), [market([far("fmt")])]);
    await view.press(...toFirstMessage, down);
    next(broken);

    // act
    const list = await view.press(enter);
    const again = await view.press(enter);

    // assert
    assert.match(list, /\n⊘ Cannot read tools \[project\]\.\n/u);
    assert.deepStrictEqual(messageMenuOf(again), ["❯ Retry", "Dismiss message"]);
    assert.deepStrictEqual(view.calls, []);
    assert.equal(view.session.messages.length, 1);
  });

  test("PBO-05: starts nothing when the lists cannot be read", async () => {
    // arrange
    const { view, next } = failedView(failedTo(one), [market([far("fmt")])]);
    next();
    const opened = await view.press(...toFirstMessage);

    // act
    const list = await view.press(down, enter);

    // assert
    assert.deepStrictEqual(messageMenuOf(opened), ["❯ Open plugin", "Retry", "Dismiss message"]);
    assert.match(list, /\n⊘ Could not refresh the browser\. Close it and try again\.\n/u);
    assert.deepStrictEqual(view.calls, []);
  });

  test("PBO-05: Escape during the read before a new attempt runs nothing", async () => {
    // arrange
    const lists = delayedCommand<MarketplaceEntry[]>();
    const markets = [market([far("fmt")])];
    let isHeld = false;
    const view = setup(markets, {
      refresh: () => (isHeld ? lists.promise : Promise.resolve(markets)),
    });
    view.session.add(failedTo(one));
    await view.press(...toFirstMessage, down);
    isHeld = true;
    const reading = view.key(enter);
    const left = view.key(escape);

    // act
    lists.resolve([market([plugin()])]);
    await setImmediate();

    // assert
    assert.match(reading, /❯ Retry[\s\S]*\nWorking…\n/u);
    assert.equal(view.screen(), left);
    assert.deepStrictEqual(view.calls, []);
  });

  test("PBO-02: a new attempt waits while an operation runs, and the message reads nothing", async () => {
    // arrange
    const go = delayedCommand();
    const { view, reads } = failedView(failedTo(one), [market([far("fmt")])], () => go.promise);
    await view.press(...toFirstMessage, down, enter);

    // act
    const refused = await view.press(enter, down, enter);

    // assert
    assert.match(refused, /❯ Retry[\s\S]*\nStill fetching\. Wait for it to finish\./u);
    assert.equal(view.calls.length, 1);
    assert.equal(reads(), 2);
  });
});

describe("the marker of a user who stays where the operation started", () => {
  const held = { version: "1", layer: "base", toggleLocal: false } as const;
  const fetchable = installed({ ...held, fetchable: true });
  const fetched = installed({ ...held, version: "2" });

  for (const { title, keys, success, before, after, moves, marked } of [
    {
      title: "stays where the user moved it after a fetch",
      keys: [right, enter, end, up, enter],
      success: true,
      before: fetchable,
      after: fetched,
      moves: [home],
      marked: "❯ Disable plugin",
    },
    {
      title: "stays where the user moved it after a failed fetch",
      keys: [right, enter, end, up, enter],
      success: false,
      before: fetchable,
      after: fetchable,
      moves: [home],
      marked: "❯ Disable plugin",
    },
    {
      title: "goes to Info when the action that the user moved it to is gone",
      keys: [right, enter, enter],
      success: true,
      before: fetchable,
      after: installed({ ...held, status: "disabled" }),
      moves: [end, up],
      marked: "❯ Info",
    },
    {
      title: "stays where the user moved it after a change",
      keys: [right, enter, enter],
      success: true,
      before: fetchable,
      after: installed({ ...held, status: "disabled" }),
      moves: [down, down, down],
      marked: "❯ Uninstall",
    },
    {
      title: "stands on the action after a fetch when the user did not move it",
      keys: [right, enter, end, up, enter],
      success: false,
      before: fetchable,
      after: fetchable,
      moves: [home, end, up],
      marked: "❯ Fetch",
    },
  ]) {
    test("PBO-02: " + title, async () => {
      // arrange
      const failure = { reason: "network unreachable", causes: [] };
      const { view, finish } = heldBrowser({ marketplaces: [market([before])] });
      await view.press(...keys);

      // act
      await view.press(...moves);
      await finish([market([after])], { success, reload: false, ...(!success && { failure }) });

      // assert
      assert.equal(focusedRow(view.screen()), marked);
    });
  }

  for (const { title, moves, marked } of [
    {
      title: "stays on the message that the user moved to",
      moves: [down],
      marked: "❯ ✓ older  [project]",
    },
    {
      title: "leads to the new message when the user did not move it",
      moves: [],
      marked: "❯ ✓ Fetched fmt.  [project]",
    },
  ]) {
    test("PBO-02: after Retry it " + title, async () => {
      // arrange
      const { view, finish } = heldBrowser({
        marketplaces: [market([fetchable])],
        refresh: () => Promise.resolve([market([fetchable])]),
      });
      view.session.add(kept("older"));
      view.session.add(
        failedTo({ action: "fetch", plugin: "fmt", marketplace: "tools", scope: "project" }),
      );
      await view.press(right, right, right, right, enter, down, enter);

      // act
      await view.press(...moves);
      await finish(undefined, { reload: false });

      // assert
      assert.equal(focusedRow(view.screen()), marked);
      assert.equal(view.session.messages.length, 3);
    });
  }
});

describe("a browser that opens while the operation of an earlier one runs", () => {
  /** Opens a browser on the session of an earlier one, which has the same lists. */
  function reopened(first: View, overrides: Partial<PluginBrowserOptions> = {}) {
    const view = setup(mixed(["app", "lib", "lint"], ["held", "kept"]), {
      session: first.session,
      perform: answer,
      ...overrides,
    });
    return { view, open: view.screen() };
  }

  /** An installation of app that runs, in a browser that the user closed. */
  async function closedDuringInstall(changes: Partial<PluginBrowserOptions> = {}) {
    const { view, finish } = heldBrowser(changes);
    await view.press(...toInstall, closeInput);
    return { first: view, finish };
  }

  test("PBO-02: names it, starts nothing else and shows its result", async () => {
    // arrange
    const { first, finish } = await closedDuringInstall();
    const refresh = () => Promise.resolve(afterInstall());
    const { view, open } = reopened(first, { refresh });
    first.session.changed();

    // act
    const running = await view.press(down, enter);
    const refused = await view.press(enter);
    const notReloaded = await view.press("\x12");
    await finish();
    const page = view.screen();
    const list = await view.press(escape);

    // assert
    assert.match(open, /\nInstalling app…\n/u);
    assert.match(running, /‹ lib\n[\s\S]*\nInstalling app…\n/u);
    for (const row of [refused, notReloaded]) {
      assert.match(row, /‹ lib\n[\s\S]*\nStill installing app\. Wait for it to finish\.\n/u);
    }

    assert.deepStrictEqual(view.exits(), 0);
    assert.deepStrictEqual(actionsOf(view), ["info", "info"]);
    assert.match(page, /‹ lib\n[\s\S]*\n✓ Installed app\.\n/u);
    assert.equal(focusedRow(list), "❯ ○ lib (available)  @tools  [project]");
    assert.doesNotMatch(list, /○ app/u);
    assert.deepStrictEqual(linesOf(view), [["Installed app."]]);
  });

  test("PBO-02: can start the next operation after one that broke", async () => {
    // arrange
    const go = delayedCommand();
    const { first } = await closedDuringInstall({
      perform: (selection) => (selection.action === "info" ? answer(selection) : go.promise),
    });
    const { view } = reopened(first, { perform: answer });

    // act
    go.reject(new Error("private"));
    await setImmediate();
    const page = view.screen();
    await view.press(down, ...toInstall);

    // assert
    assert.match(page, /\n⊘ Command failed unexpectedly\. See Messages\.\n/u);
    assert.deepStrictEqual(
      actionsOf(view).filter((action) => action !== "info"),
      ["install"],
    );
  });

  test("PBO-03: shows no Cancel for a fetch that closing the first browser canceled", async () => {
    // arrange
    let signal: AbortSignal | undefined;
    const go = delayedCommand();
    const markets = [market([plugin({ status: "remote", fetchable: true })])];
    const first = setup(markets, {
      perform(selection, _offer, control) {
        signal = control?.signal;
        return selection.action === "info" ? answer(selection) : go.promise;
      },
    });
    await first.press(enter, down, enter, closeInput);
    const { view, open } = reopened(first);

    // act
    const same = await view.press("\x18");
    go.resolve(outcome({ success: false, reload: false, canceled: true }));
    await setImmediate();
    const page = view.screen();

    // assert
    assert.equal(signal?.aborted, true);
    assert.match(open, /\nCanceling…\n/u);
    assert.doesNotMatch(open, /Cancel \^X/u);
    assert.match(same, /\nCanceling…\n/u);
    assert.match(page, /\n⊘ Fetch canceled for fmt\.\n/u);
  });

  test("PBO-02: knows of no change that closing the first browser stopped", async () => {
    // arrange
    const read = delayedCommand();
    const { view: first } = heldBrowser({}, { held: read.promise });
    await first.press(right, " ", closeInput);
    const { view, open } = reopened(first);

    // act
    const page = await view.press(...toInstall);
    read.resolve(
      outcome({
        info: { name: "held", status: "installed", componentsResolved: true, components: {} },
      }),
    );
    await setImmediate();

    // assert
    assert.doesNotMatch(open, /Disabling/u);
    assert.match(page, /\n✓ Installed app\.\n/u);
    assert.deepStrictEqual(actionsOf(first), ["info"]);
    assert.deepStrictEqual(linesOf(view), [["Installed app."]]);
  });

  test("PBO-03: keeps its own fetch when the command of the first browser ends", async () => {
    // arrange
    let signal: AbortSignal | undefined;
    const first = setup([market([plugin()])]);
    await first.press(closeInput);
    const view = setup([market([plugin({ status: "remote", fetchable: true })])], {
      session: first.session,
      perform(selection, _offer, control) {
        signal = control?.signal;
        return selection.action === "info" ? answer(selection) : delayedCommand().promise;
      },
    });
    await view.press(enter, down, enter);

    // act
    await first.browser.settle();
    const page = view.screen();

    // assert
    assert.equal(signal?.aborted, false);
    assert.match(page, /\nFetching fmt… {3}Cancel \^X\n/u);
  });

  test("PBO-02: leaves the operation running when it closes, for the browser after it", async () => {
    // arrange
    const lists = delayedCommand<MarketplaceEntry[]>();
    const { first, finish } = await closedDuringInstall();
    const { view: second } = reopened(first, { refresh: () => lists.promise });

    // act
    await finish();
    await second.press(closeInput);
    const { view: third, open } = reopened(first, {
      refresh: () => Promise.resolve(afterInstall()),
    });
    lists.resolve(afterInstall());
    await setImmediate();
    const page = third.screen();

    // assert
    assert.match(open, /\nInstalling app…\n/u);
    assert.match(page, /\n✓ Installed app\.\n/u);
    assert.equal(third.session.messages.length, 1);
  });

  test("PBO-02: knows of no operation whose result showed before the first browser closed", async () => {
    // arrange
    const read = delayedCommand();
    const reads: Record<string, Promise<BrowserResult>> = {};
    const { view: first, finish } = heldBrowser({}, reads);
    await first.press(...toInstall);
    reads["app"] = read.promise;
    await finish(afterInstall());
    const shown = first.screen();
    await first.press(closeInput);

    // act
    const { open } = reopened(first);

    // assert
    assert.match(shown, /\nInstalling app…\n/u);
    assert.doesNotMatch(open, /Installing app/u);
    assert.match(open, /Messages \(1\)/u);
  });

  test("PBO-02: leaves the results to the browser below it when it closes", async () => {
    // arrange
    const refresh = () => Promise.resolve(mixed([], ["app"]));
    const first = setup(mixed(["app"], []), { refresh, perform: answer });
    const { view: above } = reopened(first);
    await above.press(closeInput);

    // act
    const page = await first.press(...toInstall);

    // assert
    assert.match(page, /\n✓ Installed app\.\n/u);
  });

  for (const { title, inputs } of [
    { title: "another installation", inputs: [enter, enter, enter] },
    { title: "Reload now", inputs: ["\x12"] },
  ]) {
    test("PBO-02: Escape over an older result does not allow " + title, async () => {
      // arrange
      const failure = { reason: "lock held", causes: [] };
      const below = setup(mixed(["app", "lib", "lint"], ["held", "kept"]), {
        perform: (selection) =>
          selection.action === "info"
            ? answer(selection)
            : Promise.resolve(outcome({ success: false, reload: false, failure })),
      });
      below.session.changed();
      const older = await below.press(...toInstall);
      const { view: above } = reopened(below, {
        perform: (selection) =>
          selection.action === "info" ? answer(selection) : delayedCommand().promise,
      });
      await above.press(down, ...toInstall, closeInput);

      // act
      const list = await below.press(escape);
      const refused = await below.press(...inputs);

      // assert
      assert.match(older, /\n⊘ Install failed for app: lock held\. See Messages\.\n/u);
      assert.equal(below.exits(), 0);
      assert.equal(actionsOf(below).filter((action) => action === "install").length, 1);
      assert.match(list, /\nInstalling lib…\n/u);
      assert.match(refused, /\nStill installing lib\. Wait for it to finish\.\n/u);
    });
  }
});

describe("Retry of a change", () => {
  const offerOf = (changes: Partial<PluginInfoRow> = {}): PluginInfoRow => ({
    name: "fmt",
    status: "available",
    componentsResolved: true,
    components: { skills: ["format"] },
    ...changes,
  });
  const install = {
    action: "install",
    plugin: "fmt",
    marketplace: "tools",
    scope: "user",
    local: true,
    partial: true,
  } as const;
  const userMarket = (changes: Partial<MarketplaceEntry> = {}) =>
    market([plugin({ scope: "user" })], { scope: "user", ...changes });
  const confirmed = { info: offerOf(), scope: "user", sourceKey: "/tools" } as const;
  const change = (action: "enable" | "disable" | "uninstall") =>
    ({ action, plugin: "fmt", marketplace: "tools", scope: "project", local: false }) as const;
  /** The commands that ran, without the reads before them. */
  const commandsOf = ({ calls }: { readonly calls: readonly Performed[] }) =>
    calls.filter(({ action }) => action !== "info");

  for (const { title, markets, first, open, again } of [
    {
      title: "an install into Local of User",
      markets: [userMarket()],
      first: [enter, enter, home, down, right, end, enter],
      open: [escape, ...toFirstMessage],
      again: [],
    },
    {
      title: "an install with Partial",
      markets: [userMarket()],
      first: [enter, enter, up, " ", end, enter],
      open: [escape, ...toFirstMessage],
      again: [],
    },
    {
      title: "a disable",
      markets: mixed([], ["fmt"]),
      first: [right, " "],
      open: [right, right, right, enter],
      again: [],
    },
    {
      title: "an enable in Local",
      markets: [market([installed({ status: "disabled", layer: "local", toggleLocal: true })])],
      first: [right, " "],
      open: [right, right, right, enter],
      again: [],
    },
    {
      title: "a removal, after its question",
      markets: mixed([], ["fmt"]),
      first: [right, enter, down, down, down, enter, end, enter, right, enter],
      open: [escape, right, right, right, enter],
      again: [right, enter],
    },
    {
      title: "a removal that keeps the data and what it no longer needs",
      markets: mixed([], ["fmt"]),
      first: [right, enter, down, down, down, enter, " ", down, " ", end, enter, right, enter],
      open: [escape, right, right, right, enter],
      again: [right, enter],
    },
  ]) {
    test("PBO-05: runs " + title + " with the arguments of the first attempt", async () => {
      // arrange
      const ran: Parameters<PluginBrowserOptions["perform"]>[] = [];
      const view = setup(markets, {
        perform(selection, offer, control) {
          if (selection.action === "info") {
            return Promise.resolve(outcome({ info: offerOf() }));
          }

          ran.push([selection, offer, control]);
          const failure = { reason: "lock held", causes: [] };
          return Promise.resolve(outcome({ success: false, reload: false, failure }));
        },
      });
      const page = await view.press(...first);
      const message = await view.press(...open);

      // act
      const list = await view.press(down, enter, ...again);

      // assert
      assert.match(page, / failed for fmt: lock held\. See Messages\.$/mu);
      assert.deepStrictEqual(messageMenuOf(message), ["❯ Open plugin", "Retry", "Dismiss message"]);
      assert.equal(ran.length, 2);
      assert.deepStrictEqual(ran[1], ran[0]);
      assert.match(list, /❯ ⊘ \w+ failed for fmt: lock held\.[\s\S]*\n1\u20132 of 2/u);
    });
  }

  for (const { title, info, sourceKey, isRead = true } of [
    { title: "version", info: offerOf({ version: "2" }) },
    {
      title: "component",
      info: offerOf({ components: { skills: ["format"], agents: ["helper"] } }),
    },
    { title: "marketplace source", info: offerOf(), sourceKey: "/other" },
    { title: "attempt after one without an offer", info: offerOf(), isRead: false },
  ]) {
    test(
      "PBO-05: another " + title + " opens the form with the choices of the first attempt",
      async () => {
        // arrange
        const markets = [userMarket(sourceKey === undefined ? {} : { sourceKey })];
        const message = failedTo(install, { confirmed: isRead ? confirmed : undefined });
        const { view } = failedView(message, markets, () => Promise.resolve(outcome({ info })));
        await view.press(...toFirstMessage);

        // act
        const form = await view.press(down, enter);
        const before = commandsOf(view);
        const list = await view.press(enter);

        // assert
        assert.match(form, /‹ Install · fmt[\s\S]*\(x\) User \(all projects\)/u);
        assert.match(
          form,
          /Configuration: \( \) Base {2}\(x\) Local\n\[x\] Partial \(omit unsupported components\)\n❯ Install\n/u,
        );
        assert.match(form, /\n⊘ The offer changed\. Check it again\.\n/u);
        assert.deepStrictEqual(before, []);
        assert.deepStrictEqual(commandsOf(view), [install]);
        assert.match(list, /❯ ✓ Installed fmt\.[\s\S]*\n⊘ Failed\./u);
      },
    );
  }

  test("PBL-03: a download that left nothing out installs without the earlier Partial", async () => {
    // arrange
    const far = { name: "fmt", status: "remote", componentsResolved: false } as const;
    const message = failedTo(install, { confirmed: { ...confirmed, info: far } });
    const { view } = failedView(message, [userMarket()], () =>
      Promise.resolve(outcome({ info: offerOf() })),
    );
    await view.press(...toFirstMessage);

    // act
    await view.press(down, enter);

    // assert
    const { partial: _, ...whole } = install;
    assert.deepStrictEqual(commandsOf(view), [whole]);
  });

  for (const [title, kind] of [
    ["needs Partial for itself", "needs-partial"],
    ["fails", "failed"],
  ] as const) {
    test(
      "PBL-05: a dependency whose own install " + title + " is still called installed",
      async () => {
        // arrange
        const needs = { success: false, reload: false, outcome: { kind } } as const;
        const { view } = failedView(
          failedTo(install, { confirmed }),
          [
            market([installed({ scope: "user", layer: "none", isDependency: true })], {
              scope: "user",
            }),
          ],
          ({ action }) => Promise.resolve(outcome(action === "info" ? { info: offerOf() } : needs)),
        );
        await view.press(...toFirstMessage);

        // act
        await view.press(down, enter);

        // assert
        const [line] = view.session.messages[0]?.lines ?? [];
        assert.match(line ?? "", /It is installed as a dependency\.$/u);
      },
    );
  }

  test("PBO-05: an offer that nobody can install any more shows its Info and runs nothing", async () => {
    // arrange
    const info = offerOf({ status: "unavailable", reasons: ["unsupported hooks"] });
    const message = failedTo(install, { confirmed });
    const { view } = failedView(message, [userMarket()], () => Promise.resolve(outcome({ info })));
    await view.press(...toFirstMessage);

    // act
    const page = await view.press(down, enter);
    const list = await view.press(escape);

    // assert
    assert.match(page, /‹ Info\n[\s\S]*unavailable/u);
    assert.match(list, /❯ ⊘ Failed\./u);
    assert.deepStrictEqual(commandsOf(view), []);
  });

  test("PBO-05: installs from User what the marketplace of Project offered before", async () => {
    // arrange
    const selection = { ...install, scope: "project", local: false } as const;
    const message = failedTo(selection, { confirmed: { ...confirmed, scope: "project" } });
    const info = offerOf();
    const { view, next } = failedView(message, [market()], () =>
      Promise.resolve(outcome({ info })),
    );
    await view.press(...toFirstMessage);
    next([userMarket()]);

    // act
    const form = await view.press(down, enter);

    // assert
    assert.match(form, /\(x\) Project \(this repository\)[\s\S]*\n⊘ The offer changed\./u);
    assert.deepStrictEqual(commandsOf(view), []);
  });

  test("PBO-05: a removal asks again with a preview of the lists of now", async () => {
    // arrange
    const { view, next } = failedView(
      failedTo(change("uninstall")),
      mixed([], ["fmt"]),
      answerAll(),
    );
    await view.press(...toFirstMessage);
    next([market([installed({ layer: "both" })])]);

    // act
    const question = await view.press(down, enter);
    const kept = await view.press(enter);
    const before = commandsOf(view);
    await view.press(enter, down, enter, right, enter);

    // assert
    assert.match(question, /‹ Uninstall fmt\?\n[\s\S]*Remove only this declaration\./u);
    assert.match(kept, /❯ ⊘ Failed\.[\s\S]*\n1\u20131 of 1/u);
    assert.deepStrictEqual(before, []);
    assert.deepStrictEqual(commandsOf(view), [
      {
        ...change("uninstall"),
        expectedRemoval: {
          plugin: "fmt",
          marketplace: "tools",
          scope: "project",
          local: false,
          declared: true,
          retainedBy: "local",
          keepData: true,
          prune: false,
          pruned: [],
        },
      },
    ]);
  });

  test("PBO-05: the question of a removal has Cancel selected", async () => {
    // arrange
    const markets = mixed([], ["fmt"]);
    const view = setup(markets, {
      perform: answerAll(),
      theme: {
        fg: (_color, text) => text,
        bold: (text) => text,
        inverse: (text) => "[" + text + "]",
      },
    });
    view.session.add(failedTo(change("uninstall")));
    await view.press(...toFirstMessage);

    // act
    const question = await view.press(down, enter);

    // assert
    assert.match(question, /\[ Cancel \] {2} Uninstall/u);
  });

  test("PBO-05: a change that ends without new lists leads to its message too", async () => {
    // arrange
    const { view, next } = failedView(
      failedTo(change("uninstall")),
      mixed([], ["fmt"]),
      answerAll(),
    );
    await view.press(...toFirstMessage, down, enter, right);
    next();

    // act
    const list = await view.press(enter);

    // assert
    assert.match(list, /❯ ✓ Uninstalled fmt\. Could not refresh the browser\.[\s\S]*\n⊘ Failed\./u);
  });

  test("PBO-05: a disable waits for the repair of a broken catalog", async () => {
    // arrange
    let isBroken = true;
    const { view, next } = failedView(
      failedTo(change("disable")),
      [market([], { pluginCount: undefined })],
      (selection) =>
        isBroken && selection.action === "info"
          ? Promise.resolve(outcome({ info: undefined }))
          : answerAll()(selection),
    );
    await view.press(...toFirstMessage);
    const refused = await view.press(enter);
    const offered = await view.press(enter);
    const before = view.calls.length;
    isBroken = false;
    next(mixed([], ["fmt"]));

    // act
    const list = await view.press(enter);

    // assert
    assert.match(refused, /\n⊘ Cannot read tools \[project\]\.\n/u);
    assert.deepStrictEqual(messageMenuOf(offered), ["❯ Retry", "Dismiss message"]);
    assert.equal(before, 0);
    assert.deepStrictEqual(commandsOf(view), [change("disable")]);
    assert.match(list, /❯ ✓ Disabled fmt\./u);
  });

  test("PBO-05: a declaration that is gone while the plugin stays offers no new attempt", async () => {
    // arrange
    const text = "fmt stays installed: uninstall it from Local too.";
    const view = setup(mixed([], ["fmt"]), {
      perform: answerAll({ success: false, reload: false, declaration: "removed", text }),
    });

    // act
    const page = await view.press(right, enter, down, down, down, enter, end, enter, right, enter);

    // assert
    assert.ok(page.includes("⊘ " + text + "\n"), page);
    assert.equal(view.session.messages[0]?.mayRetry, false);
  });
});

describe("Retry of an update or a reinstall", () => {
  type Read = Partial<Pick<PluginInfoRow, "status" | "version">>;
  const facts = {
    name: "fmt",
    status: "installed",
    version: "1.0.0",
    componentsResolved: true,
    components: {},
  } as const;
  const offered = (changes: Read): PluginInfoRow => ({ ...facts, status: "available", ...changes });
  const inPart = offered({ status: "partially-available", version: "2.0.0" });
  const failure = { reason: "lock held", causes: [] };
  const locked = { success: false, reload: false, failure } as const;
  const newer = { kind: "updated", from: "1.0.0", to: "2.0.0" } as const;
  const key = { plugin: "fmt", marketplace: "tools", scope: "project" } as const;
  const both = installed({ status: "upgradable", layer: "both" });
  const toMessage = [escape, right, right, right, enter];

  /** A browser whose commands end as `ends` say, in order. Each read has the offer of now. */
  function mover(offer: PluginInfoRow | undefined, ...ends: Partial<BrowserResult>[]) {
    const ran: (readonly unknown[])[] = [];
    const state: { read: () => Promise<BrowserResult> } = {
      read: () => Promise.resolve(outcome({ info: facts, offer })),
    };
    const view = setup([market([both])], {
      perform(selection, check) {
        if (selection.action === "info") {
          return state.read();
        }

        ran.push([selection, check]);
        const result = ends[ran.length - 1];
        assert(result);
        return Promise.resolve(outcome(result));
      },
    });
    return { view, ran, state };
  }

  for (const { title, offer, first, selection, check } of [
    {
      title: "an update of Local with Partial",
      offer: inPart,
      first: [right, enter, down, enter, home, right, down, " ", end, enter],
      selection: { action: "update", ...key, local: true, partial: true },
      check: { kind: "update", shownOffer: { row: inPart } },
    },
    {
      title: "an update of Base without an option",
      offer: inPart,
      first: [right, enter, down, enter, end, enter],
      selection: { action: "update", ...key, local: false },
      check: { kind: "update", shownOffer: { row: inPart } },
    },
    {
      title: "an update whose form knew no offer",
      offer: undefined,
      first: [right, enter, down, enter, enter],
      selection: { action: "update", ...key, local: false },
      check: { kind: "update", shownOffer: {} },
    },
    {
      title: "a reinstall of Local that keeps the data",
      offer: undefined,
      first: [...toReinstall, " ", up, right, end, enter],
      selection: { action: "reinstall", ...key, local: true, keepData: true },
      check: { kind: "update", shownOffer: {} },
    },
  ]) {
    test("PBL-07: repeats " + title + ", also a second time", async () => {
      // arrange
      const { view, ran } = mover(offer, locked, locked, {});
      await view.press(...first, ...toMessage);

      // act
      const again = await view.press(down, enter);
      const last = await view.press(enter, down, enter);

      // assert
      const attempt = [selection, check];
      assert.deepStrictEqual(ran, [attempt, attempt, attempt]);
      assert.match(again, /❯ ⊘ \w+ failed for fmt: lock held\.[\s\S]*\n1\u20132 of 2/u);
      assert.match(last, /❯ ✓ [\s\S]*\n1\u20133 of 3/u);
      assert.equal(new Set(view.session.messages.map(({ commands }) => commands[0])).size, 1);
    });
  }

  test("PBO-05: a late reinstall offer cannot submit Retry or hide the next offer's omissions", async () => {
    // arrange
    const { view, ran, state } = mover(undefined, locked);
    await view.press(...toReinstall, end, enter, ...toMessage);
    const slow = delayedCommand();
    state.read = () => slow.promise;
    await view.press(down, enter, escape);

    // act
    slow.resolve(outcome({ info: facts }));
    await setImmediate();
    const offer: PluginInfoRow = { ...inPart, reasons: ["unsupported hooks"] };
    state.read = () => Promise.resolve(outcome({ info: facts, offer }));
    const form = await view.press(enter, down, enter);

    // assert
    assert.equal(ran.length, 1);
    assert.equal(focusedRow(form), "❯ [ ] Keep data");
    assert.match(form, /The offered version leaves parts out: unsupported hooks\./u);
  });

  test("PBO-05: Retry asks before deleting saved data even if inspection fails", async () => {
    // arrange
    const { view, ran, state } = mover(undefined, locked, locked, {});
    await view.press(...toReinstall, end, enter, ...toMessage);
    state.read = () => Promise.reject(new Error("unreadable"));

    // act
    const form = await view.press(down, enter);
    const before = ran.length;
    await view.press(enter, enter, escape);
    const canceled = ran.length;
    await view.press(enter, down, enter, end, enter);
    await view.press(enter, down, enter, end, enter);

    // assert
    assert.equal(before, 1);
    assert.equal(canceled, 1);
    assert.match(
      form,
      /❯ \[ \] Keep data\nWithout it, the plugin's saved data is deleted\.\nReinstall/u,
    );
    const attempt = [
      { action: "reinstall", ...key, local: false },
      { kind: "update", shownOffer: {} },
    ];
    assert.deepStrictEqual(ran, [attempt, attempt, attempt]);
  });

  test("Retry checks the first reinstall offer and waits for approval of any new loss", async () => {
    // arrange
    const text = "The offer changed. Check it again.";
    const { view, ran, state } = mover(inPart, locked, {
      change: { kind: "offer-changed" },
      text,
      success: false,
      reload: false,
    });
    await view.press(...toReinstall, " ", end, enter, ...toMessage);
    const third = offered({ status: "partially-available", version: "3.0.0" });
    state.read = () => Promise.resolve(outcome({ info: facts, offer: third }));

    // act
    const form = await view.press(down, enter);
    await view.press(escape);

    // assert
    const attempt = [
      { action: "reinstall", ...key, local: false, keepData: true },
      { kind: "update", shownOffer: { row: inPart } },
    ];
    assert.deepEqual(ran, [attempt, attempt]);
    assert.match(form, /‹ Reinstall · fmt\nUpdate available: 1\.0\.0 → 3\.0\.0/u);
    assert.equal(focusedRow(form), "❯ [x] Keep data");
    assert.ok(form.includes("⊘ " + text), form);
    assert.equal(view.session.messages[0]?.mayRetry, false);
  });

  test("PBL-07: Retry gives the consent of the first form, and not to an offer it reads itself", async () => {
    // arrange
    const { view, ran, state } = mover(inPart, locked, { change: newer });
    await view.press(right, enter, down, enter, end, enter, ...toMessage);
    const third = offered({ status: "partially-available", version: "3.0.0" });
    state.read = () => Promise.resolve(outcome({ info: facts, offer: third }));

    // act
    await view.press(down, enter);

    // assert
    assert.deepStrictEqual(
      ran.map(([, check]) => check),
      [
        { kind: "update", shownOffer: { row: inPart } },
        { kind: "update", shownOffer: { row: inPart } },
      ],
    );
  });

  test("PBL-07: two messages of one plugin keep their own consents", async () => {
    // arrange
    const { view, ran, state } = mover(inPart, locked, locked, locked);
    const second = offered({ status: "partially-available", version: "3.0.0" });
    await view.press(right, enter, down, enter, end, enter);
    state.read = () => Promise.resolve(outcome({ info: facts, offer: second }));
    await view.press(enter, end, enter, escape, right, right, right);

    // act
    await view.press(down, enter, down, enter);

    // assert
    const [older, newerConsent, again] = ran.map(([, check]) => check);
    assert.deepStrictEqual(older, { kind: "update", shownOffer: { row: inPart } });
    assert.deepStrictEqual(newerConsent, { kind: "update", shownOffer: { row: second } });
    assert.deepStrictEqual(again, older);
  });

  for (const kind of ["needs-partial", "offer-changed"] as const) {
    /** A new attempt that ends with a refusal. The reads after it answer as `after` says. */
    async function refused(after: () => Promise<BrowserResult>) {
      const refusal = { change: { kind }, text: "Refused.", success: false, reload: false };
      const { view, ran, state } = mover(inPart, locked, refusal);
      await view.press(right, enter, down, enter, end, enter, ...toMessage);
      const { read } = state;
      state.read = () => (ran.length < 2 ? read() : after());
      return { view, shown: await view.press(down, enter) };
    }

    const third: PluginInfoRow = {
      ...offered({ status: "partially-available", version: "3.0.0" }),
      reasons: ["unsupported hooks"],
    };
    const readThird = () => Promise.resolve(outcome({ info: facts, offer: third }));

    test(
      "PBL-07: a retried update that ends with " + kind + " shows the offer of now",
      async () => {
        // act
        const { view, shown } = await refused(readThird);
        const info = await view.press(end, up, enter);

        // assert
        assert.match(shown, /‹ Update · fmt\nUpdate available: 1\.0\.0 → 3\.0\.0\n/u);
        assert.match(info, /‹ Info\n[\s\S]*→ 3\.0\.0\n[\s\S]*⊘ unsupported hooks\n/u);
      },
    );

    test("PBL-07: a failed read after " + kind + " leaves no older offer", async () => {
      // act
      const { view, shown } = await refused(() => Promise.reject(new Error("broken")));
      const info = await view.press(end, up, enter);

      // assert
      assert.match(shown, /\nInstalled: 1\.0\.0\. The offered version is not known/u);
      assert.match(info, /‹ Info\n/u);
      assert.doesNotMatch(info, /2\.0\.0/u);
    });
  }

  test("PBL-07: a retried update whose offer changed asks in its form, and only the answer runs", async () => {
    // arrange
    const text = "The offer changed. Check it again.";
    const unshown = { change: { kind: "offer-changed" }, text, success: false } as const;
    const { view, ran, state } = mover(
      inPart,
      locked,
      { ...unshown, reload: false },
      { change: newer },
    );
    await view.press(right, enter, down, enter, " ", end, enter, ...toMessage);
    const third = offered({ status: "partially-available", version: "3.0.0" });
    state.read = () => Promise.resolve(outcome({ info: facts, offer: third }));

    // act
    const form = await view.press(down, enter);
    const before = ran.length;
    const [asked] = view.session.messages;
    await view.press(end, enter);

    // assert
    assert.match(form, /‹ Update · fmt\nUpdate available: 1\.0\.0 → 3\.0\.0\n/u);
    assert.match(form, /\n❯ \[ \] Partial [^\n]*\nInfo/u);
    assert.ok(form.includes("\n⊘ " + text + "\n"), form);
    assert.equal(before, 2);
    assert.equal(asked?.mayRetry, false);
    assert.equal(asked.shownOffer, undefined);
    assert.deepStrictEqual(ran[2], [
      { action: "update", ...key, local: false },
      { kind: "update", shownOffer: { row: third } },
    ]);
  });

  for (const [title, keys] of [
    ["goes back to the list", [escape]],
    ["closes", [escape, escape]],
  ] as const) {
    test("PBL-07: a user who " + title + " while Retry reads starts no command", async () => {
      // arrange
      const { view, ran, state } = mover(inPart, locked);
      const slow = delayedCommand();
      await view.press(right, enter, down, enter, end, enter, ...toMessage);
      state.read = () => slow.promise;
      await view.press(down, enter);

      // act
      await view.press(...keys);
      slow.resolve(outcome({ info: facts, offer: inPart }));
      await setImmediate();

      // assert
      assert.equal(ran.length, 1);
      assert.equal(view.session.work, undefined);
    });
  }

  for (const [title, read] of [
    ["ends without an answer", () => Promise.reject(new Error("broken"))],
    [
      "fails",
      () =>
        Promise.resolve(
          outcome({ info: { name: "fmt", status: "failed", componentsResolved: false } }),
        ),
    ],
  ] as const) {
    test("PBL-07: Retry runs with the first consent when its own read " + title, async () => {
      // arrange
      const { view, ran, state } = mover(inPart, locked, { change: newer });
      await view.press(right, enter, down, enter, end, enter, ...toMessage);
      state.read = read;

      // act
      const list = await view.press(down, enter);

      // assert
      assert.deepStrictEqual(ran[1], ran[0]);
      assert.match(list, /❯ ✓ Updated fmt: 1\.0\.0 → 2\.0\.0\.[\s\S]*\n1\u20132 of 2/u);
    });
  }

  for (const [title, change] of [
    ["needs Partial", { kind: "needs-partial" }],
    ["finds another offer", { kind: "offer-changed" }],
    ["is held", { kind: "held" }],
    ["recorded part of its work", { kind: "recorded" }],
    ["finds its plugin gone", { kind: "gone" }],
    ["finds its plugin disabled", { kind: "disabled" }],
    ["is overridden by Local", { kind: "overridden", isEnabled: true }],
  ] as const) {
    test("PBO-05: a change that " + title + " offers no Retry and points nowhere", async () => {
      // arrange
      const text = "It says why.";
      const { view } = mover(inPart, { success: false, reload: false, text, change });

      // act
      const page = await view.press(right, enter, down, enter, end, enter);

      // assert
      assert.ok(page.includes(text + "\n"), page);
      assert.equal(view.session.messages[0]?.mayRetry, false);
      assert.equal(view.session.messages[0].shownOffer, undefined);
    });
  }
});

describe("PBM-03: Bootstrap in the browser", () => {
  const official = "claude-plugins-official";
  const command: Performed = { action: "bootstrap", marketplace: official, scope: "user" };
  const offered = market([plugin({ name: "app", marketplace: official, scope: "user" })], {
    name: official,
    scope: "user",
    source: "https://github.com/anthropics/claude-plugins-official",
  });
  const addedText = "Added marketplace claude-plugins-official.";
  const success = outcome({
    text: addedText,
    info: undefined,
    market: { text: addedText, causes: [], isError: false, mayRetry: false, added: official },
  });
  const failedText = "Bootstrap failed: network unreachable.";
  const failure = outcome({
    success: false,
    reload: false,
    text: failedText,
    info: undefined,
    market: { text: failedText, causes: ["Offline."], isError: true, mayRetry: true },
  });
  const toMarkets = [right, right];
  const own = market([plugin()], { scope: "project" });
  const page = [
    "\u2039 Bootstrap",
    "Add the official marketplace in User scope",
    "Download the official catalog.",
    "\u276f Bootstrap",
  ].join("\n");

  const byKey = { name: "Ctrl+B", open: (view: View) => view.press(bootstrapKey) };
  const byClick = {
    name: "a click",
    open: (view: View) => {
      click(view, "Bootstrap ^B");
      return Promise.resolve(view.screen());
    },
  };

  for (const { tab, route, controls, ways } of [
    {
      tab: "Browse",
      route: [],
      controls: "\u276f Bootstrap ^B",
      ways: [{ name: "Enter", open: (view: View) => view.press(enter) }, byKey, byClick],
    },
    // There, the first control adds a marketplace and has the marker.
    {
      tab: "Marketplaces",
      route: toMarkets,
      controls: "\u276f Add marketplace ^N   Bootstrap ^B",
      ways: [byKey, byClick],
    },
  ]) {
    for (const { name, open } of ways) {
      test(name + " on " + tab + " opens the page, and Escape leaves it", async () => {
        // arrange
        const view = setup([]);
        const before = await view.press(...route);

        // act
        const opened = await open(view);
        const after = await view.press(escape);

        // assert
        assert.ok(before.includes("\n" + controls + "\n"), before);
        assert.match(before, /\nEnter select/u);
        assert.ok(opened.includes(page), opened);
        assert.equal(after, before);
        assert.deepStrictEqual(view.calls, []);
      });
    }
  }

  test("the other tabs and the open search field offer no Bootstrap", async () => {
    // arrange
    const view = setup([]);

    // act
    const screens = [];
    for (const keys of [[right], [right, right], [right]]) {
      screens.push(await view.press(...keys));
    }

    await view.press(enter);

    // assert
    assert.doesNotMatch(screens.join("\n"), /Bootstrap/u);
    assert.deepStrictEqual(view.calls, []);
  });

  test("adds the marketplace, shows its plugins and leaves one message", async () => {
    // arrange
    const view = setup([], {
      perform: () => Promise.resolve(success),
      refresh: () => Promise.resolve([offered]),
    });

    // act
    const list = await view.press(enter, enter);
    const message = await view.press(...toMarkets, right, right, enter);

    // assert
    assert.deepStrictEqual(view.calls, [command]);
    assert.match(list, /\n\u2713 Added marketplace claude-plugins-official\.\n/u);
    assert.match(list, /\u25cb app/u);
    assert.doesNotMatch(list, /Bootstrap/u);
    assert.match(message, /\n\/claude:plugin bootstrap\n/u);
    assert.deepStrictEqual(messageMenuOf(message), ["\u276f Open marketplace", "Dismiss message"]);
    assert.equal(view.session.reloadDue, true);
  });

  test("keeps the Bootstrap selection when the browser skips an existing marketplace", async () => {
    // arrange
    const text = "Marketplace claude-plugins-official is already added.";
    const skipped = outcome({
      text,
      reload: false,
      info: undefined,
      market: {
        text,
        causes: [],
        isError: false,
        mayRetry: false,
        added: official,
        skippedBootstrap: true,
      },
    });
    const view = setup([], {
      perform: () => Promise.resolve(skipped),
      refresh: () => Promise.resolve([offered]),
    });

    // act
    await view.press(enter, enter);
    const [message] = view.session.messages;

    // assert
    assert.ok(message);
    assert.deepStrictEqual(message.selection, command);
    assert.deepStrictEqual(message.commands, [
      "Bootstrap skipped it. Typed Bootstrap targets User Base.",
    ]);
    assert.equal(message.mayRetry, false);
  });

  test("keeps the page after a failure and offers Retry in its message", async () => {
    // arrange
    const view = setup([], { perform: () => Promise.resolve(failure) });

    // act
    const kept = await view.press(enter, enter);
    const message = await view.press(escape, ...toMarkets, right, right, enter);

    // assert
    assert.ok(kept.includes(page), kept);
    assert.match(kept, /\u2298 Bootstrap failed: network unreachable\. See Messages\./u);
    assert.match(message, /Offline\./u);
    assert.deepStrictEqual(messageMenuOf(message), ["\u276f Retry", "Dismiss message"]);
    assert.equal(view.session.reloadDue, false);
  });

  test("shows no control character that a name in the new catalog holds", async () => {
    // arrange
    const spoof = plugin({ name: "app\u001b[2J\u202egpj", marketplace: official, scope: "user" });
    const view = setup([], {
      perform: () => Promise.resolve(success),
      refresh: () => Promise.resolve([{ ...offered, plugins: [spoof] }]),
    });

    // act
    const list = await view.press(enter, enter);

    // assert
    assert.match(list, /\u25cb app/u);
    assert.doesNotMatch(list, /[^\P{Cc}\n]|\p{Bidi_Control}/u);
  });

  test("a Retry that fails leads to the page of Bootstrap on Messages", async () => {
    // arrange
    const view = setup([], { perform: () => Promise.resolve(failure) });
    await view.press(enter, enter, escape, ...toMarkets, right, right, enter);

    // act
    const kept = await view.press(enter);
    const list = await view.press(escape);

    // assert
    assert.deepStrictEqual(view.calls, [command, command]);
    assert.ok(kept.includes(page), kept);
    assert.equal(list.match(/\u2298 Bootstrap failed/gu)?.length, 2);
  });

  for (const { place, keys, isOffered } of [
    { place: "Browse", keys: [], isOffered: true },
    { place: "the open search field of Browse", keys: ["a"], isOffered: true },
    { place: "Installed", keys: [right], isOffered: false },
    { place: "Marketplaces", keys: toMarkets, isOffered: true },
    { place: "the open search field of Marketplaces", keys: [...toMarkets, "t"], isOffered: true },
    { place: "a catalog", keys: [...toMarkets, enter, enter], isOffered: false },
    { place: "Messages", keys: [...toMarkets, right, right], isOffered: false },
    { place: "Settings", keys: [left], isOffered: false },
  ]) {
    test((isOffered ? "is" : "is not") + " offered beside a marketplace on " + place, async () => {
      // arrange
      const view = setup([own]);
      const before = await view.press(...keys);

      // act
      const opened = await view.press(bootstrapKey);
      const after = await view.press(...(isOffered ? [escape] : []));

      // assert
      assert.equal(before.includes("Bootstrap ^B"), isOffered);
      assert.equal(opened.includes(page), isOffered, opened);
      assert.equal(fieldRow(after), fieldRow(before)?.replace("\u276f ", ""));
    });
  }

  test("is offered beside a marketplace without a plugin, without the marker", async () => {
    // arrange
    const view = setup([market([])]);

    // act
    const list = view.screen();
    const opened = await view.press(bootstrapKey);

    // assert
    assert.match(list, /\nBootstrap \^B\n/u);
    assert.ok(opened.includes(page), opened);
  });

  for (const scope of ["user", "project"] as const) {
    test("goes with its key while " + scope + " has the marketplace", async () => {
      // arrange
      const there = { ...offered, scope };
      const lists = [[own, there], [own]];
      const view = setup([own], {
        perform: () => Promise.resolve(outcome({ reload: false })),
        refresh: () => Promise.resolve(lists.shift() ?? []),
      });
      const install = () => view.press(enter, enter, enter, escape);
      const before = view.screen();

      // act
      const arrived = await install();
      const pressed = await view.press(bootstrapKey);
      const gone = await install();

      // assert
      assert.match(before, /Bootstrap \^B/u);
      assert.doesNotMatch(arrived + pressed, /Bootstrap/u);
      assert.match(gone, /Bootstrap \^B/u);
    });
  }

  for (const { search, scope, shownSearch, shownScope } of [
    { search: "", scope: "All", shownSearch: "", shownScope: "All" },
    { search: "claude", scope: "All", shownSearch: "claude", shownScope: "All" },
    { search: "claude", scope: "User", shownSearch: "claude", shownScope: "User" },
    { search: "claude", scope: "Project", shownSearch: "claude", shownScope: "All" },
    { search: "too", scope: "All", shownSearch: "", shownScope: "All" },
    { search: "too", scope: "User", shownSearch: "", shownScope: "User" },
    { search: "too", scope: "Project", shownSearch: "", shownScope: "All" },
  ]) {
    const given = 'the search "' + search + '" and the scope ' + scope;
    test("TUI-S104: marks the new marketplace and keeps what shows it of " + given, async () => {
      // arrange
      const view = setup([own], {
        perform: () => Promise.resolve(success),
        refresh: () => Promise.resolve([own, offered]),
      });
      const steps = ["All", "Project", "User"].indexOf(scope);
      const typed = search ? [...Array.from(search), enter] : [];
      await view.press(...toMarkets, ...Array<string>(steps).fill(scopeKey), ...typed);

      // act
      const list = await view.press(bootstrapKey, enter);

      // assert
      assert.match(list, /\n\u276f claude-plugins-official \[user\]\n/u);
      assert.match(list, new RegExp("\\(x\\) " + shownScope, "u"));
      assert.equal(fieldRow(list), "\u2315 " + (shownSearch || "Search marketplaces\u2026"));
    });
  }

  test("leaves the search, the scope and the first row of Browse", async () => {
    // arrange
    const view = setup([own], {
      perform: () => Promise.resolve(success),
      refresh: () => Promise.resolve([own, offered]),
    });

    // act
    const list = await view.press(scopeKey, "f", enter, bootstrapKey, enter);

    // assert
    assert.match(list, /\(x\) Project/u);
    assert.equal(fieldRow(list), "\u2315 f");
    assert.match(list, /\n\u276f \u25cb fmt/u);
  });

  test("marks nothing when the marketplace is gone again", async () => {
    // arrange
    const view = setup([own], {
      perform: () => Promise.resolve(success),
      refresh: () => Promise.resolve([own]),
    });

    // act
    const list = await view.press(...toMarkets, "t", enter, bootstrapKey, enter);

    // assert
    assert.equal(fieldRow(list), "\u2315 t");
    assert.match(list, /\n\u276f tools \[project\]\n/u);
  });

  test("PBO-02: a result keeps the marker of a user who moved on", async () => {
    // arrange
    const running = delayedCommand();
    const extras = market([], { name: "extras" });
    const view = setup([extras, own], {
      perform: () => running.promise,
      refresh: () => Promise.resolve([extras, own, offered]),
    });
    await view.press(...toMarkets, bootstrapKey, enter, escape, down);

    // act
    running.resolve(success);
    await setImmediate();
    const list = view.screen();

    // assert
    assert.match(list, /\nclaude-plugins-official \[user\]\n/u);
    assert.match(list, /\n\u276f tools \[project\]\n/u);
    assert.match(list, /\u2713 Added marketplace/u);
  });

  test("a command that throws keeps the page and can be tried again", async () => {
    // arrange
    const view = setup([], { perform: () => Promise.reject(new Error("private")) });

    // act
    const kept = await view.press(enter, enter);

    // assert
    assert.ok(kept.includes(page), kept);
    assert.doesNotMatch(kept, /private/u);
    assert.equal(view.session.messages[0]?.mayRetry, true);
  });

  for (const scope of ["user", "project"] as const) {
    test("offers no Retry once " + scope + " has the marketplace", async () => {
      // arrange
      const reads = [[], [{ ...offered, scope }]];
      const view = setup([], {
        perform: () => Promise.resolve(failure),
        refresh: () => Promise.resolve(reads.shift() ?? [{ ...offered, scope }]),
      });
      await view.press(enter, enter, enter, escape);

      // act
      const message = await view.press(...toMarkets, right, right, enter);

      // assert
      assert.deepStrictEqual(messageMenuOf(message), ["\u276f Dismiss message"]);
    });
  }

  test("says what runs, has no Cancel, and starts nothing else meanwhile", async () => {
    // arrange
    const running = delayedCommand();
    const view = setup([], { perform: () => running.promise });

    // act
    const working = await view.press(enter, enter);
    const refused = await view.press("\x18", enter);
    running.resolve(failure);
    await setImmediate();

    // assert
    assert.match(working, /\nAdding claude-plugins-official\u2026\n/u);
    assert.match(refused, /Still adding claude-plugins-official/u);
    assert.doesNotMatch(working + refused, /Cancel/u);
    assert.deepStrictEqual(view.calls, [command]);
  });

  test("a browser that closes meanwhile leaves the message and the reload", async () => {
    // arrange
    const running = delayedCommand();
    const view = setup([], { perform: () => running.promise });
    await view.press(enter, enter);

    // act
    view.browser.dispose();
    running.resolve(success);
    await setImmediate();
    const next = setup([offered], { session: view.session });
    const first = next.screen();
    const list = await next.press(...toMarkets, right, right);

    // assert
    assert.doesNotMatch(first, /Added marketplace|Bootstrap/u);
    assert.equal(list.match(/\u2713 Added marketplace claude-plugins-official\./gu)?.length, 1);
    assert.equal(next.session.reloadDue, true);
  });
});

describe("PBM-01: Add marketplace in the browser", () => {
  const toMarkets = [right, right];
  const typed = "../m/tools";
  const own = market([plugin()], { scope: "project" });
  const beta = market([], { name: "beta", scope: "user", source: "../m/beta" });
  const added = market([], {
    scope: "user",
    source: typed,
    sourceKey: sourceKey(parsePluginSource(typed)),
  });
  const command: Performed = {
    action: "marketplace add",
    source: typed,
    scope: "user",
    local: false,
  };
  const addedText = "Added marketplace tools.";
  const success = outcome({
    text: addedText,
    info: undefined,
    market: { text: addedText, causes: [], isError: false, mayRetry: false, added: "tools" },
    ran: { ...command, marketplace: "tools" },
  });
  const failedText = "Add marketplace failed: source missing.";
  const failure = outcome({
    success: false,
    reload: false,
    text: failedText,
    info: undefined,
    market: { text: failedText, causes: ["No such folder."], isError: true, mayRetry: true },
  });
  /** The caret shows as a bar before its character. */
  const theme = {
    fg: (_color: string, text: string) => text,
    bold: (text: string) => text,
    inverse: (text: string) => "|" + text,
  };
  const example = "owner/repo, Git URL, catalog URL or local path";
  const required = "\u2298 Enter a marketplace source.";
  const choices = [
    "Scope: ( ) Project (this repository)  (x) User (all projects)",
    "Configuration: (x) Base  ( ) Local",
    "Add marketplace",
  ];
  const empty = ["\u2039 Add marketplace", "\u276f Source: |" + example, ...choices];
  const letters = (text: string) => Array.from(text);
  const formOf = (screen: string) => {
    const rows = screen.split("\n");
    const start = rows.indexOf("\u2039 Add marketplace");
    return start < 0 ? [] : rows.slice(start, start + 5);
  };

  for (const { state, markets, controls } of [
    { state: "an empty browser", markets: [], controls: "\u276f |Add marketplace ^N   Bootstrap" },
    {
      state: "other marketplaces",
      markets: [own],
      controls: "User   Add marketplace ^N   Actions ^A   Boot",
    },
  ]) {
    for (const { name, route, open } of [
      { name: "Ctrl+N", route: [], open: (view: View) => view.press(addKey) },
      {
        name: "a click",
        route: [],
        open: (view: View) => {
          click(view, "Add marketplace ^N");
          return Promise.resolve(view.screen());
        },
      },
    ]) {
      test(name + " in " + state + " opens a form with an empty source", async () => {
        // arrange
        const view = setup(markets, { theme });
        const before = await view.press(...toMarkets, ...route);

        // act
        const opened = await open(view);
        const after = await view.press(escape);

        // assert
        assert.ok(before.includes(controls), before);
        assert.deepStrictEqual(formOf(opened), empty);
        assert.match(
          opened,
          /\nType the source \u00b7 \u2190 \u2192 caret \u00b7 Enter add \u00b7 \u2193 options\nEsc back$/u,
        );
        assert.equal(after, before);
        assert.deepStrictEqual(view.calls, []);
      });
    }
  }

  test("Enter opens the form while no marketplace is there", async () => {
    // arrange
    const view = setup([], { theme });

    // act
    const opened = await view.press(...toMarkets, enter);

    // assert
    assert.deepStrictEqual(formOf(opened), empty);
  });

  test("Ctrl+N opens the form from the search field, and Escape leads back to it", async () => {
    // arrange
    const view = setup([own], { theme });
    const before = await view.press(...toMarkets, "t");

    // act
    const opened = await view.press(addKey);
    const after = await view.press(escape);

    // assert
    assert.deepStrictEqual(formOf(opened), empty);
    assert.equal(fieldRow(before), "\u276f \u2315 t|");
    assert.equal(fieldRow(after), "\u2315 t");
  });

  for (const { place, keys } of [
    { place: "Browse", keys: [] },
    { place: "Installed", keys: [right] },
    { place: "a marketplace", keys: [...toMarkets, enter] },
    { place: "Messages", keys: [...toMarkets, right, right] },
    { place: "Settings", keys: [left] },
  ]) {
    test(place + " offers no Add", async () => {
      // arrange
      const view = setup([own]);
      const before = await view.press(...keys);

      // act
      const after = await view.press(addKey);

      // assert
      assert.doesNotMatch(before, /Add marketplace\b/u);
      assert.equal(after, before);
    });
  }

  for (const { way, lead } of [
    { way: "Up from the first choice", lead: (view: View) => view.press(down, up) },
    { way: "Home", lead: (view: View) => view.press(down, down, home) },
    { way: "Page Up", lead: (view: View) => view.press(down, down, down, pageUp) },
    {
      way: "a click on it",
      lead: (view: View) => {
        view.key(down);
        click(view, "Source: ");
        return Promise.resolve(view.screen());
      },
    },
  ]) {
    test("TUI-S89: " + way + " leads back to the source, after its text", async () => {
      // arrange
      const view = setup([own], { theme });
      await view.press(...toMarkets, addKey, "a", "b", left);

      // act
      const page = await lead(view);
      const edited = await view.press("c");

      // assert
      assert.deepStrictEqual(formOf(page), [empty[0], "\u276f Source: ab|", ...choices]);
      assert.equal(focusedRow(edited), "\u276f Source: abc|");
    });
  }

  test("a click on an option chooses it and leaves the source alone", async () => {
    // arrange
    const view = setup([own], { theme });
    await view.press(...toMarkets, addKey, "a");

    // act
    click(view, "( ) Local");
    const page = click(view, "( ) Project");

    // assert
    assert.deepStrictEqual(formOf(page), [
      empty[0],
      "Source: a",
      "\u276f Scope: (x) Project (this repository)  ( ) User (all projects)",
      "Configuration: ( ) Base  (x) Local",
      "Add marketplace",
    ]);
  });

  test("TUI-S86: at the caret and without it, a long source stays on one row", async () => {
    // arrange
    const view = setup([own], { theme });
    view.terminal.columns = 60;
    const long = "../" + "\u65e5".repeat(30) + "/end";

    // act
    const opened = await view.press(...toMarkets, addKey);
    const marked = await view.press(...letters(long));
    const left = await view.press(down);

    // assert
    assert.match(opened, /\n\u276f Source: \|owner[^\n]* local\npath\nScope: /u);
    assert.match(marked, /\n\u276f Source: \u2026\u65e5+\/end\|\nScope: /u);
    assert.match(stripVTControlCharacters(left), /\nSource: \.\.\/\u65e5+\u2026\n\u276f Scope: /u);
  });

  test("an empty source shows its examples also without the caret", async () => {
    // arrange
    const view = setup([own], { theme });

    // act
    const page = await view.press(...toMarkets, addKey, down);

    // assert
    assert.deepStrictEqual(formOf(page).slice(1, 3), [
      "Source: " + example,
      "\u276f " + choices[0]!,
    ]);
  });

  for (const { name, key, text } of [
    { name: "Ctrl+A", key: "\x01", text: "|ab" },
    { name: "Ctrl+B", key: "\x02", text: "|ab" },
    { name: "Ctrl+E", key: "\x05", text: "ab|" },
    { name: "Ctrl+F", key: "\x06", text: "ab|" },
    { name: "Ctrl+S", key: scopeKey, text: "a|b" },
    { name: "Ctrl+N", key: addKey, text: "a|b" },
  ]) {
    test("TUI-S93: " + name + " is a key of the source and of no control", async () => {
      // arrange
      const view = setup([own], { theme });
      await view.press(...toMarkets, addKey, "a", "b", left);

      // act
      const page = await view.press(key);

      // assert
      assert.equal(focusedRow(page), "\u276f Source: " + text);
      assert.equal(formOf(page)[2], choices[0]);
    });
  }

  test("TUI-S94: a new form starts a new chain, and a click that moves nothing does not", async () => {
    // arrange
    const view = setup([own], { theme });
    const cutWord = "\x17";
    const restore = "\x19";
    await view.press(...toMarkets, ...letters("one two"), cutWord, addKey, "a", " ", "b", " ", "c");

    // act
    await view.press(cutWord);
    click(view, "Source: ");
    const joined = await view.press(cutWord, restore);
    const older = await view.press("\x1by");

    // assert
    assert.equal(focusedRow(joined), "\u276f Source: a b c|");
    assert.equal(focusedRow(older), "\u276f Source: a two|");
    assert.match(joined, /\nCtrl\+Y paste deleted text \u00b7 Esc back$/u);
  });

  test("the source of an earlier form is gone from the next one", async () => {
    // arrange
    const view = setup([own], { theme });
    await view.press(...toMarkets, addKey, "a", down, left, down, right, escape);

    // act
    const page = await view.press(addKey);

    // assert
    assert.deepStrictEqual(formOf(page), empty);
  });

  for (const { way, keys } of [
    { way: "Enter in the source", keys: [enter] },
    { way: "the last row", keys: [down, down, down, enter] },
  ]) {
    test(way + " adds the marketplace, marks it and leaves one message", async () => {
      // arrange
      const view = setup([own], {
        perform: () => Promise.resolve(success),
        refresh: () => Promise.resolve([own, added]),
      });
      await view.press(...toMarkets, addKey, " ", ...letters(typed), " ");

      // act
      const list = await view.press(...keys);
      const message = await view.press(right, right, enter);
      const page = await view.press(enter);

      // assert
      assert.deepStrictEqual(view.calls, [command]);
      assert.match(list, /\n\u276f tools \[user\]\n/u);
      assert.match(list, /\n\u2713 Added marketplace tools\.\n/u);
      assert.match(message, /\n\/claude:plugin marketplace add \.\.\/m\/tools --scope user\n/u);
      assert.deepStrictEqual(messageMenuOf(message), [
        "\u276f Open marketplace",
        "Dismiss message",
      ]);
      assert.match(page, /\n\u2039 tools \[user\]\n/u);
      assert.equal(view.session.reloadDue, true);
    });
  }

  test("the choices of the form reach the command", async () => {
    // arrange
    const view = setup([own], { perform: () => Promise.resolve(success) });

    // act
    await view.press(...toMarkets, addKey, ...letters(typed), down, left, down, right, down, enter);

    // assert
    assert.deepStrictEqual(view.calls, [{ ...command, scope: "project", local: true }]);
  });

  for (const { text, keys } of [
    { text: "An empty source", keys: [enter] },
    { text: "A source of blanks", keys: [" ", " ", down, down, down, enter] },
  ]) {
    test(text + " adds nothing and asks for one until some text comes", async () => {
      // arrange
      const view = setup([own], { theme });
      await view.press(...toMarkets, addKey);

      // act
      const asked = await view.press(...keys);
      const blank = await view.press(" ");
      const answered = await view.press("a");

      // assert
      const blanks = text === "An empty source" ? "" : "  ";
      assert.ok(asked.includes("\n" + required + "\n"), asked);
      assert.equal(formOf(asked)[1], "\u276f Source: " + (blanks ? blanks + "|" : "|" + example));
      assert.ok(blank.includes("\n" + required + "\n"), blank);
      assert.equal(focusedRow(answered), "\u276f Source: " + blanks + " a|");
      assert.ok(!answered.includes(required), answered);
      assert.deepStrictEqual(view.calls, []);
      assert.deepStrictEqual(view.session.messages, []);
    });
  }

  test("a refused source stays as it was typed, with the caret behind it", async () => {
    // arrange
    const view = setup([own], { theme, perform: () => Promise.resolve(failure) });
    await view.press(...toMarkets, addKey, " ", ...letters(typed), " ");

    // act
    const kept = await view.press(down, down, down, enter);

    // assert
    assert.deepStrictEqual(formOf(kept), [empty[0], "\u276f Source:  " + typed + " |", ...choices]);
    assert.match(kept, /\n\u2298 Add marketplace failed: source missing\. See Messages\.\n/u);
    assert.equal(view.session.messages[0]?.mayRetry, true);
  });

  test("PBO-05: text for a refused source leaves the refusal, and a second one has its own message", async () => {
    // arrange
    const view = setup([own], { theme, perform: () => Promise.resolve(failure) });
    await view.press(...toMarkets, addKey, "a", enter);

    // act
    const corrected = await view.press("b");
    await view.press(enter);
    const list = await view.press(escape, right, right);

    // assert
    assert.equal(focusedRow(corrected), "\u276f Source: ab|");
    assert.match(corrected, /\n\u2298 Add marketplace failed: source missing\./u);
    assert.equal(list.match(/\u2298 Add marketplace failed: source missing\./gu)?.length, 2);
    assert.deepStrictEqual(
      view.calls.map((call) => "source" in call && call.source),
      ["a", "ab"],
    );
  });

  test("PBO-05: Retry runs the typed source with its choices, and a new failure keeps the form", async () => {
    // arrange
    const view = setup([own], { theme, perform: () => Promise.resolve(failure) });
    await view.press(...toMarkets, addKey, ...letters(typed), down, left, down, right, up, up);
    await view.press(enter, escape, right, right, enter);

    // act
    const kept = await view.press(enter);
    const list = await view.press(escape);

    // assert
    const again = { ...command, scope: "project", local: true };
    assert.deepStrictEqual(view.calls, [again, again]);
    assert.deepStrictEqual(formOf(kept), [
      empty[0],
      "\u276f Source: " + typed + "|",
      "Scope: (x) Project (this repository)  ( ) User (all projects)",
      "Configuration: ( ) Base  (x) Local",
      "Add marketplace",
    ]);
    assert.match(kept, /\n\u2298 Add marketplace failed: source missing\. See Messages\.\n/u);
    assert.equal(list.match(/\u2298 Add marketplace failed: source missing\./gu)?.length, 2);
  });

  test("PBO-05: the message of an earlier refusal has no Retry once its source was added", async () => {
    // arrange
    let markets = [own];
    const ends = [failure, success];
    const view = setup([own], {
      perform: () => Promise.resolve(ends.shift() ?? success),
      refresh: () => Promise.resolve(markets),
    });
    await view.press(...toMarkets, addKey, ...letters(typed), enter);
    markets = [own, added];

    // act
    await view.press(enter);
    const offered = await view.press(right, right, down, enter);

    // assert
    assert.match(offered, /Add marketplace failed: source missing\./u);
    assert.deepStrictEqual(messageMenuOf(offered), ["\u276f Dismiss message"]);
  });

  test("a source added while the Retry message was open is already there", async () => {
    // arrange
    let markets = [own];
    const view = setup([own], {
      perform: () => Promise.resolve(failure),
      refresh: () => Promise.resolve(markets),
    });
    await view.press(...toMarkets, addKey, ...letters(typed), enter, escape, right, right, enter);
    markets = [own, added];

    // act
    const list = await view.press(enter);

    // assert
    assert.deepStrictEqual(view.calls, [command]);
    assert.match(list, /Marketplace tools is already added in User scope\./u);
  });

  test("PBO-05: the next browser can retry what an earlier one failed to add", async () => {
    // arrange
    const view = setup([own], { perform: () => Promise.resolve(failure) });
    await view.press(...toMarkets, addKey, ...letters(typed), enter);
    view.browser.dispose();
    const next = setup([own], {
      session: view.session,
      perform: () => Promise.resolve(success),
      refresh: () => Promise.resolve(next.calls.length ? [own, added] : [own]),
    });

    // act
    const list = await next.press(...toMarkets, right, right, enter, enter);

    // assert
    assert.deepStrictEqual(next.calls, [command]);
    assert.match(focusedRow(list) ?? "", /\u2713 Added marketplace tools\./u);
    assert.match(list, /\n\u2298 Add marketplace failed: source missing\./u);
  });

  for (const { name, box } of [
    { name: "tools", box: "[ ]" },
    { name: "other", box: "[x]" },
  ]) {
    test("TUI-S104: Filters keep tools unchecked and show " + name + " with " + box, async () => {
      // arrange
      const record = { ...added, name };
      const text = "Added marketplace " + name + ".";
      const end = { text, causes: [], isError: false, mayRetry: false, added: name };
      const view = setup([own], {
        perform: () => Promise.resolve({ ...success, text, market: end }),
        refresh: () => Promise.resolve([own, record]),
      });
      await view.press(filtersKey);
      click(view, "[x] tools");
      await view.press(escape, ...toMarkets, addKey, ...letters(typed), enter);

      // act
      const filters = await view.press(left, left, filtersKey);

      // assert
      assert.match(filters, /\[ \] tools/u);
      assert.ok(filters.includes(box + " " + name), filters);
    });
  }

  for (const [source, visible, quoted] of [
    ["https:///alice:demo@example.test/catalog.json", "[redacted source]", true],
    ["https:////alice:demo@example.test/catalog.json", "[redacted source]", true],
    [
      "https://example.test:8443/catalog.json?user=a@b&token=DEMO42",
      "https://example.test:8443/catalog.json?user=***&token=***",
      false,
    ],
    [
      "git@example.test:org/repo.git?token=DEMO42",
      "git@example.test:org/repo.git?token=***",
      false,
    ],
    [
      "https://example.test/path'o/catalog.json?token=DEMO42",
      "https://example.test/path'o/catalog.json?token=***",
      true,
    ],
    [
      "https://example.test/catalog.json?token=demo?private",
      "https://example.test/catalog.json?token=***",
      false,
    ],
  ] as const) {
    test("Add masks a complete address in progress and Messages for " + visible, async () => {
      // arrange
      const running = delayedCommand();
      const view = setup([own], { theme, perform: () => running.promise });
      await view.press(...toMarkets, addKey, ...letters(source));

      // act
      const working = await view.press(enter);
      running.resolve(failure);
      await setImmediate();

      // assert
      assert.ok(working.includes("Adding " + visible + "…"));
      assert.deepStrictEqual(view.session.messages[0]?.commands, [
        "/claude:plugin marketplace add " +
          (quoted ? JSON.stringify(visible) : visible) +
          " --scope user",
      ]);
      assert.deepStrictEqual(view.session.messages[0]?.selection, {
        action: "marketplace add",
        source,
        scope: "user",
        local: false,
      });
    });
  }

  test("the running command names its source without a password, and the source takes no key", async () => {
    // arrange
    const running = delayedCommand();
    const view = setup([own], { theme, perform: () => running.promise });
    const secret = "https://alice:hunter2@example.test/m";
    await view.press(...toMarkets, addKey, ...letters(secret));

    // act
    const working = await view.press(enter);
    const typing = await view.press("x", "\x15", left);
    const refused = await view.press(enter);
    running.resolve(failure);
    await setImmediate();
    const kept = view.screen();

    // assert
    assert.match(working, /\nAdding https:\/\/\*\*\*@example\.test\/m\u2026\n/u);
    assert.equal(focusedRow(typing), "\u276f Source: " + secret);
    assert.match(refused, /Still adding https:\/\/\*\*\*@example\.test\/m/u);
    assert.equal(focusedRow(kept), "\u276f Source: " + secret + "|");
    assert.equal(view.calls.length, 1);
    assert.doesNotMatch(JSON.stringify(view.session.messages[0]?.commands), /hunter2/u);
  });

  for (const { end, result } of [
    { end: "added", result: success },
    { end: "refused", result: failure },
  ]) {
    for (const { title, keys, source } of [
      { title: "the list", keys: [], source: undefined },
      { title: "an empty form", keys: [addKey], source: empty[1] },
      { title: "another form", keys: [addKey, "n", down, left, down, right], source: "Source: n" },
    ]) {
      test("PBO-02: a source " + end + " late leaves " + title + " alone", async () => {
        // arrange
        const running = delayedCommand();
        const view = setup([own], { theme, perform: () => running.promise });
        await view.press(...toMarkets, addKey, ...letters(typed), enter, escape, ...keys);
        const before = formOf(view.screen());

        // act
        running.resolve(result);
        await setImmediate();
        const after = view.screen();

        // assert
        assert.equal(before[1], source);
        assert.deepStrictEqual(formOf(after), before);
        assert.match(after, /\bAdd(?:ed)? marketplace (?:tools|failed)/u);
      });
    }
  }

  test("a browser that closes meanwhile leaves the message and an empty form", async () => {
    // arrange
    const running = delayedCommand();
    const view = setup([own], { perform: () => running.promise });
    await view.press(...toMarkets, addKey, ...letters(typed), enter);

    // act
    view.browser.dispose();
    running.resolve(failure);
    await setImmediate();
    const next = setup([own], { theme, session: view.session });
    const form = await next.press(...toMarkets, addKey);
    const list = await next.press(escape, right, right);

    // assert
    assert.deepStrictEqual(formOf(form), empty);
    assert.equal(list.match(/\u2298 Add marketplace failed: source missing\./gu)?.length, 1);
  });

  for (const { search, scope, found, shownSearch, shownScope } of [
    { search: "", scope: "All", found: added, shownSearch: "", shownScope: "All" },
    { search: "", scope: "Project", found: added, shownSearch: "", shownScope: "All" },
    { search: "too", scope: "Project", found: added, shownSearch: "too", shownScope: "All" },
    { search: "too", scope: "User", found: added, shownSearch: "too", shownScope: "User" },
    { search: "bet", scope: "User", found: added, shownSearch: "", shownScope: "User" },
    { search: "bet", scope: "Project", found: added, shownSearch: "", shownScope: "All" },
  ]) {
    const given = 'the search "' + search + '" and the scope ' + scope;
    test("TUI-S104: an Add marks its marketplace and keeps what shows it of " + given, async () => {
      // arrange
      const view = setup([beta, own], {
        perform: () => Promise.resolve(success),
        refresh: () => Promise.resolve([beta, own, found]),
      });
      const steps = ["All", "Project", "User"].indexOf(scope);
      const query = search ? [...Array.from(search), enter] : [];
      await view.press(...toMarkets, ...Array<string>(steps).fill(scopeKey), ...query, addKey);

      // act
      const list = await view.press(...letters(typed), enter);

      // assert
      assert.match(list, /\n\u276f tools \[user\]\n/u);
      assert.match(list, new RegExp("\\(x\\) " + shownScope, "u"));
      assert.equal(fieldRow(list), "\u2315 " + (shownSearch || "Search marketplaces\u2026"));
    });
  }
});

describe("Every end of a change has a message", () => {
  for (const [place, before, after, marker] of [
    ["first", [], ["z"], "❯ z [project]"],
    ["last", ["a"], [], "❯ a [project]"],
    ["only", [], [], "❯ Add marketplace"],
  ] as const) {
    test("PBM-06: keeps a marker after removing the " + place + " marketplace", async () => {
      // arrange
      const text = "Removed marketplace tools.";
      const records = (names: readonly string[]) => names.map((name) => market([], { name }));
      const view = setup([...records(before), market([]), ...records(after)], {
        perform: () =>
          Promise.resolve(
            outcome({
              text,
              market: { text, removedRecord: true, isError: false, mayRetry: false, causes: [] },
              refreshed: records([...before, ...after]),
            }),
          ),
      });

      // act
      const list = await view.press(
        right,
        right,
        ...before.map(() => down),
        enter,
        end,
        enter,
        right,
        enter,
      );

      // assert
      assert.ok(list.includes(marker), list);
      assert.equal(view.calls.length, 1);
    });
  }

  test("PBM-06: a search hiding a remaining marketplace survives removal", async () => {
    // arrange
    const other = market([], { name: "spare", source: "/spare" });
    const text = "Removed marketplace tools.";
    const view = setup([market([]), other], {
      perform: () =>
        Promise.resolve(
          outcome({
            text,
            market: { text, removedRecord: true, isError: false, mayRetry: false, causes: [] },
            refreshed: [other],
          }),
        ),
    });

    // act
    const list = await view.press(right, right, "t", "o", enter, enter, end, enter, right, enter);

    // assert
    assert.equal(fieldRow(list), "⌕ to");
    assert.match(list, /No marketplaces match/u);
  });

  test("PBM-06: a confirmed removal selects the successor and reports once", async () => {
    const before = market([], { name: "a" }),
      after = market([], { name: "z" });
    const text = "Removed marketplace tools.";
    const view = setup([before, market([]), after], {
      perform: () =>
        Promise.resolve(
          outcome({
            text,
            market: { text, causes: [], isError: false, mayRetry: false },
            refreshed: [before, after],
          }),
        ),
    });
    const question = await view.press(right, right, down, enter, end, enter);
    assert.match(question, /‹ Remove marketplace tools[?]/u);
    const result = await view.press(right, enter);
    assert.match(result, /❯ z /u);
    assert.equal(view.calls.length, 1);
    assert.deepEqual(view.session.messages[0]?.lines, [text]);
  });
  for (const text of [
    "Removed marketplace tools and uninstalled 2 plugins.",
    "Removed the declaration of tools and uninstalled app. It stays listed while top@spare needs lib@tools.",
    "Removed marketplace tools from Base. Local still declares it.",
    "Marketplace tools is no longer added.",
    "Remove marketplace failed for tools: lock held.",
    "Remove marketplace failed for tools. Uninstalled: app. Failed: lib.",
    "Remove marketplace failed for tools. Failed: lib.",
    "Remove marketplace failed for tools: dependents remain.",
    "Remove marketplace failed for tools: unreadable.",
    "Removal preview changed. Review it again.",
  ]) {
    test("the session records one removal result for " + text, async () => {
      // arrange
      const isError = text.startsWith("Remove ") || text.startsWith("Removal ");
      const view = setup([market([])], {
        perform: () =>
          Promise.resolve(
            outcome({
              text,
              success: !isError,
              market: { text, isError, mayRetry: isError, causes: [] },
            }),
          ),
      });

      // act
      await view.press(...toMarket, end, enter, right, enter);

      // assert
      assert.equal(view.session.messages.length, 1);
      const [message] = view.session.messages;
      assert.deepStrictEqual(message?.lines, [text]);
      assert.equal(message?.isError, isError);
      assert.equal(message?.mayRetry, isError);
    });
  }

  test("two presses on Retry read one fresh removal question and never confirm it", async () => {
    // arrange
    const text = "Remove marketplace failed for tools: lock held.";
    let reads = 0;
    const view = setup([market([], { layer: "none" })], {
      previewRemoval: () =>
        Promise.resolve({
          kind: "known",
          removed: [++reads === 1 ? "app@tools" : "lib@tools"],
          needers: [{ key: reads === 1 ? "first@spare" : "next@spare", enabled: true }],
          undeclared: true,
          kept: [],
          held: [],
          unused: [],
          sourceKey: "tools",
          declarations: [],
          layerOnly: false,
        }),
      perform: () =>
        Promise.resolve(
          outcome({
            text,
            success: false,
            reload: false,
            market: { text, isError: true, mayRetry: true, causes: [] },
          }),
        ),
    });
    await view.press(...toMarket, end, enter, right, enter, escape, right, right, enter, down);

    // act
    view.browser.handleInput(enter);
    view.browser.handleInput(enter);
    await setImmediate();

    // assert
    assert.match(view.screen(), /lib@tools/u);
    assert.doesNotMatch(view.screen(), /app@tools|first@spare/u);
    assert.match(view.screen(), /next@spare/u);
    const command = view.calls[0];
    assert.ok(command?.action === "marketplace remove");
    assert.deepStrictEqual(command.expected?.needers, [{ key: "first@spare", enabled: true }]);
    assert.equal(reads, 2);
    assert.match(await view.press(enter), /❯ ⊘ Remove marketplace failed/u);
    assert.equal(view.calls.length, 1);
  });

  test("a refused removal reads once more and explains an unreadable catalog", async () => {
    // arrange
    const text = "Remove marketplace failed for tools: dependents remain.";
    let reads = 0;
    const view = setup([market([])], {
      previewRemoval: async () => {
        await setImmediate();
        return ++reads === 1
          ? {
              kind: "known",
              removed: ["lib@tools"],
              kept: [],
              held: [],
              unused: [],
              sourceKey: "tools",
              declarations: [],
              layerOnly: true,
            }
          : { kind: "blocked", declarer: "lib@tools" };
      },
      perform: () =>
        Promise.resolve(
          outcome({
            text,
            success: false,
            reload: false,
            market: { text, isError: true, mayRetry: true, causes: [], changedPreview: true },
          }),
        ),
    });

    // act
    await view.press(...toMarket, end, enter, right, enter);
    await setImmediate();

    // assert
    assert.match(view.screen(), /dependencies of lib@tools cannot be read/u);
    assert.doesNotMatch(view.screen(), /Cancel +Remove/u);
    assert.equal(reads, 2);
    assert.equal(view.calls.length, 1);
  });

  test("a second confirmation cannot run while a changed preview reopens", async () => {
    // arrange
    const pending = delayedCommand();
    const view = setup([market([])], { perform: () => pending.promise });
    const text = "Removal preview changed. Review it again.";
    await view.press(...toMarket, end, enter, right);

    // act
    view.browser.handleInput(enter);
    view.browser.handleInput(enter);
    pending.resolve(
      outcome({
        success: false,
        reload: false,
        text,
        market: { text, causes: [], isError: true, mayRetry: true, changedPreview: true },
      }),
    );
    await setImmediate();

    // assert
    assert.match(view.screen(), /Removal preview changed/u);
    assert.equal(view.calls.length, 1);
    assert.match(await view.press(enter), /❯ Remove marketplace/u);
  });
  test("the configuration form asks only after the user chooses a declaration", async () => {
    // arrange
    const view = setup([market([], { layer: "both" })]);

    // act
    const form = await view.press(...toMarket, end, enter);
    const question = await view.press(right, down, enter);

    // assert
    assert.match(form, /‹ Remove marketplace · tools/u);
    assert.match(question, /Local · tools/u);
    assert.match(await view.press(escape), /Configuration: \( \) Base +\(x\) Local/u);
  });
  test("an unreadable removal leaves only Cancel", async () => {
    const view = setup([market([], { layer: "local" })], {
      previewRemoval: () => Promise.resolve({ kind: "blocked" }),
    });
    const question = await view.press(...toMarket, end, enter, right);
    assert.match(question, /Cannot find out/u);
    assert.doesNotMatch(question, /Cancel +Remove/u);
    assert.match(await view.press(enter), /❯ Remove marketplace/u);
  });
  test("a new record of the same name cannot keep the removed page open", async () => {
    // arrange
    const text = "Removed marketplace tools.";
    const view = setup([market([])], {
      perform: () =>
        Promise.resolve(
          outcome({
            text,
            market: { text, removedRecord: true, mayRetry: false, isError: false, causes: [] },
            refreshed: [market([], { source: "/other", sourceKey: "/other" })],
          }),
        ),
    });

    // act
    const list = await view.press(...toMarket, end, enter, right, enter);

    // assert
    assert.match(list, /❯ tools \[project\]/u);
    assert.doesNotMatch(list, /Remove marketplace/u);
  });
  for (const count of [1, 12, 40]) {
    test(
      "PBM-06: a question with " +
        String(count) +
        " plugin(s) keeps the buttons visible while scrolling and resizing",
      async () => {
        // arrange
        const removed = Array.from({ length: count }, (_, i) => "lib-" + String(i) + "@tools");
        const view = setup([market([])], {
          previewRemoval: () =>
            Promise.resolve({
              kind: "known",
              removed,
              sourceKey: "tools",
              declarations: [],
              layerOnly: false,
              held: [],
              unused: [],
              kept: [],
            }),
        });
        Object.assign(view.terminal, { columns: 60, rows: 20 });

        // act & assert
        const first = await view.press(...toMarket, end, enter);
        const buttons = cellOf(view, "Cancel").y;
        const wheeled = wheel(view, 1);
        assert.equal(cellOf(view, "Cancel").y, buttons);
        assert.equal(first === wheeled, count === 1);
        await view.press(home, down, up, pageDown);
        const last = await view.press(end);
        assert.match(last, /Reload after removal/u);
        assert.equal(cellOf(view, "Cancel").y, buttons);
        await view.press(pageUp);
        assert.equal(await view.press(home), first);
        Object.assign(view.terminal, { columns: 80, rows: 24 });
        assert.match(view.screen(), /Cancel +Remove/u);
        view.terminal.columns = 59;
        assert.match(view.screen(), /Resize to at least/u);
        view.terminal.columns = 80;
        assert.match(click(view, "Cancel"), /❯ Remove marketplace/u);
        assert.deepStrictEqual(view.calls, []);
        await view.press(enter);
        const button = cellOf(view, "Cancel");
        clickAt(view, { x: button.x + "Cancel    ".length, y: button.y });
        await setImmediate();
        assert.equal(view.calls.length, 1);
      },
    );
  }

  test("a late removal read cannot open the question on another page", async () => {
    const pending = delayedCommand<{ kind: "blocked" }>();
    const view = setup([market([])], { previewRemoval: () => pending.promise });
    await view.press(...toMarket, end, enter, escape);
    pending.resolve({ kind: "blocked" });
    await setImmediate();
    assert.doesNotMatch(view.screen(), /Remove marketplace tools/u);
  });

  test("PBM-04: the update form returns to Marketplace actions and retries only failed records", async () => {
    // arrange
    const place = market([], { sourceKey: "first" });
    const text = "Updated 1 marketplace: other. Failed: tools.";
    const target = { marketplace: "tools", scope: "project", sourceKey: "first" } as const;
    const facts = { text, causes: [], retry: [target], isError: true, mayRetry: true };
    const view = setup([place], {
      perform: () =>
        Promise.resolve(outcome({ text, market: facts, success: false, reload: false })),
      refresh: () => Promise.resolve([place]),
    });

    // act
    const form = await view.press(right, right, actionsKey, enter);
    const back = await view.press(escape);
    const result = await view.press(enter, enter);
    await view.press(escape, right, right, enter, enter);

    // assert
    assert.match(form, /‹ Update marketplaces\nScope\n❯ All\nProject\nUser/u);
    assert.match(back, /‹ Marketplace actions\n❯ Update marketplaces/u);
    assert.match(
      result,
      /❯ Update marketplaces\nAutoupdate\n⊘ Updated 1 marketplace: other. Failed: tools. See Messages./u,
    );
    assert.deepStrictEqual(view.calls, [
      { action: "marketplace update" },
      { action: "marketplace update", ...target },
    ]);
  });

  test("PBM-05: the same action switches to the other verb and keeps the marker", async () => {
    // arrange
    const text = "Enabled autoupdate for tools.";
    const facts = { text, isError: false, mayRetry: false, causes: [] };
    const view = setup([market([])], {
      perform: () => Promise.resolve(outcome({ text, market: facts, reload: false })),
      refresh: () => Promise.resolve([market([], { autoupdateIn: { base: true } })]),
    });

    // act
    const page = await view.press(...toMarket, down, down, enter);

    // assert
    assert.match(
      page,
      /❯ Disable autoupdate\nRemove marketplace\n✓ Enabled autoupdate for tools\./u,
    );
    assert.deepStrictEqual(view.calls, [
      {
        action: "marketplace autoupdate",
        marketplace: "tools",
        scope: "project",
        local: false,
        sourceKey: "/tools",
        declarationKey: undefined,
      },
    ]);
    assert.deepStrictEqual(view.session.messages[0]?.lines, [text]);
  });

  for (const [from, to] of [
    [60, 100],
    [100, 60],
  ] as const) {
    test("PBM-01: the hidden marketplace keeps Enable on resize from " + String(from), async () => {
      // arrange
      const view = setup([
        market([plugin()], { layer: "both", source: "/tools/" + "a".repeat(48) }),
      ]);
      view.terminal.columns = from;
      await view.press(...toMarket, end, up, enter);

      // act
      view.terminal.columns = to;
      view.screen();
      const page = await view.press(escape);

      // assert
      assert.match(page, /❯ Enable autoupdate\nRemove marketplace/u);
      assert.deepStrictEqual(view.calls, []);
    });
  }

  test("PBM-01: leaving Info after widening marks Browse instead of Update", async () => {
    // arrange
    const view = setup([market([plugin()], { layer: "both", source: "/tools/" + "a".repeat(48) })]);
    view.terminal.columns = 60;
    await view.press(...toMarket, down, enter);

    // act
    view.terminal.columns = 100;
    view.screen();
    const page = await view.press(escape);

    // assert
    assert.match(page, /❯ Browse plugins.*\nUpdate marketplace/u);
    assert.deepStrictEqual(view.calls, []);
  });

  test("PBM-01: the marked action survives a resize below the minimum width", async () => {
    // arrange
    const view = setup([market([], { source: "/tools/" + "a".repeat(48) })]);
    await view.press(...toMarket, end, up);

    // act
    view.terminal.columns = 59;
    const small = view.screen();
    view.terminal.columns = 60;
    const recovered = view.screen();

    // assert
    assert.match(small, /Resize to at least 60 columns/u);
    assert.match(recovered, /Info\nUpdate marketplace\n❯ Enable autoupdate\nRemove marketplace/u);
  });

  test("PBM-04: a failed marketplace update retries that scope and keeps its marker across resizes", async () => {
    // arrange
    const place = market([], { source: "/tools/" + "a".repeat(48) });
    const text = "Update marketplace failed for tools: network error.";
    const facts = { text, isError: true, mayRetry: true, causes: ["Host unavailable."] };
    const view = setup([place], {
      perform: () =>
        Promise.resolve(outcome({ text, market: facts, success: false, reload: false })),
      refresh: () => Promise.resolve([place]),
    });

    // act
    const page = await view.press(...toMarket, down, enter);
    view.terminal.columns = 60;
    const narrow = view.screen();
    await view.press(escape, right, right, enter, enter);

    // assert
    assert.match(
      page,
      /❯ Update marketplace\nEnable autoupdate\nRemove marketplace\n⊘ Update marketplace failed/u,
    );
    assert.match(narrow, /Info\n❯ Update marketplace/u);
    const update = {
      action: "marketplace update",
      marketplace: "tools",
      scope: "project",
      sourceKey: "/tools",
    };
    assert.deepStrictEqual(view.calls, [update, update]);
    assert.deepStrictEqual(view.session.messages[0]?.lines, [text, "Host unavailable."]);
    assert.deepStrictEqual(view.session.messages[0].commands, [
      "/claude:plugin marketplace update tools --scope project",
    ]);
  });

  test("PBM-04: the page of a marketplace that went during an update returns to the list", async () => {
    // arrange
    const text = "Marketplace tools is no longer added.";
    const view = setup([market([])], {
      perform: () =>
        Promise.resolve(
          outcome({
            text,
            market: { text, causes: [], isError: true, mayRetry: false },
            success: false,
            reload: false,
            refreshed: [],
          }),
        ),
    });

    // act
    const page = await view.press(...toMarket, down, enter);

    // assert
    assert.match(page, /No marketplaces\. Add one or run Bootstrap\./u);
    assert.ok(page.includes("⊘ " + text), page);
    assert.equal(view.session.messages[0]?.mayRetry, false);
  });

  type Kind = NonNullable<BrowserResult["change"]>;
  const why = { success: false, reload: false, text: "It says why.", details: ["A cause."] };
  const move = { from: "1.0.0", to: "2.0.0" };
  const toUpdateOne = [right, enter, down, enter, end, enter];
  const said = "It says why.";

  // The type asks for a row when a new kind of end comes.
  const ends = {
    overridden: { change: { kind: "overridden", isEnabled: true }, line: said },
    needed: { change: { kind: "needed", action: "disable" }, line: said },
    changed: { change: { kind: "changed" }, line: said },
    updated: {
      change: { kind: "updated", ...move },
      isDone: true,
      line: "Updated fmt: 1.0.0 \u2192 2.0.0.",
    },
    current: { change: { kind: "current" }, line: said },
    "needs-partial": { change: { kind: "needs-partial" }, line: said },
    "offer-changed": { change: { kind: "offer-changed" }, line: said },
    recorded: { change: { kind: "recorded", version: "2.0.0" }, line: said },
    held: { change: { kind: "held", version: "1.0.0" }, line: said },
    gone: { change: { kind: "gone" }, line: said },
    reinstalled: {
      change: { kind: "reinstalled", ...move },
      isDone: true,
      line: "Reinstalled fmt: 1.0.0 \u2192 2.0.0.",
    },
    disabled: { change: { kind: "disabled" }, line: said },
  } satisfies {
    [K in Kind["kind"]]: { change: Kind & { kind: K }; line: string; isDone?: boolean };
  };

  for (const [kind, { change, line, ...rest }] of Object.entries(ends)) {
    test("PBO-04: one that ends as " + kind + " says why and keeps its command", async () => {
      // arrange
      const isReinstall = kind === "reinstalled" || kind === "disabled";
      const markets = [
        market([plugin({ name: "fmt" })]),
        market([installed({ name: "fmt", scope: "user" })], { scope: "user" }),
      ];
      const view = setup(markets, {
        perform: ({ action }) =>
          Promise.resolve(
            action === "info" ? outcome() : outcome({ ...why, change, success: "isDone" in rest }),
          ),
      });

      // act
      await view.press(...(isReinstall ? [...toReinstall, end, enter] : toUpdateOne));

      // assert
      const [message, ...others] = view.session.messages;
      assert.deepStrictEqual(others, []);
      assert.ok(message);
      assert.ok(message.lines[0]?.startsWith(line), message.lines[0]);
      assert.deepStrictEqual(message.lines.slice(1), ["A cause."]);
      assert.deepStrictEqual(message.scopes, ["user"]);
      const action = isReinstall ? "reinstall" : "update";
      assert.deepStrictEqual(message.commands, [`/claude:plugin ${action} fmt@tools --scope user`]);
    });
  }

  // What an Add leaves: its text, its page and its Retry.
  for (const { end, isDone = false, isTwice = false, canRetry = false, line } of [
    { end: "adds it", isDone: true, line: "Added marketplace tools." },
    {
      end: "adds it beside its twin",
      isDone: true,
      isTwice: true,
      line: "Added marketplace tools in User scope.",
    },
    { end: "finds it", isDone: true, line: "Marketplace tools is already added in User scope." },
    { end: "declares it", isDone: true, line: "Declared marketplace tools in Base." },
    {
      end: "repairs it",
      isDone: true,
      line: "Marketplace tools was already added. Downloaded it again.",
    },
    {
      end: "finds its name taken",
      line: "Another marketplace named tools is declared in User scope.",
    },
    { end: "cannot use its source", line: "Add marketplace failed: unsupported source." },
    {
      end: "fails otherwise",
      canRetry: true,
      line: "Add marketplace failed: network unreachable.",
    },
    { end: "reports nothing", canRetry: true, line: "The command reported no outcome." },
  ]) {
    test("PBO-04: an Add that " + end + " says so once and keeps its command", async () => {
      // arrange
      const add = { action: "marketplace add", source: "a", scope: "user", local: false } as const;
      const other = market([], { name: isTwice ? "tools" : "other" });
      const added = market([], { scope: "user" });
      const facts = { text: line, causes: ["A cause."], isError: !isDone, mayRetry: canRetry };
      const view = setup([other], {
        perform: () =>
          Promise.resolve(
            outcome({
              success: isDone,
              reload: isDone,
              text: line,
              info: undefined,
              refreshed: isDone ? [other, added] : undefined,
              ...(isDone
                ? { market: { ...facts, added: "tools" }, ran: { ...add, marketplace: "tools" } }
                : { market: facts }),
            }),
          ),
        refresh: () => Promise.resolve([other]),
      });

      // act
      const page = await view.press(...toAdd, enter);
      const message = await view.press(...(isDone ? [] : [escape]), right, right, enter);

      // assert
      assert.equal(page.includes("\u2039 Add marketplace"), !isDone);
      assert.equal(page.includes("\u276f tools [user]"), isDone);
      assert.equal(view.session.messages.length, 1);
      assert.deepStrictEqual(view.session.messages[0]?.lines, [line, "A cause."]);
      assert.deepStrictEqual(view.session.messages[0].commands, [
        "/claude:plugin marketplace add a --scope user",
      ]);
      const lead = [...(isDone ? ["Open marketplace"] : []), ...(canRetry ? ["Retry"] : [])];
      assert.deepStrictEqual(
        messageMenuOf(message)?.map((action) => action.replace("\u276f ", "")),
        [...lead, "Dismiss message"],
      );
    });
  }

  test("PBL-07: Open plugin leads to the plugin in the scope of its update", async () => {
    // arrange
    const markets = [
      market([installed({ name: "fmt" })]),
      market([installed({ name: "fmt", scope: "user" })], { scope: "user" }),
    ];
    const change = { kind: "updated", ...move } as const;
    const view = setup(markets, {
      perform: () => Promise.resolve(outcome({ change, reload: false })),
    });
    await view.press(right, down, enter, down, enter, end, enter);

    // act
    const message = await view.press(escape, right, right, right, enter);
    const page = await view.press(enter);

    // assert
    assert.deepStrictEqual(messageMenuOf(message), ["❯ Open plugin", "Dismiss message"]);
    assert.match(page, /‹ fmt\n[\s\S]*\nScope: +user\n/u);
  });

  const secret =
    "\x1b[31mCannot clone https://alice:demo@example.test/m.git into /home/alice/m\x07";
  const lead = "app@tools [user]: ";
  const members = {
    done: "Updated 1 plugin.",
    current: "Already up to date.",
    "needs-partial": "Nothing updated. Needs Partial: app.",
    recorded: "Nothing updated. Disabled, not installed: app.",
    disabled: undefined,
    gone: "Nothing updated. No longer offered: app.",
    held: "Nothing updated. Held: app.",
    failed: "Update failed: lock held.",
    "not-started": undefined,
    dependency: undefined,
  } satisfies Record<BulkMember["kind"], string | undefined>;
  const reasons = ["lock held"];

  for (const [kind, line] of Object.entries(members) as [BulkMember["kind"], string?][]) {
    test(
      "PBO-04: a bulk change with a plugin that is " + kind + " has all its lines, clean",
      async () => {
        // arrange
        const own = {
          name: "app",
          kind,
          reasons,
          isPartial: false,
          lines: [lead + "why.", secret],
        };
        const bulk = { members: [own], notes: [secret] };
        const markets = [market([installed({ name: "app", scope: "user" })], { scope: "user" })];
        const view = setup(markets, {
          perform: () => Promise.resolve(outcome({ success: false, reload: false, bulk })),
        });

        // act
        await view.press(...toUpdate, enter);

        // assert
        const [message] = view.session.messages;
        const cleaned = "[31mCannot clone https://***@example.test/m.git into m";
        assert.ok(message);
        assert.deepStrictEqual(message.lines.slice(1), [lead + "why.", cleaned, cleaned]);
        if (line !== undefined) {
          assert.equal(message.lines[0], line);
        }

        assert.doesNotMatch(message.lines.join(""), /\p{Cc}|alice|demo|\/home/u);
        assert.deepStrictEqual(message.commands, ["/claude:plugin update"]);
        assert.deepStrictEqual(message.scopes, ["project", "user"]);
      },
    );
  }
});

describe("Retry of a change of several plugins", () => {
  const targetOf = (name: string, scope: Scope = "project"): UpdateTarget => ({
    scope,
    marketplace: "tools",
    plugin: name,
  });
  const member = (
    kind: BulkMember["kind"],
    name: string,
    scope: Scope = "project",
  ): BulkMember => ({
    name,
    target: targetOf(name, scope),
    kind,
    reasons: kind === "failed" ? ["lock held"] : [],
    isPartial: false,
    lines: [name + " " + kind],
  });
  const endedAs = (...members: BulkMember[]) =>
    outcome({ success: false, reload: false, bulk: { members, notes: [] } });
  const have = (...all: string[]) => [market(all.map((name) => installed({ name })))];
  const command = (
    action: "update" | "reinstall",
    name: string,
    options: object = {},
    scope: Scope = "project",
  ) => ({ action, ...targetOf(name, scope), ...options });

  /** A browser with a failed message, whose commands end as `ends` say. An error rejects. */
  function retrying(
    selection: Message["selection"],
    left: Message["unfinished"],
    markets: MarketplaceEntry[],
    ...ends: (BrowserResult | Error)[]
  ) {
    const ran: (readonly unknown[])[] = [];
    const opened = failedView(
      failedTo(selection, { unfinished: left }),
      markets,
      (asked, check, control) => {
        if (asked.action === "info") {
          return answer(asked);
        }

        assert.equal(control, undefined);
        ran.push([asked, check?.kind === "bulk" ? "bulk" : check]);
        const result = ends[ran.length - 1];
        assert(result);
        return result instanceof Error ? Promise.reject(result) : Promise.resolve(result);
      },
    );
    return { ...opened, ran };
  }

  for (const { title, selection, options } of [
    {
      title: "an update",
      selection: { action: "update", partial: true },
      options: { partial: true },
    },
    {
      title: "a reinstall",
      selection: { action: "reinstall", keepData: true },
      options: { keepData: true },
    },
  ] as const) {
    test(
      "PBO-05: " + title + " of what is left has one command for each, and can run again",
      async () => {
        // arrange
        const { action } = selection;
        const left = ["app", "kit", "lib"].map((name) => targetOf(name));
        const ends = [
          endedAs(member("failed", "app"), member("done", "kit"), member("not-started", "lib")),
          endedAs(member("done", "app"), member("done", "lib")),
        ];
        const { view, ran } = retrying(selection, left, have("app", "kit", "lib"), ...ends);

        // act
        const list = await view.press(...toFirstMessage, enter);
        const last = await view.press(enter, enter);

        // assert
        const all = ["app", "kit", "lib"].map((name) => command(action, name, options));
        const again = [all[0], all[2]];
        assert.deepStrictEqual(ran, [
          [{ ...selection, only: all }, "bulk"],
          [{ ...selection, only: again }, "bulk"],
        ]);
        const word = action === "update" ? "Updated" : "Reinstalled";
        const first = `⊘ ${word} 1 plugin. Failed: app. Not started: lib.`;
        assert.ok(list.includes("❯ " + first), list);
        assert.ok(list.includes(first + " See Messages.\n"), list);
        assert.ok(last.includes(`❯ ✓ ${word} 2 plugins.`), last);
        const [newest, second] = view.session.messages;
        assert.equal(newest?.commands.length, 2);
        assert.equal(second?.commands.length, 3);
        assert.deepStrictEqual(newest.scopes, ["project"]);
      },
    );
  }

  test("PBO-05: a new attempt in both scopes names both, and one in User only that", async () => {
    // arrange
    const own = installed({ name: "app", layer: "local" });
    const inUser = installed({ name: "app", scope: "user" });
    const kit = installed({ name: "kit", scope: "user" });
    const markets = [market([own]), market([inUser, kit], { scope: "user" })];
    const left = [targetOf("app"), targetOf("app", "user"), targetOf("kit", "user")];
    const { view } = retrying(
      { action: "update" },
      left,
      markets,
      endedAs(
        member("done", "app"),
        member("failed", "app", "user"),
        member("failed", "kit", "user"),
      ),
      endedAs(member("done", "app", "user"), member("done", "kit", "user")),
    );

    // act
    await view.press(...toFirstMessage, enter, enter, enter);

    // assert
    const [newest, second] = view.session.messages;
    assert.deepStrictEqual(newest?.scopes, ["user"]);
    assert.deepStrictEqual(second?.scopes, ["project", "user"]);
    assert.deepStrictEqual(second.commands, [
      "/claude:plugin update app@tools --scope project --local",
      "/claude:plugin update app@tools --scope user",
      "/claude:plugin update kit@tools --scope user",
    ]);
  });

  test("PBL-07: the last plugin of a bulk update keeps its consent, also a second time", async () => {
    // arrange
    const failure = { reason: "lock held", causes: [] };
    const locked = outcome({ success: false, reload: false, failure });
    const { view, ran } = retrying(
      { action: "update", partial: true },
      [targetOf("fmt")],
      have("fmt"),
      locked,
      outcome(),
    );

    // act
    const list = await view.press(...toFirstMessage, enter);
    await view.press(enter, down, enter);

    // assert
    const consent = { kind: "update", shownOffer: "any" };
    const attempt = command("update", "fmt", { partial: true });
    assert.deepStrictEqual(ran, [
      [attempt, consent],
      [{ ...attempt, local: false }, consent],
    ]);
    assert.match(list, /❯ ⊘ Update failed for fmt: lock held\./u);
  });

  test("PBL-07: the last plugin without Partial asks in its form, and only the answer counts", async () => {
    // arrange
    const change = { kind: "needs-partial" } as const;
    const { view, ran } = retrying(
      { action: "update" },
      [targetOf("fmt")],
      have("fmt"),
      outcome({ success: false, reload: false, change, text: "It needs Partial." }),
      outcome(),
    );

    // act
    const form = await view.press(...toFirstMessage, enter);
    await view.press(home, down, " ", end, enter);

    // assert
    const [first, second] = ran;
    assert.match(form, /‹ Update · fmt\n/u);
    assert.deepStrictEqual(first?.[1], { kind: "update", shownOffer: "any" });
    assert.deepStrictEqual(second?.[1], { kind: "update", shownOffer: {} });
    assert.equal(view.session.messages[1]?.shownOffer, undefined);
  });

  test("PBO-05: Retry waits before reinstalling the remaining plugins", async () => {
    // arrange
    const left = [targetOf("app"), targetOf("kit")];
    const selection = { action: "reinstall", scope: "project" } as const;
    const { view, ran } = retrying(selection, left, have("app", "kit"), outcome());

    // act
    const review = await view.press(...toFirstMessage, enter);
    const before = ran.length;
    await view.press(enter, enter, escape);
    const canceled = ran.length;
    await view.press(enter, enter, " ", end, enter);

    // assert
    assert.equal(before, 0);
    assert.equal(canceled, 0);
    assert.equal(focusedRow(review), "❯ [ ] Keep data");
    assert.match(
      review,
      /reinstall app@tools --scope project\n.*reinstall kit@tools --scope project/u,
    );
    const only = left.map((target) => ({ ...target, action: "reinstall", keepData: true }));
    assert.deepStrictEqual(ran, [[{ ...selection, keepData: true, only }, "bulk"]]);
  });

  test("PBO-05: confirmation skips a resolved target and never adds a new one", async () => {
    // arrange
    const left = [targetOf("app"), targetOf("kit")];
    const { view, ran, next } = retrying(
      { action: "reinstall" },
      left,
      have("app", "kit"),
      outcome(),
    );
    await view.press(...toFirstMessage, enter);
    next(have("kit", "new"));

    // act
    await view.press(end, enter);

    // assert
    assert.deepStrictEqual(ran, [
      [{ action: "reinstall", only: [command("reinstall", "kit")] }, "bulk"],
    ]);
  });

  test("PBO-05: an interruption before any result asks about the whole original command", async () => {
    // arrange
    const selection = {
      action: "reinstall",
      scope: "project",
      marketplace: "tools",
      local: true,
    } as const;
    const { view, ran } = retrying(selection, undefined, have("app", "kit"), outcome());

    // act
    const review = await view.press(...toFirstMessage, down, enter);
    const before = ran.length;
    await view.press(end, enter);

    // assert
    assert.equal(before, 0);
    assert.match(
      review,
      /\/claude:plugin reinstall @tools --scope project --local\n❯ \[ \] Keep data/u,
    );
    assert.deepStrictEqual(ran, [[selection, "bulk"]]);
  });

  test("PBO-05: Retry stops when a fresh read fails before confirmation", async () => {
    // arrange
    const left = [targetOf("app"), targetOf("kit")];
    const { view, ran, next } = retrying({ action: "reinstall" }, left, have("app", "kit"));
    await view.press(...toFirstMessage, enter);
    next();

    // act
    const list = await view.press(end, enter);

    // assert
    assert.deepStrictEqual(ran, []);
    assert.match(list, /Could not refresh the browser/u);
  });

  for (const names of [["app"], ["app", "kit"]]) {
    test(
      "PBO-05: Retry stops when all remaining targets have gone: " + names.join(", "),
      async () => {
        // arrange
        const left = names.map((name) => targetOf(name));
        const { view, ran, next } = retrying({ action: "reinstall" }, left, have(...names));
        await view.press(...toFirstMessage, enter);
        next(have("new"));

        // act
        const list = await view.press(end, enter);

        // assert
        assert.deepStrictEqual(ran, []);
        assert.match(list, /Nothing left to retry/u);
      },
    );
  }

  test("PBO-05: leaving a bulk review during confirmation starts nothing", async () => {
    // arrange
    const lists = delayedCommand<MarketplaceEntry[]>();
    const markets = have("app", "kit");
    let confirming = false;
    const view = setup(markets, {
      refresh: () => (confirming ? lists.promise : Promise.resolve(markets)),
    });
    const unfinished = [targetOf("app"), targetOf("kit")];
    view.session.add(failedTo({ action: "reinstall" }, { unfinished }));
    const review = await view.press(...toFirstMessage, enter);
    confirming = true;

    // act
    await view.press(end, enter, escape);
    lists.resolve(markets);
    await setImmediate();

    // assert
    assert.equal(focusedRow(review), "❯ [ ] Keep data");
    assert.deepStrictEqual(view.calls, []);
    assert.equal(view.session.work, undefined);
  });

  test("the last plugin of a bulk reinstall keeps bulk consent after a new data choice", async () => {
    // arrange
    const selection = { action: "reinstall" } as const;
    const { view, ran } = retrying(selection, [targetOf("fmt")], have("fmt"), outcome());

    // act
    await view.press(...toFirstMessage, enter, end, enter);

    // assert
    assert.deepEqual(ran, [
      [command("reinstall", "fmt", { local: false }), { kind: "update", shownOffer: "any" }],
    ]);
  });

  test("PBL-07: the last plugin of a bulk reinstall runs with the same choice", async () => {
    // arrange
    const selection = { action: "reinstall", keepData: true } as const;
    const { view, ran } = retrying(selection, [targetOf("fmt")], have("fmt"), outcome());

    // act
    await view.press(...toFirstMessage, enter);

    // assert
    assert.deepStrictEqual(ran, [
      [command("reinstall", "fmt", { keepData: true }), { kind: "update", shownOffer: "any" }],
    ]);
  });

  test("PBO-05: a new attempt that ends without a report keeps what was left", async () => {
    // arrange
    const left = [targetOf("app"), targetOf("kit")];
    const selection = { action: "update" } as const;
    const broken = new Error("broken");
    const { view, ran } = retrying(selection, left, have("app", "kit"), broken, broken);

    // act
    await view.press(...toFirstMessage, enter, enter, enter);

    // assert
    const only = [command("update", "app"), command("update", "kit")];
    const attempt = [{ ...selection, only }, "bulk"];
    assert.deepStrictEqual(ran, [attempt, attempt]);
  });

  test("PBO-05: a bulk change that ended for reasons of its own offers no Retry", async () => {
    // arrange
    const view = setup(have("fmt"), {
      perform: () => Promise.resolve(endedAs(member("held", "fmt"))),
    });

    // act
    const page = await view.press(...toUpdate, enter);
    const message = await view.press(escape, right, right, right, enter);

    // assert
    assert.match(page, /⊘ Nothing updated\. Held: fmt\. See Messages\./u);
    assert.deepStrictEqual(messageMenuOf(message), ["❯ Dismiss message"]);
  });

  test("PBO-05: runs nothing when another Pi settled what was left", async () => {
    // arrange
    const left = [targetOf("app"), targetOf("kit")];
    const { view, ran, next } = retrying({ action: "reinstall" }, left, have("app", "kit"));
    await view.press(...toFirstMessage);
    next([market([installed({ name: "app", status: "disabled" }), plugin({ name: "kit" })])]);

    // act
    const list = await view.press(enter);

    // assert
    assert.deepStrictEqual(ran, []);
    assert.match(list, /\n✓ Nothing left to retry\.\n/u);
  });

  test("PBO-05: runs nothing while a catalog that it needs cannot be read", async () => {
    // arrange
    const left = [targetOf("app"), targetOf("kit")];
    const markets = [market([installed({ name: "app" })], { pluginCount: undefined })];
    const { view, ran } = retrying({ action: "update" }, left, markets);

    // act
    const list = await view.press(...toFirstMessage, enter);

    // assert
    assert.deepStrictEqual(ran, []);
    assert.match(list, /\n⊘ Cannot read tools \[project\]\.\n/u);
  });

  test("PBO-05: a browser that closes while Retry reads the lists starts nothing", async () => {
    // arrange
    const lists = delayedCommand<MarketplaceEntry[]>();
    const ran: Performed[] = [];
    const reads = [Promise.resolve(have("app", "kit")), lists.promise];
    const view = setup(have("app", "kit"), {
      refresh: () => reads.shift() ?? Promise.resolve([]),
      perform: (selection) => {
        ran.push(selection);
        return Promise.resolve(outcome());
      },
    });
    const unfinished = [targetOf("app"), targetOf("kit")];
    view.session.add(failedTo({ action: "update" }, { unfinished }));
    await view.press(...toFirstMessage, enter, escape, escape);

    // act
    lists.resolve(have("app", "kit"));
    await setImmediate();

    // assert
    assert.equal(view.exits(), 1);
    assert.deepStrictEqual(ran, []);
    assert.equal(view.session.work, undefined);
  });

  test("PBO-05: a new attempt counts on in the next browser, which cannot stop it or reload", async () => {
    // arrange
    const go = delayedCommand();
    let follow: ((event: ChangeProgress) => void) | undefined;
    const left = [targetOf("app"), targetOf("kit")];
    const { view } = failedView(
      failedTo({ action: "reinstall" }, { unfinished: left }),
      have("app", "kit"),
      (_selection, check) => {
        assert(check?.kind === "bulk");
        follow = check.onProgress;
        return go.promise;
      },
    );
    view.session.changed();
    await view.press(...toFirstMessage, enter, end, enter);
    assert(follow);
    follow({ kind: "started", targets: left });
    follow({ kind: "begun", target: targetOf("app") });
    const running = view.screen();
    await view.press("\x03");
    const later = setup(have("app", "kit"), { session: view.session });

    // act
    follow({ kind: "settled", target: targetOf("app") });
    follow({ kind: "begun", target: targetOf("kit") });
    const counted = later.screen();
    const refused = await later.press("\x18", "\x12");

    // assert
    assert.match(running, /\nReinstalling app@tools: 0 of 2 done\n/u);
    assert.equal(view.exits(), 1);
    assert.match(counted, /\nReinstalling kit@tools: 1 of 2 done\n/u);
    assert.match(refused, /\nStill reinstalling plugins\. Wait for it to finish\.\n/u);
    assert.equal(later.exits(), 0);
    go.resolve(endedAs(member("done", "app"), member("done", "kit")));
    await setImmediate();
    assert.match(later.screen(), /\n✓ Reinstalled 2 plugins\.\n/u);
  });
});

describe("Retry of several plugins", () => {
  type Command = MemberInstall["command"];
  const command = (name: string, changes: Partial<Command> = {}): Command => ({
    action: "install",
    plugin: name,
    marketplace: "tools",
    scope: "project",
    local: true,
    ...changes,
  });
  /** What Info says of a plugin that leaves nothing out. */
  const infoFor = (name: string, changes: Partial<PluginInfoRow> = {}): PluginInfoRow => ({
    name,
    status: "available",
    componentsResolved: true,
    components: {},
    ...changes,
  });
  const seen = { scope: "project", sourceKey: "/tools" } as const;
  /** The message of an install of these plugins, of which `left` did not get in. */
  const batchOf = (
    all: readonly string[],
    left: readonly string[],
    offer: Partial<MemberInstall["seen"]> = {},
  ) =>
    failedTo(
      {
        action: "install",
        scope: "project",
        installs: all.map((name) => ({
          command: command(name),
          seen: { ...seen, info: infoFor(name), ...offer },
        })),
      },
      {
        unfinished: left.map((name) => ({ scope: "project", marketplace: "tools", plugin: name })),
      },
    );
  const commandsOf = ({ calls }: { readonly calls: readonly Performed[] }) =>
    calls.filter(({ action }) => action !== "info");
  const lockHeld = {
    success: false,
    reload: false,
    outcome: { kind: "failed" },
    failure: { reason: "lock held", causes: [] },
  } as const;
  const inUser = (...all: string[]) =>
    market(
      all.map((name) => plugin({ name, scope: "user" })),
      { scope: "user" },
    );

  test("PBO-05: runs each plugin that is left, with its choices, and can run again", async () => {
    // arrange
    const lists = [names("app", "kit", "lib")];
    const { view } = failedView(
      batchOf(["app", "kit", "lib"], ["app", "lib"]),
      lists,
      (selection) =>
        selection.action === "info" ? answer(selection) : Promise.resolve(outcome(lockHeld)),
    );
    const menu = messageMenuOf(await view.press(...toFirstMessage));

    // act
    const list = await view.press(enter);
    const again = await view.press(enter);
    const newest = await view.press(enter);

    // assert
    assert.deepStrictEqual(menu, ["❯ Retry", "Dismiss message"]);
    assert.match(list, /❯ ⊘ Install failed: lock held\. {2}\[project\]\n[\s\S]*1\u20132 of 2/u);
    assert.match(
      again,
      /app@tools: lock held\.\nlib@tools: lock held\.\nScope: \[project\]\n[^\n]*app@tools --scope project --local\n[^\n]*lib@tools [^\n]*\n❯ Retry\n/u,
    );
    assert.match(newest, /1\u20133 of 3/u);
    assert.deepStrictEqual(
      commandsOf(view),
      ["app", "lib", "app", "lib"].map((name) => command(name)),
    );
  });

  test("PBO-05: counts and has a Cancel as the first attempt did", async () => {
    // arrange
    const go = delayedCommand();
    const { view } = failedView(
      batchOf(["app", "kit", "lib"], ["kit", "lib"]),
      [names("app", "kit", "lib")],
      (selection) => (selection.action === "info" ? answer(selection) : go.promise),
    );
    await view.press(...toFirstMessage);

    // act
    const running = await view.press(enter);
    await view.press("\x18");
    go.resolve(outcome({ outcome: { kind: "installed" } }));
    await setImmediate();
    await setImmediate();

    // assert
    assert.match(running, /\nInstalling kit@tools: 0 of 2 done {3}Cancel \^X\n/u);
    assert.deepStrictEqual(commandsOf(view), [command("kit")]);
    assert.match(view.screen(), /⊘ Installed kit\. Not started: lib\./u);
  });

  test("PBO-05: Escape while a new attempt reads its plugins starts none", async () => {
    // arrange
    const read = delayedCommand();
    const { view } = failedView(
      batchOf(["app", "kit"], ["app", "kit"]),
      [names("app", "kit")],
      () => read.promise,
    );
    await view.press(...toFirstMessage);

    // act
    const reading = await view.press(enter);
    const list = await view.press(escape);
    read.resolve(outcome());
    await setImmediate();

    // assert
    assert.match(reading, /\nWorking…\n/u);
    assert.match(list, /❯ ⊘ Failed\./u);
    assert.equal(view.screen(), list);
    assert.deepStrictEqual(commandsOf(view), []);
  });

  test("PBO-05: the last plugin that is left installs as a single one does", async () => {
    // arrange
    const { view } = failedView(
      batchOf(["app", "kit"], ["kit"]),
      [names("app", "kit")],
      (selection) =>
        Promise.resolve(
          selection.action === "info"
            ? outcome({ info: infoFor("kit") })
            : outcome({ text: "Installed kit." }),
        ),
    );
    await view.press(...toFirstMessage);

    // act
    const list = await view.press(enter);

    // assert
    assert.deepStrictEqual(commandsOf(view), [command("kit")]);
    assert.match(
      list,
      /❯ ✓ Installed kit\. {2}\[project\]\n\/claude:plugin install kit@tools --scope project --local\n/u,
    );
  });

  for (const { title, lists = [names("kit")], now = {} } of [
    { title: "version", now: { version: "2" } },
    { title: "status", now: { status: "partially-available" } },
    {
      title: "source",
      lists: [market([plugin({ name: "kit" })], { sourceKey: "/other" })],
    },
  ] as const) {
    test("PBO-05: another " + title + " of the last plugin opens its form", async () => {
      // arrange
      const { view } = failedView(batchOf(["app", "kit"], ["kit"]), [...lists], () =>
        Promise.resolve(outcome({ info: infoFor("kit", now) })),
      );
      await view.press(...toFirstMessage);

      // act
      const form = await view.press(enter);

      // assert
      assert.match(form, /‹ Install · kit\n[\s\S]*\( \) Base {2}\(x\) Local\n/u);
      assert.match(form, /\n⊘ The offer changed\. Check it again\.\n/u);
      assert.deepStrictEqual(commandsOf(view), []);
    });
  }

  /** Installs these plugins with Partial, which fails. Then each read of `kit` gives the next omissions. */
  async function failedInPart(members: readonly string[], omissions: (string[] | undefined)[]) {
    const all = [market(members.map((name) => plugin({ name, status: "partially-available" })))];
    let isFirst = true;
    const view = setup(all, {
      refresh: () => Promise.resolve(all),
      perform: ({ action, plugin: name = "" }) => {
        if (action !== "info") {
          return Promise.resolve(outcome(isFirst ? lockHeld : { outcome: { kind: "installed" } }));
        }

        const servers = name === "kit" ? omissions.shift() : ["live"];
        return servers
          ? Promise.resolve(
              outcome({
                info: {
                  name,
                  status: "partially-available",
                  componentsResolved: true,
                  components: {
                    mcp: servers.map((server) => ({
                      name: `plugin:${name}:${server}`,
                      unsupportedFeature: "ws",
                    })),
                  },
                  reasons: ["unsupported mcp"],
                },
              }),
            )
          : Promise.reject(new Error("private"));
      },
    });
    const checks = members.flatMap((_, index) => (index ? [down, " "] : [" "]));
    await view.press(...checks, "i", down, " ", end, enter);
    await setImmediate();
    isFirst = false;
    const first = commandsOf(view).length;
    await view.press(escape, right, right, right, right, enter);
    return { view, later: () => commandsOf(view).slice(first) };
  }

  const inPartOf = (name: string) => ({
    action: "install",
    plugin: name,
    marketplace: "tools",
    scope: "project",
    local: false,
    partial: true,
  });

  test("PBL-03: Retry keeps the consent to Partial while it covers the same", async () => {
    // arrange
    const { view, later } = await failedInPart(["app", "kit"], [["live"], ["live"]]);

    // act
    const list = await view.press(enter);

    // assert
    assert.deepStrictEqual(later(), [inPartOf("app"), inPartOf("kit")]);
    assert.match(list, /✓ Installed 2 plugins\./u);
  });

  for (const [title, omissions] of [
    ["leaves out more", [["live"], ["live", "more"]]],
    ["cannot be read again", [["live"], undefined]],
    ["could not be read before", [undefined, ["live"]]],
  ] as const) {
    test("PBL-03: Retry installs no plugin in part that " + title, async () => {
      // arrange
      const { view, later } = await failedInPart(
        ["app", "kit"],
        omissions.map((servers) => servers && [...servers]),
      );

      // act
      const list = await view.press(enter);

      // assert
      assert.deepStrictEqual(later(), []);
      assert.match(list, /⊘ Needs Partial: app, kit\. See Selected plugins\./u);
      assert.match(await view.press(left, left, left, left), /\[x\] ⊖ app[\s\S]*\[x\] ⊖ kit/u);
    });
  }

  const leavesOut = (reason: "unsupported mcp" | "unsupported hooks") =>
    infoFor("kit", { status: "partially-available", reasons: [reason] });
  for (const [title, info, isAsked] of [
    ["the same", leavesOut("unsupported mcp"), false],
    ["something else", leavesOut("unsupported hooks"), true],
    ["what nobody read before", undefined, true],
  ] as const) {
    test("PBL-03: the last plugin leaves out " + title + " and asks only if it must", async () => {
      // arrange
      const kit = {
        command: { ...command("kit"), partial: true },
        seen: { ...seen, info },
      };
      const { view } = failedView(
        failedTo(
          { action: "install", scope: "project", installs: [kit] },
          { unfinished: [{ scope: "project", marketplace: "tools", plugin: "kit" }] },
        ),
        [market([plugin({ name: "kit", status: "partially-available" })])],
        ({ action }) =>
          Promise.resolve(outcome(action === "info" ? { info: leavesOut("unsupported mcp") } : {})),
      );
      await view.press(...toFirstMessage);

      // act
      const screen = await view.press(enter);

      // assert
      assert.equal(screen.includes("⊘ The offer changed. Check it again."), isAsked);
      assert.equal(commandsOf(view).length, isAsked ? 0 : 1);
    });
  }

  test("PBO-05: a batch reads each of its plugins before its first install", async () => {
    // arrange
    const view = setup(
      [market([plugin({ name: "app" }), plugin({ name: "kit", status: "partially-available" })])],
      { perform: answerAll({ outcome: { kind: "installed" } }) },
    );

    // act
    await view.press(" ", down, " ", "i", down, " ", end, enter);

    // assert
    assert.deepStrictEqual(
      view.calls.map(({ action, plugin: name }) => [action, name]),
      [
        ["info", "app"],
        ["info", "kit"],
        ["install", "app"],
        ["install", "kit"],
      ],
    );
  });

  for (const [title, stop] of [
    ["Cancel", "\x18"],
    ["closing the browser", "\x03"],
  ] as const) {
    test(`PBL-05: ${title} ends a batch while a read of its plugins hangs`, async (t) => {
      // arrange
      t.mock.timers.enable({ apis: ["setTimeout"] });
      const view = setup(
        [market(["app", "kit"].map((name) => plugin({ name, status: "partially-available" })))],
        { perform: () => delayedCommand().promise },
      );
      const reading = await view.press(" ", down, " ", "i", down, " ", end, enter);

      // act
      await view.press(stop);
      const { length: early } = view.session.messages;
      t.mock.timers.tick(2000);
      await view.browser.settle();

      // assert
      assert.match(reading, /\nInstalling app@tools: 0 of 2 done {3}Cancel \^X\n/u);
      assert.equal(early, 0);
      assert.deepStrictEqual(commandsOf(view), []);
      assert.deepStrictEqual(view.session.messages[0]?.lines, [
        "Canceled. Not started: app, kit.",
        "app@tools: not started.",
        "kit@tools: not started.",
      ]);
    });
  }

  test("PBL-03: Retry keeps the consent of a batch that Cancel stopped while it read", async () => {
    // arrange
    const read = delayedCommand();
    const info = leavesOut("unsupported mcp");
    const view = setup(
      [market(["app", "kit"].map((name) => plugin({ name, status: "partially-available" })))],
      {
        perform: ({ action }) =>
          action === "info"
            ? read.promise
            : Promise.resolve(outcome({ outcome: { kind: "installed" } })),
      },
    );
    await view.press(" ", down, " ", "i", down, " ", end, enter, "\x18");
    read.resolve(outcome({ info }));
    await setImmediate();
    const early = commandsOf(view);
    await view.press(escape, right, right, right, right, enter);

    // act
    const list = await view.press(enter);

    // assert
    assert.deepStrictEqual(early, []);
    assert.equal(view.session.messages.at(-1)?.lines[0], "Canceled. Not started: app, kit.");
    assert.deepStrictEqual(commandsOf(view), [inPartOf("app"), inPartOf("kit")]);
    assert.match(list, /✓ Installed 2 plugins\./u);
  });

  test("PBO-05: downloads the last plugin with a Cancel before it installs", async () => {
    // arrange
    const far = plugin({ name: "kit", status: "remote", fetchable: true });
    const remoteKit = { name: "kit", status: "remote", componentsResolved: false } as const;
    const fetched = delayedCommand();
    const { view, controls } = failedView(
      batchOf(["app", "kit"], ["kit"], { info: remoteKit }),
      [market([far])],
      (selection) =>
        selection.action === "fetch"
          ? fetched.promise
          : Promise.resolve(outcome({ info: remoteKit })),
    );
    await view.press(...toFirstMessage);

    // act
    const running = await view.press(enter);

    // assert
    assert.match(running, /Cancel \^X/u);
    assert.deepStrictEqual(
      commandsOf(view).map(({ action, plugin: name }) => [action, name]),
      [["fetch", "kit"]],
    );
    assert.ok(controls.some((control) => control !== undefined));
  });

  for (const { title, offer, lists } of [
    {
      title: "Project copied from User",
      offer: { scope: "user" },
      lists: [
        market([installed({ name: "app" }), plugin({ name: "kit" }), plugin({ name: "lib" })]),
        inUser("app", "kit", "lib"),
      ],
    },
    {
      title: "Local declared",
      offer: { scope: "user" },
      lists: [
        market(
          [
            installed({ name: "app", layer: "local" }),
            plugin({ name: "kit" }),
            plugin({ name: "lib" }),
          ],
          { layer: "local" },
        ),
        inUser("app", "kit", "lib"),
      ],
    },
    { title: "only User still has", offer: { scope: "user" }, lists: [inUser("kit", "lib")] },
  ] as const) {
    test("PBO-05: goes on with the marketplace that " + title, async () => {
      // arrange
      const { view } = failedView(
        batchOf(["app", "kit", "lib"], ["kit", "lib"], offer),
        [...lists],
        answerAll({ outcome: { kind: "installed" } }),
      );
      await view.press(...toFirstMessage);

      // act
      const list = await view.press(enter);

      // assert
      assert.deepStrictEqual(commandsOf(view), [command("kit"), command("lib")]);
      assert.match(list, /❯ ✓ Installed 2 plugins/u);
    });
  }

  test("PBO-05: installs nothing from a marketplace with another source", async () => {
    // arrange
    const { view } = failedView(batchOf(["app", "kit"], ["app", "kit"]), [
      market([plugin({ name: "app" }), plugin({ name: "kit" })], { sourceKey: "/other" }),
    ]);
    await view.press(...toFirstMessage);

    // act
    const list = await view.press(enter);

    // assert
    assert.deepStrictEqual(commandsOf(view), []);
    assert.match(list, /❯ ⊘ Nothing installed\. Failed: app, kit\./u);
    assert.deepStrictEqual(linesOf(view)[0], [
      "Nothing installed. Failed: app, kit.",
      "app@tools: The marketplace changed. Check the offer again.",
      "kit@tools: The marketplace changed. Check the offer again.",
    ]);
  });

  test("PBO-05: runs nothing when another Pi installed the rest", async () => {
    // arrange
    const { view, next } = failedView(batchOf(["app", "kit"], ["app", "kit"]), [
      names("app", "kit"),
    ]);
    await view.press(...toFirstMessage);
    next(mixed([], ["app", "kit"]));

    // act
    const list = await view.press(enter);

    // assert
    assert.deepStrictEqual(commandsOf(view), []);
    assert.match(list, /\n✓ Nothing left to retry\.\n/u);
  });
});

describe("Retry keeps to what the user agreed to", () => {
  type Info = Partial<PluginInfoRow>;
  const token = {
    key: "token",
    title: "Token",
    required: true,
    sensitive: true,
    state: "not-set",
  } as const;
  const url = { ...token, key: "url", title: "URL" };
  const infoFor = (name: string, changes: Info = {}): PluginInfoRow => ({
    name,
    status: "available",
    componentsResolved: true,
    components: { skills: ["check"] },
    ...changes,
  });
  const partly = (changes: Info = {}): Info => ({
    status: "partially-available",
    reasons: ["lsp"],
    options: [token],
    ...changes,
  });
  /** What can change without another version, reason or status. */
  const changed = partly({
    options: [token, url],
  });
  const more = { components: { skills: ["check", "more"] } };
  const unread = { status: "failed", reasons: ["unreadable"] } as const;
  const failure = {
    success: false,
    reload: false,
    outcome: { kind: "failed" },
    failure: { reason: "lock held", causes: [] },
  } as const;
  const needsPartial = { ...failure, outcome: { kind: "needs-partial" } } as const;
  const taken = { outcome: { kind: "installed" } } as const;
  const places = [
    { scope: "project", choose: [home, left], label: "Project (this repository)" },
    { scope: "user", choose: [], label: "User (all projects)" },
  ] as const;
  const statusIn = ({ status = "available" }: Info) =>
    status === "partially-available" || status === "remote" ? status : "available";

  /**
   * A first attempt to install these plugins of User's marketplace, checked in this
   * order. `brought` came in as dependencies, with `copy` as their state. Each other one
   * fails, except `app`. A remote one needs Partial after its download.
   */
  async function attempted(options: {
    readonly offers: Readonly<Record<string, Info>>;
    readonly brought?: readonly string[];
    readonly copy?: Partial<PluginEntry>;
    readonly scope?: "project" | "user";
    readonly partial?: boolean;
    readonly appFails?: boolean;
  }) {
    const { brought = [], scope = "project", partial = false, appFails = false } = options;
    const offers = { ...options.offers };
    const names = Object.keys(offers);
    const held = new Set<string>();
    const entry = (name: string, place: "project" | "user") => {
      const isHeld = held.has(name) && place === scope;
      const isInPart = partial && options.offers[name]?.status === "partially-available";
      const status = isInPart ? "partially-installed" : "installed";
      const copy = { layer: "none", isDependency: true, status, ...options.copy } as const;
      return isHeld
        ? // The record of an installed plugin has a version that no offer had.
          installed({
            name,
            scope: place,
            version: "hash-1",
            ...(brought.includes(name) && copy),
          })
        : plugin({ name, scope: place, version: undefined, status: statusIn(offers[name] ?? {}) });
    };

    const lists = () => {
      const inUser = market(
        names.map((name) => entry(name, "user")),
        { scope: "user" },
      );
      const inProject = market(names.map((name) => entry(name, "project")));
      return held.size && scope === "project" ? [inProject, inUser] : [inUser];
    };

    let install = (name: string): Partial<BrowserResult> => {
      if (name !== "app" || appFails) {
        return options.offers[name]?.status === "remote" ? needsPartial : failure;
      }

      for (const each of ["app", ...brought]) {
        held.add(each);
      }

      return taken;
    };

    let isStopped = false;
    const view = setup(lists(), {
      refresh: () => Promise.resolve(lists()),
      perform: ({ action, plugin: name = "" }) => {
        if (action === "info") {
          return Promise.resolve(outcome({ info: infoFor(name, offers[name]) }));
        }

        const result = install(name);
        if (!isStopped && brought.length) {
          isStopped = true;
          view.key("\x18");
        }

        return Promise.resolve(outcome(result));
      },
    });
    const checks = names.flatMap((_, index) => (index ? [down, " "] : [" "]));
    const { choose } = places.find((place) => place.scope === scope) ?? places[0];
    const toPartial = partial ? [down, down, " "] : [];
    await view.press(...checks, "i", ...choose, ...toPartial, end, enter);
    await setImmediate();
    const commands = () =>
      view.calls
        .filter(({ action }) => action !== "info")
        .map(({ plugin: name, scope: place, partial: isPart = false }) =>
          [name, place, ...(isPart ? ["in part"] : [])].join(" "),
        );
    const first = commands().length;
    return {
      view,
      offers,
      held,
      later: () => commands().slice(first),
      reads: () => view.calls.filter(({ action }) => action === "info").length,
      /** Says what the installs of the new attempts give. */
      next: (give: (name: string) => Partial<BrowserResult>) => {
        install = give;
      },
      /** Opens the newest message and marks its Retry. */
      openMessage: async () => {
        for (let i = 0; i < 6 && !/^Scope \^S: .* Clear messages/mu.test(view.screen()); i++) {
          await view.press(/^(‹|Search)/mu.test(view.screen()) ? escape : right);
        }

        await view.press(home, enter);
        for (let i = 0; i < 3 && !view.screen().includes("❯ Retry"); i++) {
          await view.press(down);
        }

        assert.match(view.screen(), /❯ Retry/u);
      },
    };
  }

  describe("Partial for a dependency and for the others", () => {
    const inBothScopes = <const Row>(rows: readonly Row[]) =>
      rows.flatMap((row) => places.map(({ scope }) => ({ ...row, scope })));
    const installsBoth = /✓ Installed 2 plugins/u;
    const asks = /✓ Installed lib[^\n]*\. Needs Partial: kit\./u;
    for (const { title, first, now, status, ran, says, scope } of inBothScopes([
      {
        title: "offers the same keeps",
        first: {},
        now: {},
        status: "installed",
        ran: ["kit % in part", "lib %"],
        says: installsBoth,
      },
      {
        title: "offers the same in part keeps",
        first: partly(),
        now: partly(),
        status: "partially-installed",
        ran: ["kit % in part", "lib % in part"],
        says: installsBoth,
      },
      {
        title: "got a new version with omissions takes",
        first: {},
        now: partly({ version: "2.0.0" }),
        status: "installed",
        ran: ["lib %"],
        says: asks,
      },
      {
        title: "cannot be read takes",
        first: {},
        now: unread,
        status: "installed",
        ran: ["lib %"],
        says: asks,
      },
      {
        title: "was remote and omits parts takes",
        first: { status: "remote", componentsResolved: false },
        now: partly(),
        status: "partially-installed",
        ran: ["lib % in part"],
        says: asks,
      },
    ])) {
      test(`PBL-03: an enabled dependency that ${title} the consent of the others, ${scope}`, async () => {
        // arrange
        const { view, offers, later, next, openMessage } = await attempted({
          offers: { app: {}, kit: partly(), lib: first },
          brought: ["lib"],
          copy: { status },
          scope,
          partial: true,
        });
        next(() => taken);
        offers["lib"] = now;
        await openMessage();

        // act
        const list = await view.press(enter);

        // assert
        const commands = ran.map((command) => command.replace("%", scope));
        assert.deepStrictEqual(later(), commands);
        assert.match(list, says);
      });
    }

    for (const { partial, title, box, scope } of inBothScopes([
      { partial: false, title: "without Partial", box: "\n[ ] Partial " },
      { partial: true, title: "with the Partial that the user checked", box: "\n[x] Partial " },
    ])) {
      test(`PBL-03: a dependency in part that is gone opens its form ${title}, ${scope}`, async () => {
        // arrange
        const { view, held, later, next, openMessage } = await attempted({
          offers: { app: {}, lib: partly() },
          brought: ["lib"],
          copy: { status: "partially-installed" },
          scope,
          partial,
        });
        next(() => failure);
        await openMessage();
        await view.press(enter);
        const before = later();
        held.delete("lib");
        await openMessage();

        // act
        const form = await view.press(enter);

        // assert
        assert.deepStrictEqual(before, [`lib ${scope} in part`]);
        assert.deepStrictEqual(later(), before);
        assert.match(form, /‹ Install · lib\n[\s\S]*⊘ The offer changed\. Check it again\./u);
        assert.ok(form.includes(box), form);
      });
    }
  });

  for (const { scope, label } of places) {
    for (const [title, offer, isPartial] of [
      ["", {}, false],
      [" in part", partly(), true],
    ] as const) {
      test(`PBO-05: makes a dependency${title} explicit without a question, ${scope}`, async () => {
        // arrange
        const { view, later, next, openMessage } = await attempted({
          offers: { app: {}, lib: offer },
          brought: ["lib"],
          scope,
          partial: isPartial,
        });
        next(() => taken);
        await openMessage();

        // act
        const list = await view.press(enter);

        // assert
        assert.deepStrictEqual(later(), [`lib ${scope}${isPartial ? " in part" : ""}`]);
        assert.match(list, /✓ Installed lib/u);
      });

      test(`PBO-05: makes two dependencies${title} explicit, ${scope}`, async () => {
        // arrange
        const { view, later, next, openMessage } = await attempted({
          offers: { app: {}, kit: offer, lib: offer },
          brought: ["kit", "lib"],
          scope,
          partial: isPartial,
        });
        next(() => taken);
        await openMessage();

        // act
        const list = await view.press(enter);

        // assert
        const suffix = isPartial ? " in part" : "";
        assert.deepStrictEqual(later(), [`kit ${scope}${suffix}`, `lib ${scope}${suffix}`]);
        assert.match(list, /✓ Installed 2 plugins/u);
      });
    }

    for (const [copy, isPartial, now, what] of [
      ["whole", false, more, "new content"],
      ["whole", false, partly(), "omissions"],
      ["whole", true, more, "new content"],
      ["whole", true, partly(), "omissions"],
      ["in part", true, changed, "more omissions"],
      ["in part", true, {}, "no omissions"],
      ["in part", true, unread, "no answer"],
    ] as const) {
      const isInPart = copy === "in part";
      const attempt = isPartial ? "with" : "without";
      const title = `a dependency that is ${copy} whose offer has ${what}, ${attempt} Partial, ${scope}`;
      test("PBO-05: reads and asks nothing about " + title, async () => {
        // arrange
        const { view, offers, reads, later, next, openMessage } = await attempted({
          offers: { app: {}, lib: isInPart ? partly() : {} },
          brought: ["lib"],
          scope,
          partial: isPartial,
        });
        next(() => taken);
        offers["lib"] = now;
        const before = reads();
        await openMessage();

        // act
        const list = await view.press(enter);

        // assert
        assert.deepStrictEqual(later(), [`lib ${scope}${isInPart ? " in part" : ""}`]);
        assert.equal(reads(), before);
        assert.match(list, /✓ Installed lib/u);
      });
    }

    test(`PBL-03: the offer of an enabled dependency counts after another failure, ${scope}`, async () => {
      // arrange
      const { offers, later, next, openMessage, view } = await attempted({
        offers: { app: {}, kit: partly(), lib: {} },
        brought: ["lib"],
        scope,
        partial: true,
      });
      next(() => failure);
      await openMessage();
      await view.press(enter);
      const before = later();
      await openMessage();
      await view.press(enter);
      const again = later().slice(before.length);
      offers["lib"] = more;
      await openMessage();

      // act
      await view.press(enter);

      // assert
      const both = [`kit ${scope} in part`, "lib " + scope];
      assert.deepStrictEqual([before, again], [both, both]);
      assert.deepStrictEqual(later().slice(both.length * 2), ["lib " + scope]);
    });

    test(`PBL-03: a dependency that is gone has no Partial while another plugin waits for it, ${scope}`, async () => {
      // arrange
      const { view, held, offers, later, next, openMessage } = await attempted({
        offers: { app: {}, kit: partly(), lib: partly() },
        brought: ["lib"],
        copy: { status: "partially-installed" },
        scope,
        partial: true,
      });
      offers["kit"] = more;
      next((name) => (name === "kit" ? needsPartial : failure));
      await openMessage();
      const list = await view.press(enter);
      const before = later();
      held.delete("lib");
      await openMessage();

      // act
      const form = await view.press(enter);

      // assert
      assert.match(list, /Needs Partial: kit\./u);
      assert.deepStrictEqual(before, ["kit " + scope, `lib ${scope} in part`]);
      assert.deepStrictEqual(later(), before);
      assert.match(form, /‹ Install · lib\n[\s\S]*\n\[ \] Partial /u);
    });

    test(`PBL-03: none of several dependencies in part that are gone gets Partial, ${scope}`, async () => {
      // arrange
      const { view, held, later, next, openMessage } = await attempted({
        offers: { app: {}, kit: partly(), lib: partly() },
        brought: ["kit", "lib"],
        copy: { status: "partially-installed" },
        scope,
      });
      next(() => failure);
      await openMessage();
      await view.press(enter);
      const before = later();
      held.delete("kit");
      held.delete("lib");
      await openMessage();

      // act
      const list = await view.press(enter);

      // assert
      assert.deepStrictEqual(before, [`kit ${scope} in part`, `lib ${scope} in part`]);
      assert.deepStrictEqual(later(), before);
      assert.match(list, /⊘ Needs Partial: kit, lib\./u);
    });

    test(`PBO-05: asks about a changed disabled dependency in the chosen scope alone, ${scope}`, async () => {
      // arrange
      const { view, offers, later, next, openMessage } = await attempted({
        offers: { app: {}, lib: {} },
        brought: ["lib"],
        copy: { status: "disabled" },
        scope,
      });
      next(() => taken);
      offers["lib"] = more;
      await openMessage();

      // act
      const form = await view.press(enter);
      const before = later();
      await view.press(end, enter);

      // assert
      assert.ok(form.includes(`\nScope: ${label}\n`), form);
      assert.match(form, /‹ Install · lib\n[\s\S]*⊘ The offer changed\. Check it again\./u);
      assert.deepStrictEqual(before, []);
      assert.deepStrictEqual(later(), ["lib " + scope]);
    });

    for (const [title, now, left] of [
      ["another version", { version: "2.0.0" }, ["lib"]],
      ["another dependency", { dependencies: ["util"] }, ["lib"]],
      ["other content", more, ["lib"]],
      ["omissions", partly(), ["kit", "lib"]],
    ] as const) {
      test(`PBL-03: a whole plugin with ${title} takes the consent of the others, ${scope}`, async () => {
        // arrange
        const { view, offers, later, next, openMessage } = await attempted({
          offers: { app: {}, kit: {}, lib: partly() },
          scope,
          partial: true,
        });
        next(() => taken);
        offers["kit"] = now;
        await openMessage();

        // act
        const list = await view.press(enter);

        // assert
        assert.deepStrictEqual(later(), left.length > 1 ? [] : ["kit " + scope]);
        assert.ok(list.includes(`Needs Partial: ${left.join(", ")}.`), list);
      });
    }

    for (const [title, offer, expected] of [
      ["asks for a plugin that needs it", partly(), []],
      ["runs a whole plugin without it", {}, ["lib " + scope]],
    ] as const) {
      test(`PBL-03: while another plugin waits for Partial, Retry ${title}, ${scope}`, async () => {
        // arrange
        const { view, later, next, openMessage } = await attempted({
          offers: { app: {}, lib: offer, zed: { status: "remote", componentsResolved: false } },
          scope,
          partial: true,
        });
        next(() => taken);
        await openMessage();

        // act
        const screen = await view.press(enter);

        // assert
        assert.deepStrictEqual(later(), expected);
        assert.match(
          screen,
          expected.length ? /✓ Installed lib/u : /‹ Install · lib\n[\s\S]*\n\[ \] Partial /u,
        );
      });
    }

    test(`PBL-03: while another plugin waits for Partial, none of several gets it, ${scope}`, async () => {
      // arrange
      const { view, later, next, openMessage } = await attempted({
        offers: {
          app: {},
          kit: partly(),
          lib: {},
          zed: { status: "remote", componentsResolved: false },
        },
        scope,
        partial: true,
      });
      next(() => taken);
      await openMessage();

      // act
      const list = await view.press(enter);

      // assert
      assert.deepStrictEqual(later(), ["lib " + scope]);
      assert.match(list, /✓ Installed lib[^\n]*\. Needs Partial: kit\./u);
    });
  }

  test("PBL-03: the consent counts again once the scope has the plugin that waited", async () => {
    // arrange
    const { view, held, later, next, openMessage } = await attempted({
      offers: { app: {}, lib: partly(), zed: { status: "remote", componentsResolved: false } },
      partial: true,
    });
    next(() => taken);
    held.add("zed");
    await openMessage();

    // act
    const list = await view.press(enter);

    // assert
    assert.deepStrictEqual(later(), ["lib project in part"]);
    assert.match(list, /✓ Installed lib/u);
  });

  for (const [title, before, now] of [
    ["two options have no value instead of one", partly(), changed],
    ["one option has no value instead of two", changed, partly()],
    ["another option has no value", partly(), partly({ options: [url] })],
  ] as const) {
    test("PBL-03: the last plugin asks again when " + title, async () => {
      // arrange
      const { view, offers, later, openMessage } = await attempted({
        offers: { app: {}, lib: before },
        partial: true,
      });
      offers["lib"] = now;
      await openMessage();

      // act
      const form = await view.press(enter);

      // assert
      assert.deepStrictEqual(later(), []);
      assert.match(form, /‹ Install · lib\n[\s\S]*⊘ The offer changed\. Check it again\./u);
    });

    test("PBL-03: none of several installs in part when " + title, async () => {
      // arrange
      const { view, offers, later, next, openMessage } = await attempted({
        offers: { app: {}, kit: partly(), lib: before },
        partial: true,
        appFails: true,
      });
      next(() => taken);
      offers["lib"] = now;
      await openMessage();

      // act
      const list = await view.press(enter);

      // assert
      assert.deepStrictEqual(later(), ["app project"]);
      assert.match(list, /✓ Installed app[^\n]*\. Needs Partial: kit, lib\./u);
    });
  }

  test("PBL-03: a changed plugin that comes in as a dependency is not only called open", async () => {
    // arrange
    const { view, offers, held, later, next, openMessage } = await attempted({
      offers: { app: {}, lib: partly() },
      brought: ["lib"],
      copy: { status: "installed" },
      partial: true,
      appFails: true,
    });
    next(() => {
      held.add("app").add("lib");
      return taken;
    });
    offers["lib"] = changed;
    await openMessage();

    // act
    const list = await view.press(enter);
    const lines = view.session.messages.at(0)?.lines.slice(1);
    await openMessage();
    const end = await view.press(enter);

    // assert
    assert.match(list, /⊘ Installed app[^\n]*\. Installed as a dependency: lib\./u);
    assert.deepStrictEqual(lines, [
      "lib@tools: installed as a dependency of another plugin.",
      "lib@tools: needs Partial.",
    ]);
    assert.deepStrictEqual(later(), ["app project", "lib project"]);
    assert.match(end, /✓ Installed lib/u);
  });

  test("PBL-03: an answer that says nothing twice keeps no consent", async () => {
    // arrange
    const { view, offers, later, openMessage } = await attempted({
      offers: { app: partly(), lib: partly() },
      partial: true,
      appFails: true,
    });
    Object.assign(offers, { app: partly(), lib: unread });
    await openMessage();

    // act
    const list = await view.press(enter);

    // assert
    assert.deepStrictEqual(later(), ["lib project"]);
    assert.match(list, /Needs Partial: app\./u);
  });

  test("PBO-05: disabled dependencies that all need a new consent get the form of the first one", async () => {
    // arrange
    const { view, offers, later, openMessage } = await attempted({
      offers: { app: {}, kit: partly(), lib: partly() },
      brought: ["kit", "lib"],
      copy: { status: "disabled" },
      partial: true,
    });
    offers["lib"] = changed;
    await openMessage();

    // act
    const form = await view.press(enter);

    // assert
    assert.deepStrictEqual(later(), []);
    assert.match(form, /‹ Install · kit\n[\s\S]*\n\[ \] Partial [\s\S]*⊘ kit needs Partial\.\n/u);
  });

  for (const [scope, target] of [
    ["project", "user"],
    ["user", "project"],
  ] as const) {
    test(`PBL-01: the page of a dependency in ${scope} still installs it into ${target}`, async () => {
      // arrange
      const lib = { name: "lib", version: "1.0.0" };
      const markets = [
        market([installed({ ...lib, scope, layer: "none", isDependency: true })], { scope }),
        market([plugin({ ...lib, scope: target })], { scope: target }),
      ];
      const view = setup(markets, {
        perform: () => Promise.resolve(outcome({ info: infoFor("lib") })),
      });

      // act
      const form = await view.press(right, enter, down, down, down, down, enter);
      await view.press(end, enter);

      // assert
      const label = target === "user" ? "User (all projects)" : "Project (this repository)";
      assert.ok(form.includes("Scope: " + label), form);
      const installs = view.calls.filter(({ action }) => action === "install");
      assert.deepStrictEqual(
        installs.map(({ plugin: name, scope: place }) => [name, place]),
        [["lib", target]],
      );
    });
  }
});

describe("pages that are open when an operation ends", () => {
  const before = plugin({ status: "remote", version: undefined, fetchable: true });
  const after = plugin({ fetchable: true });
  const unknown = "Compatibility unknown until the source is fetched.";
  const old: BrowserResult = outcome({
    info: { name: "fmt", status: "remote", componentsResolved: false },
  });
  const current: BrowserResult = outcome();

  /**
   * A browser whose fetch waits for `finish`. Its Info reads give `old` before
   * that. After it they give `read`, so that a test can hold or break them.
   */
  function fetching(
    read: () => Promise<BrowserResult> = () => Promise.resolve(current),
    overrides: Partial<PluginBrowserOptions> = {},
  ) {
    const go = delayedCommand();
    let isOver = false;
    const other = plugin({ name: "lib" });
    const view = setup([market([before, other])], {
      refresh: () => Promise.resolve([market([after, other])]),
      perform(selection) {
        if (selection.action !== "info") {
          return go.promise;
        }

        if (selection.plugin !== "fmt") {
          return answer(selection);
        }

        return isOver ? read() : Promise.resolve(old);
      },
      ...overrides,
    });
    const finish = async () => {
      isOver = true;
      go.resolve(outcome({ reload: false }));
      await setImmediate();
      return view.screen();
    };

    return { view, finish };
  }

  /** Opens the page of the plugin, starts its fetch and opens Info. */
  const toInfo = [enter, down, enter, end, enter];

  test("PBC-05: Info that opened during the fetch shows what the fetch got", async () => {
    // arrange
    const { view, finish } = fetching();
    const held = await view.press(...toInfo);

    // act
    const info = await finish();
    const page = await view.press(escape);
    const again = await view.press(end, enter);

    // assert
    assert.ok(held.includes("Status: remote") && held.includes(unknown), held);
    for (const text of [info, again]) {
      assert.match(text, /‹ Info\n○ fmt@tools \[project\]\nVersion: 1\nStatus: available\n/u);
      assert.match(text, /\nSkills · supported\nMCP servers · supported\n/u);
      assert.ok(!text.includes(unknown), text);
    }

    assert.match(info, /\n✓ Fetched fmt\.\n/u);
    assert.match(page, /‹ fmt\n[\s\S]*Components: Skills, MCP servers\n[\s\S]*❯ Info\n/u);
  });

  test("PBL-06: Info that is open while an operation ends shows who needs the plugin now", async () => {
    // arrange
    const fmt = installed();
    const dependents = (...names: string[]) => ({
      kind: "known" as const,
      plugins: names.map((key) => ({ key, enabled: true })),
      pruned: [],
      needers: [],
    });
    const go = delayedCommand();
    let needing = dependents("a-long-plugin-name@tools", "another-long-name@tools");
    const view = setup([market([fmt, plugin({ name: "lib" })])], {
      refresh: () => Promise.resolve([market([fmt, installed({ name: "lib" })])]),
      perform: ({ action }) =>
        action === "info" ? Promise.resolve({ ...outcome(), dependents: needing }) : go.promise,
    });
    view.terminal.columns = 60;
    await view.press(right, enter, end, enter);
    const before = view.screen();
    await view.press(escape, home, enter, end, enter);

    // act
    needing = dependents("lib@tools");
    go.resolve(outcome({ reload: false }));
    await setImmediate();
    const after = view.screen();

    // assert
    assert.match(before, /\nRequired by: a-long-plugin-name@tools,\nanother-long-name@tools\n/u);
    assert.match(after, /\nRequired by: lib@tools\n/u);
  });

  test("PBC-05: a page that opened again during the fetch shows what the fetch got", async () => {
    // arrange
    const { view, finish } = fetching();
    const held = await view.press(enter, down, enter, escape, enter, end);

    // act
    const page = await finish();

    // assert
    assert.doesNotMatch(held, /Components: /u);
    assert.match(page, /Components: Skills, MCP servers\n[\s\S]*❯ Info\n✓ Fetched fmt\.\n/u);
  });

  test("PBC-05: a fetch of the marketplace renews Info of one of its plugins", async () => {
    // arrange
    const { view, finish } = fetching();
    await view.press(right, right, enter, down, down, enter, escape);

    // act
    const held = await view.press(left, left, enter, end, enter);
    const info = await finish();

    // assert
    assert.ok(held.includes("Fetching tools…") && held.includes(unknown), held);
    assert.match(info, /‹ Info\n[\s\S]*Status: available\n[\s\S]*Skills · supported\n/u);
  });

  test("PBO-02: an installation renews the open Info of another plugin", async () => {
    // arrange
    const read = (description: string) =>
      Promise.resolve(
        outcome({
          info: { name: "lib", status: "available", description, componentsResolved: false },
        }),
      );
    const reads = { lib: read("Old text") };
    const { view, finish } = heldBrowser({}, reads);
    const held = await view.press(...toInstall, escape, escape, down, enter, end, enter);

    // act
    reads.lib = read("New text");
    await finish([market([plugin({ name: "lib", version: "2" })])]);

    // assert
    assert.match(held, /Version: 1\nStatus: available\nOld text\n/u);
    assert.match(view.screen(), /Version: 2\nStatus: available\nNew text\n/u);
  });

  test("PBC-05: a page that was being read when the fetch ended is read again", async () => {
    // arrange
    const first = delayedCommand();
    const go = delayedCommand();
    const reads = [Promise.resolve(old), first.promise, Promise.resolve(current)];
    const { view } = fetching(undefined, {
      perform: (selection) =>
        selection.action === "info" ? (reads.shift() ?? answer(selection)) : go.promise,
    });
    await view.press(enter, down, enter, escape, enter);
    go.resolve(outcome({ reload: false }));
    await setImmediate();

    // act
    first.resolve(old);
    await setImmediate();

    // assert
    assert.match(view.screen(), /‹ fmt\n[\s\S]*Components: Skills, MCP servers\n/u);
  });

  for (const { title, read } of [
    { title: "breaks", read: () => Promise.reject(new Error("private")) },
    { title: "fails", read: () => Promise.resolve(outcome({ info: undefined })) },
  ]) {
    test("PBC-05: Info stays as it was when the read after the fetch " + title, async () => {
      // arrange
      const { view, finish } = fetching(read);
      const held = await view.press(...toInfo);

      // act
      const info = await finish();

      // assert
      const textOf = (screen: string) =>
        screen.slice(screen.indexOf("‹ Info"), screen.indexOf(unknown) + unknown.length);
      assert.match(textOf(info), /Status: remote\n[\s\S]*fetched\.$/u);
      assert.equal(textOf(info), textOf(held));
      assert.match(info, /\n✓ Fetched fmt\.\n/u);
    });
  }

  test("PBO-02: the user goes on during the read after the fetch, and it moves nothing", async () => {
    // arrange
    const read = delayedCommand();
    const { view, finish } = fetching(() => read.promise);
    await view.press(...toInfo);
    const waiting = await finish();
    const field = await view.press(escape, escape, "l", "i", left);

    // act
    read.resolve(current);
    await setImmediate();

    // assert
    assert.doesNotMatch(waiting, /Working|Fetching/u);
    assert.match(field, /⌕ li\n[\s\S]*○ lib/u);
    assert.equal(view.screen(), field);
    assert.match(await view.press("x"), /⌕ lxi\n/u);
  });

  test("PBO-02: Info that opened during the read after the fetch gets its data", async () => {
    // arrange
    const read = delayedCommand();
    const { view, finish } = fetching(() => read.promise);
    await view.press(...toInfo);
    await finish();
    await view.press(escape, enter);

    // act
    read.resolve(current);
    await setImmediate();

    // assert
    assert.match(view.screen(), /‹ Info\n[\s\S]*Skills · supported\n/u);
  });

  test("PBO-02: Info keeps its scroll position when its text changes", async () => {
    // arrange
    const read = (word: string) => {
      const description = Array.from({ length: 200 }, (_, index) => word + String(index)).join(" ");
      return Promise.resolve(
        outcome({
          info: { name: "lib", status: "available", description, componentsResolved: false },
        }),
      );
    };

    const reads = { lib: read("old") };
    const { view, finish } = heldBrowser({}, reads);
    view.terminal.rows = 20;
    const opened = [...toInstall, escape, escape, down, enter, end, enter];
    const held = await view.press(...opened, down, down, down, down);

    // act
    reads.lib = read("new");
    await finish(mixed(["lib"], ["app"]));
    const moved = view.screen();

    // assert
    assert.match(held, /old\d[\s\S]*\n5\u201315 of 18\n/u);
    assert.match(moved, /new\d[\s\S]*\n5\u201316 of 18 /u);
  });

  test("PBO-02: a slow read cannot overwrite what a later operation read", async () => {
    // arrange
    const slow = delayedCommand();
    const reads = [slow.promise, Promise.resolve(current)];
    const { view, finish } = fetching(() => reads.shift() ?? Promise.resolve(current));
    await view.press(...toInfo);
    await finish();
    const page = await view.press(escape, up, enter);

    // act
    slow.resolve(old);
    await setImmediate();

    // assert
    assert.deepStrictEqual(actionsOf(view), ["info", "fetch", "info", "fetch", "info"]);
    assert.match(page, /Components: Skills, MCP servers\n/u);
    assert.equal(view.screen(), page);
  });

  test("PBO-02: a browser that closed during the read draws nothing", async () => {
    // arrange
    const read = delayedCommand();
    const { view, finish } = fetching(() => read.promise);
    await view.press(...toInfo);
    await finish();
    await view.press(closeInput);
    const frames = view.frames();

    // act
    read.resolve(current);
    await setImmediate();

    // assert
    assert.equal(view.frames(), frames);
    assert.equal(view.screen(), "");
  });

  test("PBO-02: an operation renews the open Info of a marketplace", async () => {
    // arrange
    const source = "https://example.com/" + "a".repeat(100);
    const go = delayedCommand();
    const view = setup([market([before], { source: source + "/old" })], {
      refresh: () => Promise.resolve([market([after], { source: source + "/new" })]),
      perform: () => go.promise,
    });
    const held = await view.press(right, right, enter, end, up, up, enter, up, up, enter);

    // act
    go.resolve(outcome({ reload: false }));
    await setImmediate();

    // assert
    const shown = (screen: string) => screen.replaceAll("\n", "");
    assert.match(held, /‹ Info\ntools \[project\]\nSource:/u);
    assert.match(shown(held), /a\/old/u);
    assert.match(shown(view.screen()), /a\/new/u);
  });
});

describe("browsers above one another", () => {
  /** A browser that offers the remote plugin fmt. */
  function lower(perform: PluginBrowserOptions["perform"]) {
    const remote = plugin({ status: "remote", fetchable: true });
    return setup([market([remote])], {
      perform,
      refresh: () => Promise.resolve([market([plugin({ fetchable: true })])]),
    });
  }

  const above = (below: View, overrides: Partial<PluginBrowserOptions> = {}) =>
    setup([market([plugin({ name: "lib" })])], {
      session: below.session,
      perform: answer,
      ...overrides,
    });

  /** A command that waits, with the signal of its fetch. */
  function heldFetch() {
    const go = delayedCommand();
    let signal: AbortSignal | undefined;
    const perform: PluginBrowserOptions["perform"] = (selection, _offer, control) => {
      signal = control?.signal ?? signal;
      return selection.action === "info" ? answer(selection) : go.promise;
    };

    const finish = async () => {
      go.resolve(outcome({ reload: false }));
      await setImmediate();
    };

    return { perform, isStopped: () => signal?.aborted, finish };
  }

  for (const { title, input } of [
    { title: "Escape", input: escape },
    { title: "Ctrl+C", input: closeInput },
  ]) {
    test("PBO-03: " + title + " in the upper one leaves the fetch of the lower one", async () => {
      // arrange
      const { perform, isStopped, finish } = heldFetch();
      const below = lower(perform);
      await below.press(enter, down, enter);
      const upper = above(below);
      const seen = upper.screen();

      // act
      await upper.press(input);
      const running = below.screen();
      const wasStopped = isStopped();
      await finish();

      // assert
      assert.match(
        seen,
        /Closing leaves the other browser's work running\.\nFetching fmt… {3}Cancel \^X\n/u,
      );
      assert.equal(upper.exits(), 1);
      assert.equal(wasStopped, false);
      assert.match(running, /\nFetching fmt… {3}Cancel \^X\n/u);
      assert.match(below.screen(), /‹ fmt\n[\s\S]*○ available[\s\S]*\n✓ Fetched fmt\.\n/u);
      assert.deepStrictEqual(linesOf(below), [["Fetched fmt."]]);
    });
  }

  test("PBO-03: Cancel in the upper one still stops the fetch of the lower one", async () => {
    // arrange
    const { perform, isStopped } = heldFetch();
    const below = lower(perform);
    await below.press(enter, down, enter);
    const upper = above(below);

    // act
    const screen = await upper.press("\x18");

    // assert
    assert.equal(isStopped(), true);
    assert.match(screen, /\nCanceling…\n/u);
  });

  test("PBO-03: closing the upper one stops the fetch that it started", async () => {
    // arrange
    const { perform, isStopped } = heldFetch();
    const below = setup();
    const fetched = plugin({ name: "lib", status: "remote", fetchable: true });
    const upper = setup([market([fetched])], { session: below.session, perform });
    await upper.press(enter, down, enter);

    // act
    await upper.press(closeInput);

    // assert
    assert.equal(isStopped(), true);
    assert.match(below.screen(), /\nCanceling…\n/u);
  });

  test("PBO-02: the lower one shows the result of a change that the upper one started", async () => {
    // arrange
    const below = setup(mixed(["app", "lib"], []), {
      perform: answer,
      refresh: () => Promise.resolve(mixed(["app"], ["lib"])),
    });
    const go = delayedCommand();
    const upper = above(below, {
      perform: (selection) => (selection.action === "info" ? answer(selection) : go.promise),
    });
    await upper.press(...toInstall, closeInput);

    // act
    go.resolve(outcome());
    await setImmediate();

    // assert
    const list = below.screen();
    assert.match(list, /❯ ○ app[\s\S]*\n✓ Installed lib\.\n/u);
    assert.doesNotMatch(list, /○ lib/u);
  });

  test("PBO-02: a result passes over a lower one that closed first", async () => {
    // arrange
    const lowest = setup(mixed(["app"], []), { perform: answer });
    const middle = above(lowest);
    const go = delayedCommand();
    const upper = above(lowest, {
      perform: (selection) => (selection.action === "info" ? answer(selection) : go.promise),
    });
    middle.browser.dispose();
    await upper.press(...toInstall, closeInput);

    // act
    go.resolve(outcome());
    await setImmediate();

    // assert
    assert.match(lowest.screen(), /\n✓ Installed lib\.\n/u);
    assert.equal(middle.screen(), "");
  });

  test("PBO-02: closing the upper one keeps the change that the lower one still reads", async () => {
    // arrange
    const below = setup([market([installed()])], { perform: () => delayedCommand().promise });
    await below.press(right, " ");
    const upper = above(below);

    // act
    await upper.press(closeInput);
    const refused = await below.press(" ");

    // assert
    assert.match(refused, /\nStill disabling fmt\. Wait for it to finish\.\n/u);
    assert.deepStrictEqual(actionsOf(below), ["info"]);
  });
});

describe("checked plugins", () => {
  const boxes = (view: View) => pickerBoxes(frameOf(view));
  const hintOf = (view: View) => view.browser.render(view.terminal.columns).at(-2)?.trim() ?? "";
  const reply = ({ plugin: name = "" }: Performed) =>
    outcome({ text: name + ".", outcome: { kind: "installed" } });
  const inBoth = (...plugins: string[]) => [
    names(...plugins),
    market(
      plugins.map((name) => plugin({ name, scope: "user" })),
      { scope: "user" },
    ),
  ];

  /** A browser whose installs work, with the lists that it reads after each operation. */
  function installer(
    markets: MarketplaceEntry[],
    after?: MarketplaceEntry[],
    perform: PluginBrowserOptions["perform"] = (selection) => Promise.resolve(reply(selection)),
  ) {
    return setup(markets, {
      refresh: () => (after ? Promise.resolve(after) : Promise.reject(new Error("private"))),
      perform: (selection, ...rest) =>
        selection.action === "info" ? answer(selection) : perform(selection, ...rest),
    });
  }

  const changes = (view: View) => view.calls.filter(({ action }) => action !== "info");

  test("TUI-S25: draws a box before each plugin that can be installed", async () => {
    // arrange
    const view = setup([
      market([
        plugin({ name: "a" }),
        plugin({ name: "b", status: "partially-available" }),
        plugin({ name: "c", status: "remote" }),
        plugin({ name: "d", status: "unavailable" }),
        installed({ name: "e" }),
      ]),
    ]);

    // act
    await view.press(right, right, enter, enter);
    const before = boxes(view);
    await view.press(" ", down, " ", down, down, " ", down, " ");
    const after = boxes(view);

    // assert
    const rows = (marked: string, first: readonly string[]) =>
      [
        " ○ a (available)",
        " ⊖ b (partially-available)",
        " ◌ c (remote)",
        " ⊘ d (unavailable)",
        " ● e (installed)",
      ].map((row, i) => (row[3] === marked ? "❯ " : "  ") + (first[i] ?? "") + row + "  [project]");
    assert.deepStrictEqual(before, rows("a", ["[ ]", "[ ]", "[ ]", "   ", "   "]));
    assert.deepStrictEqual(after, rows("e", ["[x]", "[x]", "[ ]", "   ", "   "]));
    assert.deepStrictEqual(view.calls, []);
  });

  for (const plugins of [["app"], ["app", "lint"]]) {
    test(
      "PBL-05: the form of " + String(plugins.length) + " starts its choices below the warning",
      async () => {
        // arrange
        const view = installer([names(...plugins)]);

        // act
        await view.press(...plugins.flatMap(() => [" ", down]), "i");

        // assert
        const lines = frameOf(view);
        const warning = lines.findIndex((line) =>
          line.includes("Install only plugins that you trust."),
        );
        assert.match(lines[warning + 1] ?? "", /Scope: /u);
      },
    );
  }

  test("TUI-S25: a name that looks like a box is no box", () => {
    // arrange
    const view = setup([market([plugin({ name: "app" }), plugin({ name: "[x] app" })])]);
    const name = "○ [x] app";

    // act
    const marked = click(view, "[ ] ○ app");
    click(view, name);
    const kept = boxes(view);
    click(view, "[ ] " + name);

    // assert
    assert.equal(focusedRow(marked), "❯ [x] ○ app (available)  @tools  [project]");
    assert.deepStrictEqual(kept, [
      "❯ [ ] ○ [x] app (available)  @tools  [project]",
      "  [x] ○ app (available)  @tools  [project]",
    ]);
    assert.deepStrictEqual(boxes(view), [
      "❯ [x] ○ [x] app (available)  @tools  [project]",
      "  [x] ○ app (available)  @tools  [project]",
    ]);
  });

  test("TUI-S83: a click checks a plugin in a list that scrolls and ends the typing", async () => {
    // arrange
    const view = longList();
    await view.press(end);

    // act
    click(view, "[ ] ○ lib-30");
    const scrolled = boxes(view);
    await view.press("/");
    click(view, "[ ] ○ lib-02");

    // assert
    assert.ok(
      scrolled.some((row) => row.startsWith("❯ [x] ○ lib-30 (")),
      scrolled.join("\n"),
    );
    assert.ok(
      boxes(view).some((row) => row.startsWith("❯ [x] ○ lib-02 (")),
      view.screen(),
    );
    assert.match(hintOf(view), /Space deselect · i install 2 · Enter details/u);
  });

  test("PBL-04: a letter i starts a search while nothing is checked, and elsewhere", async () => {
    // arrange
    const view = setup(mixed(["app", "lint"], ["held"]));

    // act
    const searched = await view.press("i");
    await view.press(escape, escape, " ", right);
    const other = await view.press("i");

    // assert
    assert.equal(fieldRow(searched), "❯ ⌕ i");
    assert.equal(fieldRow(other), "❯ ⌕ i");
    assert.deepStrictEqual(view.calls, []);
  });

  test("PBL-04: a letter i in a search field is text", async () => {
    // arrange
    const view = setup([names("app", "lint")]);

    // act
    const field = await view.press(" ", "l", "i");

    // assert
    assert.equal(fieldRow(field), "❯ ⌕ li");
  });

  test("PBL-04: counts the plugins that i takes, and those that the list hides", async () => {
    // arrange
    const view = setup([
      ...inBoth("app", "kit"),
      market([plugin({ name: "lint", marketplace: "extras" })], { name: "extras" }),
    ]);

    // act
    await view.press(" ", down, down, " ", end, " ");
    const all = hintOf(view);
    await view.press("k", enter);
    const some = hintOf(view);
    await view.press(escape, "z", enter);
    const none = hintOf(view);
    await view.press(escape, right, right, enter, enter);
    const catalog = hintOf(view);

    // assert
    assert.match(all, /Space deselect · i install 3 · Enter details/u);
    assert.match(some, /Space deselect · i install 3 \(2 hidden\) · Enter details/u);
    assert.match(none, /^i install 3 \(3 hidden\) · /u);
    assert.match(catalog, /· i install 1 · Enter details/u);
  });

  for (const { title, keys, hint } of [
    { title: "a search", keys: ["z", enter], hint: "type to search" },
    { title: "the filters", keys: [filtersKey, down, " ", escape], hint: "Ctrl+F filters" },
    {
      title: "a search and the filters",
      keys: [filtersKey, down, " ", escape, "z", enter],
      hint: "Ctrl+F filters",
    },
  ]) {
    test("TUI-S87: i installs also while " + title + " leaves no row", async () => {
      // arrange
      const view = setup([names("app", "kit")], { perform: answer });
      await view.press(" ", ...keys);
      const hints = hintOf(view);

      // act
      const form = await view.press("i");

      // assert
      assert.deepStrictEqual(boxes(view), []);
      assert.equal(hints, "i install 1 (1 hidden) · " + hint);
      assert.match(form, /‹ Install · 1 plugin\n○ app@tools\n/u);
    });
  }

  test("TUI-S87: i installs from the page of a marketplace without a match", async () => {
    // arrange
    const view = setup([names("app", "kit")], { perform: answer });
    await view.press(" ", right, right, enter, enter, "z", enter);
    const hints = hintOf(view);

    // act
    const form = await view.press("i");

    // assert
    assert.equal(hints, "i install 1 (1 hidden) · type to search");
    assert.match(form, /‹ Install · 1 plugin\n/u);
  });

  test("TUI-S87: i is text while the field over an empty list is open", async () => {
    // arrange
    const view = setup([names("app", "kit")]);
    await view.press(" ", "z");

    // act
    const screen = await view.press("i");

    // assert
    assert.equal(fieldRow(screen), "❯ ⌕ zi");
    assert.doesNotMatch(screen, /i install/u);
  });

  describe("a read that finds a checked plugin unavailable", () => {
    const refusing: PluginBrowserOptions["perform"] = (selection) =>
      selection.plugin === "app"
        ? Promise.resolve(outcome({ info: { name: "app", status: "unavailable", ...unavailable } }))
        : answer(selection);

    test("TUI-S84: its Info ends the check before any refresh", async () => {
      // arrange
      const view = setup([names("app", "kit")], { perform: refusing });

      // act
      await view.press(" ", down, " ", up, enter, escape);

      // assert
      assert.deepStrictEqual(boxes(view), [
        "❯ [ ] ○ app (available)  @tools  [project]",
        "  [x] ○ kit (available)  @tools  [project]",
      ]);
      assert.match(hintOf(view), /i install 1 /u);
    });

    test("TUI-S84: the offer in the form ends the check, and its Info shows over the list", async () => {
      // arrange
      const view = setup([names("app", "kit")], { perform: refusing });

      // act
      const page = await view.press(" ", "i");
      await view.press(escape);

      // assert
      assert.match(page, /‹ Info\n[\s\S]*Status: unavailable\n/u);
      assert.deepStrictEqual(boxes(view), [
        "❯ [ ] ○ app (available)  @tools  [project]",
        "  [ ] ○ kit (available)  @tools  [project]",
      ]);
      assert.doesNotMatch(hintOf(view), /i install/u);
    });

    test("TUI-S84: a page that was open during an operation ends the check too", async () => {
      // arrange
      let isGone = false;
      const view = setup([names("app", "kit")], {
        perform: (selection, ...rest) =>
          isGone ? refusing(selection, ...rest) : answer(selection),
      });
      await view.press(" ", down, " ", "i", up, enter, enter);
      isGone = true;
      const go = delayedCommand();
      const upper = setup([names("zed")], {
        session: view.session,
        perform: (selection) => (selection.action === "install" ? go.promise : answer(selection)),
      });
      await upper.press(enter, enter, enter, "\x03");

      // act
      go.resolve(outcome());
      await setImmediate();
      const list = await view.press(escape);

      // assert
      assert.deepStrictEqual(list.match(/○ \S+@tools/gu), ["○ kit@tools"]);
    });
  });

  for (const { title, route, keys, place } of [
    {
      title: "the page of a marketplace in the other scope",
      route: [right, right, down, enter, enter],
      keys: [home, left],
      place: " in Project scope",
    },
    {
      title: "the page of a marketplace in the same scope",
      route: [right, right, down, enter, enter],
      keys: [],
      place: "",
    },
    {
      title: "Browse filtered to User",
      route: [scopeKey, scopeKey],
      keys: [home, left],
      place: " in Project scope",
    },
    {
      title: "Browse filtered to User, into User",
      route: [scopeKey, scopeKey],
      keys: [],
      place: "",
    },
    { title: "Browse of all scopes", route: [], keys: [home, left], place: "" },
  ]) {
    test("TUI-S78: an install from " + title + " says" + (place || " no scope"), async () => {
      // arrange
      const user = market([plugin({ name: "app", scope: "user" })], { scope: "user" });
      const other = market([], { name: "extras", scope: "user" });
      const view = installer([user, other], [user, other]);

      // act
      await view.press(...route, enter, enter, ...keys);
      const page = await view.press(end, enter);

      // assert
      assert.ok(page.includes("✓ Installed app" + place + "."), page);
    });
  }

  test("TUI-S78: an uninstall names no scope on a page of the other scope", async () => {
    // arrange
    const user = market([plugin({ name: "app", scope: "user" })], { scope: "user" });
    const after = [user, market([installed({ name: "app" })])];
    const view = installer([user], after);
    await view.press(right, right, enter, enter, enter, enter, home, left);
    const into = await view.press(end, enter);

    // act
    const page = await view.press(up, up, enter, end, enter, right, enter);

    // assert
    assert.match(into, /Scope: +project[\s\S]*✓ Installed app in Project scope\.\n/u);
    assert.match(page, /✓ Uninstalled app\.\n/u);
  });

  test("PBL-04: a plugin that is only scrolled away is not hidden", async () => {
    // arrange
    const view = longList();

    // act
    await view.press(" ", end);

    // assert
    assert.doesNotMatch(view.screen(), /lib-01/u);
    assert.match(hintOf(view), /Space select · i install 1 · Enter details/u);
  });

  test("PBL-05: the page of a marketplace installs only its own plugins", async () => {
    // arrange
    const extras = market([plugin({ name: "lint", marketplace: "extras" })], { name: "extras" });
    const view = installer([names("app", "kit"), extras], [names("lib")]);

    // act
    await view.press(" ", down, " ", down, " ", right, right, down, enter, enter, "i");
    const form = view.screen();
    const page = await view.press(enter);

    // assert
    assert.match(form, /^[\s\S]*‹ Install · 2 plugins\n/u);
    assert.deepStrictEqual(
      changes(view).map(({ plugin: name }) => name),
      ["app", "kit"],
    );
    assert.match(page, /‹ tools \[project\]\n[\s\S]*✓ Installed 2 plugins\.\n/u);
  });

  for (const {
    title,
    markets,
    route = [],
    scope,
    layer = "Configuration: (x) Base  ( ) Local",
  } of [
    {
      title: "User from Browse",
      markets: inBoth("app", "kit"),
      scope: "( ) Project (this repository)  (x) User (all projects)",
    },
    {
      title: "Project from the page of Project",
      markets: inBoth("app", "kit"),
      route: [right, right, enter, enter],
      scope: "(x) Project (this repository)  ( ) User (all projects)",
    },
    {
      title: "Project without User",
      markets: [names("app", "kit")],
      scope: "Project (this repository)",
    },
    {
      title: "Local alone",
      markets: [market([plugin({ name: "app" }), plugin({ name: "kit" })], { layer: "local" })],
      scope: "Project (this repository)",
      layer: "Configuration: Local",
    },
  ]) {
    test("PBL-05: the form of several plugins starts with " + title, async () => {
      // arrange
      const view = setup(markets);
      await view.press(
        ...route,
        " ",
        ...(markets.length === 2 && !route.length ? [down] : []),
        down,
        " ",
      );

      // act
      const form = await view.press("i");

      // assert
      const rows = form.split("\n");
      assert.deepStrictEqual(rows.slice(rows.indexOf("‹ Install · 2 plugins"), -2), [
        "‹ Install · 2 plugins",
        "⚠ Plugins can run code on your computer.",
        "Install only plugins that you trust.",
        "Scope: " + scope,
        layer,
        "[ ] Partial (omit unsupported components)",
        "Selected plugins (2)",
        "❯ Install 2 plugins",
      ]);
      assert.deepStrictEqual(view.calls, []);
    });
  }

  test("PBL-05: the choices of the form reach every command", async () => {
    // arrange
    const view = installer(inBoth("app", "kit"), inBoth("lib"));
    await view.press(" ", down, down, " ", "i");

    // act
    await view.press(home, left, down, right, down, " ", end, enter);

    // assert
    assert.deepStrictEqual(
      changes(view),
      ["app", "kit"].map((name) => ({
        action: "install",
        plugin: name,
        marketplace: "tools",
        scope: "project",
        local: true,
        partial: true,
      })),
    );
    assert.match(view.screen(), /✓ Installed 2 plugins in Project scope\./u);
  });

  for (const { title, burst, expected } of [
    {
      title: "the scope and the action",
      burst: [left, end, enter],
      expected: { scope: "project", local: false },
    },
    {
      title: "the scope twice and the action",
      burst: [left, right, end, enter],
      expected: { scope: "user", local: false },
    },
    {
      title: "the scope and the options",
      burst: [left, down, right, down, " ", end, enter],
      expected: { scope: "project", local: true, partial: true },
    },
  ]) {
    test("PBL-05: keys between two frames choose " + title + " as slow ones do", async () => {
      // arrange
      const view = installer(inBoth("app", "kit"), inBoth("lib"));
      await view.press(" ", down, down, " ", "i", home);

      // act
      for (const input of burst) {
        view.browser.handleInput(input);
      }

      await setImmediate();
      await setImmediate();

      // assert
      assert.deepStrictEqual(
        changes(view),
        ["app", "kit"].map((name) => ({
          action: "install",
          plugin: name,
          marketplace: "tools",
          ...expected,
        })),
      );
    });
  }

  test("PBL-03: the form opens on its first choice when a plugin needs Partial", async () => {
    // arrange
    const some = plugin({ name: "some", status: "partially-available" });
    const view = installer([market([plugin({ name: "app" }), some])], [names("some")]);

    // act
    const form = await view.press(" ", down, " ", "i");
    const page = await view.press(end, enter);

    // assert
    assert.equal(focusedRow(form), "❯ Configuration: (x) Base  ( ) Local");
    assert.deepStrictEqual(
      changes(view).map(({ plugin: name }) => name),
      ["app"],
    );
    assert.match(page, /✓ Installed app\. Needs Partial: some\./u);
    assert.match(hintOf(view), /i install 1 ·/u);
  });

  test("PBL-05: the message lists a command for each plugin, and Retry for the one left", async () => {
    // arrange
    const result = {
      success: false,
      reload: false,
      outcome: { kind: "failed" },
      failure: { reason: "lock held", causes: ["Lock file is already being held"] },
    } as const;
    const perform = (selection: Performed) =>
      Promise.resolve(selection.plugin === "app" ? outcome(result) : reply(selection));
    const view = installer([names("app", "kit")], [names("app")], perform);

    // act
    const page = await view.press(" ", down, " ", "i", enter);
    const message = await view.press(left, left, enter);

    // assert
    assert.match(page, /⊘ Installed kit\. Failed: app\. See Messages\.\n/u);
    assert.equal(
      message.slice(message.indexOf("‹ Message"), message.indexOf(reloadNotice)),
      [
        "‹ Message",
        "Installed kit. Failed: app.",
        "app@tools: lock held.",
        "Lock file is already being held",
        "Scope: [project]",
        "/claude:plugin install app@tools --scope project",
        "/claude:plugin install kit@tools --scope project",
        "❯ Retry",
        "Dismiss message",
        "",
      ].join("\n"),
    );
  });

  /** How a member of a batch ends, by its name. */
  const ends = {
    app: outcome({ outcome: { kind: "installed" } }),
    bad: outcome({
      success: false,
      reload: false,
      outcome: { kind: "unavailable" },
      failure: { reason: "malformed mcp", causes: ["malformed mcp"] },
    }),
    gone: outcome({
      success: false,
      reload: false,
      outcome: { kind: "failed" },
      failure: {
        reason: "source missing",
        causes: ["fetched https://ann:secret@host.example/acme/gone.git"],
      },
    }),
    kept: outcome({
      text: "Already installed in project scope: kept.",
      success: false,
      reload: false,
      problem: "installed",
    }),
    some: outcome({
      success: false,
      reload: false,
      outcome: { kind: "needs-partial" },
      failure: { reason: "lsp", causes: [] },
    }),
  };
  type Member = keyof typeof ends;

  /** A form of these plugins with its marker on the last row, and a run that waits. */
  async function batchOf(members: readonly Member[]) {
    const go = delayedCommand();
    const ran: string[] = [];
    const view = installer(
      [names(...members, "zed")],
      [
        market([
          ...members.map((name) =>
            name === "app" || name === "kept"
              ? installed({ name })
              : plugin({ name, status: name === "bad" ? "unavailable" : "available" }),
          ),
          plugin({ name: "zed" }),
        ]),
      ],
      async ({ plugin: name }) => {
        ran.push(name ?? "");
        await go.promise;
        return ends[name as Member];
      },
    );
    await view.press(...members.flatMap(() => [" ", down]), "i", home, right, end, enter);
    const finish = async () => {
      go.resolve(outcome());
      for (const _ of members) {
        await setImmediate();
      }

      await setImmediate();
      return view.screen();
    };

    return { view, ran, finish };
  }

  for (const { title, members, text, onForm } of [
    {
      title: "that installed something",
      members: ["app", "gone"],
      text: "⊘ Installed app. Failed: gone.",
      onForm: /⌕ Search plugins…/u,
    },
    {
      title: "that left two plugins",
      members: ["gone", "some"],
      text: "⊘ Nothing installed. Failed: gone. Needs Partial: some.",
      onForm: /‹ Install · 2 plugins\n[\s\S]*Configuration: \( \) Base {2}\(x\) Local\n/u,
    },
    {
      title: "that left one plugin",
      members: ["bad", "gone"],
      text: "⊘ Nothing installed. Failed: gone. Unavailable: bad.",
      onForm: /‹ Install · 1 plugin\n○ gone@tools\n[\s\S]*\( \) Base {2}\(x\) Local\n/u,
    },
    {
      title: "that left no plugin",
      members: ["app", "kept"],
      text: "✓ Installed app. Already installed: kept.",
      onForm: /⌕ Search plugins…/u,
    },
  ] as const) {
    for (const { where, keys, page } of [
      { where: "the form", keys: [], page: onForm },
      { where: "another row of the form", keys: [up], page: onForm },
      { where: "a tab", keys: [escape, right], page: /No plugins inst|Search installed plugins/u },
    ]) {
      test("PBL-05: a batch " + title + " ends for a user on " + where, async () => {
        // arrange
        const { view, ran, finish } = await batchOf(members);
        const before = await view.press(...keys);

        // act
        const screen = await finish();

        // assert
        assert.deepStrictEqual(ran, members);
        assert.ok(screen.replaceAll("\n", " ").includes(text), screen);
        assert.match(screen, page);
        assert.ok(
          !screen.includes("‹ Install · 2") || focusedRow(screen) === focusedRow(before),
          screen,
        );
      });
    }
  }

  test("PBL-05: the message names every plugin of a batch and shows no password", async () => {
    // arrange
    const { view, finish } = await batchOf(["app", "bad", "gone", "kept", "some"]);

    // act
    await finish();

    // assert
    assert.deepStrictEqual(
      view.session.messages.map(({ lines, isError, mayRetry }) => ({ lines, isError, mayRetry })),
      [
        {
          lines: [
            "Installed app. Already installed: kept. Failed: gone. Needs Partial: some. Unavailable: bad.",
            "bad@tools: unavailable (malformed mcp).",
            "gone@tools: source missing.",
            "fetched https://***@host.example/acme/gone.git",
            "kept@tools: already installed.",
            "some@tools: needs Partial (lsp).",
          ],
          isError: true,
          mayRetry: true,
        },
      ],
    );
  });

  test("PBL-05: a result takes two rows at 60 columns", async () => {
    // arrange
    const { view, finish } = await batchOf(["bad", "gone", "some"]);
    Object.assign(view.terminal, { columns: 60, rows: 20 });

    // act
    await finish();

    // assert
    const rows = view.screen().split("\n");
    const start = rows.findIndex((row) => row.startsWith("⊘"));
    assert.deepStrictEqual(rows.slice(start, start + 2), [
      "⊘ Nothing installed. Failed: gone. Needs Partial: some.",
      "Unavailable: bad.",
    ]);
  });

  for (const { members, canOpen, canRetry } of [
    { members: ["app", "gone"], canOpen: true, canRetry: true },
    { members: ["bad", "gone"], canOpen: false, canRetry: true },
    { members: ["bad", "some"], canOpen: false, canRetry: false },
  ] as const) {
    test("PBL-05: Open plugin after a batch of " + members.join(" and "), async () => {
      // arrange
      const { view, finish } = await batchOf(members);
      await finish();

      // act
      const message = await view.press(...(canOpen ? [] : [escape]), left, left, enter);

      // assert
      assert.match(message, /‹ Message\n/u);
      assert.equal(message.includes("Open plugin"), canOpen);
      assert.equal(message.includes("Retry"), canRetry);
    });
  }

  test("PBO-02: names the plugin that a batch installs and refuses a second operation", async () => {
    // arrange
    const go = delayedCommand();
    const view = installer([names("app", "kit", "lib")], [names("lib")], () => go.promise);

    // act
    const running = await view.press(" ", down, " ", "i", enter);
    await view.press(escape, down, " ");
    const refused = await view.press("i");
    const form = view.screen();
    go.resolve(outcome({ outcome: { kind: "installed" } }));
    await setImmediate();
    await setImmediate();

    // assert
    assert.match(
      running,
      /‹ Install · 2 plugins\n[\s\S]*\nInstalling app@tools: 0 of 2 done {3}Cancel \^X\n/u,
    );
    assert.match(refused, /\nStill installing\. Wait for it to finish\. {3}Cancel \^X\n/u);
    assert.doesNotMatch(form, /‹ Install/u);
    assert.deepStrictEqual(boxes(view), ["❯ [x] ○ lib (available)  @tools  [project]"]);
    assert.match(view.screen(), /✓ Installed 2 plugins\.\n/u);
    assert.match(hintOf(view), /i install 1 ·/u);
  });

  test("PBL-05: a box that changes while a batch runs changes nothing in it", async () => {
    // arrange
    const go = delayedCommand();
    const after = names("app", "kit", "lib");
    const failed = outcome({ success: false, reload: false, outcome: { kind: "failed" } });
    const view = installer([names("app", "kit", "lib")], [after], () => go.promise);

    // act
    await view.press(" ", down, " ", "i", enter, escape, " ", down, " ");
    go.resolve(failed);
    await setImmediate();
    await setImmediate();

    // assert
    assert.deepStrictEqual(
      changes(view).map(({ plugin: name }) => name),
      ["app", "kit"],
    );
    assert.deepStrictEqual(boxes(view), [
      "  [x] ○ app (available)  @tools  [project]",
      "  [ ] ○ kit (available)  @tools  [project]",
      "❯ [x] ○ lib (available)  @tools  [project]",
    ]);
    assert.match(view.screen(), /⊘ Nothing installed\. Failed: app, kit\. See Messages\.\n/u);
  });

  /** Installs of several plugins that each end when a test says so, with what each one got. */
  function heldBatch(markets: MarketplaceEntry[], after?: MarketplaceEntry[]) {
    const given: Parameters<PluginBrowserOptions["perform"]>[] = [];
    let go = delayedCommand();
    const view = installer(markets, after, (...args) => {
      given.push(args);
      go = delayedCommand();
      return go.promise;
    });
    const finish = async (changes: Partial<BrowserResult> = {}) => {
      go.resolve(outcome({ outcome: { kind: "installed" }, ...changes }));
      await setImmediate();
      await setImmediate();
      return view.screen();
    };

    return { view, finish, given, ran: () => given.map(([{ plugin: name }]) => name) };
  }

  const cancelKey = "\x18";
  const three = names("app", "kit", "lib");
  const toThree = [" ", down, " ", down, " ", "i", enter];
  const failed = { success: false, reload: false, outcome: { kind: "failed" } } as const;

  test("PBL-05: a batch counts what is done and has a Cancel until its last plugin", async () => {
    // arrange
    const { view, finish, given, ran } = heldBatch([three], [names()]);
    view.session.changed();

    // act
    const first = await view.press(...toThree);
    const refused = [await view.press(enter), await view.press(reloadKey)];
    const second = await finish(failed);
    const moved = await view.press(up);
    const last = await finish();
    const held = await view.press(cancelKey);
    const still = [await view.press(down, enter), await view.press(reloadKey)];
    const ended = await finish();

    // assert
    assert.match(
      first,
      /Closing lets this plugin finish and skips the rest\.\nInstalling app@tools: 0 of 3 done {3}Cancel \^X\n/u,
    );
    for (const screen of [...refused, second]) {
      assert.match(screen, /\nStill installing\. Wait for it to finish\. {3}Cancel \^X\n/u);
    }

    assert.match(moved, /\nInstalling kit@tools: 1 of 3 done {3}Cancel \^X\n/u);
    assert.match(
      last,
      /Work continues after close\. See Messages\.\nInstalling lib@tools: 2 of 3 done\n/u,
    );
    assert.equal(held, last);
    for (const screen of still) {
      assert.match(screen, /\nStill installing 3 plugins\. Wait for it to finish\.\n/u);
    }

    assert.doesNotMatch([last, ...still].join("\n"), /\^X/u);
    assert.match(ended, /⊘ Installed 2 plugins\. Failed: app\./u);
    assert.deepStrictEqual(ran(), ["app", "kit", "lib"]);
    assert.deepStrictEqual(
      given.map(([, , control]) => control),
      [undefined, undefined, undefined],
    );
  });

  test("PBL-05: a plugin that needs Partial does not count as one that is left", async () => {
    // arrange
    const some = plugin({ name: "some", status: "partially-available" });
    const { view, finish } = heldBatch([market([plugin({ name: "app" }), some])], [names("some")]);

    // act
    const running = await view.press(" ", down, " ", "i", end, enter);
    const ended = await finish();

    // assert
    assert.match(running, /\nInstalling app@tools: 0 of 1 done\n/u);
    assert.match(ended, /✓ Installed app\. Needs Partial: some\./u);
  });

  for (const { title, cancel } of [
    { title: "Ctrl+X", cancel: (view: View) => view.press(cancelKey) },
    {
      title: "a click on Cancel",
      cancel: (view: View) => Promise.resolve(click(view, "Cancel ^X")),
    },
  ]) {
    test("PBL-05: " + title + " stops a batch before its next plugin", async () => {
      // arrange
      const { view, finish, ran } = heldBatch([three], [names("kit", "lib")]);
      await view.press(...toThree);

      // act
      const canceling = await cancel(view);
      const refused = await view.press(enter);
      const ended = await finish();

      // assert
      for (const screen of [canceling, refused]) {
        assert.match(screen, /\nCanceling…\n/u);
        assert.doesNotMatch(screen, /\^X/u);
      }

      assert.deepStrictEqual(ran(), ["app"]);
      assert.match(ended, /⊘ Installed app\. Not started: kit, lib\./u);
      assert.match(hintOf(view), /i install 2 ·/u);
      assert.deepStrictEqual(linesOf(view), [
        [
          "Installed app. Not started: kit, lib.",
          "kit@tools: not started.",
          "lib@tools: not started.",
        ],
      ]);
    });
  }

  test("PBL-05: a stop after which nothing was installed keeps the form", async () => {
    // arrange
    const { view, finish, ran } = heldBatch([three], [three]);
    await view.press(...toThree, cancelKey);

    // act
    const ended = await finish(failed);

    // assert
    assert.deepStrictEqual(ran(), ["app"]);
    assert.match(ended, /‹ Install · 3 plugins\n[\s\S]*❯ Install 3 plugins\n/u);
    assert.match(ended, /⊘ Canceled\. Failed: app\. Not started: kit, lib\./u);
  });

  test("PBL-05: closing the browser lets the running plugin end and starts no other", async () => {
    // arrange
    const { view, finish, ran } = heldBatch([three]);
    await view.press(...toThree, closeInput);
    const next = setup([three], { session: view.session, perform: answer });
    const running = next.screen();

    // act
    await finish();

    // assert
    assert.match(running, /\nCanceling…\n/u);
    assert.deepStrictEqual(ran(), ["app"]);
    assert.match(next.screen(), /⊘ Installed app\. Not started: kit, lib\./u);
    assert.deepStrictEqual(linesOf(view), [
      [
        "Installed app. Not started: kit, lib.",
        "kit@tools: not started.",
        "lib@tools: not started.",
      ],
    ]);
  });

  /** The lists after `app` brought `kit` along as its dependency. */
  const broughtKit = [
    market([
      installed({ name: "app" }),
      installed({ name: "kit", layer: "none", isDependency: true }),
      plugin({ name: "lib" }),
    ]),
  ];

  for (const { title, stop } of [
    { title: "Cancel", stop: cancelKey },
    { title: "closing the browser", stop: closeInput },
  ]) {
    test("PBL-05: names the dependency that came in before " + title, async () => {
      // arrange
      const { view, finish, ran } = heldBatch([three], broughtKit);
      await view.press(...toThree, stop);

      // act
      await finish();

      // assert
      assert.deepStrictEqual(ran(), ["app"]);
      assert.deepStrictEqual(linesOf(view), [
        [
          "Installed app. Installed as a dependency: kit. Not started: lib.",
          "kit@tools: installed as a dependency of another plugin.",
          "lib@tools: not started.",
        ],
      ]);
      assert.equal(view.session.reloadDue, true);
    });
  }

  test("PBL-05: a dependency that came in is no longer checked, and Retry installs it", async () => {
    // arrange
    const { view, finish } = heldBatch([names("app", "kit")], broughtKit);
    await view.press(" ", down, " ", "i", enter, cancelKey);

    // act
    const list = await finish();
    const message = await view.press(left, left, enter);
    await view.press(down, enter);

    // assert
    assert.match(list, /⊘ Installed app\. Installed as a dependency: kit\. See Messages\./u);
    assert.doesNotMatch(list, /i install/u);
    assert.match(message, /\n❯ Open plugin\nRetry\n/u);
    assert.deepStrictEqual(
      changes(view).map(({ plugin: name }) => name),
      ["app", "kit"],
    );
  });

  for (const { title, refresh } of [
    { title: "fails", refresh: () => Promise.reject(new Error("private")) },
    {
      title: "breaks off",
      refresh: () => {
        throw new Error("private");
      },
    },
    { title: "never ends", refresh: () => delayedCommand<MarketplaceEntry[]>().promise },
  ]) {
    test(
      "PBL-05: a closed browser keeps its result when the read of the lists " + title,
      async (t) => {
        // arrange
        t.mock.timers.enable({ apis: ["setTimeout"] });
        const go = delayedCommand();
        const view = setup([three], {
          refresh,
          perform: (selection) => (selection.action === "info" ? answer(selection) : go.promise),
        });
        await view.press(...toThree, closeInput);
        go.resolve(outcome({ outcome: { kind: "installed" } }));
        await setImmediate();

        // act
        t.mock.timers.tick(2000);
        await view.browser.settle();

        // assert
        assert.deepStrictEqual(
          linesOf(view).map(([first]) => first),
          ["Installed app. Not started: kit, lib."],
        );
      },
    );
  }

  test("PBL-05: a batch goes on when a browser above it closes, whose Cancel stops it", async () => {
    // arrange
    const { view, finish, ran } = heldBatch([three], [names("lib")]);
    await view.press(...toThree);
    const open = () => setup([three], { session: view.session, perform: answer });

    // act
    await open().press(closeInput);
    await finish();
    const running = await open().press(down);
    await open().press(cancelKey);
    await finish();

    // assert
    assert.match(running, /\nInstalling kit@tools: 1 of 3 done {3}Cancel \^X\n/u);
    assert.deepStrictEqual(ran(), ["app", "kit"]);
    assert.deepStrictEqual(
      linesOf(view).map(([line]) => line),
      ["Installed 2 plugins. Not started: lib."],
    );
  });

  for (const { title, isRead, leave } of [
    { title: "", isRead: true, leave: [] },
    { title: ", also when the refresh fails", isRead: false, leave: [escape] },
  ]) {
    test("TUI-S45: an install into Project ends the check of a User plugin" + title, async () => {
      // arrange
      const markets = [market([plugin({ name: "app", scope: "user" })], { scope: "user" })];
      const view = installer(markets, isRead ? markets : undefined);
      await view.press(" ");
      const checked = hintOf(view);

      // act
      const page = await view.press(enter, enter, home, left, end, enter);
      await view.press(...leave);
      const list = boxes(view);
      const hint = hintOf(view);
      await view.press(" ");

      // assert
      assert.match(checked, /i install 1/u);
      assert.match(page, /✓ Installed app\./u);
      assert.deepStrictEqual(list, ["❯ [ ] ○ app (available)  @tools  [user]"]);
      assert.doesNotMatch(hint, /i install/u);
      assert.match(hintOf(view), /i install 1/u);
    });
  }

  test("TUI-S45: a plugin that is checked again for the other scope survives a refresh", async () => {
    // arrange
    const inUser = market([plugin({ name: "app", scope: "user" })], { scope: "user" });
    const held = market([installed({ name: "app" }), installed({ name: "old" })]);
    const view = installer([inUser, held], [inUser, held]);

    // act
    await view.press(right, right, down, enter, enter, " ", escape, escape);
    await view.press(left, down, " ");

    // assert
    assert.equal(changes(view).length, 1);
    await view.press(right, down, enter, enter);
    assert.match(hintOf(view), /Space deselect · i install 1/u);
  });

  test("PBN-05: the marker goes to the next plugin that stayed, else to the last one", async () => {
    // arrange
    const view = installer([names("a", "b", "c", "d")], [names("a", "d")]);
    const last = installer([names("a", "b", "c", "d")], [names("a", "b")]);

    // act
    await view.press(down, " ", down, " ", up, "i", enter);
    await last.press(end, " ", up, " ", "i", enter);

    // assert
    assert.match(focusedRow(view.screen()) ?? "", /○ d /u);
    assert.match(focusedRow(last.screen()) ?? "", /○ b /u);
  });

  test("TUI-S45: a second browser starts without a check and leaves those of the first", async () => {
    // arrange
    const below = setup([names("app", "kit")], { perform: answer });
    await below.press(" ");
    const upper = setup([names("app", "kit", "old")], {
      session: below.session,
      refresh: () => Promise.resolve([names("kit")]),
      perform: (selection) =>
        selection.action === "info" ? answer(selection) : Promise.resolve(reply(selection)),
    });
    const fresh = boxes(upper);

    // act
    await upper.press(end, enter, enter, enter);

    // assert
    assert.ok(
      fresh.every((row) => row.includes("[ ]")),
      fresh.join("\n"),
    );
    assert.match(upper.screen(), /✓ Installed old\./u);
    assert.match(hintOf(below), /i install 1/u);
  });

  test("TUI-S45: an install in the upper browser ends the check in the lower one", async () => {
    // arrange
    const below = setup([names("app", "kit")], { perform: answer });
    await below.press(" ", down, " ");
    const upper = setup([names("app")], {
      session: below.session,
      refresh: () => Promise.resolve([names("kit")]),
      perform: (selection) =>
        selection.action === "info" ? answer(selection) : Promise.resolve(reply(selection)),
    });

    // act
    await upper.press(enter, enter, enter);

    // assert
    assert.deepStrictEqual(boxes(below), [
      "  [ ] ○ app (available)  @tools  [project]",
      "❯ [x] ○ kit (available)  @tools  [project]",
    ]);
  });

  test("TUI-S53: an open form counts again when an upper browser installed one of its plugins", async () => {
    // arrange
    const below = setup([names("app", "kit", "lib")], { perform: answer });
    const form = await below.press(" ", down, " ", down, " ", "i");
    const upper = setup([names("app", "kit", "lib")], {
      session: below.session,
      refresh: () => Promise.resolve([names("kit", "lib")]),
      perform: (selection) =>
        selection.action === "info" ? answer(selection) : Promise.resolve(reply(selection)),
    });

    // act
    await upper.press(enter, enter, enter);

    // assert
    assert.equal(focusedRow(form), "❯ Install 3 plugins");
    assert.equal(focusedRow(below.screen()), "❯ Install 2 plugins");
    assert.match(below.screen(), /‹ Install · 2 plugins\n/u);
  });

  describe("Selected plugins", () => {
    const toList = ["i", end, up, enter];
    const times = (count: number, key: string) => Array.from({ length: count }, () => key);
    const checkAll = (count: number) =>
      Array.from({ length: count }, (_, i) => (i ? [down, " "] : [" "])).flat();
    const isInstall = ({ action }: Performed) => action === "install";

    /**
     * A browser that gets new lists with every call of `change`: a browser above it
     * installs another plugin and closes, so the pages of the lower one stay open.
     */
    function changing(markets: MarketplaceEntry[], ...lists: MarketplaceEntry[][]) {
      let current = markets;
      const view = setup(markets, { perform: answer, refresh: () => Promise.resolve(current) });
      const change = async () => {
        current = lists.shift()!;
        const go = delayedCommand();
        const upper = setup([names("zed")], {
          session: view.session,
          perform: (selection) => (isInstall(selection) ? go.promise : answer(selection)),
        });
        await upper.press(enter, enter, enter, "\x03");
        go.resolve(outcome());
        await setImmediate();
        await setImmediate();
        return view.screen();
      };

      return { view, change };
    }

    test("PBL-05: removing a project offer keeps the marker and clears Partial", async () => {
      // arrange
      const other = market([plugin({ name: "app", marketplace: "extras", scope: "user" })], {
        name: "extras",
        scope: "user",
      });
      const view = setup([names("app"), other], { perform: answer });
      await view.press(...checkAll(2), "i", end, up, up, " ", down, enter);

      // act
      const after = await view.press(" ");
      const form = await view.press(escape);

      // assert
      assert.equal(focusedRow(after), "❯ ○ app@extras");
      assert.equal(focusedRow(form), "❯ Selected plugins (1)");
      assert.match(form, /○ app@extras\nStatus: available/u);
      assert.match(form, /\[ \] Partial /u);
      assert.deepStrictEqual(
        view.calls.map(({ action }) => action),
        ["info"],
      );
    });

    test("PBL-05: removing the last row returns to the list without submitting", async () => {
      // arrange
      const view = setup([names("app", "kit")]);
      view.terminal.columns = 60;
      view.terminal.rows = 20;
      await view.press(...checkAll(2), ...toList);
      click(view, "kit@tools");

      // act
      const before = await view.press("\x1b[32;1:3u");
      const one = await view.press(" ");
      const empty = await view.press(" ", "\x1b[13;1:3u");

      // assert
      assert.equal(focusedRow(before), "❯ ○ kit@tools");
      assert.match(before, /Space deselect · Enter details/u);
      assert.equal(focusedRow(one), "❯ ○ app@tools");
      assert.equal(focusedRow(empty), "❯ ○ kit  @tools  [project]");
      assert.doesNotMatch(empty, /i install/u);
      assert.deepStrictEqual(view.calls, []);
    });

    test("PBL-05: one plugin has the row and the list too", async () => {
      // arrange
      const view = setup([names("app", "lib")], { perform: answer });

      // act
      const form = await view.press(" ", "i");
      const list = await view.press(up, enter);

      // assert
      assert.match(form, /\nSelected plugins \(1\)\n❯ Install 1 plugin\n/u);
      assert.deepStrictEqual(list.split("\n").slice(3), [
        "‹ Selected plugins",
        "❯ ○ app@tools",
        "Code formatter",
        "1\u20131 of 1",
        "↑ ↓ navigate · Space deselect · Enter details",
        "Esc back · ? help",
      ]);
    });

    test("PBL-05: the list and its pages show what the scope of the form offers", async () => {
      // arrange
      const inUser = { scope: "user", version: "2.0.0", status: "partially-available" } as const;
      const view = setup(
        [
          names("app", "kit"),
          market([plugin({ name: "app", ...inUser }), plugin({ name: "kit", scope: "user" })], {
            scope: "user",
          }),
        ],
        { perform: answer },
      );
      const inspected = () => view.calls.at(-1)?.scope;
      await view.press(" ", down, down, " ", "i");

      // act
      const user = await view.press(end, up, enter);
      await view.press(enter);
      const opened = [inspected()];
      await view.press(escape, escape, home, left);
      const project = await view.press(end, up, enter);
      await view.press(enter);
      opened.push(inspected());

      // assert
      assert.deepStrictEqual(
        [user, project].map((screen) => focusedRow(screen)),
        ["❯ ⊖ app@tools", "❯ ○ app@tools"],
      );
      assert.deepStrictEqual(opened, ["user", "project"]);
    });

    test("PBL-05: the list keeps a plugin that the scope of the form does not have", async () => {
      // arrange
      const view = setup(
        [names("app"), market([plugin({ name: "kit", scope: "user" })], { scope: "user" })],
        { perform: answer },
      );
      await view.press(" ", down, " ", "i", home, right);

      // act
      const list = await view.press(end, up, enter);

      // assert
      assert.match(list, /❯ ○ app@tools\n[\s\S]*○ kit@tools\n/u);
    });

    test("PBL-05: the list has the order in which the plugins install", async () => {
      // arrange
      const other = market([plugin({ name: "app", marketplace: "extras", scope: "user" })], {
        name: "extras",
        scope: "user",
      });
      const view = installer([names("lint", "App", "kit"), other]);
      await view.press(...checkAll(4), ...toList);

      // act
      const list = view.screen();
      await view.press(escape, end, enter);

      // assert
      const shown = [...list.matchAll(/○ (\S+)@/gu)].map(([, name]) => name);
      assert.equal(shown.length, 4);
      assert.deepStrictEqual(
        changes(view).map(({ plugin: name }) => name),
        shown,
      );
    });

    for (const { rows, ranges } of [
      { rows: 24, ranges: ["1\u20137 of 12", "6\u201312 of 12"] },
      { rows: 20, ranges: ["1\u20136 of 12", "7\u201312 of 12"] },
    ]) {
      test(`PBL-05: twelve plugins scroll by whole entries at ${rows} rows`, async () => {
        // arrange
        const all = Array.from({ length: 12 }, (_, i) => "lib-" + String(i + 1).padStart(2, "0"));
        const view = setup([names(...all)]);
        view.terminal.rows = rows;

        // act
        const first = await view.press(...checkAll(12), ...toList);
        const last = await view.press(end);

        // assert
        assert.deepStrictEqual([rangeOf(first), rangeOf(last)], ranges);
        assert.match(last, /\n❯ ○ lib-12@tools /u);
        for (const screen of [first, last]) {
          assert.equal(
            screen.match(/○ lib/gu)?.length,
            screen.match(/Code formatter/gu)?.length,
            screen,
          );
        }
      });
    }

    test("PBL-05: a description is no row of the list, and a click on it marks its plugin", async () => {
      // arrange
      const view = setup(
        [
          market([
            plugin({ name: "app", description: undefined }),
            plugin({ name: "kit", description: "❯ ○ lint@tools " + "words ".repeat(60) }),
            plugin({ name: "lint", description: undefined }),
          ]),
        ],
        { perform: answer },
      );
      await view.press(...checkAll(3), ...toList);
      const lines = frameOf(view);
      const text = lines.findIndex(
        (line) => line.startsWith("      ") && line.includes("❯ ○ lint@tools"),
      );

      // act
      const first = clickAt(view, { x: 8, y: text });
      const second = clickAt(view, { x: 8, y: text + 1 });
      await setImmediate();

      // assert
      assert.ok(lines[text - 1]?.startsWith("    ○ kit@tools"), lines.join("\n"));
      assert.match(lines[text + 1] ?? "", /^ {6}\S.*…/u);
      assert.ok(lines[text + 2]?.startsWith("    ○ lint@tools"), lines.join("\n"));
      assert.equal(focusedRow(first), "❯ ○ kit@tools");
      assert.match(second, /Working/u);
      assert.match(view.screen(), /‹ kit\n/u);
    });

    for (const { title, route, back } of [
      { title: "the page of a plugin", route: [enter], back: 1 },
      { title: "its Info", route: [enter, end, enter], back: 2 },
      { title: "its own form", route: [enter, enter, home, right], back: 2 },
    ]) {
      test("PBL-05: the form is as before after " + title, async () => {
        // arrange
        const view = setup([...inBoth("app", "kit"), numbered(9)], { perform: answer });
        view.terminal.rows = 20;
        await view.press(...times(11, down), " ", ...times(8, up), " ", "i");
        const form = await view.press(home, left, down, right, down, " ", down);
        const list = await view.press(enter, down);

        // act
        const opened = await view.press(...route);
        const listAgain = await view.press(...times(back, escape));
        const formAgain = await view.press(escape);

        // assert
        assert.notEqual(opened, list);
        assert.equal(listAgain, list);
        assert.equal(formAgain, form);
        assert.match(form, /\(x\) Project[\s\S]*\(x\) Local[\s\S]*\[x\] Partial/u);
        assert.equal(focusedRow(form), "❯ Selected plugins (2)");
      });
    }

    test("PBL-05: Space removes the marked plugin and focuses its successor", async () => {
      // arrange
      const view = setup([names("app", "kit", "lint")]);
      await view.press(...checkAll(3), ...toList, down);

      // act
      const after = await view.press(" ");
      const form = await view.press(escape);

      // assert
      assert.equal(focusedRow(after), "❯ ○ lint@tools");
      assert.doesNotMatch(after, /kit@tools/u);
      assert.equal(focusedRow(form), "❯ Selected plugins (2)");
      assert.deepStrictEqual(view.calls, []);
    });

    for (const { title, route, back } of [
      { title: "the form", route: ["i"], back: [] },
      { title: "the list", route: [...toList, down], back: [escape] },
      { title: "the page of a plugin", route: [...toList, enter], back: [escape, escape] },
    ]) {
      test("PBL-05: a refresh leaves two of three plugins under " + title, async () => {
        // arrange
        const { view, change } = changing([names("app", "kit", "lint")], [names("app", "kit")]);
        await view.press(...checkAll(3), ...route);

        // act
        const shown = await change();
        const form = await view.press(...back);

        // assert
        assert.match(shown, /✓ Installed zed\./u);
        assert.match(form, /‹ Install · 2 plugins\n[\s\S]*Selected plugins \(2\)\n/u);
        assert.match(form, /Install 2 plugins\n/u);
        assert.equal(
          focusedRow(form),
          back.length ? "❯ Selected plugins (2)" : "❯ Install 2 plugins",
        );
      });

      test("PBL-05: a refresh leaves one of two plugins under " + title, async () => {
        // arrange
        const { view, change } = changing([names("app", "kit")], [names("app")]);
        await view.press(...checkAll(2), ...route);

        // act
        await change();
        const form = await view.press(...back);

        // assert
        assert.match(form, /‹ Install · 1 plugin\n○ app@tools\nStatus: available/u);
        assert.equal(
          focusedRow(form),
          back.length ? "❯ Selected plugins (1)" : "❯ Install 1 plugin",
        );
      });

      test("PBL-05: a refresh leaves no plugin under " + title, async () => {
        // arrange
        const { view, change } = changing([names("app", "kit")], [names("lib")]);
        await view.press(...checkAll(2), ...route);

        // act
        const shown = await change();
        const isOnPage = back.length === 2;
        const list = await view.press(...(isOnPage ? [escape] : []));

        // assert
        assert.match(shown, isOnPage ? /‹ app\n/u : /○ lib/u);
        assert.match(shown, /✓ Installed zed\./u);
        assert.deepStrictEqual(boxes(view), ["❯ [ ] ○ lib (available)  @tools  [project]"]);
        assert.match(list, /1\u20131 of 1/u);
        await view.press(escape);
        assert.equal(view.exits(), 1);
      });
    }

    test("TUI-S66: a scope that is not permitted for a while comes back as chosen", async () => {
      // arrange
      const [project, user] = inBoth("app", "kit");
      const both = [project!, user!];
      const { view, change } = changing(both, [project!], both);
      const before = await view.press(" ", down, down, " ", "i");

      // act
      const without = await change();
      const again = await change();

      // assert
      assert.match(before, /\( \) Project \(this repository\) {2}\(x\) User/u);
      assert.match(without, /Scope: Project \(this repository\)\n/u);
      assert.match(again, /\( \) Project \(this repository\) {2}\(x\) User/u);
    });

    for (const { title, plugins, route } of [
      { title: "several plugins", plugins: ["app", "kit"], route: [" ", down, down, " ", "i"] },
      { title: "one checked plugin", plugins: ["app"], route: [" ", "i"] },
      { title: "a plugin from its own form", plugins: ["app"], route: [down, enter, enter] },
    ]) {
      test("TUI-S66: installs " + title + " into Project when User lost it", async () => {
        // arrange
        const [project, user] = inBoth(...plugins);
        const { view, change } = changing([project!, user!], [project!]);
        const before = await view.press(...route);

        // act
        const form = await change();
        await view.press(end, enter);

        // assert
        assert.match(before, /\(x\) User \(all projects\)/u);
        assert.match(form, /Scope: Project \(this repository\)\n/u);
        assert.deepStrictEqual(
          view.calls.filter(isInstall).map(({ plugin: name, scope }) => [name, scope]),
          plugins.map((name) => [name, "project"]),
        );
      });
    }

    test("TUI-S66: a form without any source runs nothing and says why", async () => {
      // arrange
      const { view, change } = changing([names("app")], [market([], { name: "other" })]);
      await view.press(enter, enter);

      // act
      const form = await change();
      const refused = await view.press(end, enter);

      // assert
      assert.match(form, /‹ Install · app\n/u);
      assert.match(refused, /⊘ The marketplace changed\. Check the offer again\./u);
      assert.deepStrictEqual(view.calls.filter(isInstall), []);
    });
  });

  describe("one plugin", () => {
    test("PBL-01: shows its offer above the choices and installs it", async () => {
      // arrange
      const view = installer([names("app", "lib")], [names("lib")]);

      // act
      const form = await view.press(" ", "i");
      const page = await view.press(enter);

      // assert
      assert.match(form, /‹ Install · 1 plugin\n○ app@tools\nStatus: available/u);
      assert.equal(focusedRow(form), "❯ Install 1 plugin");
      assert.deepStrictEqual(
        changes(view).map(({ plugin: name, local }) => [name, local]),
        [["app", false]],
      );
      assert.match(page, /✓ Installed app\.\n/u);
      assert.deepStrictEqual(boxes(view), ["❯ [ ] ○ lib (available)  @tools  [project]"]);
    });

    test("TUI-S82: a scope change reads the other offer, and the result names the scope", async () => {
      // arrange
      const view = installer(inBoth("app"), inBoth("app"));

      // act
      await view.press(" ", "i", home);
      const form = await view.press(left);
      const page = await view.press(end, enter);

      // assert
      assert.equal(
        focusedRow(form),
        "❯ Scope: (x) Project (this repository)  ( ) User (all projects)",
      );
      assert.match(page, /✓ Installed app in Project scope\.\n/u);
      assert.deepStrictEqual(
        changes(view).map(({ scope }) => scope),
        ["project"],
      );
    });

    test("PBL-05: a failure shows the list with the plugin still checked", async () => {
      // arrange
      const failed = outcome({
        success: false,
        reload: false,
        outcome: { kind: "failed" },
        failure: { reason: "lock held", causes: [] },
      });
      const view = installer([names("app")], [names("app")], () => Promise.resolve(failed));

      // act
      const page = await view.press(" ", "i", enter);

      // assert
      assert.match(
        page,
        /⌕ Search plugins…\n[\s\S]*⊘ Install failed for app: lock held\. See Messages\.\n/u,
      );
      assert.deepStrictEqual(boxes(view), ["❯ [x] ○ app (available)  @tools  [project]"]);
      assert.match(hintOf(view), /i install 1 ·/u);
    });

    test("PBL-03: without Partial it runs nothing and stays in the form", async () => {
      // arrange
      const some = plugin({ status: "partially-available" });
      const info = { ...outcome().info!, status: "partially-available" as const };
      const view = setup([market([some])], { perform: () => Promise.resolve(outcome({ info })) });

      // act
      const form = await view.press(" ", "i");
      const refused = await view.press(end, enter);

      // assert
      assert.equal(focusedRow(form), "❯ Configuration: (x) Base  ( ) Local");
      assert.match(refused, /‹ Install · 1 plugin\n[\s\S]*⊘ fmt needs Partial\./u);
      assert.deepStrictEqual(actionsOf(view), ["info"]);
    });
  });
});

describe("Update now", () => {
  const newer = { kind: "updated", from: "1.0.0", to: "2.0.0" } as const;
  function updater(entry: PluginEntry, result: BrowserResult) {
    return setup([market([entry])], {
      perform: (selection) =>
        selection.action === "info" ? answer(selection) : Promise.resolve(result),
    });
  }

  test("PBL-07: its form has the options of the command, with the marker on Update", async () => {
    // arrange
    const view = updater(installed({ layer: "both" }), outcome());

    // act
    const form = await view.press(right, enter, down, enter);

    // assert
    assert.match(
      form,
      /‹ Update · fmt\nScope: Project .*\nConfiguration: \(x\) Base {2}\( \) Local\n\[ \] Partial .*\nInfo\n❯ Update\n/u,
    );
  });

  test("PBL-07: Info on the form shows the plugin, and Escape goes back to Info", async () => {
    // arrange
    const view = updater(installed(), outcome());

    // act
    const info = await view.press(right, enter, down, enter, up, enter);
    const form = await view.press(escape);

    // assert
    assert.match(info, /‹ Info\n● fmt@tools/u);
    assert.match(form, /‹ Update · fmt\n/u);
    assert.equal(focusedRow(form), "❯ Info");
  });

  test("PBL-07: it changes the file that declares the plugin, with the chosen options", async () => {
    // arrange
    const view = updater(installed({ layer: "local" }), outcome({ change: newer }));

    // act
    const page = await view.press(right, enter, down, enter, home, " ", end, enter);

    // assert
    const updates = view.calls.filter(({ action }) => action === "update");
    assert.deepStrictEqual(updates, [
      {
        action: "update",
        plugin: "fmt",
        marketplace: "tools",
        scope: "project",
        local: true,
        partial: true,
      },
    ]);
    assert.equal(focusedRow(page), "❯ Update now");
    assert.match(page, /‹ fmt\n[\s\S]*\n✓ Updated fmt: 1\.0\.0 → 2\.0\.0\.\nChanges applied\./u);
  });

  test("PBL-07: the result names the scope of a twin before the versions", async () => {
    // arrange
    const twins = [
      market([installed()]),
      market([installed({ scope: "user" })], { scope: "user" }),
    ];
    const view = setup(twins, {
      perform: (selection) =>
        selection.action === "info"
          ? answer(selection)
          : Promise.resolve(outcome({ change: newer })),
    });

    // act
    const page = await view.press(right, enter, down, enter, enter);

    // assert
    assert.match(page, /\n✓ Updated fmt in Project scope: 1\.0\.0 → 2\.0\.0\.\n/u);
  });

  test("PBL-07: a plugin that is up to date asks for no reload", async () => {
    // arrange
    const text = "fmt is already up to date.";
    const current = { kind: "current" } as const;
    const view = updater(
      installed(),
      outcome({ success: false, unchanged: true, reload: false, change: current, text }),
    );

    // act
    const page = await view.press(right, enter, down, enter, enter);

    // assert
    assert.ok(page.includes("\n✓ " + text + "\n"), page);
    assert.equal(focusedRow(page), "❯ Update now");
    assert.doesNotMatch(page, /Reload now/u);
  });

  type Offer = Partial<Pick<PluginInfoRow, "status" | "version" | "reasons">>;
  /** What a read of the installed plugin gives, with the offer of its marketplace. */
  function read(offer?: Offer): BrowserResult {
    const facts = {
      name: "fmt",
      status: "installed",
      version: "1.0.0",
      componentsResolved: true,
      components: {},
    } as const;
    const offered = offer && ({ ...facts, status: "available", ...offer } as PluginInfoRow);
    return outcome({ info: facts, offer: offered });
  }

  const newest = { version: "2.0.0" } as const;
  const newestInPart = { ...newest, status: "partially-available" } as const;
  const partialRow = "[ ] Partial (omit unsupported components)";
  for (const { title, entry, offer, line, marked } of [
    {
      title: "on Update for a newer version",
      entry: installed({ status: "upgradable" }),
      offer: newest,
      line: "Update available: 1.0.0 → 2.0.0",
      marked: "❯ Update",
    },
    {
      title: "on Partial, below the configuration, when the offer leaves parts out",
      entry: installed({ status: "partially-upgradable", layer: "both" }),
      offer: newestInPart,
      line: "Update available: 1.0.0 → 2.0.0",
      marked: "❯ " + partialRow,
    },
    {
      title: "on Partial for a plugin that lacks the same parts already",
      entry: installed({ status: "partially-installed" }),
      offer: { ...newestInPart, version: "1.0.0" },
      line: "Installed and offered: 1.0.0",
      marked: "❯ " + partialRow,
    },
    {
      title: "on Update without an offer",
      entry: installed(),
      offer: undefined,
      line: "Installed: 1.0.0. The offered version is not known here.",
      marked: "❯ Update",
    },
  ]) {
    test("PBL-07: the form opens " + title, async () => {
      // arrange
      const checks: unknown[] = [];
      const view = setup([market([entry])], {
        perform(_selection, check) {
          checks.push(check);
          return Promise.resolve(read(offer));
        },
      });

      // act
      const form = await view.press(right, enter, down, enter);

      // assert
      assert.ok(form.includes("‹ Update · fmt\n" + line + "\nScope: Project"), form);
      assert.equal(focusedRow(form), marked);
      assert.deepStrictEqual(checks.at(-1), { kind: "update" });
    });
  }

  for (const status of ["upgradable", "partially-upgradable", "partially-installed"] as const) {
    test(
      "PBL-07: the page of a plugin that is " + status + " reads its offer for Info",
      async () => {
        // arrange
        const view = setup([market([installed({ status })])], {
          perform: (_selection, check) => Promise.resolve(read(check && newest)),
        });

        // act
        const info = await view.press(right, enter, end, enter);

        // assert
        assert.match(info, /‹ Info\n[\s\S]*\nUpdate available: 1\.0\.0 → 2\.0\.0\n/u);
      },
    );
  }

  for (const [title, failed] of [
    ["ends without an answer", () => Promise.reject(new Error("broken"))],
    [
      "fails",
      () =>
        Promise.resolve(
          outcome({ info: { name: "fmt", status: "failed", componentsResolved: false } }),
        ),
    ],
  ] as const) {
    test("PBL-07: the form opens on Update when the read " + title, async () => {
      // arrange
      let answered = () => Promise.resolve(read(newestInPart));
      const view = setup([market([installed({ status: "partially-upgradable" })])], {
        perform: () => answered(),
      });
      await view.press(right, enter, down);
      answered = failed;

      // act
      const form = await view.press(enter);

      // assert
      assert.match(form, /‹ Update · fmt\nInstalled: 1\.0\.0\. The offered version is not known/u);
      assert.equal(focusedRow(form), "❯ Update");
    });
  }

  test("PBL-07: Escape during a slow read goes back, and the late answer opens nothing", async () => {
    // arrange
    const slow = delayedCommand();
    let answered = Promise.resolve(read());
    const view = setup([market([installed()])], { perform: () => answered });
    const page = await view.press(right, enter, down);
    answered = slow.promise;
    await view.press(enter);

    // act
    const left = await view.press(escape);
    slow.resolve(read(newest));
    await setImmediate();

    // assert
    assert.equal(left, page);
    assert.equal(view.screen(), page);
  });

  test("PBL-07: a long version leaves every choice of the form on the screen", async () => {
    // arrange
    const view = setup([market([installed({ status: "upgradable" })])], {
      perform: () => Promise.resolve(read({ version: "2." + "0".repeat(1000) })),
    });
    Object.assign(view.terminal, { columns: 60, rows: 20 });

    // act
    const form = await view.press(right, enter, down, enter);

    // assert
    assert.match(form, /\nUpdate available: 1\.0\.0 →\n2\.0+\n/u);
    assert.match(form, /\n\[ \] Partial .*\nInfo\n❯ Update\n/u);
  });

  test("PBL-07: a missing consent keeps the form, its choices and the marker, with the new offer", async () => {
    // arrange
    let offer: Offer = newest;
    const text = "fmt needs Partial. Info lists what it omits.";
    const refused = { change: { kind: "needs-partial" }, success: false, reload: false } as const;
    const entry = installed({ status: "upgradable", layer: "both" });
    const view = setup([market([entry])], {
      perform({ action }) {
        if (action === "info") {
          return Promise.resolve(read(offer));
        }

        offer = { ...newestInPart, version: "3.0.0" };
        return Promise.resolve(outcome({ ...refused, text }));
      },
    });
    await view.press(right, enter, down, enter, home, " ");

    // act
    const form = await view.press(end, enter);
    const info = await view.press(up, enter);

    // assert
    assert.match(
      form,
      /‹ Update · fmt\nUpdate available: 1\.0\.0 → 3\.0\.0\n.*\nConfiguration: \( \) Base {2}\(x\) Local\n/u,
    );
    assert.equal(focusedRow(form), "❯ Update");
    assert.ok(form.includes("\n⊘ " + text), form);
    assert.doesNotMatch(form, /Reload now/u);
    assert.match(info, /\nUpdate available: 1\.0\.0 → 3\.0\.0\n/u);
  });

  const unshown = {
    change: { kind: "offer-changed" },
    text: "The offer changed. Check it again.",
    success: false,
    reload: false,
  } as const;
  const changedText = "\n⊘ The offer changed. Check it again.";

  for (const [title, offer, shownOffer] of [
    ["the offer of its form", newestInPart, { row: read(newestInPart).offer }],
    ["no offer when its form had none", undefined, {}],
    [
      "the offer of its form under the installed version",
      { ...newestInPart, version: "1.0.0" },
      { row: read({ ...newestInPart, version: "1.0.0" }).offer },
    ],
    ["no offer when Info shows no omission of it", { ...newest, status: "unavailable" }, {}],
  ] as const) {
    test("PBL-07: the command gets " + title, async () => {
      // arrange
      const checks: unknown[] = [];
      const view = setup([market([installed()])], {
        perform({ action }, check) {
          checks.push([action, check]);
          return Promise.resolve(
            action === "info" ? read(offer) : outcome({ change: newer, info: undefined }),
          );
        },
      });
      await view.press(right, enter, down, enter);

      // act
      await view.press(end, enter);

      // assert
      const updates = checks.filter((entry) => (entry as unknown[])[0] === "update");
      assert.deepStrictEqual(updates, [["update", { kind: "update", shownOffer }]]);
    });
  }

  /** The lists as another Pi or the failed update left them. */
  for (const { title, after, expected } of [
    {
      title: "a plugin that another Pi removed goes back to the list",
      after: [plugin()],
      expected: /\n❯ [\s\S]*\n⊘ Update failed for fmt: not installed\.\n/u,
    },
    {
      title: "a failure that changed the record shows the version on the disk",
      after: [installed({ version: "2.0.0" })],
      expected:
        /‹ fmt\n[\s\S]*\nVersion: +2\.0\.0\n[\s\S]*\n⊘ Update failed for fmt: not installed\. See Messages\.\n/u,
    },
  ]) {
    test("PBL-07: " + title, async () => {
      // arrange
      const failure = { reason: "not installed", causes: [] };
      const view = setup([market([installed(), installed({ name: "other" })])], {
        perform: ({ action }) =>
          Promise.resolve(
            action === "info" ? read() : outcome({ success: false, reload: false, failure }),
          ),
        refresh: () => Promise.resolve([market([...after, installed({ name: "other" })])]),
      });

      // act
      const page = await view.press(right, enter, down, enter, enter);

      // assert
      assert.match(page, expected);
      assert.doesNotMatch(page, /Reload now|‹ Update/u);
    });
  }

  /** Runs commands that end with `result`. The first one is an update that is declined. */
  function answerer(next: () => Promise<BrowserResult>) {
    let answered = () => Promise.resolve(read(newestInPart));
    const actions: string[] = [];
    const lists = [market([installed({ status: "partially-upgradable", layer: "both" })])];
    const held = delayedCommand<undefined>();
    const state = { next, held, lists, result: outcome({ ...unshown, info: undefined }) };
    const view = setup(lists, {
      async perform({ action }) {
        actions.push(action);
        if (action === "info") {
          return answered();
        }

        await state.held.promise;
        answered = () => state.next();
        return state.result;
      },
      refresh: () => Promise.resolve([...state.lists]),
    });
    return { view, actions, state };
  }

  /** Runs an update that the command declines. The offer is `next` from then on. */
  function decliner(next: () => Promise<BrowserResult>) {
    const { view, actions, state } = answerer(next);
    return { view, actions, held: state.held };
  }

  const third = { ...newestInPart, version: "3.0.0" } as const;

  test("PBL-07: another offer ends the consent, keeps the other choices, and stands in the form", async () => {
    // arrange
    const { view, actions, held } = decliner(() => Promise.resolve(read(third)));
    held.resolve(undefined);
    // Local and Partial.
    await view.press(right, enter, down, enter, up, " ", down, " ");
    actions.length = 0;

    // act
    const form = await view.press(end, enter);

    // assert
    assert.match(
      form,
      /‹ Update · fmt\nUpdate available: 1\.0\.0 → 3\.0\.0\n.*\nConfiguration: \( \) Base {2}\(x\) Local\n/u,
    );
    assert.equal(focusedRow(form), "❯ " + partialRow);
    assert.ok(form.includes(changedText), form);
    assert.doesNotMatch(form, /Retry|Reload now/u);
    // One read is enough for the form and for the page behind it.
    assert.deepStrictEqual(actions, ["update", "info"]);
    assert.match(await view.press(escape, end, enter), /\nUpdate available: 1\.0\.0 → 3\.0\.0\n/u);
  });

  test("PBL-07: a failed read after a declined update leaves a form that showed nothing", async () => {
    // arrange
    const { view, held } = decliner(() => Promise.reject(new Error("broken")));
    held.resolve(undefined);
    await view.press(right, enter, down, enter, " ");

    // act
    const form = await view.press(end, enter);

    // assert
    assert.match(form, /‹ Update · fmt\nInstalled: 1\.0\.0\. The offered version is not known/u);
    assert.ok(form.includes("\n" + partialRow), form);
    assert.equal(focusedRow(form), "❯ Update");
    assert.ok(form.includes(changedText), form);
  });

  test("PBL-07: Escape during the read after a declined update leaves the form", async () => {
    // arrange
    const slow = delayedCommand();
    const { view, held } = decliner(() => slow.promise);
    held.resolve(undefined);
    await view.press(right, enter, down, enter, " ", end, enter);

    // act
    const page = await view.press(escape);
    slow.resolve(read(third));
    await setImmediate();

    // assert
    assert.match(page, /‹ fmt\n/u);
    assert.equal(view.screen(), page);
  });

  test("PBL-07: a failed read after a declined update leaves no older offer in an open Info", async () => {
    // arrange
    const { view, held } = decliner(() => Promise.reject(new Error("broken")));
    await view.press(right, enter, down, enter, " ", end, enter, escape, end, enter);
    const before = view.screen();

    // act
    held.resolve(undefined);
    await setImmediate();

    // assert
    assert.match(before, /‹ Info\n[\s\S]*\nUpdate available: 1\.0\.0 → 2\.0\.0\n/u);
    assert.match(view.screen(), /‹ Info\n/u);
    assert.doesNotMatch(view.screen(), /Update available/u);
  });

  /** Declines an update while its page is open, and holds the read that follows. */
  async function heldRead() {
    const slow = delayedCommand();
    const { state, view } = answerer(() => slow.promise);
    await view.press(right, enter, down, enter, " ", end, enter, escape);
    state.held.resolve(undefined);
    await setImmediate();
    return { state, view, slow };
  }

  test("PBL-07: a late read after a declined update leaves what a later operation changed", async () => {
    // arrange
    const { state, view, slow } = await heldRead();
    const off = installed({ status: "disabled", layer: "both", toggleLocal: true });
    state.next = () => Promise.resolve(read(newestInPart));
    state.result = outcome({ info: undefined });
    state.lists = [market([off])];
    const changed = await view.press(up, enter, end, enter);

    // act
    slow.resolve(read(third));
    await setImmediate();

    // assert
    assert.match(changed, /‹ fmt\nStatus: +◍ disabled\n/u);
    assert.equal(view.screen(), changed);
  });

  test("PBL-07: a late read leaves what a newer read of the same plugin found", async () => {
    // arrange
    const { state, view, slow } = await heldRead();
    state.next = () => Promise.resolve(read({ ...third, version: "4.0.0" }));
    const info = await view.press(escape, enter, end, enter);

    // act
    slow.resolve(read(third));
    await setImmediate();

    // assert
    assert.match(info, /\nUpdate available: 1\.0\.0 → 4\.0\.0\n/u);
    assert.equal(view.screen(), info);
  });

  test("PBL-07: no offer that a declined update made old stays when a later read fails too", async () => {
    // arrange
    const { state, view, slow } = await heldRead();
    state.next = () => Promise.reject(new Error("broken"));
    state.result = outcome({ info: undefined });
    state.held = delayedCommand<undefined>();
    await view.press(up, enter, end, enter, escape);
    state.held.resolve(undefined);
    await setImmediate();
    slow.resolve(read(third));
    await setImmediate();

    // act
    const info = await view.press(end, enter);

    // assert
    assert.match(info, /‹ Info\n[\s\S]*\nCode formatter\n/u);
    assert.doesNotMatch(info, /Update available/u);
  });

  test("PBL-07: a declined update leaves the offer on the page of another plugin", async () => {
    // arrange
    const held = delayedCommand<undefined>();
    const status = "partially-upgradable";
    let isBroken = false;
    const view = setup([market([installed({ status }), installed({ status, name: "lint" })])], {
      async perform({ action, plugin: name = "" }) {
        if (action !== "info") {
          await held.promise;
          isBroken = true;
          return outcome({ ...unshown, info: undefined });
        }

        assert.ok(!isBroken);
        const { info, ...rest } = read(newestInPart);
        assert.ok(info);
        return { ...rest, info: { ...info, name } };
      },
    });
    await view.press(right, enter, down, enter, " ", end, enter, escape, escape, down, enter);
    const before = await view.press(end, enter);

    // act
    held.resolve(undefined);
    await setImmediate();

    // assert
    assert.match(before, /‹ Info\n● lint@[\s\S]*\nUpdate available: 1\.0\.0 → 2\.0\.0\n/u);
    assert.match(view.screen(), /‹ Info\n● lint@[\s\S]*\nUpdate available: 1\.0\.0 → 2\.0\.0\n/u);
  });

  test("PBL-07: a form that the user left during its read gives the page the new offer", async () => {
    // arrange
    const slow = delayedCommand();
    const { state, view } = answerer(() => slow.promise);
    state.held.resolve(undefined);
    await view.press(right, enter, down, enter, " ", end, enter, escape);
    state.next = () => Promise.resolve(read(third));

    // act
    slow.resolve(read(third));
    await setImmediate();

    // assert
    const page = view.screen();
    assert.match(page, /‹ fmt\n/u);
    assert.ok(page.includes(changedText), page);
    assert.match(await view.press(end, enter), /\nUpdate available: 1\.0\.0 → 3\.0\.0\n/u);
  });

  for (const status of ["installed", "disabled"] as const) {
    for (const left of ["the command", "the read after it"]) {
      test(`PBL-07: a declined update of a plugin that is ${status} gives its page the offer after an Escape during ${left}`, async () => {
        // arrange
        const held = delayedCommand<undefined>();
        const slow = delayedCommand<undefined>();
        let isDeclined = false;
        const view = setup([market([installed({ status })])], {
          async perform({ action }, check) {
            if (action !== "info") {
              await held.promise;
              isDeclined = true;
              return outcome({ ...unshown, info: undefined });
            }

            if (isDeclined) {
              await slow.promise;
            }

            const current = read({ ...newestInPart, version: "1.0.0", reasons: ["lsp"] });
            return check?.kind === "update" ? current : { ...current, offer: undefined };
          },
        });
        await view.press(right, enter, down, enter, end, enter);
        const early = left === "the command" ? await view.press(escape) : "";

        // act
        held.resolve(undefined);
        await setImmediate();
        const page = early || (await view.press(escape));
        slow.resolve(undefined);
        await setImmediate();

        // assert
        assert.match(page, /‹ fmt\n/u);
        assert.match(await view.press(end, enter), /\nThe offered version leaves out:\n⊘ lsp\n/u);
      });
    }
  }

  test("PBL-07: a declined update opens no form for a user who left it", async () => {
    // arrange
    const { view, held } = decliner(() => Promise.resolve(read(third)));
    await view.press(right, enter, down, enter, " ", end, enter, escape);

    // act
    held.resolve(undefined);
    await setImmediate();

    // assert
    const page = view.screen();
    assert.match(page, /‹ fmt\n/u);
    assert.ok(page.includes(changedText), page);
  });
});

describe("Reinstall", () => {
  const warning = "Without it, the plugin's saved data is deleted.";
  const toForm = toReinstall;
  const reinstalled = { change: { kind: "reinstalled" } } as const;
  function reinstaller(
    entry: PluginEntry,
    result: Partial<BrowserResult> = reinstalled,
    read: typeof answer = answer,
  ) {
    return setup([market([entry])], {
      perform: (selection) =>
        selection.action === "info" ? read(selection) : Promise.resolve(outcome(result)),
    });
  }

  const reinstalls = ({ calls }: View) => calls.filter(({ action }) => action === "reinstall");

  for (const { title, layer, configuration } of [
    { title: "Base", layer: "base", configuration: "Base" },
    { title: "Local", layer: "local", configuration: "Local" },
    { title: "both configurations", layer: "both", configuration: "(x) Base  ( ) Local" },
  ] as const) {
    test("D-RG17-17: the form for " + title + " opens on Keep data, which is off", async () => {
      // arrange
      const view = reinstaller(installed({ layer }));

      // act
      const form = await view.press(...toForm);
      const checked = await view.press(enter);

      // assert
      const rows = ["Configuration: " + configuration, "❯ [ ] Keep data", warning, "Reinstall"];
      assert.match(form, /‹ Reinstall · fmt\nScope: Project \(this repository\)\n/u);
      assert.ok(form.includes("\n" + rows.join("\n") + "\n"), form);
      assert.equal(focusedRow(checked), "❯ [x] Keep data");
      assert.deepStrictEqual(reinstalls(view), []);
    });
  }

  for (const { title, layer, keys, options } of [
    { title: "Base", layer: "base", keys: [end, enter], options: { local: false } },
    { title: "Local", layer: "local", keys: [end, enter], options: { local: true } },
    {
      title: "Local with the data kept",
      layer: "both",
      keys: [" ", up, right, end, enter],
      options: { local: true, keepData: true },
    },
    {
      title: "Base after Keep data was taken back",
      layer: "both",
      keys: [" ", " ", end, enter],
      options: { local: false },
    },
  ] as const) {
    test("D-RG17-17: a reinstall of " + title + " sends what the form shows", async () => {
      // arrange
      const view = reinstaller(installed({ layer }));
      await view.press(...toForm);

      // act
      const page = await view.press(...keys);

      // assert
      const key = { plugin: "fmt", marketplace: "tools", scope: "project" };
      assert.deepStrictEqual(reinstalls(view), [{ action: "reinstall", ...key, ...options }]);
      assert.match(page, /‹ fmt\n[\s\S]*\n✓ Reinstalled fmt\.\nChanges applied\./u);
      assert.equal(focusedRow(page), "❯ Reinstall");
    });
  }

  test("D-RG17-17: a failed reinstall keeps the marker, and its message offers Retry", async () => {
    // arrange
    const failure = { reason: "lock held", causes: [] };
    const view = reinstaller(installed(), { success: false, reload: false, failure });

    // act
    const page = await view.press(...toForm, end, enter);
    const message = await view.press(escape, right, right, right, enter);

    // assert
    assert.equal(focusedRow(page), "❯ Reinstall");
    assert.match(page, /\n⊘ Reinstall failed for fmt: lock held\. See Messages\.\n/u);
    assert.doesNotMatch(page, /Reload now/u);
    assert.match(message, /\n❯ Open plugin\nRetry\nDismiss message\n/u);
  });

  test("ENBL-05: only an enabled plugin has Reinstall on its page", async () => {
    // arrange
    const lists = [market([installed({ status: "disabled" })])];
    const view = setup(lists, { refresh: () => Promise.resolve([market([installed()])]) });

    // act
    const off = await view.press(right, enter);
    const on = await view.press(enter);

    // assert
    assert.match(off, /\n❯ Enable plugin\nUpdate now\nUninstall\nInfo\n/u);
    assert.match(on, /\n❯ Disable plugin\nUpdate now\nReinstall\nUninstall\nInfo\n/u);
  });

  test("D-RG17-17: the form opens also when its read fails", async () => {
    // arrange
    let read = answer;
    const view = reinstaller(installed(), reinstalled, (selection) => read(selection));
    await view.press(right, enter, down, down);
    read = () => Promise.reject(new Error("broken"));

    // act
    const form = await view.press(enter);

    // assert
    assert.match(form, /‹ Reinstall · fmt\n/u);
    assert.equal(focusedRow(form), "❯ [ ] Keep data");
  });

  const omitted = "The offered version leaves parts out: unsupported hooks.";
  const inPart = {
    name: "fmt",
    status: "partially-available",
    version: "2.0.0",
    reasons: ["unsupported hooks"],
    componentsResolved: false,
  } as const satisfies PluginInfoRow;

  for (const [columns, rows] of [
    [60, 20],
    [80, 24],
  ] as const) {
    test(`Reinstall keeps the action visible while omissions scroll at ${columns}×${rows}`, async () => {
      // arrange
      const names = Array.from({ length: 14 }, (_, index) => "ws" + String(index + 1));
      const offer = {
        ...inPart,
        componentsResolved: true,
        components: {
          skills: ["format"],
          mcp: names.map((name) => ({ name: "plugin:fmt:" + name, unsupportedFeature: "ws" })),
        },
        reasons: ["unsupported mcp"],
      } as const satisfies PluginInfoRow;
      const view = setup([market([installed()])], {
        perform: () =>
          Promise.resolve(
            outcome({
              info: {
                name: "fmt",
                status: "installed",
                version: "1.0.0",
                componentsResolved: true,
                components: {},
              },
              offer,
            }),
          ),
      });
      Object.assign(view.terminal, { columns, rows });

      // act
      await view.press(...toForm, end);
      const frames = [view.browser.render(columns)];
      for (const key of [pageDown, pageDown]) {
        view.key(key);
        frames.push(view.browser.render(columns));
      }

      // assert
      const seen = new Set<string>();
      for (const frame of frames) {
        assert.equal(frame.length, rows, frame.join("\n"));
        const text = frame.map((line) => line.trim()).join("\n");
        assert.equal(focusedRow(text), "❯ Reinstall");
        assert.ok(text.includes("[ ] Keep data\n" + warning + "\n❯ Reinstall"), text);
        assert.match(text, /Info \d+\u2013\d+ of \d+/u);
        for (const line of text.split("\n").filter((row) => row.startsWith("⊖"))) {
          seen.add(line);
        }
      }

      assert.deepStrictEqual(
        [...seen],
        names.map((name) => "⊖ MCP server: " + name + " · unsupported \u2014 ws"),
      );
    });
  }

  test("D-RG17-17: the form says below the data what the offered version leaves out", async () => {
    // arrange
    const checks: unknown[] = [];
    const view = setup([market([installed({ layer: "both" })])], {
      async perform(selection, check) {
        checks.push(check);
        return { ...(await answer(selection)), offer: inPart };
      },
    });

    // act
    const form = await view.press(...toForm);

    // assert
    assert.ok(form.includes("\n" + warning + "\n" + omitted + "\nReinstall\n"), form);
    assert.equal(focusedRow(form), "❯ [ ] Keep data");
    assert.deepStrictEqual(checks.at(-1), { kind: "update" });
  });

  test("D-RG17-17: a read that began before the form gives it the offer of now", async () => {
    // arrange
    const go = delayedCommand();
    const late = delayedCommand();
    const checks: unknown[] = [];
    const lists = [market([plugin({ name: "app" }), installed()])];
    let isLate = false;
    const offers: PluginInfoRow[] = [];
    const view = setup(lists, {
      refresh: () => Promise.resolve(lists),
      async perform(selection, check) {
        if (selection.action !== "info") {
          return go.promise;
        }

        checks.push(check);
        return isLate ? late.promise : { ...(await answer(selection)), offer: offers.at(-1) };
      },
    });
    // The page of the plugin is open while the installation of another one ends.
    await view.press(...toInstall, escape, escape, right, enter);
    isLate = true;
    go.resolve(outcome());
    await setImmediate();
    isLate = false;
    const before = await view.press(down, down, enter, enter);
    offers.push(inPart);

    // act
    const info = {
      name: "fmt",
      status: "installed",
      componentsResolved: true,
      components: {},
    } as const;
    late.resolve(outcome({ info }));
    await setImmediate();
    await setImmediate();

    // assert
    const form = view.screen();
    assert.match(before, /‹ Reinstall · fmt\n/u);
    assert.doesNotMatch(before, /leaves parts out/u);
    assert.ok(form.includes("\n" + warning + "\n" + omitted + "\nReinstall\n"), form);
    assert.equal(focusedRow(form), "❯ [x] Keep data");
    assert.deepStrictEqual(checks.slice(-3), [undefined, { kind: "update" }, { kind: "update" }]);
  });

  test("D-RG17-17: the result names the scope of a twin before the versions", async () => {
    // arrange
    const twins = [
      market([installed()]),
      market([installed({ scope: "user" })], { scope: "user" }),
    ];
    const change = { kind: "reinstalled", from: "1.0.0", to: "2.0.0" } as const;
    const view = setup(twins, {
      perform: (selection) =>
        selection.action === "info" ? answer(selection) : Promise.resolve(outcome({ change })),
    });

    // act
    const page = await view.press(...toForm, end, enter);

    // assert
    assert.match(page, /\n✓ Reinstalled fmt in Project scope: 1\.0\.0 → 2\.0\.0\.\n/u);
  });
});

test("PBM-05: two declarations open a choice on Local before changing either file", async () => {
  // arrange
  const view = setup([market([], { layer: "both", autoupdateIn: { local: false } })]);

  // act
  const form = await view.press(...toMarket, end, up, enter);

  // assert
  assert.match(
    form,
    /‹ Enable autoupdate · tools\nScope: Project \(this repository\)\n❯ Configuration: \( \) Base {2}\(x\) Local\nEnable autoupdate/u,
  );
  assert.deepStrictEqual(view.calls, []);
});

test("PBM-05: a click on Base keeps the page verb, and a failure keeps the form", async () => {
  // arrange
  const view = setup([market([], { layer: "both", autoupdateIn: { local: true } })], {
    perform: () => Promise.resolve(outcome({ success: false, reload: false, text: "Busy." })),
  });
  await view.press(...toMarket, end, up, enter);

  // act
  click(view, "Base");
  const after = await view.press(down, enter);

  // assert
  assert.match(after, /Configuration: \(x\) Base {2}\( \) Local\n❯ Disable autoupdate/u);
  assert.deepStrictEqual(view.calls, [
    {
      action: "marketplace noautoupdate",
      marketplace: "tools",
      scope: "project",
      local: false,
      sourceKey: "/tools",
      declarationKey: undefined,
    },
  ]);
});

for (const layer of ["both", "base", undefined] as const) {
  test(
    "PBM-05: a late result finds the marketplace form with " + (layer ?? "no record"),
    async () => {
      // arrange
      const pending = delayedCommand();
      const initial = market([], { layer: "both" });
      const fresh = layer ? [{ ...initial, layer }] : [];
      const view = setup([initial], {
        perform: () => pending.promise,
        refresh: () => Promise.resolve(fresh),
      });
      await view.press(...toMarket, down, enter, end, up, enter);

      // act
      pending.resolve(outcome({ reload: false }));
      await setImmediate();

      // assert
      const title = layer === "both" ? "‹ Enable autoupdate · tools" : "‹ tools [project]";
      assert.ok(view.screen().includes(title), view.screen());
    },
  );
}

for (const reason of [
  "source missing",
  "permission denied",
  "unparseable",
  "invalid manifest",
  "unreadable",
] as const) {
  test("PBM-01: page and Info explain a catalog that is " + reason, async () => {
    // arrange
    const record = market([], {
      source: "a".repeat(95),
      layer: "none",
      pluginCount: undefined,
      unreadable: reason,
    });
    const view = setup([record]);

    // act
    const page = await view.press(...toMarket);
    const info = await view.press(down, enter);

    // assert
    const lines =
      "⊘ Catalog cannot be read: " + reason + ".\nNo configuration declares this marketplace.";
    assert.ok(page.includes("Available:   unknown\nInstalled:   none"), page);
    assert.ok(page.includes(lines), page);
    assert.ok(info.includes("‹ Info"), info);
    assert.ok(info.includes(lines), info);
  });
}

test("PBM-05: the Marketplace actions open a bulk autoupdate form", async () => {
  // arrange
  const view = setup([market()]);

  // act
  const page = await view.press(right, right, actionsKey, down, enter);

  // assert
  assert.match(page, /‹ Autoupdate\n❯ Scope: \(x\) All {2}\( \) Project {2}\( \) User/u);
  assert.match(page, /Enable autoupdate \(1\)/u);
  assert.doesNotMatch(page, /Disable autoupdate/u);
});

test("Retry names and changes only the remaining Local scope", async () => {
  // arrange
  const selection = { action: "marketplace noautoupdate", local: true } as const;
  const message = failedTo(selection, {
    scopes: ["project", "user"],
    commands: ["/claude:plugin marketplace noautoupdate --local"],
  });
  const { view } = failedView(message, [
    market([], { layer: "both", autoupdateIn: { local: false } }),
    market([], { scope: "user", layer: "both", autoupdateIn: { local: true } }),
  ]);

  // act
  const page = await view.press(...toFirstMessage);
  await view.press(enter);

  // assert
  assert.match(
    page,
    /Scope: \[project\] \[user\]\n\/claude:plugin marketplace noautoupdate --local\n/u,
  );
  assert.match(page, /Retry checks all declarations in User scope \(Local\)\.\n❯ Retry/u);
  assert.deepStrictEqual(view.calls, [{ ...selection, scope: "user" }]);
});

test("PBM-05: Retry keeps only User after Project succeeds but history shows both", async () => {
  // arrange
  const text = "Failed in User scope.";
  const retryFlip = { action: "marketplace noautoupdate", scope: "user", local: true } as const;
  const markets = [
    market([], { layer: "both", autoupdateIn: { local: true } }),
    market([], { scope: "user", layer: "both", autoupdateIn: { local: true } }),
  ];
  const view = setup(markets, {
    perform: () =>
      Promise.resolve(
        outcome({
          success: false,
          reload: false,
          text,
          market: { text, causes: [], isError: true, mayRetry: true, retryFlip },
        }),
      ),
  });

  // act
  await view.press(...toFlips, down, enter, end, enter);

  // assert
  const [message] = view.session.messages;
  assert.ok(message);
  assert.deepStrictEqual(message.selection, retryFlip);
  assert.deepStrictEqual(message.scopes, ["project", "user"]);
  assert.deepStrictEqual(message.commands, ["/claude:plugin marketplace noautoupdate --local"]);
});

test("PBM-05: an empty choice explains why neither direction is available", async () => {
  // arrange
  const view = setup([market()]);

  // act
  const user = await view.press(...toFlips, " ", " ");
  const local = await view.press(enter, down, " ");

  // assert
  assert.match(user, /No marketplaces in this scope/u);
  assert.match(local, /No marketplace declarations in Local configuration/u);
  assert.doesNotMatch(local, /Enable autoupdate/u);
});

test("PBM-05: a pending update keeps the scope and configurations fixed until the new count arrives", async () => {
  // arrange
  const go = delayedCommand();
  const view = setup([market()], { perform: () => go.promise });
  view.terminal.columns = 60;
  await view.press(...toMarket, down, enter, escape, actionsKey, down, enter);
  click(view, "User");
  const before = await view.press(down, enter, down, enter);

  // act
  go.resolve(outcome({ reload: false, refreshed: [market([], { autoupdateIn: { base: true } })] }));
  await setImmediate();
  const after = view.screen();

  // assert
  assert.match(before, /Scope: \(x\) All/u);
  assert.match(before, /Configurations: \(x\) All/u);
  assert.match(before, /❯ Enable autoupdate \(1\)/u);
  assert.match(after, /❯ Configurations: \(x\) All/u);
  assert.match(after, /Disable autoupdate \(1\)/u);
  assert.equal(view.calls.length, 1);
});

for (const success of [true, false]) {
  test("PBM-05: a closed browser saves a bulk switch with success " + String(success), async () => {
    // arrange
    const go = delayedCommand();
    const view = setup([market([], { layer: "local" })], { perform: () => go.promise });
    const text = success
      ? "Enabled autoupdate in both scopes."
      : "Enable autoupdate failed in Project scope.";
    const work = await view.press(...toFlips, end, enter);
    await view.press(closeInput);
    const frames = view.frames();

    // act
    go.resolve(outcome({ reload: false, text, success }));
    await setImmediate();

    // assert
    assert.match(
      work,
      /Work continues after close\. See Messages\.\nEnabling autoupdate in both scopes…/u,
    );
    assert.doesNotMatch(work, /Cancel \^X/u);
    assert.equal(view.frames(), frames);
    assert.equal(view.exits(), 1);
    assert.deepStrictEqual(linesOf(view), [[text]]);
    assert.equal(view.session.messages[0]?.isError, !success);
  });
}

for (const [where, keys, row] of [
  ["list", [escape], "❯ tools [project]"],
  ["another page", [escape, down, enter, end, up], "❯ Enable autoupdate"],
  ["another form", [escape, down, enter, end, up, enter], "‹ Enable autoupdate · work"],
  ["another tab", [escape, right], "Messages (1)"],
] as const) {
  test("PBM-05: a late switch leaves the user on " + where, async () => {
    // arrange
    const go = delayedCommand();
    const work = market([], { name: "work", layer: "both" });
    const view = setup([market(), work], { perform: () => go.promise });
    await view.press(...toMarket, end, up, enter, ...keys);
    const text = "Enabled autoupdate for tools.";

    // act
    go.resolve(
      outcome({
        reload: false,
        text,
        refreshed: [market([], { autoupdateIn: { base: true } }), work],
      }),
    );
    await setImmediate();

    // assert
    assert.ok(view.screen().includes(row), view.screen());
    assert.deepStrictEqual(view.session.messages[0]?.lines, [text]);
  });
}

for (const [columns, rows] of [
  [60, 20],
  [60, 24],
  [80, 24],
] as const) {
  for (const count of [6, 7, 8]) {
    test(
      "PBM-06: the marketplace page fits " +
        String(count) +
        " actions at " +
        String(columns) +
        "x" +
        String(rows),
      async () => {
        const source = count === 8 ? "/" + "a".repeat(70) : "/tools";
        const place = market([installed({ fetchable: count > 6 })], { source });
        const view = setup([place]);
        view.terminal.columns = columns;
        view.terminal.rows = rows;
        const page = await view.press(...toMarket);
        const packed = rows === 20 && count === 8;
        assert.equal(
          page.includes("Available: 1 plugin · Installed: fmt · Autoupdate: off"),
          packed,
          page,
        );
        assert.equal(
          page.includes("Available:   1 plugin\nInstalled:   fmt\nAutoupdate:  off"),
          !packed,
          page,
        );
        assert.match(page, /Reinstall plugins\nEnable autoupdate\nRemove marketplace/u);
      },
    );
  }
}

test("An undeclared marketplace explains which plugin keeps its dependency", async () => {
  // arrange
  const reads: string[] = [];
  const tools = market([installed({ isDependency: true })], {
    layer: "none",
    retentionKey: "here",
  });
  const view = setup([tools], {
    previewRemoval: ({ marketplace, scope }) => {
      reads.push(marketplace + " " + scope);
      return Promise.resolve({
        kind: "known",
        sourceKey: "here",
        undeclared: true,
        layerOnly: false,
        declarations: [],
        removed: [],
        kept: [{ key: "fmt@tools", dependency: true, neededBy: ["app@extra"] }],
        held: [],
        unused: [],
      });
    },
  });

  // act
  await view.press(right, right);
  const before = [...reads];
  await view.press(enter);
  const page = view.screen();

  // assert
  assert.deepStrictEqual(before, []);
  assert.match(
    page,
    /No configuration declares this marketplace\.\nKept because app@extra needs fmt@tools\./u,
  );
  assert.doesNotMatch(page, /Enable autoupdate|Disable autoupdate/u);
  assert.deepStrictEqual(reads, ["tools project"]);
});

test("A late dependency read cannot reopen a marketplace after Escape", async () => {
  // arrange
  const pending = delayedCommand<Awaited<ReturnType<PluginBrowserOptions["previewRemoval"]>>>();
  const tools = market([installed()], { layer: "none", retentionKey: "here" });
  const view = setup([tools], { previewRemoval: () => pending.promise });
  const list = await view.press(right, right);

  // act
  const reading = view.key(enter);
  view.key(escape);
  pending.resolve({ kind: "blocked" });
  await setImmediate();

  // assert
  assert.match(reading, /Working…/u);
  assert.equal(view.screen(), list);
});

test("A preview of a replacement marketplace cannot explain the original record", async () => {
  // arrange
  const tools = market([installed()], { layer: "none", retentionKey: "original" });
  const view = setup([tools], {
    previewRemoval: () =>
      Promise.resolve({
        kind: "known",
        sourceKey: "replacement",
        undeclared: true,
        layerOnly: false,
        declarations: [],
        removed: [],
        kept: [{ key: "fmt@tools", dependency: true, neededBy: ["app@extra"] }],
        held: [],
        unused: [],
      }),
  });

  // act
  const page = await view.press(...toMarket);

  // assert
  assert.match(page, /No configuration declares this marketplace\./u);
  assert.doesNotMatch(page, /app@extra/u);
});

function retentionPreview(kept: readonly { key: string; neededBy: readonly string[] }[]) {
  return {
    kind: "known",
    sourceKey: "here",
    undeclared: true,
    layerOnly: false,
    declarations: [],
    removed: [],
    kept: kept.map((member) => ({ ...member, dependency: true as const })),
    held: [],
    unused: [],
  } as const;
}

test("An unreadable dependency names the record that prevented the check", async () => {
  // arrange
  const tools = market([installed()], { layer: "none", retentionKey: "here" });
  const view = setup([tools], {
    previewRemoval: () => Promise.resolve({ kind: "blocked", declarer: "app@extra" }),
  });

  // act
  const page = await view.press(...toMarket);

  // assert
  assert.match(page, /Cannot read the dependencies of app@extra\./u);
  assert.doesNotMatch(page, /Kept because/u);
});

test("An unreadable scope leaves the reason for keeping the marketplace unknown", async () => {
  // arrange
  const tools = market([installed()], { layer: "none", retentionKey: "here" });
  const view = setup([tools], {
    previewRemoval: () => Promise.resolve({ kind: "blocked" }),
  });

  // act
  const page = await view.press(...toMarket);

  // assert
  assert.match(page, /Cannot read the records for this marketplace\./u);
  assert.doesNotMatch(page, /Kept because/u);
});

test("Info shows every dependency without letting a name draw a control", async () => {
  // arrange
  const tools = market([installed({ fetchable: true })], { layer: "none", retentionKey: "here" });
  const holders = Array.from({ length: 15 }, (_, index) => "app" + String(index) + "@extra");
  const view = setup([tools], {
    previewRemoval: () =>
      Promise.resolve(
        retentionPreview([
          { key: "fmt@tools", neededBy: holders },
          { key: "kit@tools", neededBy: ["last\n❯ app@extra"] },
        ]),
      ),
  });
  view.terminal.columns = 60;
  view.terminal.rows = 20;

  // act
  const page = await view.press(...toMarket);
  const first = await view.press(down, enter);
  const last = await view.press(end);
  const back = await view.press(escape, end);
  view.terminal.columns = 100;
  const wide = view.screen();

  // assert
  assert.match(page, /Undeclared\. See Info for dependencies\./u);
  assert.match(first, /Kept because app0@extra needs fmt@tools\./u);
  assert.doesNotMatch(first, /last/u);
  assert.match(last, /Kept because app14@extra needs fmt@tools\./u);
  assert.match(last, /Kept because last ❯ app@extra needs kit@tools\./u);
  assert.doesNotMatch(last, /^❯ app/mu);
  assert.match(back, /❯ Remove marketplace/u);
  assert.match(wide, /❯ Remove marketplace/u);
});

test("A long dependency name opens in Info and keeps the selected action on resize", async () => {
  // arrange
  const key = "wide-" + "界".repeat(14) + "@tools";
  const tools = market([installed()], { layer: "none", retentionKey: "here" });
  const view = setup([tools], {
    previewRemoval: () => Promise.resolve(retentionPreview([{ key, neededBy: ["app@extra"] }])),
  });
  view.terminal.columns = 60;
  view.terminal.rows = 20;

  // act
  const page = await view.press(...toMarket);
  const info = await view.press(down, enter);
  const back = await view.press(escape, end);
  view.terminal.columns = 100;
  const wide = view.screen();

  // assert
  assert.match(page, /Undeclared\. See Info for dependencies\./u);
  assert.ok(info.replaceAll("\n", "").includes(key), info);
  assert.match(back, /❯ Remove marketplace/u);
  assert.ok(wide.includes("Kept because app@extra needs " + key + "."), wide);
  assert.doesNotMatch(wide, /\nInfo\n/u);
  assert.match(wide, /❯ Remove marketplace/u);
});

test("An update refreshes the page when a different plugin needs a dependency", async () => {
  // arrange
  const tools = market([installed()], { layer: "none", retentionKey: "here" });
  let holder = "first@extra";
  const view = setup([tools], {
    previewRemoval: () =>
      Promise.resolve(retentionPreview([{ key: "fmt@tools", neededBy: [holder] }])),
    perform: () => {
      holder = "second@extra";
      return Promise.resolve(outcome({ refreshed: [tools], reload: false }));
    },
  });

  // act
  const before = await view.press(...toMarket);
  const after = await view.press(down, enter);

  // assert
  assert.match(before, /Kept because first@extra needs fmt@tools\./u);
  assert.match(after, /Kept because second@extra needs fmt@tools\./u);
  assert.doesNotMatch(after, /first@extra/u);
  assert.match(after, /❯ Update marketplace/u);
});

test("A late dependency read cannot replace a refreshed marketplace", async () => {
  // arrange
  const command = delayedCommand();
  const pending = delayedCommand<Awaited<ReturnType<PluginBrowserOptions["previewRemoval"]>>>();
  const tools = market([installed()], { layer: "none", retentionKey: "here" });
  const view = setup([tools], {
    previewRemoval: () => pending.promise,
    perform: () => command.promise,
  });
  await view.press(right, right, actionsKey, enter, enter);

  // act
  await view.press(escape, escape, enter);
  command.resolve(outcome({ refreshed: [market([], { source: "/new" })], reload: false }));
  await setImmediate();
  pending.resolve(retentionPreview([{ key: "fmt@tools", neededBy: ["app@extra"] }]));
  await setImmediate();
  const page = view.screen();

  // assert
  assert.match(page, /Source: +\/new/u);
  assert.doesNotMatch(page, /Working…|Kept because|app@extra/u);
});

test("a catalog warning keeps its own row when the fields are packed", async () => {
  const place = market([installed({ fetchable: true })], { unreadable: "unparseable" });
  const view = setup([place]);
  view.terminal.columns = 60;
  view.terminal.rows = 20;
  const page = await view.press(...toMarket);
  assert.match(page, /Autoupdate: off\n⊘ Catalog cannot be read: unparseable.\n❯ Browse plugins/u);
});

test("Install selects Cancel before it overrides a disabled setting", async () => {
  // arrange
  const view = setup([market()], {
    previewInstall: () => Promise.resolve([{ key: "fmt@tools", layer: "Local" }]),
  });
  view.terminal.columns = 60;
  view.terminal.rows = 20;
  const form = await view.press(enter, enter);

  // act
  const warning = await view.press(enter);
  const back = await view.press(enter);

  // assert
  assert.match(
    warning,
    /Install will enable these plugins in Project scope\.\nfmt@tools \(Local\)\n❯ Cancel {4}Install/u,
  );
  assert.equal(back, form);
  assert.deepStrictEqual(
    view.calls.filter(({ action }) => action === "install"),
    [],
  );
});

test("Retry waits for approval before it promotes a dependency that the configuration disables", async () => {
  // arrange
  const command = {
    action: "install",
    plugin: "fmt",
    marketplace: "tools",
    scope: "project",
  } as const;
  const promoted = installed({ isDependency: true });
  const source = market([promoted]);
  const checks: unknown[] = [];
  const view = setup([source], {
    previewInstall: () => Promise.resolve([{ key: "fmt@tools", layer: "Base" }]),
    perform(_command, check) {
      checks.push(check);
      return Promise.resolve(outcome());
    },
  });
  view.session.add(failedTo(command));

  // act
  const warning = await view.press(...toFirstMessage, down, enter);
  const before = view.calls.slice();
  await view.press(right, enter);

  // assert
  assert.match(warning, /fmt@tools \(Base\)\n❯ Cancel {4}Install/u);
  assert.deepStrictEqual(before, []);
  assert.deepStrictEqual(view.calls, [command]);
  assert.deepStrictEqual(checks, [{ target: "project", source, promoted, disablingLayer: "Base" }]);
});

test("Install keeps the selected layer and Partial after confirmation", async () => {
  // arrange
  const view = setup([market()], {
    previewInstall: () => Promise.resolve([{ key: "fmt@tools", layer: "Base" }]),
  });
  await view.press(enter, enter, home, right, down, " ", end, enter);

  // act
  await view.press(right, enter);

  // assert
  assert.deepStrictEqual(
    view.calls.filter(({ action }) => action === "install"),
    [
      {
        action: "install",
        plugin: "fmt",
        marketplace: "tools",
        scope: "project",
        local: true,
        partial: true,
      },
    ],
  );
});

test("Install asks again when Base replaces Local before confirmation", async () => {
  // arrange
  let layer: "Local" | "Base" = "Local";
  const view = setup([market()], {
    previewInstall: () => Promise.resolve([{ key: "fmt@tools", layer }]),
  });
  await view.press(enter, enter, enter);
  layer = "Base";

  // act
  const warning = await view.press(right, enter);

  // assert
  assert.match(warning, /fmt@tools \(Base\)/u);
  assert.deepStrictEqual(
    view.calls.filter(({ action }) => action === "install"),
    [],
  );
});

test("A batch asks before it installs a plugin that the configuration disables", async () => {
  // arrange
  const view = setup([market([plugin(), plugin({ name: "kit" })])], {
    previewInstall: () => Promise.resolve([{ key: "kit@tools", layer: "Base" }]),
  });

  // act
  const warning = await view.press(" ", down, " ", "i", enter);

  // assert
  assert.match(warning, /kit@tools \(Base\)/u);
  assert.deepStrictEqual(view.calls, []);
});

test("Escape discards a late install warning", async () => {
  // arrange
  const pending = delayedCommand<readonly []>();
  const view = setup([market()], { previewInstall: () => pending.promise });
  const detail = await view.press(enter);
  const checking = await view.press(enter, enter, enter);

  // act
  await view.press(escape);
  pending.resolve([]);
  await setImmediate();

  // assert
  assert.match(checking, /\nChecking configuration…\n/u);
  assert.equal(view.screen(), detail);
  assert.deepStrictEqual(
    view.calls.filter(({ action }) => action === "install"),
    [],
  );
});

test("Install refuses an unreadable scope without exposing the read error", async () => {
  // arrange
  const view = setup([market()], {
    previewInstall: () => Promise.reject(new Error("private path")),
  });
  await view.press(enter, enter);

  // act
  const refusal = await view.press(enter);

  // assert
  assert.match(refusal, /⊘ Cannot read project configuration\./u);
  assert.doesNotMatch(refusal, /private path/u);
  assert.deepStrictEqual(
    view.calls.filter(({ action }) => action === "install"),
    [],
  );
});

function optionsInfo(status: PluginInfoRow["status"] = "installed"): PluginInfoRow {
  return {
    name: "fmt",
    status,
    componentsResolved: true,
    components: {},
    options: [{ key: "token", title: "Token", required: true, sensitive: true, state: "not-set" }],
  };
}

test("Configure options follows Uninstall on an installed plugin", async () => {
  // arrange
  const view = setup([market([installed()])], {
    perform: () => Promise.resolve(outcome({ info: optionsInfo() })),
  });

  // act
  const details = await view.press(right, enter, end, up);

  // assert
  assert.match(details, /Uninstall\n❯ Configure options\nInfo/u);
});

test("cancel keeps a warning and save clears it from the filtered list and the open detail", async () => {
  // arrange
  const listed = installed({ reasons: ["requires config"] });
  let cancel = true;
  const view = setup([market([listed])], {
    perform: () => Promise.resolve(outcome({ info: optionsInfo() })),
    configure: () =>
      Promise.resolve(
        cancel ? undefined : { text: "Configured fmt.", reload: true, success: true },
      ),
    refresh: () => Promise.resolve([market([installed()])]),
  });

  // act
  const canceled = await view.press(right, "f", enter, enter, end, up, enter);
  cancel = false;
  const saved = await view.press(enter);
  const list = await view.press(escape);

  // assert
  assert.match(canceled, /\{requires config\}[\s\S]*❯ Configure options/u);
  assert.match(saved, /❯ Configure options\nInfo\n✓ Configured fmt\./u);
  assert.doesNotMatch(saved + list, /requires config/u);
  assert.match(list, /⌕ f[\s\S]*❯ ● fmt \(installed\)/u);
  assert.deepStrictEqual(
    view.session.messages.map(({ lines }) => lines),
    [["Configured fmt."]],
  );
});

test("when the list cannot refresh after a save the notice and history say so", async () => {
  // arrange
  const view = setup([market([installed()])], {
    perform: () => Promise.resolve(outcome({ info: optionsInfo() })),
    configure: () => Promise.resolve({ text: "Configured fmt.", reload: true, success: true }),
    refresh: () => Promise.reject(new Error("private path")),
  });

  // act
  const saved = await view.press(right, enter, end, up, enter);

  // assert
  assert.match(saved, /✓ Configured fmt\. Could not refresh the browser\./u);
  assert.deepStrictEqual(
    view.session.messages.map(({ lines }) => lines),
    [["Configured fmt. Could not refresh the browser. Close it and try again."]],
  );
});

test("a private editor owns the keys, resize and pointer until it closes", async () => {
  // arrange
  const events: string[] = [];
  const save = delayedCommand<{ text: string; reload: boolean; success: boolean }>();
  const view = setup([market([disabled])], {
    perform: () => Promise.resolve(outcome({ info: optionsInfo("disabled") })),
    async configure(target, origin, mount) {
      events.push(JSON.stringify({ target, origin }));
      await mount((_tui, _theme, close) => ({
        render: (width) => ["Private " + String(width)],
        handleInput(key) {
          events.push(key);
          if (key === enter) {
            close();
          }
        },
        dispose() {
          events.push("disposed");
        },
        invalidate() {
          events.push("invalidated");
        },
      }));
      return save.promise;
    },
  });

  // act
  await view.press(right, enter, end, up);
  const open = await view.press(enter, "?", "\x12");
  view.browser.invalidate();
  const mouse = point(view, "press", { x: 4, y: 1 });
  const pending = await view.press(enter, enter);
  save.resolve({ text: "Configured fmt. Sync failed.", reload: true, success: true });
  await setImmediate();

  // assert
  assert.equal(open, "Private 100");
  assert.deepStrictEqual(mouse, { handled: true });
  assert.deepStrictEqual(events, [
    JSON.stringify({
      target: { action: "configure", plugin: "fmt", marketplace: "tools", scope: "project" },
      origin: "manual",
    }),
    "?",
    "\x12",
    "invalidated",
    enter,
    "disposed",
  ]);
  assert.match(pending, /Working…/u);
  assert.match(view.screen(), /❯ Configure options\nInfo\n✓ Configured fmt\. Sync failed\./u);
  assert.equal(view.session.reloadDue, true);
  assert.deepStrictEqual(
    view.session.messages.map(({ lines, commands, mayRetry }) => ({ lines, commands, mayRetry })),
    [{ lines: ["Configured fmt. Sync failed."], commands: [], mayRetry: false }],
  );
});

test("disposing an editor cancels the edit and settles the command", async () => {
  // arrange
  const events: string[] = [];
  const view = setup([market([enabled])], {
    perform: () => Promise.resolve(outcome({ info: optionsInfo() })),
    async configure(_target, _origin, mount) {
      await mount(() => ({
        render: () => ["Configure fmt"],
        handleInput() {
          assert.fail("unexpected input");
        },
        dispose() {
          events.push("disposed");
        },
        invalidate() {
          assert.fail("unexpected resize");
        },
      }));
      events.push("closed");
      return undefined;
    },
  });
  await view.press(right, enter, end, up, enter);

  // act
  await view.browser.settle();

  // assert
  assert.deepStrictEqual(events, ["disposed", "closed"]);
  assert.deepStrictEqual(view.session.messages, []);
  assert.equal(view.session.work, undefined);
});

test("closing during a save refresh keeps the message without reopening the detail", async () => {
  // arrange
  const refresh = delayedCommand<MarketplaceEntry[]>();
  const view = setup([market([installed()])], {
    perform: () => Promise.resolve(outcome({ info: optionsInfo() })),
    configure: () => Promise.resolve({ text: "Configured fmt.", reload: true, success: true }),
    refresh: () => refresh.promise,
  });
  await view.press(right, enter, end, up, enter);

  // act
  const closed = view.browser.settle();
  refresh.resolve([market([installed()])]);
  await closed;

  // assert
  assert.equal(view.screen(), "");
  assert.deepStrictEqual(
    view.session.messages.map(({ lines }) => lines),
    [["Configured fmt."]],
  );
  assert.equal(view.session.reloadDue, true);
});

test("a failed save after close records no private input or retry", async () => {
  // arrange
  const saving = delayedCommand<undefined>();
  const view = setup([market([enabled])], {
    perform: () => Promise.resolve(outcome({ info: optionsInfo() })),
    configure: () => saving.promise,
  });
  await view.press(right, enter, end, up, enter);

  // act
  const closed = view.browser.settle();
  saving.reject(new Error("private input"));
  await closed;

  // assert
  assert.equal(view.session.reloadDue, false);
  assert.deepStrictEqual(
    view.session.messages.map(({ lines, isError, mayRetry }) => ({ lines, isError, mayRetry })),
    [{ lines: ["Could not configure plugin options."], isError: true, mayRetry: false }],
  );
});

test("moving while a plugin loads keeps its form from taking focus", async () => {
  // arrange
  const read = delayedCommand<undefined>();
  let mounted = false;
  const view = setup([market([enabled])], {
    perform: () => Promise.resolve(outcome({ info: optionsInfo() })),
    async configure(_target, _origin, mount) {
      await read.promise;
      await mount(() => {
        mounted = true;
        throw new Error("Unexpected editor");
      });
      return undefined;
    },
  });

  // act
  await view.press(right, enter, end, up, enter, enter, down);
  read.resolve(undefined);
  await setImmediate();

  // assert
  assert.equal(mounted, false);
  assert.match(view.screen(), /❯ Info/u);
  assert.equal(view.session.work, undefined);
});

for (const { title, status, success, keys, expected } of [
  {
    title: "a detail install opens the new installation",
    status: "installed",
    success: true,
    keys: [enter, enter, enter],
    expected: true,
  },
  {
    title: "a partial detail install opens the new installation",
    status: "partial",
    success: true,
    keys: [enter, enter, enter],
    expected: true,
  },
  {
    title: "an install that finds an existing record can still ask",
    status: "already installed",
    success: false,
    keys: [enter, enter, enter],
    expected: true,
  },
  {
    title: "a failed install does not ask even if another writer installed it",
    status: "failed",
    success: false,
    keys: [enter, enter, enter],
    expected: false,
  },
  {
    title: "an install from one mark remains a batch",
    status: "installed",
    success: true,
    keys: [" ", "i", enter],
    expected: false,
  },
] as const) {
  test(title, async () => {
    // arrange
    const sessions: string[] = [];
    let installedNow = false;
    const view = setup([market([offered])], {
      refresh: () => Promise.resolve([market([enabled])]),
      perform: ({ action }) => {
        if (action === "install") {
          installedNow = true;
          const ended =
            status === "partial" ? ({ kind: status, omitted: ["lsp"] } as const) : { kind: status };
          return Promise.resolve(outcome({ success, outcome: ended }));
        }

        return Promise.resolve(
          outcome({ info: optionsInfo(installedNow ? "installed" : "available") }),
        );
      },
      configure(target, origin) {
        sessions.push(
          origin + " " + target.plugin + "@" + target.marketplace + " [" + target.scope + "]",
        );
        return Promise.resolve(undefined);
      },
    });

    // act
    const page = await view.press(...keys);

    // assert
    assert.equal(installedNow, true, page);
    assert.deepStrictEqual(sessions, expected ? ["install fmt@tools [project]"] : []);
    assert.equal(view.session.messages.length, 1);
    assert.equal(view.session.work, undefined);
  });
}

test("an installed detail ignores an option that only the new offer declares", async () => {
  // arrange
  const entry = installed({ status: "upgradable" });
  const view = setup([market([entry])], {
    perform: () => Promise.resolve(outcome({ offer: optionsInfo("available") })),
  });

  // act
  const details = await view.press(right, enter, end);

  // assert
  assert.match(details, /Uninstall\n❯ Info/u);
  assert.doesNotMatch(details, /Configure options/u);
});

test("a form that has lost its marker cannot ask after installation", async () => {
  // arrange
  const pending = delayedCommand();
  const sessions: string[] = [];
  const view = setup([market([offered])], {
    refresh: () => Promise.resolve([market([enabled])]),
    perform: ({ action }) =>
      action === "install" ? pending.promise : Promise.resolve(outcome({ info: optionsInfo() })),
    configure(_target, origin) {
      sessions.push(origin);
      return Promise.resolve(undefined);
    },
  });
  await view.press(enter, enter, enter);

  // act
  view.key(up);
  pending.resolve(outcome({ outcome: { kind: "installed" } }));
  await setImmediate();

  // assert
  assert.match(view.screen(), /✓ Installed fmt\./u);
  assert.deepStrictEqual(sessions, []);
});

for (const source of ["user", "project"] as const) {
  test("a second installation uses the selected offer from " + source, async () => {
    // arrange
    const user = market([installed({ scope: "user" })], { scope: "user" });
    const project = market([offered], { sourceKey: "/project" });
    const expected = source === "user" ? user : project;
    const sessions: string[] = [];
    const view = setup(source === "user" ? [user] : [user, project], {
      refresh: () => Promise.resolve([user, market([enabled], { sourceKey: expected.sourceKey })]),
      perform: ({ action }) =>
        Promise.resolve(
          action === "install"
            ? outcome({ outcome: { kind: "installed" } })
            : outcome({ info: optionsInfo() }),
        ),
      configure(target, _origin, _mount, owner) {
        sessions.push(target.scope + owner.sourceKey);
        return Promise.resolve(undefined);
      },
    });

    // act
    const detail = await view.press(right, enter, end, up, enter, enter);

    // assert
    assert.match(detail, /Installed fmt in Project scope/u);
    assert.deepStrictEqual(sessions, ["project" + expected.sourceKey]);
  });
}

test("an installation with no options keeps its original result", async () => {
  // arrange
  const sessions: Scope[] = [];
  const view = setup([market([offered])], {
    refresh: () => Promise.resolve([market([enabled])]),
    configure(target) {
      sessions.push(target.scope);
      return Promise.resolve(undefined);
    },
  });

  // act
  const detail = await view.press(enter, enter, enter);

  // assert
  assert.match(detail, /❯ Info\n✓ Installed fmt\./u);
  assert.deepStrictEqual(sessions, []);
  assert.equal(view.session.messages.length, 1);
});

for (const { title, keys, success, expected } of [
  {
    title: "explicit Enable offers options after the command succeeds",
    keys: [right, enter, enter],
    success: true,
    expected: ["enable"],
  },
  {
    title: "Space on Installed enables without opening options",
    keys: [right, " "],
    success: true,
    expected: [],
  },
  {
    title: "a failed Enable never opens options",
    keys: [right, enter, enter],
    success: false,
    expected: [],
  },
] as const) {
  test(title, async () => {
    // arrange
    const sessions: string[] = [];
    const view = setup([market([disabled])], {
      refresh: () => Promise.resolve([market([success ? enabled : disabled])]),
      perform: ({ action }) =>
        Promise.resolve(outcome({ success: action === "info" || success, info: optionsInfo() })),
      configure(_target, origin) {
        sessions.push(origin);
        return Promise.resolve(undefined);
      },
    });

    // act
    await view.press(...keys);

    // assert
    assert.equal(view.calls.filter(({ action }) => action === "enable").length, 1);
    assert.deepStrictEqual(sessions, expected);
    assert.equal(view.session.work, undefined);
  });
}

test("Enable without options keeps its original message", async () => {
  // arrange
  const sessions: Scope[] = [];
  const view = setup([market([disabled])], {
    refresh: () => Promise.resolve([market([enabled])]),
    configure(target) {
      sessions.push(target.scope);
      return Promise.resolve(undefined);
    },
  });

  // act
  const detail = await view.press(right, enter, enter);

  // assert
  assert.match(detail, /❯ Disable plugin/u);
  assert.deepStrictEqual(sessions, []);
  assert.deepStrictEqual(
    view.session.messages.map(({ lines }) => lines),
    [["Enabled fmt."]],
  );
});

for (const { action, start, keys } of [
  { action: "install", start: offered, keys: [enter, enter, enter] },
  { action: "enable", start: disabled, keys: [right, enter, enter] },
] as const) {
  test("a replacement source cannot take the prompt after " + action, async () => {
    // arrange
    const sessions: string[] = [];
    const view = setup([market([start])], {
      refresh: () => Promise.resolve([market([enabled], { sourceKey: "/replacement" })]),
      perform: (command) =>
        Promise.resolve(
          command.action === action
            ? outcome()
            : outcome({
                info: optionsInfo(start.status === "available" ? "available" : "disabled"),
              }),
        ),
      configure(target) {
        sessions.push(target.plugin);
        return Promise.resolve(undefined);
      },
    });

    // act
    await view.press(...keys);

    // assert
    assert.equal(view.calls.filter((command) => command.action === action).length, 1);
    assert.deepStrictEqual(sessions, []);
    assert.equal(view.session.messages.length, 1);
    assert.equal(view.session.work, undefined);
  });
}

test("Help keeps the selected command when a narrower page wraps the keys", async () => {
  // arrange
  const view = setup();

  // act
  const top = await view.press("?");
  const idle = await view.press(enter, "?");
  const selected = await view.press(pageDown, down);
  const command = await view.press(enter, "?");
  view.terminal.columns = 60;
  view.terminal.rows = 20;
  const back = await view.press(escape);
  const again = await view.press(enter);
  const original = await view.press(escape, escape);

  // assert
  assert.match(top, /‹ Help\nNavigation/u);
  assert.doesNotMatch(top, /❯|\? help/u);
  assert.equal(idle, top);
  assert.match(selected, /❯ browse/u);
  assert.match(command, /‹ Command help\n\/claude:plugin browse/u);
  assert.match(back, /❯ browse/u);
  assert.match(again, /‹ Command help\n\/claude:plugin browse/u);
  assert.match(original, /❯ ○ fmt/u);
  assert.deepStrictEqual(view.calls, []);
});

test("Help opens above an empty list and leaves question marks in the search field", async () => {
  // arrange
  const view = setup();

  // act
  const empty = await view.press("z", enter);
  const help = await view.press("?");
  const restored = await view.press(escape);
  const typing = await view.press("/", "?", "\x1b[200~?\x1b[201~");

  // assert
  assert.match(empty, /\? help$/u);
  assert.match(help, /‹ Help/u);
  assert.equal(restored, empty);
  assert.match(typing, /❯ ⌕ \?\?/u);
  assert.doesNotMatch(typing, /\? help/u);
});

test("Help in Settings opens a read-only reference by pointer and returns to Help", async () => {
  // arrange
  const view = setup();
  view.terminal.columns = 120;
  view.terminal.rows = 40;

  // act
  const settings = await view.press(left, end);
  const help = await view.press(enter);
  view.key(end);
  const selected = click(view, "reset");
  const reference = click(view, "reset");
  const back = await view.press(escape, escape);

  // assert
  assert.match(settings, /❯ Help\nKeys, plugin states and the command reference/u);
  assert.match(help, /‹ Help\nNavigation/u);
  assert.match(selected, /❯ reset /u);
  assert.match(reference, /‹ Command help\n\/claude:plugin reset\n/u);
  assert.equal(back, settings);
  assert.deepStrictEqual(view.calls, []);
});

for (const { title, keys, expected } of [
  { title: "a message", keys: [...toMessage, down], expected: /❯ Dismiss message/u },
  { title: "clearing messages", keys: toClearing, expected: /❯ Cancel/u },
  { title: "uninstalling", keys: toRemoval, expected: /❯ Cancel/u },
  {
    title: "Autoapply",
    keys: [left, enter, down, right],
    expected: /Project +Inherit +❯ Inherit/u,
  },
  { title: "Installed", keys: [right], expected: /❯ ● held/u },
]) {
  test(`Help restores the focused control on ${title} without running it`, async () => {
    // arrange
    const view = await openRoute(keys);
    const before = view.screen();
    const calls = [...view.calls];

    // act
    const reference = await view.press("?", end, enter);
    const restored = await view.press(escape, escape);

    // assert
    assert.match(before, expected);
    assert.match(reference, /‹ Command help\n\/claude:plugin marketplace help/u);
    assert.equal(restored, before);
    assert.deepStrictEqual(view.calls, calls);
  });
}

test("Help restores an unavailable offer with its filter still selected", async () => {
  // arrange
  const view = setup([market([plugin({ status: "unavailable" })])]);
  const before = await view.press(filtersKey, down, down, " ", escape);

  // act
  const help = await view.press("?");
  const after = await view.press(escape);

  // assert
  assert.match(before, /❯ ⊘ fmt/u);
  assert.match(help, /‹ Help/u);
  assert.equal(after, before);
  assert.deepStrictEqual(view.calls, []);
});

test("Help ignores the release of a press on a command after a resize", async () => {
  // arrange
  const view = setup();
  await view.press("?", end, up, up, up, up);
  const cell = cellOf(view, "marketplace autoupdate");
  point(view, "press", cell);

  // act
  view.terminal.columns = 60;
  view.terminal.rows = 20;
  const resized = view.screen();
  point(view, "release", cell);
  point(view, "click", cell);
  const after = view.screen();

  // assert
  assert.match(resized, /❯ marketplace autoupdate/u);
  assert.equal(after, resized);
  assert.deepStrictEqual(view.calls, []);
});

test("Help waits for Pending and restores Apply without approving it", async () => {
  // arrange
  const read = delayedCommand<Awaited<ReturnType<PluginBrowserOptions["readPending"]>>>();
  const view = setup(undefined, { readPending: () => read.promise });
  const loading = await view.press(right, right, right);

  // act
  const waiting = view.key("?");
  read.resolve([pending("project")]);
  await setImmediate();
  const ready = view.screen();
  const help = view.key("?");
  const restored = view.key(escape);

  // assert
  assert.doesNotMatch(loading, /\? help/u);
  assert.equal(waiting, loading);
  assert.match(ready, /❯ Apply Project changes/u);
  assert.match(ready, /\? help/u);
  assert.match(help, /‹ Help/u);
  assert.equal(restored, ready);
  assert.deepStrictEqual(view.calls, []);
});
